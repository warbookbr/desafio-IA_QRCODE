"""Versão do banco e migrações numeradas.

A versão fica no `PRAGMA user_version` do SQLite. Cada migração leva o banco da versão
anterior para a sua. Bancos criados antes da versão existir (`user_version` 0, mas com
tabelas) são tratados como versão 1. Banco de versão maior que a do código não é tocado.
"""

import sqlite3
from collections.abc import Callable
from typing import NamedTuple


class ErroVersaoBanco(RuntimeError):
    """O banco foi criado por uma versão mais nova do app."""


# Origem atribuída às entradas de cache gravadas antes da Etapa 1 do plano 004.
# Elas não tinham origem nem versão: contam como plano B por regras, versão
# desconhecida (NULL), para serem refeitas pelo classificador atual.
ORIGEM_LEGADA = "regras"

_SCHEMA = """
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
    origem_classificacao TEXT,
    classificacao_do_cache INTEGER NOT NULL DEFAULT 0,
    certeza_categoria REAL,
    certeza_nova REAL,
    FOREIGN KEY (nota_id) REFERENCES notas_fiscais(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS cache_classificacao (
    descricao_normalizada TEXT PRIMARY KEY,
    nome_padronizado TEXT NOT NULL,
    eh_alimento INTEGER NOT NULL,
    categoria_financeira TEXT NOT NULL,
    classificacao_nutricional TEXT NOT NULL,
    origem TEXT NOT NULL DEFAULT 'regras',
    versao TEXT,
    certeza_categoria REAL,
    certeza_nova REAL,
    atualizado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Perfil da casa (opcional): uma linha só, id sempre 1. Bancos antigos ganham a
-- tabela na inicialização, pelo CREATE TABLE IF NOT EXISTS.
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

CREATE INDEX IF NOT EXISTS idx_notas_data ON notas_fiscais(data_emissao);
CREATE INDEX IF NOT EXISTS idx_itens_nota_id ON itens_nota(nota_id);
"""


def _colunas(conn: sqlite3.Connection, tabela: str) -> set[str]:
    return {linha[1] for linha in conn.execute(f"PRAGMA table_info({tabela})")}


def _migrar(conn: sqlite3.Connection) -> None:
    """Acrescenta colunas novas a bancos antigos, sem perder os dados."""
    colunas_cache = _colunas(conn, "cache_classificacao")
    if "origem" not in colunas_cache:
        conn.execute(
            "ALTER TABLE cache_classificacao "
            f"ADD COLUMN origem TEXT NOT NULL DEFAULT '{ORIGEM_LEGADA}'"
        )
    if "versao" not in colunas_cache:
        conn.execute("ALTER TABLE cache_classificacao ADD COLUMN versao TEXT")
    # Certeza do modelo próprio (Etapa 4.3 do plano 007). Bancos antigos ficam com NULL:
    # a tela mostra a origem sem a certeza.
    for coluna in ("certeza_categoria", "certeza_nova"):
        if coluna not in colunas_cache:
            conn.execute(f"ALTER TABLE cache_classificacao ADD COLUMN {coluna} REAL")
    colunas_itens = _colunas(conn, "itens_nota")
    novas_itens = {
        "origem_classificacao": "TEXT",
        "classificacao_do_cache": "INTEGER NOT NULL DEFAULT 0",
        "certeza_categoria": "REAL",
        "certeza_nova": "REAL",
    }
    for coluna, tipo in novas_itens.items():
        if coluna not in colunas_itens:
            conn.execute(f"ALTER TABLE itens_nota ADD COLUMN {coluna} {tipo}")


def _criar_schema(conn: sqlite3.Connection) -> None:
    """Versão 1: todas as tabelas e índices (só os que faltam)."""
    conn.executescript(_SCHEMA)


def _completar_banco_sem_versao(conn: sqlite3.Connection) -> None:
    """Versão 2: completa bancos de antes da versão.

    Cria as tabelas que vieram depois (perfil da casa, textos da IA) e acrescenta as
    colunas de procedência e certeza, sem perder os dados. Num banco novo não muda nada.
    """
    conn.executescript(_SCHEMA)
    _migrar(conn)


class Migracao(NamedTuple):
    numero: int
    descricao: str
    aplicar: Callable[[sqlite3.Connection], None]


# Para mudar o schema, acrescente uma migração no fim, com o número seguinte.
MIGRACOES: tuple[Migracao, ...] = (
    Migracao(1, "Tabelas e índices", _criar_schema),
    Migracao(2, "Completa bancos sem versão", _completar_banco_sem_versao),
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


def aplicar_migracoes(conn: sqlite3.Connection) -> int:
    """Roda as migrações que faltam, em ordem, e grava a versão. Devolve a versão final."""
    versao = versao_do_banco(conn)
    if versao > VERSAO_ATUAL:
        raise ErroVersaoBanco(
            f"O banco está na versão {versao}, mas este código só conhece até a versão "
            f"{VERSAO_ATUAL}. Ele foi criado por uma versão mais nova do app: atualize o "
            "código. Nada foi alterado no banco."
        )
    for migracao in MIGRACOES:
        if migracao.numero > versao:
            migracao.aplicar(conn)
            conn.execute(f"PRAGMA user_version = {migracao.numero}")
            conn.commit()
    return VERSAO_ATUAL
