"""Gerenciamento de conexão e inicialização automática do SQLite."""

import os
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

DEFAULT_DB_PATH = "data/app.db"


def get_db_path(db_path: str | None = None) -> Path:
    """Retorna o caminho configurado para o banco SQLite."""
    resolved = db_path or os.getenv("DATABASE_PATH", DEFAULT_DB_PATH)
    return Path(resolved)


def init_db(db_path: str | None = None) -> Path:
    """Cria o diretório e as tabelas do banco caso ainda não existam."""
    path = get_db_path(db_path)
    path.parent.mkdir(parents=True, exist_ok=True)

    with sqlite3.connect(path) as conn:
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.executescript(
            """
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
        )
        conn.commit()
    return path


@contextmanager
def get_connection(db_path: str | None = None) -> Iterator[sqlite3.Connection]:
    """Abre uma conexão SQLite com Row factory e garante o schema criado."""
    path = init_db(db_path)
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
