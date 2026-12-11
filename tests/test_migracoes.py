"""Versão do banco (PRAGMA user_version) e migrações numeradas."""

import sqlite3
from contextlib import closing
from pathlib import Path

import pytest

from modules.storage import init_db
from modules.storage.migracoes import MIGRACOES, VERSAO_ATUAL, ErroVersaoBanco

TABELAS = {
    "notas_fiscais",
    "itens_nota",
    "cache_classificacao",
    "perfil_casa",
    "cache_texto_ia",
}


def _versao(caminho: Path) -> int:
    with closing(sqlite3.connect(caminho)) as conn:
        return conn.execute("PRAGMA user_version").fetchone()[0]


def _tabelas(caminho: Path) -> set[str]:
    with closing(sqlite3.connect(caminho)) as conn:
        linhas = conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()
    return {linha[0] for linha in linhas}


def test_migracoes_numeradas_em_sequencia():
    assert [m.numero for m in MIGRACOES] == list(range(1, len(MIGRACOES) + 1))
    assert VERSAO_ATUAL == MIGRACOES[-1].numero


def test_banco_novo_ganha_a_versao_atual(tmp_path: Path):
    caminho = tmp_path / "novo.db"
    init_db(str(caminho))
    assert _versao(caminho) == VERSAO_ATUAL
    assert TABELAS <= _tabelas(caminho)
    # Abrir de novo não muda nada.
    init_db(str(caminho))
    assert _versao(caminho) == VERSAO_ATUAL


def test_banco_sem_versao_e_migrado_sem_perder_dados(tmp_path: Path):
    caminho = tmp_path / "antigo.db"
    with closing(sqlite3.connect(caminho)) as conn:
        conn.executescript(
            """
            CREATE TABLE notas_fiscais (
                id INTEGER PRIMARY KEY AUTOINCREMENT, chave_acesso TEXT NOT NULL UNIQUE,
                url_origem TEXT NOT NULL, estabelecimento TEXT NOT NULL, cnpj TEXT,
                data_emissao TEXT NOT NULL, valor_total REAL NOT NULL, diagnostico_ia TEXT,
                criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
            CREATE TABLE itens_nota (
                id INTEGER PRIMARY KEY AUTOINCREMENT, nota_id INTEGER NOT NULL,
                descricao_original TEXT NOT NULL, nome_padronizado TEXT NOT NULL,
                quantidade REAL NOT NULL, unidade TEXT NOT NULL, valor_unitario REAL NOT NULL,
                valor_total REAL NOT NULL, eh_alimento INTEGER NOT NULL,
                categoria_financeira TEXT NOT NULL, classificacao_nutricional TEXT NOT NULL);
            CREATE TABLE cache_classificacao (
                descricao_normalizada TEXT PRIMARY KEY, nome_padronizado TEXT NOT NULL,
                eh_alimento INTEGER NOT NULL, categoria_financeira TEXT NOT NULL,
                classificacao_nutricional TEXT NOT NULL,
                atualizado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
            INSERT INTO notas_fiscais (chave_acesso, url_origem, estabelecimento,
                data_emissao, valor_total) VALUES ('1', 'u', 'Mercado', '2026-12-01', 10.0);
            """
        )
    assert _versao(caminho) == 0

    init_db(str(caminho))

    assert _versao(caminho) == VERSAO_ATUAL
    assert TABELAS <= _tabelas(caminho)
    with closing(sqlite3.connect(caminho)) as conn:
        assert conn.execute("SELECT estabelecimento FROM notas_fiscais").fetchall() == [
            ("Mercado",)
        ]
        colunas = {linha[1] for linha in conn.execute("PRAGMA table_info(itens_nota)")}
    assert {"origem_classificacao", "certeza_categoria"} <= colunas


def test_banco_de_versao_maior_da_erro_sem_apagar(tmp_path: Path):
    caminho = tmp_path / "futuro.db"
    init_db(str(caminho))
    with closing(sqlite3.connect(caminho)) as conn:
        conn.execute(
            "INSERT INTO notas_fiscais (chave_acesso, url_origem, estabelecimento, "
            "data_emissao, valor_total) VALUES ('1', 'u', 'Mercado', '2026-12-01', 10.0)"
        )
        conn.execute(f"PRAGMA user_version = {VERSAO_ATUAL + 1}")
        conn.commit()

    with pytest.raises(ErroVersaoBanco) as erro:
        init_db(str(caminho))
    assert f"versão {VERSAO_ATUAL + 1}" in str(erro.value)
    assert f"versão {VERSAO_ATUAL}" in str(erro.value)

    assert _versao(caminho) == VERSAO_ATUAL + 1
    with closing(sqlite3.connect(caminho)) as conn:
        assert conn.execute("SELECT COUNT(*) FROM notas_fiscais").fetchone()[0] == 1
