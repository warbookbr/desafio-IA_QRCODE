"""Indicadores financeiros: para onde vai o dinheiro, tendência, maiores gastos e perfil."""

from collections import defaultdict
from collections.abc import Mapping, Sequence
from datetime import date

from modules.ai_categorizer.schemas import CategoriaFinanceira
from modules.indicadores import constantes as c
from modules.indicadores.comum import (
    dias_no_mes,
    dias_passados_se_em_andamento,
    fatia,
    pct,
    projecao_do_mes,
    reais,
)
from modules.indicadores.schemas import (
    DivisaoGasto,
    GastoAteODia,
    GastoPorPessoa,
    ItemAgregado,
    ItemValor,
    ParteRenda,
    PerfilCasa,
    TendenciaGasto,
    UsoMeta,
    ValorCategoria,
    ValorClassificado,
    VariacaoCategoria,
)


def grupo_de_gasto(linha: ValorClassificado) -> str:
    """ "essenciais", "dispensaveis", "outros" ou "nao_identificado"."""
    categoria = linha.categoria_financeira
    if categoria == CategoriaFinanceira.NAO_IDENTIFICADO:
        return "nao_identificado"
    if categoria in c.CATEGORIAS_ESSENCIAIS:
        return "essenciais"
    if categoria == CategoriaFinanceira.BEBIDAS and (
        linha.classificacao_nutricional == c.NOVA_BEBIDA_ESSENCIAL
    ):
        return "essenciais"
    if categoria in c.CATEGORIAS_DISPENSAVEIS:
        return "dispensaveis"
    return "outros"


def soma_por_categoria(linhas: Sequence[ValorClassificado]) -> dict[CategoriaFinanceira, float]:
    somas: dict[CategoriaFinanceira, float] = defaultdict(float)
    for linha in linhas:
        somas[linha.categoria_financeira] += linha.valor
    return dict(somas)


def por_categoria(linhas: Sequence[ValorClassificado]) -> list[ValorCategoria]:
    """Gasto por categoria, do maior para o menor."""
    somas = soma_por_categoria(linhas)
    total = sum(somas.values())
    ordenado = sorted(somas.items(), key=lambda par: (-par[1], par[0].value))
    return [
        ValorCategoria(categoria=cat, valor=reais(valor), percentual=pct(valor, total))
        for cat, valor in ordenado
    ]


def divisao(linhas: Sequence[ValorClassificado]) -> DivisaoGasto:
    somas: dict[str, float] = defaultdict(float)
    for linha in linhas:
        somas[grupo_de_gasto(linha)] += linha.valor
    total = sum(somas.values())
    return DivisaoGasto(
        essenciais=fatia(somas["essenciais"], total),
        dispensaveis=fatia(somas["dispensaveis"], total),
        outros=fatia(somas["outros"], total),
        nao_identificado=fatia(somas["nao_identificado"], total),
    )


def maiores_itens(itens: list[ItemAgregado], quantidade: int) -> list[ItemValor]:
    somas: dict[tuple[str, CategoriaFinanceira], float] = defaultdict(float)
    for item in itens:
        somas[(item.nome, item.categoria_financeira)] += item.valor
    ordenado = sorted(somas.items(), key=lambda par: (-par[1], par[0][0]))
    return [
        ItemValor(nome=nome, categoria=cat, valor=reais(valor))
        for (nome, cat), valor in ordenado[:quantidade]
        if valor > 0
    ]


def _variacao(atual: float, media: float) -> tuple[float, float | None]:
    variacao_valor = reais(atual - media)
    variacao_pct = round((atual - media) / media * 100, 1) if media > 0 else None
    return variacao_valor, variacao_pct


def _somas_ate_o_dia(
    gastos: list[GastoAteODia], meses: set[str]
) -> dict[str, dict[CategoriaFinanceira, float]]:
    """Gasto até o dia por mês e categoria, só dos `meses` pedidos."""
    somas: dict[str, dict[CategoriaFinanceira, float]] = {m: defaultdict(float) for m in meses}
    for gasto in gastos:
        if gasto.mes in somas:
            somas[gasto.mes][gasto.categoria_financeira] += gasto.valor
    return somas


def tendencia(
    linhas_mes: Sequence[ValorClassificado],
    linhas_anteriores: Mapping[str, Sequence[ValorClassificado]],
    mes: str,
    hoje: date,
    gastos_ate_o_dia: list[GastoAteODia],
) -> TendenciaGasto | None:
    """Mês escolhido contra a média dos meses anteriores (já filtrados, até 3).

    Mês fechado: o gasto real do mês contra a média dos meses inteiros, com veredito
    (variação, percentual e maiores altas). Mês em andamento: o mesmo período, do dia 1
    até hoje contra o dia 1 até o mesmo dia de cada mês anterior, a partir de
    `gastos_ate_o_dia` (consulta do `storage` até `hoje.day`; mês anterior mais curto
    entra inteiro). Só descreve: sem variação e sem maiores altas. Sem projeção, porque
    compras em blocos tornam a projeção linear enganosa.
    Sem notas no mês escolhido ou sem mês anterior, não há tendência.
    """
    if not linhas_mes or len(linhas_anteriores) + 1 < c.MINIMO_MESES_TENDENCIA:
        return None
    quantidade = len(linhas_anteriores)
    ate_o_dia = dias_passados_se_em_andamento(mes, hoje)
    em_andamento = ate_o_dia is not None
    if em_andamento:
        somas = _somas_ate_o_dia(gastos_ate_o_dia, {mes, *linhas_anteriores})
        atual_cat = dict(somas.pop(mes))
        anteriores_por_mes = list(somas.values())
    else:
        atual_cat = soma_por_categoria(linhas_mes)
        anteriores_por_mes = [soma_por_categoria(ln) for ln in linhas_anteriores.values()]
    anteriores_cat: dict[CategoriaFinanceira, float] = defaultdict(float)
    for somas_mes in anteriores_por_mes:
        for cat, soma in somas_mes.items():
            anteriores_cat[cat] += soma
    atual_total = sum(atual_cat.values())
    media_total = sum(anteriores_cat.values()) / quantidade

    categorias = []
    for cat in sorted(set(atual_cat) | set(anteriores_cat), key=lambda x: x.value):
        atual = atual_cat.get(cat, 0.0)
        media = anteriores_cat.get(cat, 0.0) / quantidade
        valor: float | None = None
        percentual: float | None = None
        if not em_andamento:
            valor, percentual = _variacao(atual, media)
        categorias.append(
            VariacaoCategoria(
                categoria=cat,
                atual=reais(atual),
                media_anterior=reais(media),
                variacao_valor=valor,
                variacao_percentual=percentual,
            )
        )
    if em_andamento:
        # Só descreve: as categorias vão do maior gasto até hoje para o menor.
        categorias.sort(key=lambda v: (-v.atual, v.categoria.value))
    else:
        categorias.sort(key=lambda v: (-(v.variacao_valor or 0.0), v.categoria.value))
    base = TendenciaGasto(
        meses_anteriores=sorted(linhas_anteriores),
        em_andamento=em_andamento,
        ate_o_dia=ate_o_dia,
        atual=reais(atual_total),
        media_anterior=reais(media_total),
        por_categoria=categorias,
        maiores_altas=[],
    )
    if em_andamento:
        return base

    altas = [
        v
        for v in categorias
        if (v.variacao_valor or 0.0) > 0 and v.categoria != CategoriaFinanceira.NAO_IDENTIFICADO
    ][: c.QUANTIDADE_MAIORES_ALTAS]
    valor, percentual = _variacao(atual_total, media_total)
    return base.model_copy(
        update={
            "variacao_valor": valor,
            "variacao_percentual": percentual,
            "maiores_altas": altas,
        }
    )


def pessoas_equivalentes(perfil: PerfilCasa) -> tuple[float, bool] | None:
    """Pessoas na casa com o peso de cada uma; None se o perfil não informa."""
    if perfil.adultos is not None or perfil.criancas is not None:
        total = (perfil.adultos or 0) * c.PESO_ADULTO + (perfil.criancas or 0) * c.PESO_CRIANCA
        return (total, True) if total > 0 else None
    if perfil.pessoas:
        return float(perfil.pessoas), False
    return None


def gasto_por_pessoa(total: float, perfil: PerfilCasa) -> GastoPorPessoa | None:
    pessoas = pessoas_equivalentes(perfil)
    if pessoas is None:
        return None
    quantidade, detalhado = pessoas
    return GastoPorPessoa(
        pessoas_equivalentes=quantidade, detalhado=detalhado, valor=reais(total / quantidade)
    )


def uso_meta(total: float, perfil: PerfilCasa, mes: str, hoje: date) -> UsoMeta | None:
    """Parte da meta já usada e projeção até o fim do mês pelo ritmo dos dias já passados.

    Mês já fechado: a projeção é o próprio gasto. Mês futuro: sem projeção.
    """
    if not perfil.meta_mensal:
        return None
    meta = perfil.meta_mensal
    total_dias = dias_no_mes(mes)
    mes_hoje = f"{hoje.year:04d}-{hoje.month:02d}"
    em_andamento = mes == mes_hoje
    if em_andamento:
        dias_passados = hoje.day
        projecao: float | None = projecao_do_mes(total, dias_passados, total_dias)
    elif mes < mes_hoje:
        dias_passados, projecao = total_dias, total
    else:
        dias_passados, projecao = 0, None
    return UsoMeta(
        meta=reais(meta),
        gasto=reais(total),
        percentual_usado=pct(total, meta),
        mes_em_andamento=em_andamento,
        dias_passados=dias_passados,
        dias_no_mes=total_dias,
        projecao_mes=reais(projecao) if projecao is not None else None,
        percentual_projetado=pct(projecao, meta) if projecao is not None else None,
    )


def referencia_pof(renda_mensal: float) -> c.ReferenciaPOF:
    """Classe da POF pela renda em salários mínimos; entre os extremos, a média nacional."""
    salarios = renda_mensal / c.SALARIO_MINIMO_REFERENCIA
    ate = c.REFERENCIA_POF_ATE_2_SM.ate_salarios_minimos
    acima = c.REFERENCIA_POF_ACIMA_25_SM.acima_de_salarios_minimos
    if ate is not None and salarios <= ate:
        return c.REFERENCIA_POF_ATE_2_SM
    if acima is not None and salarios > acima:
        return c.REFERENCIA_POF_ACIMA_25_SM
    return c.REFERENCIA_POF_MEDIA


def parte_renda(total: float, perfil: PerfilCasa) -> ParteRenda | None:
    if not perfil.renda_mensal:
        return None
    referencia = referencia_pof(perfil.renda_mensal)
    return ParteRenda(
        percentual=pct(total, perfil.renda_mensal),
        referencia_percentual=referencia.alimentacao_em_casa_na_despesa_total,
        referencia_classe=referencia.classe,
        referencia_fonte=c.FONTE_POF,
        aviso=c.AVISO_PARTE_RENDA,
    )
