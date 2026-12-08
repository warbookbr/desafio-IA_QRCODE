"""Módulo de categorização financeira/nutricional (escala NOVA) e texto de feedback."""

from typing import Any

from modules.ai_categorizer.classifier import categorizar_itens
from modules.ai_categorizer.schemas import (
    CategoriaFinanceira,
    ClassificacaoNOVA,
    ItemCategorizadoIA,
)

__all__ = [
    "CategoriaFinanceira",
    "ClassificacaoNOVA",
    "ItemCategorizadoIA",
    "categorizar_itens",
    "feedback_nota",
    "feedback_periodo",
    "gerar_diagnostico_nota",
]

_DE_FEEDBACK = {"feedback_nota", "feedback_periodo", "gerar_diagnostico_nota"}


def __getattr__(nome: str) -> Any:
    # Import tardio: `feedback` usa `modules.indicadores`, que usa os schemas deste
    # pacote. Importar aqui no topo criaria um ciclo.
    if nome in _DE_FEEDBACK:
        from modules.ai_categorizer import feedback

        return getattr(feedback, nome)
    raise AttributeError(f"module {__name__!r} has no attribute {nome!r}")
