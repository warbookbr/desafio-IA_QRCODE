"""Feedback em texto da nota e do período, montado pelo código a partir dos indicadores.

Textos curtos: os cartões do painel já mostram os números, e os avisos de limite ficam em
`limites`. Com `GEMINI_API_KEY`, o Gemini só reescreve o texto do código, a partir dos
mesmos indicadores (prompt em `prompts.py`); a saída é validada por schema e recusada se
trouxer algum número que não está no texto do código. Sem chave ou com falha, fica o
texto do código. No período, só o texto do período salvo usa o Gemini (nunca a simulação
nem os dados de exemplo), e o texto reescrito fica no cache do SQLite. A renda em reais
nunca vai para o prompt: os indicadores só guardam percentuais.
"""

import hashlib
import json
import os
import re
from typing import Any

from google import genai
from google.genai import types

from modules.ai_categorizer.prompts import VERSAO_PROMPT_REESCRITA, montar_prompt_reescrita
from modules.ai_categorizer.schemas import FeedbackTexto, OrigemTexto, TextoReescritoIA
from modules.indicadores import (
    IndicadoresNota,
    IndicadoresPeriodo,
    calcular_indicadores_nota,
)
from modules.indicadores import constantes as c
from modules.indicadores.schemas import FaixaUltraprocessados, IndicadoresNutricionais
from modules.storage.textos_ia import buscar_texto_reescrito, salvar_texto_reescrito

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
    FaixaUltraprocessados.BOM: "faixa boa",
    FaixaUltraprocessados.ATENCAO: "faixa de atenção",
    FaixaUltraprocessados.ALTO: "faixa alta",
}

# Tamanho do texto: os cartões do painel já mostram os números; o texto só destaca.
MAXIMO_FRASES_PERIODO = 4
MAXIMO_FRASES_NOTA = 3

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


def _juntar(partes: list[str]) -> str:
    """Une partes de frase com ", e " e começa com maiúscula."""
    frase = ", e ".join(partes)
    return f"{frase[:1].upper()}{frase[1:]}."


# --- Frases comuns -----------------------------------------------------------------


def _frase_nutricional(nut: IndicadoresNutricionais) -> str | None:
    """Faixa de ultraprocessados e o item que mais pesa (base: alimentos identificados)."""
    if nut.percentual_ultraprocessados is None or nut.faixa_ultraprocessados is None:
        return None
    frase = (
        f"Nos alimentos identificados, {formatar_pct(nut.percentual_ultraprocessados)} do "
        f"valor foi para ultraprocessados ({NOMES_FAIXAS[nut.faixa_ultraprocessados]})"
    )
    if nut.ultraprocessados_que_mais_pesam:
        frase += f", e o que mais pesou foi {nut.ultraprocessados_que_mais_pesam[0].nome}"
    return f"{frase}."


# --- Textos pelo código -------------------------------------------------------------


def texto_nota_pelo_codigo(
    estabelecimento: str, valor_total: float, indicadores: IndicadoresNota
) -> str:
    """Feedback de uma nota, em 2 ou 3 frases: valor, maior gasto e ultraprocessados."""
    fin = indicadores.financeiro
    sem_classificacao = indicadores.nutricional.nao_identificado.valor
    # O painel mostra o valor sem classificação do mês; o da nota só aparece aqui.
    detalhe = (
        f", com {formatar_reais(sem_classificacao)} sem classificação"
        if sem_classificacao > 0
        else ""
    )
    frases = [f"Compra de {formatar_reais(valor_total)} em {estabelecimento}{detalhe}."]
    partes = []
    identificadas = [c for c in fin.por_categoria if c.categoria.value != "Não identificado"]
    if fin.total_itens > 0 and identificadas:
        maior = identificadas[0]
        partes.append(
            f"o maior gasto foi em {maior.categoria.value} "
            f"({formatar_pct(maior.percentual)} dos itens)"
        )
    if fin.total_itens > 0 and fin.maiores_itens:
        item = fin.maiores_itens[0]
        partes.append(f"o item de maior valor foi {item.nome} ({formatar_reais(item.valor)})")
    if partes:
        frases.append(_juntar(partes))
    nutricional = _frase_nutricional(indicadores.nutricional)
    if nutricional:
        frases.append(nutricional)
    return " ".join(frases)


def _comparacao(variacao_percentual: float | None, media: float, meses: str) -> str:
    """ "60% acima da média dos 2 meses anteriores (R$ 250,00)" ou "igual à média ..."."""
    if not variacao_percentual:
        return f"igual à média {meses} ({formatar_reais(media)})"
    direcao = "acima" if variacao_percentual > 0 else "abaixo"
    return (
        f"{formatar_pct(abs(variacao_percentual))} {direcao} da média {meses} "
        f"({formatar_reais(media)})"
    )


def _frases_gasto(ind: IndicadoresPeriodo) -> list[str]:
    """Gasto do mês e comparação com os meses anteriores.

    Mês fechado: gasto real contra a média, com veredito (acima, abaixo ou igual).
    Mês em andamento: o mesmo período (do dia 1 até hoje) nos dois lados, só descrito,
    sem veredito nem percentual.
    """
    fin = ind.financeiro
    mes = nome_do_mes(ind.mes)
    total = formatar_reais(fin.total_itens)
    tend = fin.tendencia
    quantidade = len(tend.meses_anteriores) if tend else 0
    if tend is not None and tend.em_andamento:
        dia = tend.ate_o_dia
        anterior = (
            f"no mês anterior, até o dia {dia}, foram {formatar_reais(tend.media_anterior)}"
            if quantidade == 1
            else f"nos {quantidade} meses anteriores, até o dia {dia}, a média foi "
            f"{formatar_reais(tend.media_anterior)}"
        )
        return [
            f"Em {mes}, até o dia {dia}, as compras somam {formatar_reais(tend.atual)}; {anterior}."
        ]
    if ind.mes_em_andamento:
        return [f"Em {mes}, as compras somam {total} até agora."]
    if tend is None:
        return [f"Em {mes}, as compras somaram {total}."]
    meses = "do mês anterior" if quantidade == 1 else f"dos {quantidade} meses anteriores"
    comparacao = _comparacao(tend.variacao_percentual, tend.media_anterior, meses)
    return [f"Em {mes}, as compras somaram {total}, {comparacao}."]


def _frase_perfil(ind: IndicadoresPeriodo) -> str | None:
    """Uma frase sobre a meta e a parte da renda, se o perfil as informa."""
    fin = ind.financeiro
    partes = []
    meta = fin.uso_meta
    if meta is not None:
        # Com poucos dias passados, a projeção é instável: o texto não a cita.
        projecao_estavel = meta.dias_passados >= c.MINIMO_DIAS_PROJECAO_META
        if meta.mes_em_andamento and meta.percentual_projetado is not None and projecao_estavel:
            partes.append(
                f"você já usou {formatar_pct(meta.percentual_usado)} da meta do mês "
                f"({formatar_pct(meta.percentual_projetado)} se o ritmo continuar)"
            )
        elif meta.mes_em_andamento:
            partes.append(f"você já usou {formatar_pct(meta.percentual_usado)} da meta do mês")
        else:
            partes.append(f"o mês usou {formatar_pct(meta.percentual_usado)} da meta")
    renda = fin.parte_renda
    if renda is not None:
        texto = f"as compras foram {formatar_pct(renda.percentual)} da renda da casa"
        if meta is None:
            texto += f" (referência do IBGE: {formatar_pct(renda.referencia_percentual)})"
        partes.append(texto)
    return _juntar(partes) if partes else None


def texto_periodo_pelo_codigo(ind: IndicadoresPeriodo) -> str:
    """Feedback do período, em 3 ou 4 frases: gasto, ultraprocessados e perfil, se houver.

    Os avisos de limite ficam em `limites` (o painel os mostra); o texto não os repete.
    """
    if ind.financeiro.total_itens <= 0:
        return f"Ainda não há notas em {nome_do_mes(ind.mes)}."
    frases = _frases_gasto(ind)
    for frase in (_frase_nutricional(ind.nutricional), _frase_perfil(ind)):
        if frase:
            frases.append(frase)
    return " ".join(frases)


# --- IA externa (opcional) ------------------------------------------------------------


def _api_key_disponivel() -> str | None:
    chave = os.getenv("GEMINI_API_KEY", "").strip()
    if not chave or chave == "sua_chave_aqui":
        return None
    return chave


def _modelo() -> str:
    return os.getenv("GEMINI_MODEL", DEFAULT_MODEL)


def numeros_do_texto(texto: str) -> set[str]:
    return set(_NUMERO.findall(texto))


def reescrever_com_ia(
    texto_codigo: str, indicadores: dict[str, Any], assunto: str, maximo_frases: int
) -> str | None:
    """Pede ao Gemini para reescrever o texto. None sem chave, com falha ou com número novo."""
    api_key = _api_key_disponivel()
    if not api_key:
        return None
    try:
        client = genai.Client(api_key=api_key)
        resp = client.models.generate_content(
            model=_modelo(),
            contents=montar_prompt_reescrita(texto_codigo, indicadores, assunto, maximo_frases),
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


def chave_reescrita(texto_codigo: str, indicadores: dict[str, Any], assunto: str) -> str:
    """Hash estável do que vai no prompt, da versão do prompt e do modelo configurado."""
    conteudo = json.dumps(
        {
            "versao_prompt": VERSAO_PROMPT_REESCRITA,
            "modelo": _modelo(),
            "assunto": assunto,
            "texto_codigo": texto_codigo,
            "indicadores": indicadores,
        },
        ensure_ascii=False,
        sort_keys=True,
    )
    return hashlib.sha256(conteudo.encode("utf-8")).hexdigest()


def _do_codigo(texto: str) -> FeedbackTexto:
    return FeedbackTexto(texto=texto, origem=OrigemTexto.CODIGO)


def _da_ia(texto: str) -> FeedbackTexto:
    return FeedbackTexto(texto=texto, origem=OrigemTexto.IA_EXTERNA)


def feedback_periodo(indicadores: IndicadoresPeriodo, usar_ia: bool = False) -> FeedbackTexto:
    """Texto do período. Do código, a não ser que `usar_ia` e haja chave do Gemini.

    Com IA, o texto reescrito fica no cache (`cache_texto_ia`): os mesmos números não
    chamam o Gemini de novo. Falha da IA não é guardada.
    """
    texto = texto_periodo_pelo_codigo(indicadores)
    if not usar_ia or indicadores.financeiro.total_itens <= 0 or not _api_key_disponivel():
        return _do_codigo(texto)
    dados = indicadores.model_dump(mode="json")
    assunto = "um mês"
    chave = chave_reescrita(texto, dados, assunto)
    guardado = buscar_texto_reescrito(chave)
    if guardado:
        return _da_ia(guardado)
    texto_ia = reescrever_com_ia(texto, dados, assunto, MAXIMO_FRASES_PERIODO)
    if not texto_ia:
        return _do_codigo(texto)
    salvar_texto_reescrito(chave, texto_ia)
    return _da_ia(texto_ia)


def feedback_nota(
    estabelecimento: str, valor_total: float, itens_categorizados: list[dict[str, Any]]
) -> FeedbackTexto:
    """Texto da nota (gerado uma vez, ao ler a nota): do código ou reescrito pelo Gemini."""
    indicadores = calcular_indicadores_nota(itens_categorizados)
    texto = texto_nota_pelo_codigo(estabelecimento, valor_total, indicadores)
    dados = {"valor_total_nota": round(valor_total, 2), **indicadores.model_dump(mode="json")}
    texto_ia = reescrever_com_ia(texto, dados, "uma nota fiscal", MAXIMO_FRASES_NOTA)
    return _da_ia(texto_ia) if texto_ia else _do_codigo(texto)


def gerar_diagnostico_nota(
    estabelecimento: str,
    valor_total: float,
    itens_categorizados: list[dict[str, Any]],
) -> str:
    """Feedback em texto da nota (o que fica gravado em `diagnostico_ia`)."""
    return feedback_nota(estabelecimento, valor_total, itens_categorizados).texto
