"""Testes do feedback em texto (nota e período), com e sem IA externa (REQ-05)."""

import json
from datetime import date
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
from tests.test_indicadores import ANTERIORES, ATE_DIA_10, DEZEMBRO, HOJE, ITENS_DEZEMBRO, ate

RENDA = 7654.32


@pytest.fixture(autouse=True)
def sem_chave(monkeypatch: pytest.MonkeyPatch, tmp_path):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    # O cache dos textos reescritos fica num banco temporário.
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "feedback.db"))


def _indicadores(perfil=None, linhas=None, itens=None, hoje=HOJE, ate_o_dia=None):
    return calcular_indicadores_periodo(
        "2026-12",
        DEZEMBRO + ANTERIORES if linhas is None else linhas,
        ITENS_DEZEMBRO if itens is None else itens,
        perfil,
        hoje,
        ATE_DIA_10 if ate_o_dia is None else ate_o_dia,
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


TEXTO_ANDAMENTO = (
    "Em dezembro de 2026, até o dia 10, as compras somam R$ 400,00; nos 2 meses anteriores, "
    "até o dia 10, a média foi R$ 170,00. "
    "Nos alimentos identificados, 40% do valor foi para ultraprocessados (faixa de atenção), "
    "e o que mais pesou foi Biscoito. "
    "Você já usou 40% da meta do mês (124% se o ritmo continuar), e as compras foram 5% da "
    "renda da casa."
)


def _frases(texto: str) -> int:
    return texto.count(". ") + 1


def test_texto_do_periodo_pelo_codigo():
    perfil = PerfilCasa(adultos=2, criancas=2, meta_mensal=1000, renda_mensal=8000)
    texto = texto_periodo_pelo_codigo(_indicadores(perfil))
    assert texto == TEXTO_ANDAMENTO
    # Curto (até 4 frases), sem travessões e sem repetir os avisos de `limites`.
    assert _frases(texto) <= feedback.MAXIMO_FRASES_PERIODO
    assert "—" not in texto and "–" not in texto
    assert "calorias" not in texto and "saúde" not in texto
    # A renda em reais não aparece nem no texto do código.
    assert "8.000" not in texto


def test_texto_de_mes_fechado_compara_o_gasto_real():
    ind = _indicadores(PerfilCasa(meta_mensal=1000), hoje=date(2027, 1, 5))
    assert texto_periodo_pelo_codigo(ind) == (
        "Em dezembro de 2026, as compras somaram R$ 400,00, 60% acima da média dos 2 meses "
        "anteriores (R$ 250,00). Nos alimentos identificados, 40% do valor foi para "
        "ultraprocessados (faixa de atenção), e o que mais pesou foi Biscoito. "
        "O mês usou 40% da meta."
    )


def test_texto_do_mes_em_andamento_so_descreve():
    # Rancho grande no começo, aqui e nos meses anteriores: até o dia 3, comparação justa.
    ate_dia_3 = [
        ate("2026-12", "Carnes e Proteínas", 400.0),
        ate("2026-11", "Carnes e Proteínas", 380.0),
        ate("2026-09", "Carnes e Proteínas", 360.0),
    ]
    perfil = PerfilCasa(meta_mensal=1000, renda_mensal=8000)
    ind = _indicadores(perfil, hoje=date(2026, 12, 3), ate_o_dia=ate_dia_3)
    texto = texto_periodo_pelo_codigo(ind)
    assert texto.startswith(
        "Em dezembro de 2026, até o dia 3, as compras somam R$ 400,00; nos 2 meses "
        "anteriores, até o dia 3, a média foi R$ 370,00."
    )
    # Sem veredito: nada de acima, abaixo, percentual de variação, altas ou projeção.
    frase_do_gasto = texto.split(". ")[0]
    for palavra in ("acima", "abaixo", "igual", "%", "alta", "ritmo", "fecharia"):
        assert palavra not in frase_do_gasto
    # A meta não muda: com poucos dias, sem a projeção (estimativa) no texto.
    assert "Você já usou 40% da meta do mês, e as compras foram 5% da renda da casa." in texto


def test_texto_do_mes_em_andamento_com_um_mes_anterior():
    linhas = DEZEMBRO + [ln for ln in ANTERIORES if ln.mes == "2026-11"]
    texto = texto_periodo_pelo_codigo(_indicadores(linhas=linhas))
    assert texto.startswith(
        "Em dezembro de 2026, até o dia 10, as compras somam R$ 400,00; no mês anterior, "
        "até o dia 10, foram R$ 130,00."
    )


def test_texto_so_com_a_renda_cita_a_referencia_do_ibge():
    texto = texto_periodo_pelo_codigo(_indicadores(PerfilCasa(renda_mensal=8000)))
    assert texto.endswith("As compras foram 5% da renda da casa (referência do IBGE: 9,5%).")


def test_texto_sem_perfil_e_sem_meses_anteriores():
    texto = texto_periodo_pelo_codigo(_indicadores(linhas=DEZEMBRO))
    assert "média" not in texto
    assert "meta" not in texto
    assert "renda" not in texto
    assert _frases(texto) == 2


def test_texto_com_banco_vazio_e_so_nao_identificado():
    vazio = feedback_periodo(_indicadores(linhas=[], itens=[]), usar_ia=True)
    assert vazio.texto == "Ainda não há notas em dezembro de 2026."
    assert vazio.origem.value == "codigo"

    so_nao_id = [ln for ln in DEZEMBRO if ln.categoria_financeira.value == "Não identificado"]
    texto = texto_periodo_pelo_codigo(_indicadores(linhas=so_nao_id, itens=[]))
    assert texto == "Em dezembro de 2026, as compras somam R$ 20,00 até agora."


def test_sem_chave_o_texto_e_do_codigo():
    resultado = feedback_periodo(_indicadores(), usar_ia=True)
    assert resultado.origem.value == "codigo"
    assert resultado.texto == texto_periodo_pelo_codigo(_indicadores())


def test_renda_em_reais_nunca_vai_no_prompt(monkeypatch):
    gemini = GeminiFalso(monkeypatch, erro=RuntimeError("sem rede"))
    perfil = PerfilCasa(renda_mensal=RENDA, pessoas=3, meta_mensal=900)

    feedback_periodo(_indicadores(perfil), usar_ia=True)

    assert len(gemini.prompts) == 1
    prompt = gemini.prompts[0]
    # O percentual da renda vai; o valor em reais, em nenhum formato, não.
    assert "parte_renda" in prompt
    for formato in ("7654", "7.654", "7,654", "7 654"):
        assert formato not in prompt
    assert "renda_mensal" not in prompt


REESCRITO = "Até o dia 10 de dezembro de 2026 você gastou R$ 400,00; a média foi R$ 170,00."


def test_com_chave_o_gemini_reescreve(monkeypatch):
    base = texto_periodo_pelo_codigo(_indicadores())
    GeminiFalso(monkeypatch, resposta=json.dumps({"texto": REESCRITO}))
    assert "R$ 400,00" in base and "R$ 170,00" in base

    resultado = feedback_periodo(_indicadores(), usar_ia=True)
    assert resultado.origem.value == "ia_externa"
    assert resultado.texto == REESCRITO


def test_sem_usar_ia_o_gemini_nunca_e_chamado(monkeypatch):
    gemini = GeminiFalso(monkeypatch, resposta=json.dumps({"texto": REESCRITO}))
    resultado = feedback_periodo(_indicadores())
    assert resultado.origem.value == "codigo"
    assert gemini.prompts == []


def test_texto_reescrito_fica_no_cache(monkeypatch):
    gemini = GeminiFalso(monkeypatch, resposta=json.dumps({"texto": REESCRITO}))

    primeira = feedback_periodo(_indicadores(), usar_ia=True)
    segunda = feedback_periodo(_indicadores(), usar_ia=True)
    assert len(gemini.prompts) == 1
    assert primeira == segunda
    assert segunda.origem.value == "ia_externa"

    # Números diferentes (perfil novo): hash novo, nova reescrita.
    feedback_periodo(_indicadores(PerfilCasa(meta_mensal=1000)), usar_ia=True)
    assert len(gemini.prompts) == 2
    # Outro modelo configurado ou outra versão do prompt: também refaz.
    monkeypatch.setenv("GEMINI_MODEL", "outro-modelo")
    feedback_periodo(_indicadores(), usar_ia=True)
    assert len(gemini.prompts) == 3
    monkeypatch.setattr(feedback, "VERSAO_PROMPT_REESCRITA", "versao-nova")
    feedback_periodo(_indicadores(), usar_ia=True)
    assert len(gemini.prompts) == 4


def test_falha_da_ia_nao_fica_no_cache(monkeypatch):
    gemini = GeminiFalso(monkeypatch, erro=TimeoutError())
    assert feedback_periodo(_indicadores(), usar_ia=True).origem.value == "codigo"
    gemini.erro = None
    gemini.resposta = json.dumps({"texto": "Você gastou R$ 999,00."})  # número inventado
    assert feedback_periodo(_indicadores(), usar_ia=True).origem.value == "codigo"
    gemini.resposta = json.dumps({"texto": REESCRITO})
    assert feedback_periodo(_indicadores(), usar_ia=True).texto == REESCRITO
    assert len(gemini.prompts) == 3


def test_chave_do_cache_e_estavel():
    dados = _indicadores().model_dump(mode="json")
    texto = texto_periodo_pelo_codigo(_indicadores())
    chave = feedback.chave_reescrita(texto, dados, "um mês")
    invertido = dict(reversed(list(dados.items())))
    assert feedback.chave_reescrita(texto, invertido, "um mês") == chave
    assert len(chave) == 64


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
    resultado = feedback_periodo(_indicadores(), usar_ia=True)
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
    assert texto == (
        "Compra de R$ 50,00 em MERCADO X. O maior gasto foi em Hortifruti (100% dos itens), "
        "e o item de maior valor foi Banana Prata (R$ 50,00). Nos alimentos identificados, "
        "0% do valor foi para ultraprocessados (faixa boa)."
    )
    assert _frases(texto) <= feedback.MAXIMO_FRASES_NOTA


def test_prompt_esta_em_prompts_py():
    # O feedback usa o prompt de prompts.py, nunca um texto próprio.
    assert feedback.montar_prompt_reescrita.__module__ == "modules.ai_categorizer.prompts"


def test_prompt_pede_o_mesmo_tamanho_do_texto(monkeypatch):
    gemini = GeminiFalso(monkeypatch, erro=RuntimeError())
    feedback_periodo(_indicadores(), usar_ia=True)
    feedback_nota("MERCADO X", 50.0, [_item_nota()])
    periodo, nota = gemini.prompts
    assert "no máximo 4 frases" in periodo and "no máximo 3 frases" in nota
    assert "sem travessões" in periodo
