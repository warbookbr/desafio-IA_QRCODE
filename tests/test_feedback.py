"""Testes do feedback em texto (nota e período), com e sem IA externa (REQ-05)."""

import json
from types import SimpleNamespace

import pytest
from google import genai

from modules.ai_categorizer import feedback
from modules.ai_categorizer.feedback import (
    feedback_nota,
    feedback_periodo,
    formatar_pct,
    formatar_reais,
    texto_periodo_pelo_codigo,
)
from modules.indicadores import PerfilCasa, calcular_indicadores_periodo
from tests.test_indicadores import ANTERIORES, DEZEMBRO, HOJE, ITENS_DEZEMBRO

RENDA = 7654.32


@pytest.fixture(autouse=True)
def sem_chave(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)


def _indicadores(perfil=None, linhas=None, itens=None):
    return calcular_indicadores_periodo(
        "2026-12",
        DEZEMBRO + ANTERIORES if linhas is None else linhas,
        ITENS_DEZEMBRO if itens is None else itens,
        perfil,
        HOJE,
    )


class GeminiFalso:
    """Troca o cliente do Gemini e guarda os prompts recebidos."""

    def __init__(self, monkeypatch: pytest.MonkeyPatch, resposta=None, erro=None):
        self.prompts: list[str] = []
        self.resposta = resposta
        self.erro = erro
        monkeypatch.setenv("GEMINI_API_KEY", "chave-de-teste")
        monkeypatch.setattr(genai, "Client", self._cliente)

    def _cliente(self, *args, **kwargs):
        def gerar(model, contents, config):
            self.prompts.append(contents)
            if self.erro:
                raise self.erro
            return SimpleNamespace(text=self.resposta)

        return SimpleNamespace(models=SimpleNamespace(generate_content=gerar))


def test_formatacao_brasileira():
    assert formatar_reais(1234.5) == "R$ 1.234,50"
    assert formatar_pct(17.5) == "17,5%"
    assert formatar_pct(20.0) == "20%"


def test_texto_do_periodo_pelo_codigo():
    perfil = PerfilCasa(adultos=2, criancas=2, meta_mensal=1000, renda_mensal=8000)
    texto = texto_periodo_pelo_codigo(_indicadores(perfil))
    assert "Em dezembro de 2026, os itens das notas somaram R$ 400,00." in texto
    assert "O mês ainda está em andamento." in texto
    assert "O maior gasto foi em Carnes e Proteínas (25% do valor dos itens)." in texto
    assert "essenciais somaram 57,5% e os dispensáveis" in texto
    assert "O gasto está 60% acima da média dos 2 meses anteriores (R$ 250,00)." in texto
    assert "A maior alta foi em Bebidas (mais R$ 60,00)." in texto
    assert "Por pessoa, foram R$ 133,33 (crianças contam como meia pessoa)." in texto
    assert "Já foi usado 40% da meta do mês" in texto
    assert "fecharia em R$ 1.240,00 (124% da meta)" in texto
    assert "As compras de mercado foram 5% da renda da casa." in texto
    assert "cerca de 9,5% do orçamento com alimentação em casa" in texto
    assert "40% do valor foi para ultraprocessados: faixa de atenção" in texto
    assert "10 pontos acima da média dos meses anteriores (30%)" in texto
    assert "Biscoito, Refrigerante" in texto
    assert "R$ 20,00 (6,2%) ficou sem classificação" in texto
    assert "não em calorias" in texto
    # A renda em reais não aparece nem no texto do código.
    assert "8.000" not in texto


def test_texto_sem_perfil_e_sem_meses_anteriores():
    texto = texto_periodo_pelo_codigo(_indicadores(linhas=DEZEMBRO))
    assert "média" not in texto
    assert "Por pessoa" not in texto
    assert "meta" not in texto
    assert "renda" not in texto


def test_texto_com_banco_vazio_e_so_nao_identificado():
    vazio = feedback_periodo(_indicadores(linhas=[], itens=[]))
    assert vazio.texto == "Ainda não há notas em dezembro de 2026."
    assert vazio.origem.value == "codigo"

    so_nao_id = [ln for ln in DEZEMBRO if ln.categoria_financeira.value == "Não identificado"]
    texto = texto_periodo_pelo_codigo(_indicadores(linhas=so_nao_id, itens=[]))
    assert "ultraprocessados" not in texto
    assert "R$ 20,00 (100%) ficou sem classificação" in texto


def test_sem_chave_o_texto_e_do_codigo():
    resultado = feedback_periodo(_indicadores())
    assert resultado.origem.value == "codigo"
    assert resultado.texto == texto_periodo_pelo_codigo(_indicadores())


def test_renda_em_reais_nunca_vai_no_prompt(monkeypatch):
    gemini = GeminiFalso(monkeypatch, erro=RuntimeError("sem rede"))
    perfil = PerfilCasa(renda_mensal=RENDA, pessoas=3, meta_mensal=900)

    feedback_periodo(_indicadores(perfil))

    assert len(gemini.prompts) == 1
    prompt = gemini.prompts[0]
    # O percentual da renda vai; o valor em reais, em nenhum formato, não.
    assert "parte_renda" in prompt
    for formato in ("7654", "7.654", "7,654", "7 654"):
        assert formato not in prompt
    assert "renda_mensal" not in prompt


def test_com_chave_o_gemini_reescreve(monkeypatch):
    base = texto_periodo_pelo_codigo(_indicadores())
    reescrito = "Em dezembro de 2026 você gastou R$ 400,00, 60% acima da média."
    GeminiFalso(monkeypatch, resposta=json.dumps({"texto": reescrito}))
    assert "R$ 400,00" in base and "60%" in base

    resultado = feedback_periodo(_indicadores())
    assert resultado.origem.value == "ia_externa"
    assert resultado.texto == reescrito


@pytest.mark.parametrize(
    "resposta",
    [
        json.dumps({"texto": "Você gastou R$ 999,00 em dezembro."}),  # número inventado
        "texto livre, sem JSON",
        json.dumps({"outro": "campo"}),
        json.dumps({"texto": ""}),
    ],
    ids=["numero-inventado", "sem-json", "sem-campo", "vazio"],
)
def test_resposta_invalida_da_ia_volta_para_o_texto_do_codigo(monkeypatch, resposta):
    GeminiFalso(monkeypatch, resposta=resposta)
    resultado = feedback_periodo(_indicadores())
    assert resultado.origem.value == "codigo"


def test_falha_da_ia_volta_para_o_texto_do_codigo(monkeypatch):
    GeminiFalso(monkeypatch, erro=TimeoutError())
    resultado = feedback_nota("MERCADO X", 50.0, [_item_nota()])
    assert resultado.origem.value == "codigo"
    assert resultado.texto.startswith("Compra de R$ 50,00 em MERCADO X.")


def _item_nota():
    return {
        "nome_padronizado": "Banana Prata",
        "valor_total": 50.0,
        "eh_alimento": True,
        "categoria_financeira": "Hortifruti",
        "classificacao_nutricional": "In natura / Minimamente processado",
    }


def test_feedback_da_nota_destaca_o_item_de_maior_valor():
    texto = feedback_nota("MERCADO X", 50.0, [_item_nota()]).texto
    assert "Item de maior valor: Banana Prata (R$ 50,00)." in texto
    assert "0% do valor foi para ultraprocessados: faixa boa" in texto
    assert "Frutas, verduras e legumes in natura foram 100%" in texto


def test_prompt_esta_em_prompts_py():
    # O feedback usa o prompt de prompts.py, nunca um texto próprio.
    assert feedback.montar_prompt_reescrita.__module__ == "modules.ai_categorizer.prompts"
