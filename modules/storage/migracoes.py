"""Versão do banco e migrações numeradas.

A versão fica no `PRAGMA user_version` do SQLite. Cada migração leva o banco da versão
anterior para a sua. Bancos criados antes da versão existir (`user_version` 0, mas com
tabelas) são tratados como versão 1. Banco de versão maior que a do código não é tocado.

As migrações rodam numa transação só (`BEGIN IMMEDIATE`), com a versão gravada nela: dois
processos (ou threads) abrindo o mesmo banco antigo esperam um pelo outro, e o segundo já
encontra a versão nova. Por isso não se usa `executescript`, que confirmaria a transação.

Regras para quem acrescenta uma migração:
- Número seguinte ao último, no fim de `MIGRACOES`. Nunca altere uma migração já publicada
  nem o `SCHEMA_V1`: crie uma nova.
- Toda migração precisa ser idempotente (`IF NOT EXISTS`, conferir a coluna antes do
  `ALTER TABLE`): bancos sem versão chegam aqui em estados intermediários diferentes.
"""

import re
import sqlite3
import unicodedata
from collections.abc import Callable
from typing import NamedTuple


class ErroVersaoBanco(RuntimeError):
    """O banco foi criado por uma versão mais nova do app."""


# Origem atribuída às entradas de cache gravadas antes da Etapa 1 do plano 004.
# Elas não tinham origem nem versão: contam como plano B por regras, versão
# desconhecida (NULL), para serem refeitas pelo classificador atual.
ORIGEM_LEGADA = "regras"

# Versão 1, congelada: o schema dos primeiros bancos, antes da procedência, do perfil da
# casa e dos textos da IA. Não mude: o que veio depois entra por migração.
SCHEMA_V1 = """
CREATE TABLE IF NOT EXISTS notas_fiscais (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chave_acesso TEXT NOT NULL UNIQUE,
    url_origem TEXT NOT NULL,
    estabelecimento TEXT NOT NULL,
    cnpj TEXT,
    data_emissao TEXT NOT NULL,
    valor_total REAL NOT NULL,
    diagnostico_ia TEXT,
    criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS itens_nota (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nota_id INTEGER NOT NULL,
    descricao_original TEXT NOT NULL,
    nome_padronizado TEXT NOT NULL,
    quantidade REAL NOT NULL,
    unidade TEXT NOT NULL,
    valor_unitario REAL NOT NULL,
    valor_total REAL NOT NULL,
    eh_alimento INTEGER NOT NULL,
    categoria_financeira TEXT NOT NULL,
    classificacao_nutricional TEXT NOT NULL,
    FOREIGN KEY (nota_id) REFERENCES notas_fiscais(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS cache_classificacao (
    descricao_normalizada TEXT PRIMARY KEY,
    nome_padronizado TEXT NOT NULL,
    eh_alimento INTEGER NOT NULL,
    categoria_financeira TEXT NOT NULL,
    classificacao_nutricional TEXT NOT NULL,
    atualizado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notas_data ON notas_fiscais(data_emissao);
CREATE INDEX IF NOT EXISTS idx_itens_nota_id ON itens_nota(nota_id);
"""

# Tabelas da versão 2.
_TABELAS_V2 = """
-- Perfil da casa (opcional): uma linha só, id sempre 1.
CREATE TABLE IF NOT EXISTS perfil_casa (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    renda_mensal REAL,
    pessoas INTEGER,
    adultos INTEGER,
    criancas INTEGER,
    meta_mensal REAL,
    atualizado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Textos de feedback reescritos pela IA externa. A chave é um hash dos indicadores que
-- foram no prompt, da versão do prompt e do modelo: números novos geram chave nova.
CREATE TABLE IF NOT EXISTS cache_texto_ia (
    chave TEXT PRIMARY KEY,
    texto TEXT NOT NULL,
    criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
"""

# Colunas da versão 2, na ordem em que entram (a ordem define o schema final).
_COLUNAS_V2: dict[str, tuple[tuple[str, str], ...]] = {
    "cache_classificacao": (
        ("origem", f"TEXT NOT NULL DEFAULT '{ORIGEM_LEGADA}'"),
        ("versao", "TEXT"),
        # Certeza do modelo próprio. Bancos antigos ficam com NULL.
        ("certeza_categoria", "REAL"),
        ("certeza_nova", "REAL"),
    ),
    "itens_nota": (
        ("origem_classificacao", "TEXT"),
        ("classificacao_do_cache", "INTEGER NOT NULL DEFAULT 0"),
        ("certeza_categoria", "REAL"),
        ("certeza_nova", "REAL"),
    ),
}


def _executar_comandos(conn: sqlite3.Connection, script: str) -> None:
    """Executa um script comando a comando, dentro da transação aberta."""
    atual = ""
    for linha in script.splitlines(keepends=True):
        if linha.strip().startswith("--"):
            continue
        atual += linha
        if sqlite3.complete_statement(atual):
            conn.execute(atual)
            atual = ""
    if atual.strip():
        raise ValueError("Comando SQL incompleto no script de migração.")


def _colunas(conn: sqlite3.Connection, tabela: str) -> set[str]:
    return {linha[1] for linha in conn.execute(f"PRAGMA table_info({tabela})")}


def _criar_schema_v1(conn: sqlite3.Connection) -> None:
    """Versão 1: as tabelas e índices dos primeiros bancos."""
    _executar_comandos(conn, SCHEMA_V1)


def _procedencia_perfil_e_textos(conn: sqlite3.Connection) -> None:
    """Versão 2: perfil da casa, textos da IA e as colunas de procedência e certeza.

    Idempotente: bancos sem versão podem já ter parte disso.
    """
    _executar_comandos(conn, SCHEMA_V1 + _TABELAS_V2)
    for tabela, colunas in _COLUNAS_V2.items():
        existentes = _colunas(conn, tabela)
        for coluna, tipo in colunas:
            if coluna not in existentes:
                conn.execute(f"ALTER TABLE {tabela} ADD COLUMN {coluna} {tipo}")


def _chave_cache_v2(descricao: str) -> str:
    """Chave do cache até a versão 2 (congelada): perdia acentos e o separador decimal."""
    texto = " ".join(descricao.upper().split())
    return re.sub(r"[^A-Z0-9 ]", "", texto).strip()


def _chave_cache_v3(descricao: str) -> str:
    """Chave do cache da versão 3 (congelada; igual a `repository.normalizar_descricao`)."""
    sem_acento = unicodedata.normalize("NFKD", descricao)
    texto = "".join(c for c in sem_acento if not unicodedata.combining(c)).upper()
    texto = re.sub(r"(?<=\d)[.,](?=\d)", "\x00", texto)
    texto = re.sub(r"[^A-Z0-9 \x00]", "", texto).replace("\x00", ",")
    return " ".join(texto.split())


def _rechavear_cache(conn: sqlite3.Connection) -> None:
    """Versão 3: o cache passa a usar a chave com acentos transliterados e o separador decimal.

    Para cada descrição já lida, a entrada da chave antiga é copiada para a chave nova (sem
    sobrescrever) e a chave antiga, que nenhuma descrição gera mais, é apagada. Assim nenhuma
    classificação, inclusive as do agente, se perde. Idempotente.
    """
    colunas = [c for c in _colunas(conn, "cache_classificacao") if c != "descricao_normalizada"]
    lista = ", ".join(colunas)
    pares = {
        (_chave_cache_v2(desc), _chave_cache_v3(desc))
        for (desc,) in conn.execute("SELECT DISTINCT descricao_original FROM itens_nota")
    }
    novas = {nova for _, nova in pares}
    for antiga, nova in pares:
        if antiga == nova or not nova:
            continue
        conn.execute(
            f"INSERT OR IGNORE INTO cache_classificacao (descricao_normalizada, {lista}) "
            f"SELECT ?, {lista} FROM cache_classificacao WHERE descricao_normalizada = ?",
            (nova, antiga),
        )
    for antiga in {antiga for antiga, nova in pares if antiga != nova} - novas:
        conn.execute("DELETE FROM cache_classificacao WHERE descricao_normalizada = ?", (antiga,))


class Migracao(NamedTuple):
    numero: int
    descricao: str
    aplicar: Callable[[sqlite3.Connection], None]


# Para mudar o schema, acrescente uma migração idempotente no fim, com o número seguinte.
MIGRACOES: tuple[Migracao, ...] = (
    Migracao(1, "Schema inicial (notas, itens e cache)", _criar_schema_v1),
    Migracao(2, "Procedência, perfil da casa e textos da IA", _procedencia_perfil_e_textos),
    Migracao(3, "Chave do cache com acentos transliterados e separador decimal", _rechavear_cache),
)
VERSAO_ATUAL = MIGRACOES[-1].numero


def versao_do_banco(conn: sqlite3.Connection) -> int:
    """Versão gravada no banco; um banco antigo, sem versão mas com tabelas, é a 1."""
    versao = int(conn.execute("PRAGMA user_version").fetchone()[0])
    if versao == 0:
        tem_tabela = conn.execute(
            "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'notas_fiscais'"
        ).fetchone()
        return 1 if tem_tabela else 0
    return versao


def _erro_versao_maior(versao: int) -> ErroVersaoBanco:
    return ErroVersaoBanco(
        f"O banco está na versão {versao}, mas este código só conhece até a versão "
        f"{VERSAO_ATUAL}. Ele foi criado por uma versão mais nova do app: atualize o "
        "código. Nada foi alterado no banco."
    )


def aplicar_migracoes(conn: sqlite3.Connection) -> int:
    """Roda as migrações que faltam numa transação só e grava a versão nela.

    A conexão precisa estar em modo de transação manual (`isolation_level=None`).
    """
    versao = versao_do_banco(conn)
    if versao > VERSAO_ATUAL:
        raise _erro_versao_maior(versao)
    if versao == VERSAO_ATUAL:
        return versao
    conn.execute("BEGIN IMMEDIATE")
    try:
        # Outro processo pode ter migrado enquanto esperávamos a trava: lê de novo.
        versao = versao_do_banco(conn)
        if versao > VERSAO_ATUAL:
            raise _erro_versao_maior(versao)
        for migracao in MIGRACOES:
            if migracao.numero > versao:
                migracao.aplicar(conn)
        conn.execute(f"PRAGMA user_version = {VERSAO_ATUAL}")
        conn.execute("COMMIT")
    except BaseException:
        conn.execute("ROLLBACK")
        raise
    return VERSAO_ATUAL
