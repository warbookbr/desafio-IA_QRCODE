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
from modules.indicadores.schemas import (
    FaixaUltraprocessados,
    IndicadoresNutricionais,
    ParteRenda,
    TendenciaGasto,
    UsoMeta,
    ValorCategoria,
)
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
# Período: o que mudou e, na segunda frase, a meta e a renda (com perfil) ou os
# ultraprocessados.
MAXIMO_FRASES_PERIODO = 2
MAXIMO_FRASES_NOTA = 3

# Abaixo destes limites, a mudança é pequena: o texto diz "quase o mesmo", "estável" ou
# não cita a categoria.
LIMITE_ESTAVEL_PCT = 3
LIMITE_ESTAVEL_PONTOS = 2.0
MINIMO_VARIACAO_CATEGORIA = 10.0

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


def _diferenca_pct(atual: float, media: float) -> int:
    """Diferença percentual do gasto contra a média, arredondada (só com média > 0)."""
    return round((atual - media) / media * 100)


def _categoria_que_mais_mudou(tend: TendenciaGasto) -> tuple[str, float, float] | None:
    """Categoria com a maior variação absoluta em reais; None se a variação for pequena.

    "Não identificado" fica de fora: não diz nada sobre o que mudou nas compras.
    """
    candidatas = [
        (v.categoria.value, v.atual, v.media_anterior)
        for v in tend.por_categoria
        if v.categoria.value != "Não identificado"
    ]
    if not candidatas:
        return None
    maior = max(candidatas, key=lambda cat: abs(cat[1] - cat[2]))
    return maior if abs(maior[1] - maior[2]) >= MINIMO_VARIACAO_CATEGORIA else None


def _trecho_categoria(tend: TendenciaGasto, subiu: bool | None) -> str:
    """ ", principalmente em Hortifruti (R$ 57,58, contra R$ 10,73 em média)" ou vazio."""
    categoria = _categoria_que_mais_mudou(tend)
    if categoria is None:
        return ""
    nome, atual, media = categoria
    um_mes = len(tend.meses_anteriores) == 1
    if media <= 0:
        antes = "sem gasto antes"
    else:
        antes = f"contra {formatar_reais(media)} {'no mês anterior' if um_mes else 'em média'}"
    mesma_direcao = subiu is not None and (atual > media) == subiu
    ligacao = ", principalmente em" if mesma_direcao else "; a maior mudança foi em"
    agora = formatar_reais(atual) if atual > 0 else "nenhum gasto"
    return f"{ligacao} {nome} ({agora}, {antes})"


def _frase_mudanca(ind: IndicadoresPeriodo, tend: TendenciaGasto) -> str:
    """O que mudou no gasto e o que puxou a diferença.

    Mês em andamento: compara o mesmo período (do dia 1 até hoje) e só descreve ("a mais",
    "a menos"), sem veredito. Mês fechado: o gasto do mês contra a média, com veredito
    ("acima", "abaixo").
    """
    um_mes = len(tend.meses_anteriores) == 1
    diferenca = _diferenca_pct(tend.atual, tend.media_anterior)
    estavel = abs(diferenca) < LIMITE_ESTAVEL_PCT
    subiu = None if estavel else diferenca > 0
    if tend.em_andamento:
        antes = "no mês anterior" if um_mes else "nos meses anteriores"
        if estavel:
            inicio = f"Até o dia {tend.ate_o_dia}, você gastou quase o mesmo que {antes}"
        else:
            quanto = "a mais" if subiu else "a menos"
            inicio = (
                f"Até o dia {tend.ate_o_dia}, você gastou "
                f"{formatar_pct(abs(diferenca))} {quanto} que {antes}"
            )
        inicio += " no mesmo período"
    else:
        media = "do mês anterior" if um_mes else "dos meses anteriores"
        mes = nome_do_mes(ind.mes).capitalize()
        if estavel:
            inicio = f"{mes} fechou quase igual à média {media}"
        else:
            direcao = "acima" if subiu else "abaixo"
            inicio = f"{mes} fechou {formatar_pct(abs(diferenca))} {direcao} da média {media}"
    return f"{inicio}{_trecho_categoria(tend, subiu)}."


def _frase_ultraprocessados(nut: IndicadoresNutricionais) -> str | None:
    """Mudança da parte de ultraprocessados nos alimentos; None sem comparação."""
    tend = nut.tendencia
    if tend is None or nut.percentual_ultraprocessados is None:
        return None
    if abs(tend.variacao_pontos) < LIMITE_ESTAVEL_PONTOS:
        return "A parte de ultraprocessados nos alimentos ficou estável."
    verbo = "subiram" if tend.variacao_pontos > 0 else "caíram"
    return (
        f"Os ultraprocessados {verbo} de {formatar_pct(tend.media_anterior)} para "
        f"{formatar_pct(tend.percentual_atual)} do valor dos alimentos."
    )


def _maior_categoria(ind: IndicadoresPeriodo) -> ValorCategoria | None:
    """A categoria identificada de maior valor no mês (None se nada foi identificado)."""
    identificadas = [
        v for v in ind.financeiro.por_categoria if v.categoria.value != "Não identificado"
    ]
    return identificadas[0] if identificadas else None


def _frase_sem_comparacao(ind: IndicadoresPeriodo) -> str:
    """Sem meses anteriores para comparar: vai direto ao que mais pesou (a categoria)."""
    maior = _maior_categoria(ind)
    if maior is None:
        return "Os itens do mês ainda não foram identificados."
    return (
        f"O que mais pesou foi {maior.categoria.value}, com "
        f"{formatar_pct(maior.percentual)} do gasto."
    )


def _frase_categoria_ultra(nut: IndicadoresNutricionais, maior_geral: str | None) -> str | None:
    """A categoria em que os ultraprocessados mais pesaram (nunca a descrição da nota)."""
    por_categoria: dict[str, float] = {}
    for item in nut.ultraprocessados_que_mais_pesam:
        nome = item.categoria.value
        por_categoria[nome] = por_categoria.get(nome, 0.0) + item.valor
    if not por_categoria:
        return None
    maior = max(por_categoria, key=lambda nome: por_categoria[nome])
    if maior == maior_geral:
        return "Entre os ultraprocessados, essa categoria também foi a que mais pesou."
    return f"Entre os ultraprocessados, pesou mais {maior}."


def _trecho_meta(meta: UsoMeta) -> str:
    """Onde o mês está em relação à meta, sem repetir o percentual do cartão "Meta usada"."""
    if not meta.mes_em_andamento:
        return (
            "o mês passou da meta" if meta.percentual_usado > 100 else "o mês ficou dentro da meta"
        )
    if meta.percentual_usado > 100:
        return "você já passou da meta do mês"
    # Com poucos dias passados, a projeção é instável: o texto não a cita.
    projecao_estavel = meta.dias_passados >= c.MINIMO_DIAS_PROJECAO_META
    if meta.percentual_projetado is not None and projecao_estavel:
        if meta.percentual_projetado > 100:
            return "no ritmo atual, o mês passaria da meta"
        return "no ritmo atual, o mês fica dentro da meta"
    return "você ainda está dentro da meta do mês"


def _trecho_renda(renda: ParteRenda) -> str:
    """A parte da renda contra a referência do IBGE, sem repetir os percentuais do cartão."""
    diferenca = renda.percentual - renda.referencia_percentual
    if abs(diferenca) < LIMITE_ESTAVEL_PONTOS:
        posicao = "perto da"
    else:
        posicao = "acima da" if diferenca > 0 else "abaixo da"
    return f"a parte da renda no mercado está {posicao} referência do IBGE"


def _frase_perfil(ind: IndicadoresPeriodo) -> str | None:
    """Uma frase sobre a meta e a parte da renda, se o perfil as informa."""
    fin = ind.financeiro
    partes = []
    if fin.uso_meta is not None:
        partes.append(_trecho_meta(fin.uso_meta))
    if fin.parte_renda is not None:
        partes.append(_trecho_renda(fin.parte_renda))
    return _juntar(partes) if partes else None


def texto_periodo_pelo_codigo(ind: IndicadoresPeriodo) -> str:
    """Feedback do período em até duas frases curtas: o que mudou e o que puxou a diferença.

    Não repete os números dos cartões (gasto do mês, essenciais, ultraprocessados, frutas e
    verduras) e cita categorias, nunca a descrição crua dos itens da nota. A segunda frase é
    a da meta e da renda, se o perfil as informa; sem perfil, a dos ultraprocessados. Sem
    comparação possível, vai direto ao que mais pesou. Os avisos de limite ficam em
    `limites` (o painel os mostra).
    """
    if ind.financeiro.total_itens <= 0:
        return f"Ainda não há notas em {nome_do_mes(ind.mes)}."
    tend = ind.financeiro.tendencia
    if tend is None or tend.media_anterior <= 0:
        maior = _maior_categoria(ind)
        maior_geral = maior.categoria.value if maior else None
        frases = [_frase_sem_comparacao(ind)]
        ultra = _frase_categoria_ultra(ind.nutricional, maior_geral)
    else:
        frases = [_frase_mudanca(ind, tend)]
        ultra = _frase_ultraprocessados(ind.nutricional)
    segunda = _frase_perfil(ind) or ultra
    if segunda:
        frases.append(segunda)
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
