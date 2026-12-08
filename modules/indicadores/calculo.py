"""Monta os indicadores do período (um mês) e de uma nota a partir dos agregados."""

from collections import defaultdict
from datetime import date
from typing import Any

from modules.indicadores import constantes as c
from modules.indicadores.comum import meses_anteriores_com_dados, reais
from modules.indicadores.financeiro import (
    divisao,
    gasto_por_pessoa,
    maiores_itens,
    parte_renda,
    por_categoria,
    tendencia,
    uso_meta,
)
from modules.indicadores.nutricional import calcular_nutricional, percentual_ultraprocessados
from modules.indicadores.schemas import (
    GastoAteODia,
    IndicadoresFinanceiros,
    IndicadoresNota,
    IndicadoresPeriodo,
    ItemAgregado,
    LinhaAgregada,
    PerfilCasa,
    PontoMensal,
)

MESES_NA_SERIE = 12


def calcular_indicadores_periodo(
    mes: str,
    linhas: list[LinhaAgregada],
    itens_do_mes: list[ItemAgregado],
    perfil: PerfilCasa | None,
    hoje: date,
    gastos_ate_o_dia: list[GastoAteODia],
) -> IndicadoresPeriodo:
    """Indicadores do mês `mes` (AAAA-MM).

    `linhas`: agregados de todos os meses (o cálculo separa o mês e os anteriores).
    `itens_do_mes`: valor por item no mês. `hoje` define se o mês está em andamento.
    `gastos_ate_o_dia`: gasto por mês e categoria do dia 1 até `hoje.day`, usado só na
    tendência do mês em andamento (num mês fechado, pode ser vazio).
    Base dos valores: soma dos itens (`itens_nota.valor_total`).
    """
    perfil = perfil or PerfilCasa()
    por_mes: dict[str, list[LinhaAgregada]] = defaultdict(list)
    for linha in linhas:
        por_mes[linha.mes].append(linha)
    linhas_mes = por_mes.get(mes, [])
    anteriores = {
        m: por_mes[m]
        for m in meses_anteriores_com_dados(mes, por_mes, c.MESES_ANTERIORES_TENDENCIA)
    }
    total = sum(linha.valor for linha in linhas_mes)

    financeiro = IndicadoresFinanceiros(
        total_itens=reais(total),
        por_categoria=por_categoria(linhas_mes),
        divisao=divisao(linhas_mes),
        maiores_itens=maiores_itens(itens_do_mes, c.QUANTIDADE_MAIORES_ITENS),
        tendencia=tendencia(linhas_mes, anteriores, mes, hoje, gastos_ate_o_dia),
        gasto_por_pessoa=gasto_por_pessoa(total, perfil) if total > 0 else None,
        uso_meta=uso_meta(total, perfil, mes, hoje),
        parte_renda=parte_renda(total, perfil),
    )
    return IndicadoresPeriodo(
        mes=mes,
        mes_em_andamento=mes == f"{hoje.year:04d}-{hoje.month:02d}",
        meses_disponiveis=sorted(por_mes),
        financeiro=financeiro,
        nutricional=calcular_nutricional(linhas_mes, itens_do_mes, anteriores),
        limites=list(c.LIMITES),
        serie_mensal=serie_mensal(mes, por_mes),
    )


def serie_mensal(mes: str, por_mes: dict[str, list[LinhaAgregada]]) -> list[PontoMensal]:
    """Total dos itens e parte de ultraprocessados de cada mês com notas, até `mes`."""
    meses = [m for m in sorted(por_mes) if m <= mes][-MESES_NA_SERIE:]
    return [
        PontoMensal(
            mes=m,
            total_itens=reais(sum(linha.valor for linha in por_mes[m])),
            percentual_ultraprocessados=percentual_ultraprocessados(por_mes[m]),
        )
        for m in meses
    ]


def calcular_indicadores_nota(itens: list[dict[str, Any]]) -> IndicadoresNota:
    """Indicadores de uma nota a partir dos itens já classificados (sem perfil nem tendência)."""
    agregados = [
        ItemAgregado(
            nome=item.get("nome_padronizado") or item.get("descricao_original") or "Item",
            categoria_financeira=item["categoria_financeira"],
            classificacao_nutricional=item["classificacao_nutricional"],
            eh_alimento=bool(item["eh_alimento"]),
            valor=item["valor_total"],
        )
        for item in itens
    ]
    total = sum(item.valor for item in agregados)
    financeiro = IndicadoresFinanceiros(
        total_itens=reais(total),
        por_categoria=por_categoria(agregados),
        divisao=divisao(agregados),
        maiores_itens=maiores_itens(agregados, c.QUANTIDADE_MAIORES_ITENS),
    )
    return IndicadoresNota(
        financeiro=financeiro, nutricional=calcular_nutricional(agregados, agregados)
    )
