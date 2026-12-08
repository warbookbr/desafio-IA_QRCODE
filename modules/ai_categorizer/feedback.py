"""Feedback em texto da nota e do período, montado pelo código a partir dos indicadores.

Com `GEMINI_API_KEY`, o Gemini só reescreve o texto do código, a partir dos mesmos
indicadores (prompt em `prompts.py`); a saída é validada por schema e recusada se trouxer
algum número que não está no texto do código. Sem chave ou com falha, fica o texto do
código. A renda em reais nunca vai para o prompt: os indicadores só guardam percentuais.
"""

import os
import re
from typing import Any

from google import genai
from google.genai import types

from modules.ai_categorizer.prompts import montar_prompt_reescrita
from modules.ai_categorizer.schemas import FeedbackTexto, OrigemTexto, TextoReescritoIA
from modules.indicadores import (
    IndicadoresNota,
    IndicadoresPeriodo,
    calcular_indicadores_nota,
)
from modules.indicadores.schemas import (
    FaixaUltraprocessados,
    IndicadoresFinanceiros,
    IndicadoresNutricionais,
)

DEFAULT_MODEL = "gemini-2.5-flash"

NOMES_MESES = (
    "janeiro",
    "fevereiro",
    "março",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
)

NOMES_FAIXAS = {
    FaixaUltraprocessados.BOM: "boa (até 20%)",
    FaixaUltraprocessados.ATENCAO: "de atenção (de 20% a 40%)",
    FaixaUltraprocessados.ALTO: "alta (acima de 40%)",
}

AVISO_NUTRICIONAL = "O cálculo é em reais, não em calorias, e não é avaliação de saúde."

_NUMERO = re.compile(r"\d+(?:[.,]\d+)*")


# --- Formatação --------------------------------------------------------------------


def formatar_reais(valor: float) -> str:
    """R$ 1.234,56"""
    texto = f"{valor:,.2f}".replace(",", "_").replace(".", ",").replace("_", ".")
    return f"R$ {texto}"


def formatar_pct(valor: float) -> str:
    """17,5% ou 20% (sem ",0")."""
    texto = f"{valor:.1f}".removesuffix(".0").replace(".", ",")
    return f"{texto}%"


def nome_do_mes(mes: str) -> str:
    return f"{NOMES_MESES[int(mes[5:7]) - 1]} de {mes[:4]}"


# --- Frases comuns -----------------------------------------------------------------


def _frases_financeiras_base(fin: IndicadoresFinanceiros) -> list[str]:
    frases = []
    identificadas = [c for c in fin.por_categoria if c.categoria.value != "Não identificado"]
    if identificadas:
        maior = identificadas[0]
        frases.append(
            f"O maior gasto foi em {maior.categoria.value} "
            f"({formatar_pct(maior.percentual)} do valor dos itens)."
        )
    div = fin.divisao
    frases.append(
        f"Itens essenciais somaram {formatar_pct(div.essenciais.percentual)} e os dispensáveis "
        f"(lanches, doces e bebidas), {formatar_pct(div.dispensaveis.percentual)}."
    )
    return frases


def _frases_nutricionais(nut: IndicadoresNutricionais, com_tendencia: bool) -> list[str]:
    frases = []
    if nut.percentual_ultraprocessados is not None and nut.faixa_ultraprocessados is not None:
        frases.append(
            f"Entre os alimentos identificados, {formatar_pct(nut.percentual_ultraprocessados)} "
            f"do valor foi para ultraprocessados: faixa {NOMES_FAIXAS[nut.faixa_ultraprocessados]}."
        )
        if com_tendencia and nut.tendencia is not None:
            pontos = nut.tendencia.variacao_pontos
            if pontos == 0:
                frases.append("A parte de ultraprocessados ficou igual à dos meses anteriores.")
            else:
                direcao = "acima" if pontos > 0 else "abaixo"
                frases.append(
                    f"Essa parte está {formatar_pct(abs(pontos)).removesuffix('%')} pontos "
                    f"{direcao} da média dos meses anteriores "
                    f"({formatar_pct(nut.tendencia.media_anterior)})."
                )
        if nut.ultraprocessados_que_mais_pesam:
            nomes = ", ".join(i.nome for i in nut.ultraprocessados_que_mais_pesam[:3])
            frases.append(f"Os ultraprocessados que mais pesaram: {nomes}.")
        if nut.hortifruti_in_natura is not None and nut.hortifruti_in_natura.valor > 0:
            frases.append(
                "Frutas, verduras e legumes in natura foram "
                f"{formatar_pct(nut.hortifruti_in_natura.percentual)} do valor em alimentos."
            )
    if nut.nao_identificado.valor > 0:
        frases.append(
            f"{formatar_reais(nut.nao_identificado.valor)} "
            f"({formatar_pct(nut.nao_identificado.percentual)}) ficou sem classificação e "
            "não entrou nos percentuais de alimentos."
        )
    if nut.percentual_ultraprocessados is not None:
        frases.append(AVISO_NUTRICIONAL)
    return frases


# --- Textos pelo código -------------------------------------------------------------


def texto_nota_pelo_codigo(
    estabelecimento: str, valor_total: float, indicadores: IndicadoresNota
) -> str:
    """Feedback de uma nota: o que ela trouxe de destaque."""
    fin = indicadores.financeiro
    frases = [f"Compra de {formatar_reais(valor_total)} em {estabelecimento}."]
    if fin.total_itens > 0:
        frases.extend(_frases_financeiras_base(fin))
        if fin.maiores_itens:
            item = fin.maiores_itens[0]
            frases.append(f"Item de maior valor: {item.nome} ({formatar_reais(item.valor)}).")
    frases.extend(_frases_nutricionais(indicadores.nutricional, com_tendencia=False))
    return " ".join(frases)


def _frases_perfil(ind: IndicadoresPeriodo) -> list[str]:
    fin = ind.financeiro
    frases = []
    if fin.gasto_por_pessoa is not None:
        detalhe = " (crianças contam como meia pessoa)" if fin.gasto_por_pessoa.detalhado else ""
        frases.append(f"Por pessoa, foram {formatar_reais(fin.gasto_por_pessoa.valor)}{detalhe}.")
    meta = fin.uso_meta
    if meta is not None:
        if meta.mes_em_andamento and meta.percentual_projetado is not None:
            frases.append(
                f"Já foi usado {formatar_pct(meta.percentual_usado)} da meta do mês; no ritmo "
                f"atual, o mês fecharia em {formatar_reais(meta.projecao_mes or 0)} "
                f"({formatar_pct(meta.percentual_projetado)} da meta)."
            )
        else:
            frases.append(f"O mês usou {formatar_pct(meta.percentual_usado)} da meta.")
    renda = fin.parte_renda
    if renda is not None:
        frases.append(
            f"As compras de mercado foram {formatar_pct(renda.percentual)} da renda da casa. "
            f"Como referência, {renda.referencia_classe} gastam cerca de "
            f"{formatar_pct(renda.referencia_percentual)} do orçamento com alimentação em casa "
            "(POF 2017-2018, IBGE)."
        )
    return frases


def texto_periodo_pelo_codigo(ind: IndicadoresPeriodo) -> str:
    """Feedback do período: o mês escolhido, a tendência e o perfil, se houver."""
    fin = ind.financeiro
    mes = nome_do_mes(ind.mes)
    if fin.total_itens <= 0:
        return f"Ainda não há notas em {mes}."
    andamento = " O mês ainda está em andamento." if ind.mes_em_andamento else ""
    frases = [f"Em {mes}, os itens das notas somaram {formatar_reais(fin.total_itens)}.{andamento}"]
    frases.extend(_frases_financeiras_base(fin))
    tend = fin.tendencia
    if tend is not None and tend.variacao_percentual is not None:
        quantidade = len(tend.meses_anteriores)
        meses = "do mês anterior" if quantidade == 1 else f"dos {quantidade} meses anteriores"
        if tend.variacao_percentual == 0:
            frases.append(f"O gasto ficou igual à média {meses}.")
        else:
            direcao = "acima" if tend.variacao_percentual > 0 else "abaixo"
            frases.append(
                f"O gasto está {formatar_pct(abs(tend.variacao_percentual))} {direcao} da média "
                f"{meses} ({formatar_reais(tend.media_anterior)})."
            )
        if tend.maiores_altas:
            alta = tend.maiores_altas[0]
            frases.append(
                f"A maior alta foi em {alta.categoria.value} "
                f"(mais {formatar_reais(alta.variacao_valor)})."
            )
    frases.extend(_frases_perfil(ind))
    frases.extend(_frases_nutricionais(ind.nutricional, com_tendencia=True))
    return " ".join(frases)


# --- IA externa (opcional) ------------------------------------------------------------


def _api_key_disponivel() -> str | None:
    chave = os.getenv("GEMINI_API_KEY", "").strip()
    if not chave or chave == "sua_chave_aqui":
        return None
    return chave


def numeros_do_texto(texto: str) -> set[str]:
    return set(_NUMERO.findall(texto))


def reescrever_com_ia(texto_codigo: str, indicadores: dict[str, Any], assunto: str) -> str | None:
    """Pede ao Gemini para reescrever o texto. None sem chave, com falha ou com número novo."""
    api_key = _api_key_disponivel()
    if not api_key:
        return None
    try:
        client = genai.Client(api_key=api_key)
        resp = client.models.generate_content(
            model=os.getenv("GEMINI_MODEL", DEFAULT_MODEL),
            contents=montar_prompt_reescrita(texto_codigo, indicadores, assunto),
            config=types.GenerateContentConfig(
                temperature=0.3,
                response_mime_type="application/json",
                response_schema=TextoReescritoIA,
            ),
        )
        saida = TextoReescritoIA.model_validate_json(resp.text or "")
    except Exception:
        return None
    texto = saida.texto.strip()
    # A IA só reescreve: um número que não está no texto do código foi inventado.
    if not texto or not numeros_do_texto(texto) <= numeros_do_texto(texto_codigo):
        return None
    return texto


def _feedback(texto_codigo: str, indicadores: dict[str, Any], assunto: str) -> FeedbackTexto:
    texto_ia = reescrever_com_ia(texto_codigo, indicadores, assunto)
    if texto_ia:
        return FeedbackTexto(texto=texto_ia, origem=OrigemTexto.IA_EXTERNA)
    return FeedbackTexto(texto=texto_codigo, origem=OrigemTexto.CODIGO)


def feedback_periodo(indicadores: IndicadoresPeriodo) -> FeedbackTexto:
    """Texto do período: do código, ou reescrito pelo Gemini quando há chave."""
    texto = texto_periodo_pelo_codigo(indicadores)
    if indicadores.financeiro.total_itens <= 0:
        return FeedbackTexto(texto=texto, origem=OrigemTexto.CODIGO)
    return _feedback(texto, indicadores.model_dump(mode="json"), "um mês")


def feedback_nota(
    estabelecimento: str, valor_total: float, itens_categorizados: list[dict[str, Any]]
) -> FeedbackTexto:
    indicadores = calcular_indicadores_nota(itens_categorizados)
    texto = texto_nota_pelo_codigo(estabelecimento, valor_total, indicadores)
    dados = {"valor_total_nota": round(valor_total, 2), **indicadores.model_dump(mode="json")}
    return _feedback(texto, dados, "uma nota fiscal")


def gerar_diagnostico_nota(
    estabelecimento: str,
    valor_total: float,
    itens_categorizados: list[dict[str, Any]],
) -> str:
    """Feedback em texto da nota (o que fica gravado em `diagnostico_ia`)."""
    return feedback_nota(estabelecimento, valor_total, itens_categorizados).texto
