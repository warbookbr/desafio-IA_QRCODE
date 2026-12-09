"""Indicadores nutricionais pela escala NOVA, medidos em reais.

Base: valor gasto em alimentos, sem os itens "Não identificado". O valor que ficou de
fora é informado à parte.
"""

from collections import defaultdict
from collections.abc import Mapping, Sequence

from modules.ai_categorizer.schemas import CategoriaFinanceira, ClassificacaoNOVA
from modules.indicadores import constantes as c
from modules.indicadores.comum import fatia, pct, reais
from modules.indicadores.financeiro import maiores_itens
from modules.indicadores.schemas import (
    FaixaUltraprocessados,
    IndicadoresNutricionais,
    ItemAgregado,
    TendenciaUltraprocessados,
    ValorClassificado,
    ValorGrupoNova,
)

# Grupos NOVA que entram na base (alimentos classificados).
GRUPOS_DA_BASE = (
    ClassificacaoNOVA.IN_NATURA_MINIMO,
    ClassificacaoNOVA.INGREDIENTE_CULINARIO,
    ClassificacaoNOVA.PROCESSADO,
    ClassificacaoNOVA.ULTRAPROCESSADO,
)


def entra_na_base(linha: ValorClassificado) -> bool:
    return linha.eh_alimento and linha.classificacao_nutricional in GRUPOS_DA_BASE


def eh_nao_identificado(linha: ValorClassificado) -> bool:
    """Item que o classificador não reconheceu: não se sabe nem se é alimento."""
    return linha.classificacao_nutricional == ClassificacaoNOVA.NAO_IDENTIFICADO


def faixa_ultraprocessados(percentual: float) -> FaixaUltraprocessados:
    if percentual <= c.LIMITE_ULTRA_BOM:
        return FaixaUltraprocessados.BOM
    if percentual <= c.LIMITE_ULTRA_ATENCAO:
        return FaixaUltraprocessados.ATENCAO
    return FaixaUltraprocessados.ALTO


def percentual_ultraprocessados(linhas: Sequence[ValorClassificado]) -> float | None:
    base = sum(linha.valor for linha in linhas if entra_na_base(linha))
    if base <= 0:
        return None
    ultra = sum(
        linha.valor
        for linha in linhas
        if entra_na_base(linha)
        and linha.classificacao_nutricional == ClassificacaoNOVA.ULTRAPROCESSADO
    )
    return pct(ultra, base)


def tendencia_ultraprocessados(
    linhas_mes: Sequence[ValorClassificado],
    linhas_anteriores: Mapping[str, Sequence[ValorClassificado]],
) -> TendenciaUltraprocessados | None:
    """Parte de ultraprocessados no mês contra a média das partes dos meses anteriores.

    Só entram os meses com alimentos identificados; sem nenhum anterior, não há tendência.
    """
    atual = percentual_ultraprocessados(linhas_mes)
    anteriores = {
        mes: p
        for mes, linhas in linhas_anteriores.items()
        if (p := percentual_ultraprocessados(linhas)) is not None
    }
    if atual is None or len(anteriores) + 1 < c.MINIMO_MESES_TENDENCIA:
        return None
    media = round(sum(anteriores.values()) / len(anteriores), 1)
    return TendenciaUltraprocessados(
        meses_anteriores=sorted(anteriores),
        percentual_atual=atual,
        media_anterior=media,
        variacao_pontos=round(atual - media, 1),
    )


def calcular_nutricional(
    linhas: Sequence[ValorClassificado],
    itens: list[ItemAgregado],
    linhas_anteriores: Mapping[str, Sequence[ValorClassificado]] | None = None,
) -> IndicadoresNutricionais:
    somas: dict[ClassificacaoNOVA, float] = defaultdict(float)
    hortifruti = 0.0
    fora = 0.0
    for linha in linhas:
        if entra_na_base(linha):
            somas[linha.classificacao_nutricional] += linha.valor
            if (
                linha.categoria_financeira == CategoriaFinanceira.HORTIFRUTI
                and linha.classificacao_nutricional == ClassificacaoNOVA.IN_NATURA_MINIMO
            ):
                hortifruti += linha.valor
        elif eh_nao_identificado(linha):
            fora += linha.valor
    base = sum(somas.values())

    por_grupo = [
        ValorGrupoNova(grupo=grupo, valor=reais(somas[grupo]), percentual=pct(somas[grupo], base))
        for grupo in GRUPOS_DA_BASE
        if somas.get(grupo, 0.0) > 0
    ]
    percentual = pct(somas[ClassificacaoNOVA.ULTRAPROCESSADO], base) if base > 0 else None
    ultra = [
        item
        for item in itens
        if entra_na_base(item)
        and item.classificacao_nutricional == ClassificacaoNOVA.ULTRAPROCESSADO
    ]
    return IndicadoresNutricionais(
        base_valor=reais(base),
        por_grupo=por_grupo,
        percentual_ultraprocessados=percentual,
        faixa_ultraprocessados=faixa_ultraprocessados(percentual)
        if percentual is not None
        else None,
        tendencia=tendencia_ultraprocessados(linhas, linhas_anteriores or {}),
        ultraprocessados_que_mais_pesam=maiores_itens(ultra, c.QUANTIDADE_ULTRA_QUE_MAIS_PESAM),
        hortifruti_in_natura=fatia(hortifruti, base) if base > 0 else None,
        # Parte do que ficou fora sobre a base mais o que ficou fora.
        nao_identificado=fatia(fora, base + fora),
    )
