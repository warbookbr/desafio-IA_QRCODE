"""Indicadores financeiros e nutricionais, só com Python puro (sem banco, rede ou IA).

Recebe os agregados do `storage` e o perfil da casa; devolve schemas Pydantic.
"""

from modules.indicadores.calculo import calcular_indicadores_nota, calcular_indicadores_periodo
from modules.indicadores.schemas import (
    IndicadoresNota,
    IndicadoresPeriodo,
    ItemAgregado,
    LinhaAgregada,
    PerfilCasa,
)

__all__ = [
    "IndicadoresNota",
    "IndicadoresPeriodo",
    "ItemAgregado",
    "LinhaAgregada",
    "PerfilCasa",
    "calcular_indicadores_nota",
    "calcular_indicadores_periodo",
]
