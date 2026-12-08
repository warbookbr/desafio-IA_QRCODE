"""Testes do módulo storage (REQ-04 e cache de IA)."""

import sqlite3
from pathlib import Path

import pytest

from modules.storage import (
    buscar_cache_item,
    buscar_nota_por_chave,
    init_db,
    obter_analytics,
    salvar_cache_item,
    salvar_nota_completa,
)


@pytest.fixture
def temp_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    db_file = tmp_path / "test_nfce.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    init_db(db_file)
    return db_file


def test_salvar_e_deduplicar_nota(temp_db: Path):
    nota = {
        "chave_acesso": "43261212345678000199650010000012341000012345",
        "url_origem": "https://nfce.sefaz.rs.gov.br/teste",
        "estabelecimento": "MERCADO TESTE",
        "cnpj": "12.345.678/0001-99",
        "data_emissao": "2026-12-05T14:32:10",
        "valor_total": 37.90,
    }
    itens = [
        {
            "descricao_original": "ARROZ TIPO 1 5KG",
            "nome_padronizado": "Arroz Tipo 1 5kg",
            "quantidade": 1.0,
            "unidade": "PC",
            "valor_unitario": 28.90,
            "valor_total": 28.90,
            "eh_alimento": True,
            "categoria_financeira": "Alimentação Básica",
            "classificacao_nutricional": "In natura / Minimamente processado",
        },
        {
            "descricao_original": "BANANA PRATA KG",
            "nome_padronizado": "Banana Prata",
            "quantidade": 1.5,
            "unidade": "KG",
            "valor_unitario": 6.00,
            "valor_total": 9.00,
            "eh_alimento": True,
            "categoria_financeira": "Hortifruti",
            "classificacao_nutricional": "In natura / Minimamente processado",
        },
    ]

    salvar_nota_completa(nota, itens, "Compra equilibrada.")
    encontrada = buscar_nota_por_chave(nota["chave_acesso"])
    assert encontrada is not None
    assert encontrada["estabelecimento"] == "MERCADO TESTE"
    assert len(encontrada["itens"]) == 2

    with pytest.raises(sqlite3.IntegrityError):
        salvar_nota_completa(nota, itens, "Duplicada")

    analytics = obter_analytics()
    assert analytics["total_notas"] == 1
    assert analytics["gasto_total"] == 37.90


def test_cache_item(temp_db: Path):
    salvar_cache_item(
        "REFRIGERANTE COLA 2L",
        {
            "nome_padronizado": "Refrigerante Cola 2L",
            "eh_alimento": True,
            "categoria_financeira": "Bebidas",
            "classificacao_nutricional": "Alimento ultraprocessado",
            "origem": "modelo_proprio",
            "versao": "teste-1",
        },
    )
    cached = buscar_cache_item("refrigerante cola 2l")
    assert cached is not None
    assert cached["eh_alimento"] is True
    assert cached["classificacao_nutricional"] == "Alimento ultraprocessado"
    assert cached["origem"] == "modelo_proprio"
    assert cached["versao"] == "teste-1"


def _criar_banco_antigo(caminho: Path) -> None:
    """Banco no formato anterior ao plano 004: cache sem origem nem versão."""
    conn = sqlite3.connect(caminho)
    conn.executescript(
        """
        CREATE TABLE cache_classificacao (
            descricao_normalizada TEXT PRIMARY KEY,
            nome_padronizado TEXT NOT NULL,
            eh_alimento INTEGER NOT NULL,
            categoria_financeira TEXT NOT NULL,
            classificacao_nutricional TEXT NOT NULL,
            atualizado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO cache_classificacao VALUES (
            'BANANA PRATA KG', 'Banana Prata Kg', 1, 'Hortifruti',
            'In natura / Minimamente processado', '2026-12-01 10:00:00'
        );
        """
    )
    conn.commit()
    conn.close()


def test_migracao_do_cache_antigo_preserva_dados(tmp_path: Path, monkeypatch):
    banco = tmp_path / "antigo.db"
    monkeypatch.setenv("DATABASE_PATH", str(banco))
    _criar_banco_antigo(banco)

    init_db(banco)
    init_db(banco)  # rodar de novo não pode falhar nem duplicar colunas

    cached = buscar_cache_item("BANANA PRATA KG")
    assert cached is not None
    assert cached["categoria_financeira"] == "Hortifruti"
    # Entradas antigas contam como plano B por regras, de versão desconhecida.
    assert cached["origem"] == "regras"
    assert cached["versao"] is None


def test_schema_e_criado_uma_vez_por_processo(temp_db: Path, monkeypatch):
    from modules.storage import database

    chamadas: list[str] = []
    original = database.init_db

    def contar(db_path=None):
        chamadas.append(str(db_path))
        return original(db_path)

    monkeypatch.setattr(database, "init_db", contar)
    for _ in range(3):
        buscar_cache_item("QUALQUER ITEM")
    assert chamadas == []

    # Se o arquivo some (por exemplo, apagado), o schema é recriado na próxima conexão.
    temp_db.unlink()
    buscar_cache_item("QUALQUER ITEM")
    assert len(chamadas) == 1
    assert temp_db.is_file()
