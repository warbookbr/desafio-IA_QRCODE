"""Prompts do sistema para classificação de itens e diagnóstico de compras."""

import json
from typing import Any

SYSTEM_CLASSIFICACAO = """Você é um especialista em finanças pessoais e nutrição (Guia Alimentar para a População Brasileira - escala NOVA).
Para cada item abreviado de cupom fiscal (NFC-e):
1. Padronize o nome do produto para português claro e legível (`nome_padronizado`).
2. Defina `eh_alimento` como True apenas para alimentos e bebidas ingeríveis; False para limpeza, higiene, utilidades, sacolas, etc.
3. Classifique na `categoria_financeira` mais adequada.
4. Classifique na `classificacao_nutricional` pela escala NOVA:
   - In natura / Minimamente processado: frutas, legumes, arroz, feijão, carnes frescas, ovos, leite, café em pó.
   - Ingrediente culinário processado: óleo, azeite, manteiga, açúcar, sal.
   - Alimento processado: queijo, pão francês, conservas, extrato de tomate.
   - Alimento ultraprocessado: refrigerante, salgadinho, biscoito recheado, embutidos (salsicha/mortadela), macarrão instantâneo, achocolatado.
   - Não aplicável (Não alimento): sempre que `eh_alimento` for False.
5. Se não for possível identificar o produto com segurança, use "Não identificado" na categoria e na classificação nutricional, em vez de adivinhar.
Mantenha exatamente a string original em `descricao_original`."""


def montar_prompt_lote(descricoes: list[str]) -> str:
    """Monta o prompt com a lista de descrições para classificação em lote."""
    return (
        "Classifique os seguintes itens extraídos de uma NFC-e brasileira:\n"
        f"{json.dumps(descricoes, ensure_ascii=False)}"
    )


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
