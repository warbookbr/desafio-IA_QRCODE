"""Prompts da IA externa. Hoje só o texto de feedback usa IA externa (Gemini).

Os itens são classificados pelo modelo próprio (`modelo_proprio.py`), sem prompt.
A IA só reescreve o texto montado pelo código, a partir dos mesmos indicadores.
Privacidade: a renda em reais nunca entra no prompt, só percentuais já calculados.
"""

import json
from typing import Any


def montar_prompt_reescrita(texto_codigo: str, indicadores: dict[str, Any], assunto: str) -> str:
    """Pede à IA para reescrever o feedback sem acrescentar números nem fatos.

    `indicadores` já vem sem a renda em reais (os schemas de indicadores não a guardam).
    """
    return (
        f"Você recebe o feedback de {assunto} de compras de mercado, montado por um programa, "
        "e os indicadores que o originaram. Reescreva o texto em português do Brasil, em "
        "frases curtas e tom neutro (no máximo 6 frases). Regras: use só os números que "
        "aparecem no texto original, escritos do mesmo jeito; não acrescente números, "
        "fatos, diagnósticos de saúde nem julgamentos; mantenha os avisos de limite. "
        'Responda só com JSON no formato {"texto": "..."}.\n'
        f"Texto original: {texto_codigo}\n"
        f"Indicadores: {json.dumps(indicadores, ensure_ascii=False)}"
    )
