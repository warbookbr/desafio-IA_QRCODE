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
        },
    )
    cached = buscar_cache_item("refrigerante cola 2l")
    assert cached is not None
    assert cached["eh_alimento"] is True
    assert cached["classificacao_nutricional"] == "Alimento ultraprocessado"
