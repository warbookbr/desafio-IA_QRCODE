"""Constantes dos indicadores: grupos de gasto, faixas, pesos e referências.

Decisões aprovadas pelo usuário em 2026-12-08 (plano 005, seção "Decisões").
Fontes (Guia Alimentar 2014 e POF 2017-2018): `docs/pesquisa/002_2026-12-08_referencias_feedback.md`.
"""

from pydantic import BaseModel

from modules.ai_categorizer.schemas import CategoriaFinanceira, ClassificacaoNOVA

# --- Para onde vai o dinheiro ---------------------------------------------------

# Itens essenciais: comida do dia a dia, limpeza e higiene.
CATEGORIAS_ESSENCIAIS = frozenset(
    {
        CategoriaFinanceira.ALIMENTACAO_BASICA,
        CategoriaFinanceira.HORTIFRUTI,
        CategoriaFinanceira.CARNES_PROTEINAS,
        CategoriaFinanceira.LATICINIOS_PADARIA,
        CategoriaFinanceira.LIMPEZA_HIGIENE,
    }
)

# Itens dispensáveis: lanches, doces e bebidas. As bebidas do grupo NOVA in natura
# (água, café, erva-mate) não são dispensáveis: contam como essenciais.
CATEGORIAS_DISPENSAVEIS = frozenset(
    {CategoriaFinanceira.LANCHES_DOCES, CategoriaFinanceira.BEBIDAS}
)
NOVA_BEBIDA_ESSENCIAL = ClassificacaoNOVA.IN_NATURA_MINIMO

# Utilidades e Outros ficam à parte (nem essencial, nem dispensável).
CATEGORIAS_A_PARTE = frozenset({CategoriaFinanceira.UTILIDADES_OUTROS})

# --- Faixas de ultraprocessados -------------------------------------------------

# Parte do valor gasto em alimentos (sem "Não identificado") que foi para
# ultraprocessados. Escolha do projeto: o Guia Alimentar não fixa percentuais
# (pesquisa 002). Até 20% é "bom"; acima de 20% até 40%, "atenção"; acima de 40%, "alto".
LIMITE_ULTRA_BOM = 20.0
LIMITE_ULTRA_ATENCAO = 40.0

# --- Gasto por pessoa -----------------------------------------------------------

# Peso de cada pessoa no gasto por pessoa quando o perfil detalha adultos e crianças.
# Se o perfil traz só o número de pessoas, cada uma pesa 1.
PESO_ADULTO = 1.0
PESO_CRIANCA = 0.5  # criança: até 12 anos
IDADE_MAXIMA_CRIANCA = 12

# --- Tendência ------------------------------------------------------------------

# O mês escolhido é comparado com a média de até 3 meses anteriores (os que têm notas).
# A tendência só aparece com pelo menos 2 meses: o escolhido e mais um anterior.
MESES_ANTERIORES_TENDENCIA = 3
MINIMO_MESES_TENDENCIA = 2

# Mês em andamento: a tendência compara o mesmo período (do dia 1 até hoje contra o dia 1
# até o mesmo dia dos meses anteriores) e só descreve, sem veredito. Não há projeção:
# compras em blocos (um rancho grande e compras menores) tornam a projeção enganosa.

# Uso da meta: a projeção do mês (marcada como estimativa) só entra no texto com pelo
# menos estes dias passados; antes disso, é instável demais.
MINIMO_DIAS_PROJECAO_META = 7

# Quantas linhas mostrar nas listas de destaque.
QUANTIDADE_MAIORES_ITENS = 5
QUANTIDADE_MAIORES_ALTAS = 3
QUANTIDADE_ULTRA_QUE_MAIS_PESAM = 5

# --- Parte da renda: referência da POF 2017-2018 ----------------------------------

# Salário mínimo usado para converter a renda informada em salários mínimos e escolher
# a classe de rendimento da POF. Decreto nº 12.797/2025 (vigente em 2026).
# Atualize os dois juntos quando mudar o salário mínimo.
SALARIO_MINIMO_REFERENCIA = 1621.00
ANO_SALARIO_MINIMO_REFERENCIA = 2026

# Fonte e números conferidos: docs/pesquisa/002_2026-12-08_referencias_feedback.md.
FONTE_POF = "IBGE, POF 2017-2018: Primeiros resultados (Tabelas 6 e 11)"


class ReferenciaPOF(BaseModel):
    """Uma classe de rendimento da POF 2017-2018.

    `alimentacao_em_casa_na_despesa_total` é CALCULADA pelo projeto: parte da
    alimentação na despesa total vezes a parte da alimentação feita em casa. Não está
    publicada assim pelo IBGE. O denominador da POF é a despesa total, não a renda.
    """

    classe: str
    ate_salarios_minimos: float | None
    acima_de_salarios_minimos: float | None
    alimentacao_na_despesa_total: float
    parte_da_alimentacao_em_casa: float
    alimentacao_em_casa_na_despesa_total: float


# A publicação só traz as classes extremas; entre elas vale a média nacional (sem
# interpolar). Números e páginas na pesquisa 002.
REFERENCIA_POF_ATE_2_SM = ReferenciaPOF(
    classe="famílias com renda de até 2 salários mínimos",
    ate_salarios_minimos=2.0,
    acima_de_salarios_minimos=None,
    alimentacao_na_despesa_total=22.0,
    parte_da_alimentacao_em_casa=79.4,
    alimentacao_em_casa_na_despesa_total=17.5,  # calculado pelo projeto
)
REFERENCIA_POF_MEDIA = ReferenciaPOF(
    classe="famílias brasileiras, na média",
    ate_salarios_minimos=None,
    acima_de_salarios_minimos=None,
    alimentacao_na_despesa_total=14.2,
    parte_da_alimentacao_em_casa=67.2,
    alimentacao_em_casa_na_despesa_total=9.5,  # calculado pelo projeto
)
REFERENCIA_POF_ACIMA_25_SM = ReferenciaPOF(
    classe="famílias com renda de mais de 25 salários mínimos",
    ate_salarios_minimos=None,
    acima_de_salarios_minimos=25.0,
    alimentacao_na_despesa_total=7.6,
    parte_da_alimentacao_em_casa=49.7,
    alimentacao_em_casa_na_despesa_total=3.8,  # calculado pelo projeto
)

AVISO_PARTE_RENDA = (
    "Referência, não régua: a POF mede a parte da despesa total (não da renda) gasta com "
    "alimentação em casa, e a nota mostra só as compras de mercado."
)

# --- Limites que o painel mostra --------------------------------------------------

LIMITES = [
    "O resumo avalia a qualidade das compras da casa pelo valor gasto, não o que cada pessoa come.",
    "É uma orientação geral e não substitui um nutricionista.",
]
