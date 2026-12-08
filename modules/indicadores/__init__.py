"""Indicadores financeiros e nutricionais, só com Python puro (sem banco, rede ou IA).

Recebe os agregados do `storage` e o perfil da casa; devolve schemas Pydantic.
"""

from modules.indicadores.calculo import calcular_indicadores_nota, calcular_indicadores_periodo
from modules.indicadores.comum import dias_passados_se_em_andamento
from modules.indicadores.schemas import (
    GastoAteODia,
    IndicadoresNota,
    IndicadoresPeriodo,
    ItemAgregado,
    LinhaAgregada,
    PerfilCasa,
)

__all__ = [
    "GastoAteODia",
    "IndicadoresNota",
    "IndicadoresPeriodo",
    "ItemAgregado",
    "LinhaAgregada",
    "PerfilCasa",
    "calcular_indicadores_nota",
    "calcular_indicadores_periodo",
    "dias_passados_se_em_andamento",
]
