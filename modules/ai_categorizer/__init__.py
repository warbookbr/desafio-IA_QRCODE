"""Módulo de categorização financeira/nutricional (escala NOVA) e diagnóstico IA."""

from modules.ai_categorizer.classifier import categorizar_itens, gerar_diagnostico_nota
from modules.ai_categorizer.schemas import (
    CategoriaFinanceira,
    ClassificacaoNOVA,
    ItemCategorizadoIA,
    LoteCategorizadoIA,
)

__all__ = [
    "CategoriaFinanceira",
    "ClassificacaoNOVA",
    "ItemCategorizadoIA",
    "LoteCategorizadoIA",
    "categorizar_itens",
    "gerar_diagnostico_nota",
]
