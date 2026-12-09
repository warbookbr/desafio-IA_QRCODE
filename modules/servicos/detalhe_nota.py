"""Detalhe de uma nota lida, para o painel e o agente de terminal: itens do maior para o menor valor, a faixa de
destaques, a frase da nota, quantos itens cada origem classificou e quais têm certeza baixa.

Tudo é recalculado dos itens guardados a cada leitura, então vale também para as notas
lidas antes desta versão. Só orquestra: os cálculos ficam em `indicadores` e
`ai_categorizer`.
"""

from typing import Any

from modules.ai_categorizer.classifier import resumir_procedencia
from modules.ai_categorizer.feedback import texto_nota_pelo_codigo
from modules.ai_categorizer.revisao import certeza_baixa
from modules.indicadores import calcular_destaques_nota


def detalhar_nota(nota: dict[str, Any]) -> dict[str, Any]:
    # `certeza_baixa`: o selo "baixa" da tabela, pelo mesmo critério que manda o item para
    # a revisão do agente de terminal.
    itens = sorted(
        (
            {**item, "certeza_baixa": certeza_baixa(item.get("certeza_categoria"))}
            for item in nota.get("itens") or []
        ),
        key=lambda item: -item["valor_total"],
    )
    destaques = calcular_destaques_nota(itens)
    return {
        **nota,
        "itens": itens,
        "destaques": destaques.model_dump(mode="json"),
        "frase": texto_nota_pelo_codigo(destaques),
        "procedencia": [c.model_dump(mode="json") for c in resumir_procedencia(itens)],
    }


def resposta_de_leitura(duplicada: bool, nota: dict[str, Any]) -> dict[str, Any]:
    return {"duplicada": duplicada, "nota": detalhar_nota(nota)}
