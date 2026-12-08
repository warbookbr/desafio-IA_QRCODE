"""Testes do módulo ai_categorizer (REQ-03 e REQ-05)."""

from pathlib import Path

import pytest

from modules.ai_categorizer import categorizar_itens, gerar_diagnostico_nota
from modules.storage import buscar_cache_item, init_db


@pytest.fixture
def temp_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    db_file = tmp_path / "test_ai.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    init_db(db_file)
    return db_file


def test_categorizar_itens_fallback_e_cache(temp_db: Path):
    itens = [
        {
            "descricao_original": "BANANA PRATA KG",
            "quantidade": 1.5,
            "unidade": "KG",
            "valor_unitario": 6.0,
            "valor_total": 9.0,
        },
        {
            "descricao_original": "REFRIGERANTE COLA 2L",
            "quantidade": 2.0,
            "unidade": "UN",
            "valor_unitario": 9.5,
            "valor_total": 19.0,
        },
        {
            "descricao_original": "DETERGENTE LIQUIDO 500ML",
            "quantidade": 2.0,
            "unidade": "UN",
            "valor_unitario": 2.5,
            "valor_total": 5.0,
        },
    ]

    resultado = categorizar_itens(itens)
    assert len(resultado) == 3
    assert resultado[0]["categoria_financeira"] == "Hortifruti"
    assert resultado[0]["classificacao_nutricional"] == "In natura / Minimamente processado"
    assert resultado[1]["classificacao_nutricional"] == "Alimento ultraprocessado"
    assert resultado[2]["eh_alimento"] is False
    assert resultado[2]["classificacao_nutricional"] == "Não aplicável (Não alimento)"

    cached = buscar_cache_item("BANANA PRATA KG")
    assert cached is not None
    assert cached["categoria_financeira"] == "Hortifruti"


def test_gerar_diagnostico_nota(temp_db: Path):
    itens = [
        {
            "valor_total": 20.0,
            "eh_alimento": True,
            "categoria_financeira": "Bebidas",
            "classificacao_nutricional": "Alimento ultraprocessado",
        },
        {
            "valor_total": 10.0,
            "eh_alimento": True,
            "categoria_financeira": "Hortifruti",
            "classificacao_nutricional": "In natura / Minimamente processado",
        },
    ]
    texto = gerar_diagnostico_nota("MERCADO EXEMPLO", 30.0, itens)
    assert "MERCADO EXEMPLO" in texto
    assert "R$ 30.00" in texto
    assert "ultraprocessados" in texto.lower()
