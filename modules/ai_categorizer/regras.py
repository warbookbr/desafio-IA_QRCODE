"""Plano B por regras: classifica por palavras-chave quando não há outro classificador."""

from modules.ai_categorizer.schemas import (
    CategoriaFinanceira,
    ClassificacaoNOVA,
    ItemCategorizadoIA,
)

# Muda quando as regras mudam: entradas de cache com outra versão são refeitas.
VERSAO_REGRAS = "regras-2026-12-08b"

REGRAS_NAO_ALIMENTO = (
    "DETERG",
    "SABAO",
    "SABONETE",
    "SHAMPOO",
    "PAPEL HIG",
    "DESINFET",
    "AGUA SANIT",
    "ESPONJA",
    "CREME DENTAL",
    "SACOLA",
    "PILHA",
    "LAMPADA",
)
REGRAS_ULTRAPROCESSADO = (
    "REFRIG",
    "COCA",
    "GUARANA",
    "SALGADINHO",
    "BISCOITO RECH",
    "SALSICHA",
    "MORTADELA",
    "LINGUICA",
    "NUGGET",
    "MIOJO",
    "INSTANTANEO",
    "ACHOCOLAT",
)
REGRAS_EMBUTIDOS = ("SALSICHA", "MORTADELA", "LINGUICA", "NUGGET")
REGRAS_PROCESSADO = ("QUEIJO", "PRESUNTO", "PAO FRANCES", "EXTRATO", "CONSERVA", "SARDINHA")
REGRAS_INGREDIENTE = ("OLEO", "AZEITE", "MANTEIGA", "ACUCAR", "SAL REFINADO")
REGRAS_PROTEINA = ("CARNE", "FRANGO", "PATINHO", "ALCATRA", "PEIXE", "OVO")
REGRAS_HORTIFRUTI = ("BANANA", "MACA", "TOMATE", "CEBOLA", "ALFACE", "BATATA")


def classificar_por_regras(descricao: str) -> ItemCategorizadoIA:
    """Classificação determinística por palavras-chave (plano B)."""
    upper = descricao.upper()
    nome = " ".join(descricao.title().split())

    if any(k in upper for k in REGRAS_NAO_ALIMENTO):
        return ItemCategorizadoIA(
            descricao_original=descricao,
            nome_padronizado=nome,
            eh_alimento=False,
            categoria_financeira=CategoriaFinanceira.LIMPEZA_HIGIENE,
            classificacao_nutricional=ClassificacaoNOVA.NAO_APLICAVEL,
        )
    if any(k in upper for k in REGRAS_ULTRAPROCESSADO):
        if any(b in upper for b in ("REFRIG", "COCA", "GUARANA")):
            cat = CategoriaFinanceira.BEBIDAS
        elif any(e in upper for e in REGRAS_EMBUTIDOS):
            # Embutidos são gasto com carnes, como no modelo próprio.
            cat = CategoriaFinanceira.CARNES_PROTEINAS
        else:
            cat = CategoriaFinanceira.LANCHES_DOCES
        return ItemCategorizadoIA(
            descricao_original=descricao,
            nome_padronizado=nome,
            eh_alimento=True,
            categoria_financeira=cat,
            classificacao_nutricional=ClassificacaoNOVA.ULTRAPROCESSADO,
        )
    if any(k in upper for k in REGRAS_PROCESSADO):
        return ItemCategorizadoIA(
            descricao_original=descricao,
            nome_padronizado=nome,
            eh_alimento=True,
            categoria_financeira=CategoriaFinanceira.LATICINIOS_PADARIA,
            classificacao_nutricional=ClassificacaoNOVA.PROCESSADO,
        )
    if any(k in upper for k in REGRAS_INGREDIENTE):
        return ItemCategorizadoIA(
            descricao_original=descricao,
            nome_padronizado=nome,
            eh_alimento=True,
            categoria_financeira=CategoriaFinanceira.ALIMENTACAO_BASICA,
            classificacao_nutricional=ClassificacaoNOVA.INGREDIENTE_CULINARIO,
        )
    if any(k in upper for k in REGRAS_PROTEINA):
        cat = CategoriaFinanceira.CARNES_PROTEINAS
    elif any(k in upper for k in REGRAS_HORTIFRUTI):
        cat = CategoriaFinanceira.HORTIFRUTI
    else:
        # Sem regra que reconheça o item: melhor admitir do que adivinhar "in natura".
        # Conta como alimento para aparecer, separado, no gráfico da escala NOVA.
        return ItemCategorizadoIA(
            descricao_original=descricao,
            nome_padronizado=nome,
            eh_alimento=True,
            categoria_financeira=CategoriaFinanceira.NAO_IDENTIFICADO,
            classificacao_nutricional=ClassificacaoNOVA.NAO_IDENTIFICADO,
        )

    return ItemCategorizadoIA(
        descricao_original=descricao,
        nome_padronizado=nome,
        eh_alimento=True,
        categoria_financeira=cat,
        classificacao_nutricional=ClassificacaoNOVA.IN_NATURA_MINIMO,
    )
