"""Versão do banco (PRAGMA user_version) e migrações numeradas."""

import sqlite3
import threading
from contextlib import closing
from pathlib import Path

import pytest

from modules.storage import init_db
from modules.storage.migracoes import MIGRACOES, SCHEMA_V1, VERSAO_ATUAL, ErroVersaoBanco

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


def _schema(caminho: Path) -> dict[str, object]:
    """Colunas (nome, tipo, não nulo, padrão, chave) de cada tabela e os índices."""
    with closing(sqlite3.connect(caminho)) as conn:
        tabelas = [
            linha[0]
            for linha in conn.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table' "
                "AND name NOT LIKE 'sqlite_%' ORDER BY name"
            )
        ]
        schema: dict[str, object] = {
            tabela: [tuple(c[1:]) for c in conn.execute(f"PRAGMA table_info({tabela})")]
            for tabela in tabelas
        }
        schema["indices"] = sorted(
            linha[0]
            for linha in conn.execute(
                "SELECT name FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL"
            )
        )
    return schema


def _criar_banco_antigo(caminho: Path) -> None:
    """Banco sem versão no schema congelado da versão 1, com linhas nas tabelas."""
    with closing(sqlite3.connect(caminho)) as conn:
        conn.executescript(SCHEMA_V1)
        conn.executescript(
            """
            INSERT INTO notas_fiscais (chave_acesso, url_origem, estabelecimento,
                data_emissao, valor_total) VALUES ('1', 'u', 'Mercado', '2026-12-01', 10.0);
            INSERT INTO itens_nota (nota_id, descricao_original, nome_padronizado, quantidade,
                unidade, valor_unitario, valor_total, eh_alimento, categoria_financeira,
                classificacao_nutricional)
                VALUES (1, 'ARROZ 5KG', 'Arroz', 1, 'UN', 10.0, 10.0, 1, 'Mercearia',
                'Alimento in natura ou minimamente processado');
            INSERT INTO cache_classificacao (descricao_normalizada, nome_padronizado,
                eh_alimento, categoria_financeira, classificacao_nutricional)
                VALUES ('arroz 5kg', 'Arroz', 1, 'Mercearia',
                'Alimento in natura ou minimamente processado');
            """
        )
    assert _versao(caminho) == 0


def test_banco_sem_versao_e_migrado_sem_perder_dados(tmp_path: Path):
    caminho = tmp_path / "antigo.db"
    _criar_banco_antigo(caminho)

    init_db(str(caminho))
    init_db(str(caminho))  # rodar de novo não muda nada

    assert _versao(caminho) == VERSAO_ATUAL
    assert TABELAS <= _tabelas(caminho)
    with closing(sqlite3.connect(caminho)) as conn:
        assert conn.execute("SELECT estabelecimento FROM notas_fiscais").fetchall() == [
            ("Mercado",)
        ]
        assert conn.execute(
            "SELECT descricao_original, origem_classificacao, classificacao_do_cache, "
            "certeza_categoria FROM itens_nota"
        ).fetchall() == [("ARROZ 5KG", None, 0, None)]
        assert conn.execute(
            "SELECT nome_padronizado, origem, versao, certeza_categoria, certeza_nova "
            "FROM cache_classificacao"
        ).fetchall() == [("Arroz", "regras", None, None, None)]


def test_banco_migrado_tem_o_mesmo_schema_de_um_banco_novo(tmp_path: Path):
    novo, antigo = tmp_path / "novo.db", tmp_path / "antigo.db"
    init_db(str(novo))
    _criar_banco_antigo(antigo)
    init_db(str(antigo))
    assert _schema(antigo) == _schema(novo)


def test_migracao_de_banco_antigo_com_varias_threads(tmp_path: Path):
    caminho = tmp_path / "antigo.db"
    _criar_banco_antigo(caminho)
    erros: list[BaseException] = []
    largada = threading.Barrier(8)

    def abrir() -> None:
        try:
            largada.wait()
            init_db(str(caminho))
        except BaseException as erro:
            erros.append(erro)

    threads = [threading.Thread(target=abrir) for _ in range(8)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert erros == []
    assert _versao(caminho) == VERSAO_ATUAL
    with closing(sqlite3.connect(caminho)) as conn:
        assert conn.execute("SELECT COUNT(*) FROM notas_fiscais").fetchone()[0] == 1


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
