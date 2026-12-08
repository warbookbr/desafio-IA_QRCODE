"""Testes do módulo ai_categorizer (REQ-03 e REQ-05)."""

from pathlib import Path

import pytest

from modules.ai_categorizer import categorizar_itens, gerar_diagnostico_nota
from modules.storage import buscar_cache_item, init_db, salvar_cache_item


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


def test_item_desconhecido_vira_nao_identificado_e_nao_vai_para_cache(temp_db: Path):
    # Itens reais das fixtures que o plano B não reconhece: antes viravam "in natura".
    descricoes = [
        "Refri Sprite Limao Original 2 L",
        "Pizza Sadia Calabresa 460 G",
        "Goma Dori 150 G",
    ]
    itens = [
        {
            "descricao_original": d,
            "quantidade": 1.0,
            "unidade": "UN",
            "valor_unitario": 10.0,
            "valor_total": 10.0,
        }
        for d in descricoes
    ]

    resultado = categorizar_itens(itens)

    for item in resultado:
        assert item["categoria_financeira"] == "Não identificado"
        assert item["classificacao_nutricional"] == "Não identificado"
    for d in descricoes:
        assert buscar_cache_item(d) is None


def test_diagnostico_informa_valor_sem_classificacao(temp_db: Path):
    itens = [
        {
            "valor_total": 30.0,
            "eh_alimento": True,
            "categoria_financeira": "Não identificado",
            "classificacao_nutricional": "Não identificado",
        },
        {
            "valor_total": 10.0,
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
    texto = gerar_diagnostico_nota("MERCADO EXEMPLO", 50.0, itens)
    # A maior categoria é a maior entre as identificadas, não "Não identificado".
    assert (
        "concentração financeira em Bebidas" in texto
        or "concentração financeira em Hortifruti" in texto
    )
    # O percentual de ultraprocessados ignora o que não foi identificado: 10 de 20.
    assert "50.0% do valor foi destinado a ultraprocessados" in texto
    assert "60.0% do valor ficou sem classificação" in texto


def _item(descricao: str) -> dict:
    return {
        "descricao_original": descricao,
        "quantidade": 1.0,
        "unidade": "UN",
        "valor_unitario": 10.0,
        "valor_total": 10.0,
    }


def _gravar_cache(descricao: str, categoria: str, nova: str, origem: str, versao) -> None:
    salvar_cache_item(
        descricao,
        {
            "nome_padronizado": "Gravado No Cache",
            "eh_alimento": True,
            "categoria_financeira": categoria,
            "classificacao_nutricional": nova,
            "origem": origem,
            "versao": versao,
        },
    )


def test_cache_de_versao_desconhecida_e_refeito(temp_db: Path):
    # Entrada de banco antigo (origem regras, sem versão) com classificação errada.
    _gravar_cache("BANANA PRATA KG", "Bebidas", "Alimento ultraprocessado", "regras", None)

    resultado = categorizar_itens([_item("BANANA PRATA KG")])

    assert resultado[0]["categoria_financeira"] == "Hortifruti"
    cached = buscar_cache_item("BANANA PRATA KG")
    assert cached["categoria_financeira"] == "Hortifruti"
    assert cached["versao"] is not None


def test_cache_de_origem_mais_forte_e_reaproveitado(temp_db: Path):
    _gravar_cache("ITEM QUALQUER 1L", "Bebidas", "Alimento processado", "agente", "manual")

    resultado = categorizar_itens([_item("ITEM QUALQUER 1L")])

    assert resultado[0]["categoria_financeira"] == "Bebidas"
    assert resultado[0]["nome_padronizado"] == "Gravado No Cache"
