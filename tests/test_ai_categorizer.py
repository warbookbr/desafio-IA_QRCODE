"""Testes do módulo ai_categorizer (REQ-03 e REQ-05)."""

import json
import shutil
from pathlib import Path

import pytest

from modules.ai_categorizer import categorizar_itens, gerar_diagnostico_nota
from modules.storage import buscar_cache_item, init_db, salvar_cache_item


@pytest.fixture
def temp_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    db_file = tmp_path / "test_ai.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("IA_API_KEY", raising=False)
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
    texto = gerar_diagnostico_nota(itens)
    # Uma frase que interpreta, sem repetir o mercado, o total nem o percentual.
    assert texto == "A parte de ultraprocessados ficou alta, puxada por Bebidas."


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
    texto = gerar_diagnostico_nota(itens)
    # O percentual de ultraprocessados ignora o que não foi identificado: 10 de 20 (alta),
    # e a frase avisa que o item sem identificação ficou fora da conta.
    assert texto == (
        "A parte de ultraprocessados ficou alta, puxada por Bebidas. "
        "Um item ficou sem identificação e está fora dessa conta."
    )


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


# --- Modelo próprio no fluxo de classificação -------------------------------------


def _usar_modelo(monkeypatch, pasta_origem: Path, destino: Path, limite: float | None = None):
    """Aponta o app para uma cópia do modelo pequeno, opcionalmente com outro limite."""
    destino.mkdir()
    shutil.copy(pasta_origem / "modelo_itens.npz", destino / "modelo_itens.npz")
    metadados = json.loads((pasta_origem / "modelo_itens.json").read_text("utf-8"))
    if limite is not None:
        metadados["limite_certeza"] = limite
    (destino / "modelo_itens.json").write_text(json.dumps(metadados), encoding="utf-8")
    monkeypatch.setenv("MODELO_PROPRIO_PASTA", str(destino))


def test_modelo_proprio_classifica_e_grava_origem_e_versao(
    temp_db: Path, pasta_modelo_pequeno: Path, tmp_path: Path, monkeypatch
):
    _usar_modelo(monkeypatch, pasta_modelo_pequeno, tmp_path / "modelo", limite=0.0)

    resultado = categorizar_itens(
        [_item("DETERGENTE LIQUIDO YPE 500ML 123456"), _item("BANANA PRATA KG")]
    )

    assert resultado[0]["categoria_financeira"] == "Limpeza e Higiene"
    assert resultado[0]["eh_alimento"] is False
    assert resultado[0]["nome_padronizado"] == "Detergente Liquido Ype 500Ml"
    assert resultado[1]["categoria_financeira"] == "Hortifruti"
    cached = buscar_cache_item("BANANA PRATA KG")
    assert cached["origem"] == "modelo_proprio"
    assert cached["versao"] == "teste-pequeno"


def test_cache_das_regras_e_refeito_pelo_modelo(
    temp_db: Path, pasta_modelo_pequeno: Path, tmp_path: Path, monkeypatch
):
    from modules.ai_categorizer.regras import VERSAO_REGRAS

    _gravar_cache("BANANA PRATA KG", "Bebidas", "Alimento processado", "regras", VERSAO_REGRAS)
    _usar_modelo(monkeypatch, pasta_modelo_pequeno, tmp_path / "modelo", limite=0.0)

    resultado = categorizar_itens([_item("BANANA PRATA KG")])

    assert resultado[0]["categoria_financeira"] == "Hortifruti"
    assert buscar_cache_item("BANANA PRATA KG")["origem"] == "modelo_proprio"


def test_cache_da_mesma_versao_do_modelo_nao_chama_o_modelo(
    temp_db: Path, pasta_modelo_pequeno: Path, tmp_path: Path, monkeypatch
):
    from modules.ai_categorizer.modelo_proprio import ModeloItens

    _usar_modelo(monkeypatch, pasta_modelo_pequeno, tmp_path / "modelo")
    salvar_cache_item(
        "BANANA PRATA KG",
        {
            "nome_padronizado": "Do Cache",
            "eh_alimento": True,
            "categoria_financeira": "Hortifruti",
            "classificacao_nutricional": "In natura / Minimamente processado",
            "origem": "modelo_proprio",
            "versao": "teste-pequeno",
        },
    )

    def nao_chamar(*args, **kwargs):
        raise AssertionError("item em cache não deveria ir para o modelo")

    monkeypatch.setattr(ModeloItens, "prever", nao_chamar)
    resultado = categorizar_itens([_item("BANANA PRATA KG")])
    assert resultado[0]["nome_padronizado"] == "Do Cache"


def test_baixa_certeza_vira_nao_identificado_sem_usar_as_regras(
    temp_db: Path, pasta_modelo_pequeno: Path, tmp_path: Path, monkeypatch
):
    # Limite impossível: toda previsão fica abaixo dele.
    _usar_modelo(monkeypatch, pasta_modelo_pequeno, tmp_path / "modelo", limite=1.01)

    # As regras reconheceriam "BANANA", mas quem decide é o modelo.
    resultado = categorizar_itens([_item("BANANA PRATA KG")])

    assert resultado[0]["categoria_financeira"] == "Não identificado"
    assert resultado[0]["classificacao_nutricional"] == "Não identificado"
    assert buscar_cache_item("BANANA PRATA KG") is None


def test_modelo_com_defeito_cai_no_plano_b(
    temp_db: Path, pasta_modelo_pequeno: Path, tmp_path: Path, monkeypatch, caplog
):
    import logging

    from modules.ai_categorizer.modelo_proprio import ModeloItens
    from modules.logs import LOGGER_APP

    _usar_modelo(monkeypatch, pasta_modelo_pequeno, tmp_path / "modelo")

    def quebrar(*args, **kwargs):
        raise ValueError("pesos corrompidos")

    monkeypatch.setattr(ModeloItens, "prever", quebrar)
    with caplog.at_level(logging.WARNING, logger=LOGGER_APP):
        resultado = categorizar_itens([_item("BANANA PRATA KG")])

    assert resultado[0]["categoria_financeira"] == "Hortifruti"
    avisos = [r.getMessage() for r in caplog.records if r.levelno == logging.WARNING]
    assert any("Modelo próprio falhou (ValueError)" in aviso for aviso in avisos)
    assert not any("pesos corrompidos" in aviso or "BANANA" in aviso for aviso in avisos)
    assert buscar_cache_item("BANANA PRATA KG")["origem"] == "regras"


def test_com_ia_externa_configurada_os_itens_nao_vao_para_ela(temp_db: Path, monkeypatch):
    from modules.ai_categorizer import feedback

    monkeypatch.setenv("IA_BASE_URL", "https://ia.exemplo.test/v1")
    monkeypatch.setenv("IA_API_KEY", "chave-de-teste")
    monkeypatch.setenv("IA_MODELO", "modelo-de-teste")

    def nao_chamar(*args, **kwargs):
        raise AssertionError("a IA externa não classifica itens")

    monkeypatch.setattr(feedback, "_abrir_cliente", nao_chamar)
    monkeypatch.setattr(feedback, "reescrever_com_ia", nao_chamar)
    resultado = categorizar_itens([_item("BANANA PRATA KG")])
    assert resultado[0]["categoria_financeira"] == "Hortifruti"


@pytest.mark.parametrize(
    "origem_cache, versao_cache, origem_atual, versao_atual, serve",
    [
        ("regras", None, "regras", "r2", False),  # banco antigo: versão desconhecida
        ("regras", "r1", "regras", "r2", False),  # regras mudaram
        ("regras", "r2", "regras", "r2", True),
        ("regras", "r2", "modelo_proprio", "m1", False),  # modelo vence as regras
        ("modelo_proprio", "m1", "modelo_proprio", "m2", False),  # modelo novo refaz
        ("modelo_proprio", "m2", "modelo_proprio", "m2", True),
        ("modelo_proprio", "m1", "regras", "r2", True),  # sem modelo, não piora o cache
        ("ia_externa", "x", "modelo_proprio", "m2", True),
        ("agente", None, "modelo_proprio", "m2", True),
    ],
)
def test_regra_de_reaproveitamento_do_cache(
    origem_cache, versao_cache, origem_atual, versao_atual, serve
):
    from modules.ai_categorizer.classifier import cache_serve
    from modules.ai_categorizer.schemas import ClassificacaoEmCache, OrigemClassificacao

    cache = ClassificacaoEmCache(
        nome_padronizado="X",
        eh_alimento=True,
        categoria_financeira="Bebidas",
        classificacao_nutricional="Alimento processado",
        origem=origem_cache,
        versao=versao_cache,
    )
    assert cache_serve(cache, OrigemClassificacao(origem_atual), versao_atual) is serve


def test_procedencia_do_modelo_e_do_cache_com_certeza(
    temp_db: Path, pasta_modelo_pequeno: Path, tmp_path: Path, monkeypatch
):
    _usar_modelo(monkeypatch, pasta_modelo_pequeno, tmp_path / "modelo", limite=0.0)

    primeira = categorizar_itens([_item("BANANA PRATA KG")])[0]
    assert primeira["origem_classificacao"] == "modelo_proprio"
    assert primeira["classificacao_do_cache"] is False
    assert 0.0 < primeira["certeza_categoria"] <= 1.0
    assert 0.0 < primeira["certeza_nova"] <= 1.0

    # Na segunda vez vem do cache, com a mesma origem e a mesma certeza.
    segunda = categorizar_itens([_item("BANANA PRATA KG")])[0]
    assert segunda["origem_classificacao"] == "modelo_proprio"
    assert segunda["classificacao_do_cache"] is True
    assert segunda["certeza_categoria"] == primeira["certeza_categoria"]


def test_procedencia_abaixo_do_limite_guarda_a_certeza_baixa(
    temp_db: Path, pasta_modelo_pequeno: Path, tmp_path: Path, monkeypatch
):
    _usar_modelo(monkeypatch, pasta_modelo_pequeno, tmp_path / "modelo", limite=1.01)
    item = categorizar_itens([_item("BANANA PRATA KG")])[0]
    # "Não identificado": o modelo não teve certeza suficiente, e a tela mostra quanto.
    assert item["categoria_financeira"] == "Não identificado"
    assert item["origem_classificacao"] == "modelo_proprio"
    assert item["certeza_categoria"] < 1.01


def test_procedencia_das_regras_sem_certeza(temp_db: Path, monkeypatch):
    from modules.ai_categorizer import classifier

    monkeypatch.setattr(classifier, "carregar_modelo", lambda: None)
    item = categorizar_itens([_item("BANANA PRATA KG")])[0]
    assert item["origem_classificacao"] == "regras"
    assert item["classificacao_do_cache"] is False
    assert item["certeza_categoria"] is None and item["certeza_nova"] is None
