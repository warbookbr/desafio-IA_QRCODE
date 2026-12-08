"""Gerenciamento de conexão e inicialização automática do SQLite."""

import os
import sqlite3
import threading
from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from pathlib import Path

DEFAULT_DB_PATH = "data/app.db"

# Banco dos dados de exemplo: separado do banco real. Sem `DATABASE_EXEMPLO_PATH`, fica
# na mesma pasta do banco real, com este nome.
NOME_BANCO_EXEMPLO = "exemplo.db"

# Ligado só durante uma requisição (ou bloco) que pediu os dados de exemplo.
_usando_exemplo: ContextVar[bool] = ContextVar("usando_banco_exemplo", default=False)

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

# Bancos cujo schema já foi conferido neste processo (caminho absoluto).
_inicializados: set[Path] = set()
_trava = threading.Lock()


class BancoExemploInvalido(RuntimeError):
    """O banco de exemplo apontaria para o banco real."""


def caminho_banco_real() -> Path:
    """Banco das notas reais (`DATABASE_PATH`)."""
    return Path(os.getenv("DATABASE_PATH", DEFAULT_DB_PATH))


def caminho_banco_exemplo() -> Path:
    """Banco dos dados de exemplo. Nunca é o mesmo arquivo do banco real."""
    configurado = os.getenv("DATABASE_EXEMPLO_PATH", "").strip()
    caminho = (
        Path(configurado) if configurado else caminho_banco_real().with_name(NOME_BANCO_EXEMPLO)
    )
    if caminho.resolve() == caminho_banco_real().resolve():
        raise BancoExemploInvalido(
            "DATABASE_EXEMPLO_PATH aponta para o banco real; use outro arquivo."
        )
    return caminho


def banco_exemplo_ativo() -> bool:
    return _usando_exemplo.get()


@contextmanager
def usar_banco_exemplo(ativo: bool = True) -> Iterator[None]:
    """Dentro do bloco, toda conexão sem caminho explícito usa o banco de exemplo."""
    marca = _usando_exemplo.set(ativo)
    try:
        yield
    finally:
        _usando_exemplo.reset(marca)


def get_db_path(db_path: str | None = None) -> Path:
    """Retorna o caminho do banco: o explícito, o de exemplo (se ativo) ou o real."""
    if db_path:
        return Path(db_path)
    if _usando_exemplo.get():
        return caminho_banco_exemplo()
    return caminho_banco_real()


def recriar_banco_exemplo() -> Path:
    """Apaga e recria o banco de exemplo, vazio. Nunca toca no banco real."""
    caminho = caminho_banco_exemplo()
    caminho.unlink(missing_ok=True)
    return init_db(str(caminho))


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


def init_db(db_path: str | None = None) -> Path:
    """Cria o diretório e as tabelas do banco e migra bancos antigos.

    Pode ser chamada várias vezes: o schema é criado só se faltar.
    """
    path = get_db_path(db_path)
    path.parent.mkdir(parents=True, exist_ok=True)

    with sqlite3.connect(path) as conn:
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.executescript(_SCHEMA)
        _migrar(conn)
        conn.commit()
    conn.close()
    with _trava:
        _inicializados.add(path.resolve())
    return path


def _garantir_schema(db_path: str | None) -> Path:
    """Inicializa o banco só na primeira conexão do processo (ou se o arquivo sumiu)."""
    path = get_db_path(db_path)
    absoluto = path.resolve()
    with _trava:
        pronto = absoluto in _inicializados and absoluto.is_file()
    if pronto:
        return path
    return init_db(db_path)


@contextmanager
def get_connection(db_path: str | None = None) -> Iterator[sqlite3.Connection]:
    """Abre uma conexão SQLite com Row factory e garante o schema criado."""
    path = _garantir_schema(db_path)
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
