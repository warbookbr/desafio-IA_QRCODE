"""Prompts da IA externa. Hoje só o diagnóstico da nota usa IA externa (Gemini).

Os itens são classificados pelo modelo próprio (`modelo_proprio.py`), sem prompt.
"""

import json
from typing import Any


def montar_prompt_diagnostico(
    estabelecimento: str,
    valor_total: float,
    resumo_financeiro: dict[str, float],
    resumo_nova: dict[str, float],
) -> str:
    """Monta o prompt para o feedback textual financeiro e nutricional da nota."""
    payload: dict[str, Any] = {
        "estabelecimento": estabelecimento,
        "valor_total_nota": round(valor_total, 2),
        "gastos_por_categoria": resumo_financeiro,
        "gastos_alimentos_escala_nova": resumo_nova,
    }
    return (
        "Com base nos dados resumidos desta compra, escreva um diagnóstico objetivo em português "
        "(máximo 4 frases) cobrindo: 1) maior peso financeiro na nota; 2) equilíbrio nutricional pela "
        "escala NOVA (proporção de in natura vs. ultraprocessados, considerando apenas alimentos); "
        "3) uma recomendação prática para a próxima compra.\n"
        f"Dados: {json.dumps(payload, ensure_ascii=False)}"
    )
