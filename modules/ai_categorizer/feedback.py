"""Feedback em texto da nota e do período, montado pelo código a partir dos indicadores.

Textos curtos: os cartões do painel já mostram os números, e os avisos de limite ficam em
`limites`. A frase da nota é sempre do código. Com a IA externa configurada (`IA_BASE_URL`,
`IA_API_KEY` e `IA_MODELO`, qualquer serviço compatível com a OpenAI), ela só reescreve
o texto do período montado pelo código, a partir dos
mesmos indicadores (prompt em `prompts.py`); a saída é validada por schema e recusada se
trouxer algum número que não está no texto do código. Sem configuração ou com falha, fica o
texto do código. No período, só o texto do período salvo usa a IA externa (nunca a simulação
nem os dados de exemplo), e o texto reescrito fica no cache do SQLite. Privacidade: o prompt
leva só o texto do código e um contexto enxuto (`ContextoReescritaIA`), sem nomes de itens,
sem a meta, sem as pessoas da casa e sem nada que permita estimar a renda.
"""

import hashlib
import json
import logging
import re
import time
from typing import Any, Literal

import httpx

from modules.ai_categorizer.prompts import VERSAO_PROMPT_REESCRITA, montar_prompt_reescrita
from modules.ai_categorizer.schemas import (
    ContextoReescritaIA,
    FeedbackTexto,
    OrigemTexto,
    RespostaChatIA,
    TextoReescritoIA,
)
from modules.configuracao import ConfigIA, carregar_configuracao
from modules.indicadores import (
    DestaquesNota,
    IndicadoresPeriodo,
    calcular_destaques_nota,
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

# Tempo limite da chamada à IA externa, em segundos: passou disso, fica o texto do código.
TEMPO_LIMITE_IA = 20.0

logger = logging.getLogger(__name__)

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

# Tamanho do texto: os cartões do painel já mostram os números; o texto só destaca.
# Período: o que mudou e, na segunda frase, a meta e a renda (com perfil) ou os
# ultraprocessados.
MAXIMO_FRASES_PERIODO = 2

# Abaixo destes limites, a mudança é pequena: o texto diz "quase o mesmo", "estável" ou
# não cita a categoria.
LIMITE_ESTAVEL_PCT = 3
LIMITE_ESTAVEL_PONTOS = 2.0
MINIMO_VARIACAO_CATEGORIA = 10.0

_NUMERO = re.compile(r"\d+(?:[.,]\d+)*")

# Conferência do texto da IA (depois do schema). O texto reescrito pode ter no máximo esta
# folga de tamanho sobre o original: reescrever não é acrescentar.
FOLGA_TAMANHO_RELATIVA = 1.5
FOLGA_TAMANHO_FIXA = 40
# Números por extenso: a IA tem de escrever os números do mesmo jeito que o código ("100%",
# nunca "cem por cento"). "um" e "uma" ficam de fora porque também são artigos.
_NUMERO_POR_EXTENSO = re.compile(
    r"\b(?:dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|"
    r"quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|"
    r"cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|duzentos|trezentos|mil|milh[aã]o|"
    r"milh[oõ]es|metade|dobro|triplo|por\s+cento)\b",
    re.IGNORECASE,
)
# Marca guardada no cache quando a reescrita é recusada: a mesma chave não chama a IA de novo.
RECUSADO = ""

# Termos de julgamento: só podem aparecer se o texto do código já os tem. Palavras neutras
# de comparação (acima, abaixo, alta, baixo, dentro, próximo, muito) ficam de fora: são
# reescritas legítimas. Cada termo casa com as flexões (ótimo, ótima, ótimos, ótimas...).
_TERMOS_VEREDITO = re.compile(
    r"^(?:"
    r"[oó]tim[oa]s?|excelentes?|exceler|bo[ma]s?|bons|melhor(?:es)?|pior(?:es)?|ruins?|"
    r"p[eé]ssim[oa]s?|saud[aá]ve(?:l|is)|insalubres?|alarm\w*|preocup\w*|graves?|"
    r"grav[ií]ssim[oa]s?|perig\w*|arrisc\w*|riscos?|excess\w*|exager\w*|estour\w*|"
    r"economiz\w*|desperdi\w*|car[oa]s?|barat[oa]s?|alt[ií]ssim[oa]s?|"
    r"baix[ií]ssim[oa]s?|absurd[oa]s?|exorbitantes?|abusiv[oa]s?|descontrol\w*|"
    r"irrespons\w*|cuidado|aten[cç][aã]o|passou|passaria|ultrapass\w*|demais"
    r")$"
)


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


# --- Textos pelo código -------------------------------------------------------------


# Na frase da nota, uma categoria "puxa" os ultraprocessados se tiver ao menos esta parte
# do valor deles; no máximo duas categorias.
MINIMO_PARTE_QUE_PUXA = 25.0


def _categorias_que_puxam(destaques: DestaquesNota) -> str:
    nomes = [
        cat.categoria.value
        for cat in destaques.ultraprocessados_por_categoria
        if cat.percentual >= MINIMO_PARTE_QUE_PUXA
    ][:2]
    # "e por" separa nomes que já têm "e" (Carnes e Proteínas e por Lanches e Doces).
    return " e por ".join(nomes)


def _frase_item_unico(destaques: DestaquesNota) -> str:
    principal = destaques.categoria_principal
    if principal is None:
        return "Nota de um item só, que o modelo não identificou com certeza."
    inicio = f"Nota de um item só, de {principal.categoria.value}"
    if destaques.percentual_ultraprocessados is None:
        sufixo = "" if destaques.tem_alimentos else ", que não é alimento"
        return f"{inicio}{sufixo}."
    if destaques.percentual_ultraprocessados > 0:
        return f"{inicio}, e ele é ultraprocessado."
    return f"{inicio}, e ele não é ultraprocessado."


def _frase_ultra_da_nota(destaques: DestaquesNota) -> str:
    faixa = destaques.faixa_ultraprocessados
    puxam = _categorias_que_puxam(destaques)
    if faixa == FaixaUltraprocessados.ALTO:
        return f"A parte de ultraprocessados ficou alta, puxada por {puxam}."
    if faixa == FaixaUltraprocessados.ATENCAO:
        return f"A parte de ultraprocessados pede atenção, puxada por {puxam}."
    if not destaques.ultraprocessados_por_categoria:
        return "Nenhum alimento desta nota é ultraprocessado."
    return f"A parte de ultraprocessados ficou baixa, e o pouco que houve veio de {puxam}."


def texto_nota_pelo_codigo(destaques: DestaquesNota) -> str:
    """Uma frase curta que interpreta a nota, sem repetir os números da faixa de destaques
    (total, itens, categoria principal, percentual, item de maior valor). Cita categorias,
    nunca a descrição dos itens. Se há itens "Não identificado", uma segunda frase curta
    diz que ficaram fora da conta."""
    n = destaques.quantidade_itens
    sem_id = destaques.itens_nao_identificados
    if n == 0:
        return "Esta nota não tem itens."
    if n == 1:
        return _frase_item_unico(destaques)
    if sem_id == n:
        return "O modelo não teve certeza sobre nenhum item desta nota."
    if destaques.percentual_ultraprocessados is None:
        if sem_id:
            return (
                "Nenhum alimento foi identificado com certeza, então a parte de "
                "ultraprocessados fica sem cálculo."
            )
        return "Nota sem alimentos, então não há parte de ultraprocessados."
    frase = _frase_ultra_da_nota(destaques)
    if sem_id == 1:
        frase += " Um item ficou sem identificação e está fora dessa conta."
    elif sem_id > 1:
        frase += f" {sem_id} itens ficaram sem identificação e estão fora dessa conta."
    return frase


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


def config_ia() -> ConfigIA | None:
    """Configuração da IA externa, ou None se faltar a URL, a chave ou o modelo.

    Não há serviço padrão: sem as três variáveis (ou com a chave de exemplo), nada é chamado.
    """
    return carregar_configuracao().ia()


def _abrir_cliente() -> httpx.Client:
    """Cliente HTTP da IA externa (os testes trocam por um com `httpx.MockTransport`)."""
    return httpx.Client(timeout=TEMPO_LIMITE_IA)


def _corpo_requisicao(modelo: str, prompt: str) -> dict[str, Any]:
    """Corpo de `/chat/completions` pedindo saída estruturada no schema `TextoReescritoIA`."""
    schema = TextoReescritoIA.model_json_schema()
    schema["additionalProperties"] = False
    return {
        "model": modelo,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.3,
        "response_format": {
            "type": "json_schema",
            # Sem `strict`: nem todo serviço aceita os limites de tamanho do schema no modo
            # estrito. A resposta é validada pelo Pydantic de qualquer forma.
            "json_schema": {"name": "texto_reescrito", "schema": schema, "strict": False},
        },
    }


def _chamar_ia(
    config: ConfigIA, prompt: str, estado: dict[str, int] | None = None
) -> TextoReescritoIA:
    """Chama `POST {base}/chat/completions` e valida a resposta. Levanta exceção em falha.

    Guarda o código de status HTTP em `estado["status"]`, para o log.
    """
    with _abrir_cliente() as cliente:
        resp = cliente.post(
            f"{config.base_url}/chat/completions",
            headers={"Authorization": f"Bearer {config.api_key}"},
            json=_corpo_requisicao(config.modelo, prompt),
        )
        if estado is not None:
            estado["status"] = resp.status_code
        resp.raise_for_status()
    envelope = RespostaChatIA.model_validate_json(resp.content)
    return TextoReescritoIA.model_validate_json(envelope.choices[0].message.content or "")


def _milissegundos(inicio: float) -> int:
    return round((time.perf_counter() - inicio) * 1000)


def numeros_do_texto(texto: str) -> set[str]:
    return set(_NUMERO.findall(texto))


def _palavras(texto: str) -> set[str]:
    return set(re.findall(r"\w+", texto.lower()))


def motivo_recusa_texto_ia(texto_ia: str, texto_codigo: str) -> str | None:
    """Por que o texto da IA não serve; None se serve.

    A IA só reescreve: o texto não pode crescer além da folga, tem de citar todos os números
    do original e só eles (escritos do mesmo jeito), não pode trazer números por extenso nem
    termos de veredito ou intensidade que o original não tem.
    """
    limite = len(texto_codigo) * FOLGA_TAMANHO_RELATIVA + FOLGA_TAMANHO_FIXA
    if len(texto_ia) > limite:
        return "texto longo demais para uma reescrita"
    numeros_ia, numeros_codigo = numeros_do_texto(texto_ia), numeros_do_texto(texto_codigo)
    if not numeros_ia <= numeros_codigo:
        return "número que não veio do código"
    if not numeros_codigo <= numeros_ia:
        return "faltou número do texto do código"
    if _NUMERO_POR_EXTENSO.search(texto_ia) and not _NUMERO_POR_EXTENSO.search(texto_codigo):
        return "número por extenso"
    novos = {p for p in _palavras(texto_ia) - _palavras(texto_codigo) if _TERMOS_VEREDITO.match(p)}
    if novos:
        return "termo de veredito que o texto do código não tem"
    return None


Direcao = Literal["subiu", "caiu", "estavel"]


def _direcao(variacao: float, limite: float) -> Direcao:
    if abs(variacao) < limite:
        return "estavel"
    return "subiu" if variacao > 0 else "caiu"


def contexto_para_ia(ind: IndicadoresPeriodo) -> ContextoReescritaIA:
    """O contexto enxuto que vai no prompt: só o que o texto do código usa, sem dados
    pessoais nem valores que permitam estimar a renda."""
    tend = ind.financeiro.tendencia
    com_comparacao = tend is not None and tend.media_anterior > 0
    direcao_gasto: Direcao | None = None
    if tend is not None and com_comparacao:
        direcao_gasto = _direcao(
            _diferenca_pct(tend.atual, tend.media_anterior), LIMITE_ESTAVEL_PCT
        )
    nut = ind.nutricional
    return ContextoReescritaIA(
        mes=ind.mes,
        mes_em_andamento=ind.mes_em_andamento,
        tem_comparacao=com_comparacao,
        meses_comparados=len(tend.meses_anteriores) if tend and com_comparacao else 0,
        direcao_gasto=direcao_gasto,
        percentual_ultraprocessados=nut.percentual_ultraprocessados,
        direcao_ultraprocessados=(
            _direcao(nut.tendencia.variacao_pontos, LIMITE_ESTAVEL_PONTOS)
            if nut.tendencia
            else None
        ),
        perfil_tem_meta=ind.financeiro.uso_meta is not None,
        perfil_tem_renda=ind.financeiro.parte_renda is not None,
    )


def reescrever_com_ia(
    texto_codigo: str, contexto: dict[str, Any], assunto: str, maximo_frases: int
) -> str | None:
    """Pede à IA externa para reescrever o texto.

    None sem configuração ou com falha (rede, status, JSON fora do schema): não vai para o
    cache. `RECUSADO` ("") quando a resposta veio mas foi recusada na conferência.
    """
    config = config_ia()
    if not config:
        return None
    inicio = time.perf_counter()
    estado: dict[str, int] = {}
    try:
        prompt = montar_prompt_reescrita(texto_codigo, contexto, assunto, maximo_frases)
        saida = _chamar_ia(config, prompt, estado)
    except Exception as erro:
        # Só o tipo do erro e o status: a mensagem pode trazer o endereço ou a resposta.
        logger.warning(
            "IA externa falhou em %d ms (%s, status HTTP %s); fica o texto do código.",
            _milissegundos(inicio),
            type(erro).__name__,
            estado.get("status", "sem resposta"),
        )
        return None
    logger.info(
        "IA externa respondeu em %d ms (status HTTP %s, %s).",
        _milissegundos(inicio),
        estado.get("status", "desconhecido"),
        assunto,
    )
    texto = saida.texto.strip()
    if not texto:
        logger.warning("IA externa: texto vazio descartado; fica o texto do código.")
        return None
    # A IA só reescreve: número inventado, número faltando, texto bem maior ou veredito novo
    # descartam o texto.
    motivo = motivo_recusa_texto_ia(texto, texto_codigo)
    if motivo:
        logger.warning("IA externa: texto descartado (%s); fica o texto do código.", motivo)
        return RECUSADO
    return texto


def chave_reescrita(texto_codigo: str, contexto: dict[str, Any], assunto: str) -> str:
    """Hash estável do que vai no prompt, da versão do prompt e do serviço configurado
    (URL base e modelo): trocar de serviço gera um texto novo."""
    config = config_ia()
    conteudo = json.dumps(
        {
            "versao_prompt": VERSAO_PROMPT_REESCRITA,
            "base_url": config.base_url if config else "",
            "modelo": config.modelo if config else "",
            "assunto": assunto,
            "texto_codigo": texto_codigo,
            "contexto": contexto,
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
    """Texto do período. Do código, a não ser que `usar_ia` e a IA externa esteja configurada.

    Com IA, o texto reescrito fica no cache (`cache_texto_ia`): os mesmos números não
    chamam a IA externa de novo. Reescrita recusada na conferência também fica guardada
    (como `RECUSADO`), para não chamar a IA a cada abertura do Resumo; falha de rede não.
    """
    texto = texto_periodo_pelo_codigo(indicadores)
    if not usar_ia or indicadores.financeiro.total_itens <= 0 or not config_ia():
        return _do_codigo(texto)
    dados = contexto_para_ia(indicadores).model_dump(mode="json")
    assunto = "um mês"
    chave = chave_reescrita(texto, dados, assunto)
    guardado = buscar_texto_reescrito(chave)
    if guardado is not None:
        return _da_ia(guardado) if guardado != RECUSADO else _do_codigo(texto)
    texto_ia = reescrever_com_ia(texto, dados, assunto, MAXIMO_FRASES_PERIODO)
    if texto_ia is None:
        return _do_codigo(texto)
    salvar_texto_reescrito(chave, texto_ia)
    return _da_ia(texto_ia) if texto_ia != RECUSADO else _do_codigo(texto)


def feedback_nota(itens_categorizados: list[dict[str, Any]]) -> FeedbackTexto:
    """Frase da nota, sempre do código: é curta, sem números, e o detalhe da nota a
    recalcula dos itens guardados ao exibir. A IA externa não reescreve a frase da nota."""
    return _do_codigo(texto_nota_pelo_codigo(calcular_destaques_nota(itens_categorizados)))


def gerar_diagnostico_nota(itens_categorizados: list[dict[str, Any]]) -> str:
    """Frase da nota (o que fica gravado em `diagnostico_ia`)."""
    return feedback_nota(itens_categorizados).texto
