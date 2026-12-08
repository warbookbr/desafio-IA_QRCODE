"""Prompts da IA externa (qualquer serviço compatível com a OpenAI, configurado no `.env`).

Hoje só o texto de feedback usa a IA externa.

Os itens são classificados pelo modelo próprio (`modelo_proprio.py`), sem prompt.
A IA só reescreve o texto montado pelo código, a partir dos mesmos indicadores.
Privacidade: a renda em reais nunca entra no prompt, só percentuais já calculados.
"""

import json
from typing import Any

# Troque ao mudar o prompt: a versão entra na chave do cache dos textos reescritos, e os
# textos guardados com a versão antiga deixam de ser usados.
VERSAO_PROMPT_REESCRITA = "reescrita-2026-12-08c"


def montar_prompt_reescrita(
    texto_codigo: str, indicadores: dict[str, Any], assunto: str, maximo_frases: int
) -> str:
    """Pede à IA para reescrever o feedback sem acrescentar números nem fatos.

    `indicadores` já vem sem a renda em reais (os schemas de indicadores não a guardam).
    """
    return (
        f"Você recebe o feedback de {assunto} de compras de mercado, montado por um programa, "
        "e os indicadores que o originaram. Reescreva o texto em português do Brasil claro, "
        f"em no máximo {maximo_frases} frases curtas e tom neutro, sem travessões. "
        "Regras: use só os números que aparecem no texto original, escritos do mesmo jeito; "
        "não acrescente números, fatos, diagnósticos de saúde, julgamentos nem avisos; "
        "não repita o que os indicadores já mostram e o texto original não diz; "
        "mantenha o foco do original (o que mudou e o que puxou a diferença) e não troque "
        "acima por abaixo, a mais por a menos, nem um mês em andamento por um mês fechado. "
        'Responda só com JSON no formato {"texto": "..."}.\n'
        f"Texto original: {texto_codigo}\n"
        f"Indicadores: {json.dumps(indicadores, ensure_ascii=False, sort_keys=True)}"
    )
