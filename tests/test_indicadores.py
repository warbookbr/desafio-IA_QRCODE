"""Testes do módulo de indicadores com números conhecidos (REQ-04 e REQ-05)."""

from datetime import date

import pytest
from pydantic import ValidationError

from modules.indicadores import (
    GastoAteODia,
    ItemAgregado,
    LinhaAgregada,
    PerfilCasa,
    calcular_indicadores_nota,
    calcular_indicadores_periodo,
)
from modules.indicadores import constantes as c
from modules.indicadores.financeiro import referencia_pof
from modules.indicadores.nutricional import faixa_ultraprocessados

IN_NATURA = "In natura / Minimamente processado"
INGREDIENTE = "Ingrediente culinário processado"
PROCESSADO = "Alimento processado"
ULTRA = "Alimento ultraprocessado"
NAO_ALIMENTO = "Não aplicável (Não alimento)"
NAO_ID = "Não identificado"

HOJE = date(2026, 12, 10)  # 10 de 31 dias passados em dezembro


def linha(mes, categoria, nova, valor, eh_alimento=True):
    return LinhaAgregada(
        mes=mes,
        categoria_financeira=categoria,
        classificacao_nutricional=nova,
        eh_alimento=eh_alimento,
        valor=valor,
    )


def item(nome, categoria, nova, valor, eh_alimento=True):
    return ItemAgregado(
        nome=nome,
        categoria_financeira=categoria,
        classificacao_nutricional=nova,
        eh_alimento=eh_alimento,
        valor=valor,
    )


# Dezembro (mês escolhido), total R$ 400:
#   Hortifruti in natura 60, Carnes in natura 100, Lanches ultra 80, Bebidas in natura
#   (água/café) 20, Bebidas ultra 40, Limpeza 50, Utilidades 30, Não identificado 20.
#   Base nutricional: 60 + 100 + 80 + 20 + 40 = 300; ultra = 120 (40%).
DEZEMBRO = [
    linha("2026-12", "Hortifruti", IN_NATURA, 60.0),
    linha("2026-12", "Carnes e Proteínas", IN_NATURA, 100.0),
    linha("2026-12", "Lanches e Doces", ULTRA, 80.0),
    linha("2026-12", "Bebidas", IN_NATURA, 20.0),
    linha("2026-12", "Bebidas", ULTRA, 40.0),
    linha("2026-12", "Limpeza e Higiene", NAO_ALIMENTO, 50.0, eh_alimento=False),
    linha("2026-12", "Utilidades e Outros", NAO_ALIMENTO, 30.0, eh_alimento=False),
    linha("2026-12", NAO_ID, NAO_ID, 20.0),
]
ITENS_DEZEMBRO = [
    item("Picanha", "Carnes e Proteínas", IN_NATURA, 100.0),
    item("Biscoito", "Lanches e Doces", ULTRA, 80.0),
    item("Banana", "Hortifruti", IN_NATURA, 60.0),
    item("Detergente", "Limpeza e Higiene", NAO_ALIMENTO, 50.0, eh_alimento=False),
    item("Refrigerante", "Bebidas", ULTRA, 40.0),
    item("Panela", "Utilidades e Outros", NAO_ALIMENTO, 30.0, eh_alimento=False),
    item("Cafe", "Bebidas", IN_NATURA, 20.0),
    item("Xyz", NAO_ID, NAO_ID, 20.0),
]
# Meses anteriores: setembro 300 (ultra 30 de 300 = 10%) e novembro 200 (ultra 100 de 200
# = 50%). Outubro sem notas: a média usa só os meses com notas (300 + 200) / 2 = 250.
ANTERIORES = [
    linha("2026-09", "Carnes e Proteínas", IN_NATURA, 270.0),
    linha("2026-09", "Lanches e Doces", ULTRA, 30.0),
    linha("2026-11", "Carnes e Proteínas", IN_NATURA, 100.0),
    linha("2026-11", "Lanches e Doces", ULTRA, 100.0),
    # Agosto fica fora da janela de 3 meses (setembro, outubro, novembro).
    linha("2026-08", "Hortifruti", IN_NATURA, 9999.0),
]


def ate(mes, categoria, valor):
    return GastoAteODia(mes=mes, categoria_financeira=categoria, valor=valor)


# Gasto do dia 1 até o dia 10 (HOJE), como a consulta do `storage` devolve.
# Dezembro: todas as notas até agora (400). Setembro: rancho grande no começo, 200 de
# carnes e 10 de lanches (210). Novembro: 80 de carnes e 50 de lanches (130).
# Média até o dia 10: (210 + 130) / 2 = 170. Agosto fica fora da janela.
ATE_DIA_10 = [
    ate("2026-12", "Hortifruti", 60.0),
    ate("2026-12", "Carnes e Proteínas", 100.0),
    ate("2026-12", "Lanches e Doces", 80.0),
    ate("2026-12", "Bebidas", 60.0),
    ate("2026-12", "Limpeza e Higiene", 50.0),
    ate("2026-12", "Utilidades e Outros", 30.0),
    ate("2026-12", NAO_ID, 20.0),
    ate("2026-09", "Carnes e Proteínas", 200.0),
    ate("2026-09", "Lanches e Doces", 10.0),
    ate("2026-11", "Carnes e Proteínas", 80.0),
    ate("2026-11", "Lanches e Doces", 50.0),
    ate("2026-08", "Hortifruti", 9999.0),
]


def periodo(perfil=None, linhas=None, itens=None, mes="2026-12", hoje=HOJE, ate_o_dia=None):
    return calcular_indicadores_periodo(
        mes,
        DEZEMBRO + ANTERIORES if linhas is None else linhas,
        ITENS_DEZEMBRO if itens is None else itens,
        perfil,
        hoje,
        ATE_DIA_10 if ate_o_dia is None else ate_o_dia,
    )


def test_para_onde_vai_o_dinheiro():
    fin = periodo().financeiro
    assert fin.total_itens == 400.0
    assert [c.categoria.value for c in fin.por_categoria][:2] == [
        "Carnes e Proteínas",
        "Lanches e Doces",
    ]
    assert fin.por_categoria[0].percentual == 25.0
    # Essenciais: 60 + 100 + 20 (bebida in natura) + 50 = 230 (57,5%).
    assert fin.divisao.essenciais.valor == 230.0
    assert fin.divisao.essenciais.percentual == 57.5
    # Dispensáveis: 80 + 40 (bebida ultra) = 120 (30%).
    assert fin.divisao.dispensaveis.valor == 120.0
    assert fin.divisao.dispensaveis.percentual == 30.0
    assert fin.divisao.outros.valor == 30.0
    assert fin.divisao.nao_identificado.valor == 20.0


def test_maiores_gastos():
    fin = periodo().financeiro
    assert [i.nome for i in fin.maiores_itens] == [
        "Picanha",
        "Biscoito",
        "Banana",
        "Detergente",
        "Refrigerante",
    ]


FECHADO = date(2027, 1, 5)  # dezembro já fechado


def test_tendencia_de_mes_fechado_compara_o_gasto_real():
    # Mês fechado: o gasto do mês inteiro (as linhas de "até o dia" não entram).
    tend = periodo(hoje=FECHADO).financeiro.tendencia
    assert tend is not None
    assert tend.meses_anteriores == ["2026-09", "2026-11"]
    assert (tend.em_andamento, tend.ate_o_dia) == (False, None)
    assert tend.atual == 400.0
    assert tend.media_anterior == 250.0
    assert tend.variacao_valor == 150.0
    assert tend.variacao_percentual == 60.0
    # Lanches: 80 contra (30 + 100) / 2 = 65 -> +15. Carnes: 100 contra 185 -> -85.
    lanches = next(v for v in tend.por_categoria if v.categoria.value == "Lanches e Doces")
    assert (lanches.atual, lanches.media_anterior) == (80.0, 65.0)
    assert (lanches.variacao_valor, lanches.variacao_percentual) == (15.0, 23.1)
    # Maiores altas: Hortifruti +60, Limpeza +50, Bebidas +60 -> ordenadas pelo valor.
    assert [a.categoria.value for a in tend.maiores_altas] == [
        "Bebidas",
        "Hortifruti",
        "Limpeza e Higiene",
    ]


def test_tendencia_de_mes_em_andamento_compara_o_mesmo_periodo():
    # Dia 10: 400 até hoje contra a média até o dia 10 dos anteriores, (210 + 130) / 2.
    tend = periodo().financeiro.tendencia
    assert tend is not None
    assert (tend.em_andamento, tend.ate_o_dia) == (True, 10)
    assert tend.meses_anteriores == ["2026-09", "2026-11"]
    assert (tend.atual, tend.media_anterior) == (400.0, 170.0)
    # Só descreve: sem variação, sem percentual e sem maiores altas.
    assert tend.variacao_valor is None and tend.variacao_percentual is None
    assert tend.maiores_altas == []


def test_categorias_do_mes_em_andamento_sem_veredito():
    tend = periodo().financeiro.tendencia
    # Do maior gasto até hoje para o menor; a média é do mesmo período.
    assert [(v.categoria.value, v.atual, v.media_anterior) for v in tend.por_categoria][:3] == [
        ("Carnes e Proteínas", 100.0, 140.0),
        ("Lanches e Doces", 80.0, 30.0),
        ("Bebidas", 60.0, 0.0),
    ]
    assert all(
        v.variacao_valor is None and v.variacao_percentual is None for v in tend.por_categoria
    )
    assert "Hortifruti" not in [
        v.categoria.value for v in tend.por_categoria if v.media_anterior > 0
    ]


def test_tendencia_de_mes_em_andamento_ja_aparece_no_primeiro_dia():
    # Sem projeção, não há por que esconder a tendência nos primeiros dias.
    ate_dia_1 = [ate("2026-12", "Hortifruti", 30.0), ate("2026-11", "Hortifruti", 45.0)]
    tend = periodo(hoje=date(2026, 12, 1), ate_o_dia=ate_dia_1).financeiro.tendencia
    assert tend is not None
    assert (tend.ate_o_dia, tend.atual) == (1, 30.0)
    # Setembro tem notas, mas nenhuma até o dia 1: entra com zero na média.
    assert tend.media_anterior == 22.5


def test_tendencia_de_ultraprocessados_nao_e_projetada():
    # É percentual: com poucos dias ou mês fechado, o mesmo valor.
    poucos = periodo(hoje=date(2026, 12, 2)).nutricional.tendencia
    fechado = periodo(hoje=FECHADO).nutricional.tendencia
    assert poucos is not None and poucos == fechado


def test_sem_meses_anteriores_nao_ha_tendencia():
    ind = periodo(linhas=DEZEMBRO)
    assert ind.financeiro.tendencia is None
    assert ind.nutricional.tendencia is None


def test_sem_notas_no_mes_nao_ha_tendencia():
    ind = periodo(linhas=ANTERIORES, itens=[])
    assert ind.financeiro.total_itens == 0
    assert ind.financeiro.tendencia is None
    assert ind.meses_disponiveis == ["2026-08", "2026-09", "2026-11"]


def test_serie_mensal_para_o_grafico_de_tendencia():
    serie = periodo().serie_mensal
    # Só meses com notas, até o mês escolhido; agosto entra (a série não é a janela de 3).
    assert [p.mes for p in serie] == ["2026-08", "2026-09", "2026-11", "2026-12"]
    assert [p.total_itens for p in serie] == [9999.0, 300.0, 200.0, 400.0]
    assert [p.percentual_ultraprocessados for p in serie] == [0.0, 10.0, 50.0, 40.0]
    # Meses depois do escolhido ficam de fora.
    assert [p.mes for p in periodo(mes="2026-09").serie_mensal] == ["2026-08", "2026-09"]
    # Mês só com "Não identificado": sem base, sem percentual.
    so_nao_id = periodo(linhas=[linha("2026-12", NAO_ID, NAO_ID, 5.0)], itens=[])
    assert so_nao_id.serie_mensal[0].percentual_ultraprocessados is None
    assert periodo(linhas=[], itens=[]).serie_mensal == []


def test_base_nova_faixa_e_sinal_positivo():
    nut = periodo().nutricional
    assert nut.base_valor == 300.0
    grupos = {g.grupo.value: g.percentual for g in nut.por_grupo}
    assert grupos == {IN_NATURA: 60.0, ULTRA: 40.0}
    assert nut.percentual_ultraprocessados == 40.0
    assert nut.faixa_ultraprocessados.value == "atencao"  # 40% ainda é atenção
    assert [i.nome for i in nut.ultraprocessados_que_mais_pesam] == ["Biscoito", "Refrigerante"]
    # Hortifruti in natura: 60 de 300.
    assert nut.hortifruti_in_natura.percentual == 20.0
    # Fora da base: 20 de 320.
    assert nut.nao_identificado.valor == 20.0
    assert nut.nao_identificado.percentual == 6.2


def test_tendencia_de_ultraprocessados():
    tend = periodo().nutricional.tendencia
    # Setembro 10%, novembro 50%: média 30%. Dezembro 40% -> +10 pontos.
    assert tend.meses_anteriores == ["2026-09", "2026-11"]
    assert tend.percentual_atual == 40.0
    assert tend.media_anterior == 30.0
    assert tend.variacao_pontos == 10.0


@pytest.mark.parametrize(
    "percentual, faixa",
    [(0, "bom"), (20.0, "bom"), (20.1, "atencao"), (40.0, "atencao"), (40.1, "alto")],
)
def test_faixas_de_ultraprocessados(percentual, faixa):
    assert faixa_ultraprocessados(percentual).value == faixa


def test_so_nao_identificado():
    linhas = [linha("2026-12", NAO_ID, NAO_ID, 50.0)]
    ind = periodo(linhas=linhas, itens=[item("Xyz", NAO_ID, NAO_ID, 50.0)])
    assert ind.financeiro.total_itens == 50.0
    assert ind.financeiro.divisao.nao_identificado.percentual == 100.0
    assert ind.nutricional.base_valor == 0.0
    assert ind.nutricional.percentual_ultraprocessados is None
    assert ind.nutricional.faixa_ultraprocessados is None
    assert ind.nutricional.hortifruti_in_natura is None
    assert ind.nutricional.nao_identificado.percentual == 100.0


def test_banco_vazio():
    ind = periodo(linhas=[], itens=[], perfil=PerfilCasa(pessoas=2, renda_mensal=3000))
    assert ind.meses_disponiveis == []
    assert ind.financeiro.total_itens == 0
    assert ind.financeiro.por_categoria == []
    assert ind.financeiro.gasto_por_pessoa is None
    assert ind.financeiro.parte_renda.percentual == 0.0
    assert ind.nutricional.nao_identificado.percentual == 0.0


def test_sem_perfil_nao_ha_indicadores_do_perfil():
    fin = periodo().financeiro
    assert fin.gasto_por_pessoa is None
    assert fin.uso_meta is None
    assert fin.parte_renda is None


def test_gasto_por_pessoa_com_numero_unico_e_com_criancas():
    simples = periodo(PerfilCasa(pessoas=4)).financeiro.gasto_por_pessoa
    assert (simples.pessoas_equivalentes, simples.detalhado, simples.valor) == (4.0, False, 100.0)
    # 2 adultos + 2 crianças = 2 + 1 = 3 pessoas equivalentes.
    detalhado = periodo(PerfilCasa(adultos=2, criancas=2)).financeiro.gasto_por_pessoa
    assert (detalhado.pessoas_equivalentes, detalhado.detalhado) == (3.0, True)
    assert detalhado.valor == 133.33


def test_uso_da_meta_com_projecao_pelo_ritmo_do_mes():
    meta = periodo(PerfilCasa(meta_mensal=1000)).financeiro.uso_meta
    assert meta.percentual_usado == 40.0
    assert meta.mes_em_andamento is True
    assert (meta.dias_passados, meta.dias_no_mes) == (10, 31)
    # 400 em 10 dias -> 40 por dia x 31 = 1240.
    assert meta.projecao_mes == 1240.0
    assert meta.percentual_projetado == 124.0


def test_uso_da_meta_de_mes_fechado_e_de_mes_futuro():
    fechado = periodo(PerfilCasa(meta_mensal=500), mes="2026-11").financeiro.uso_meta
    assert fechado.mes_em_andamento is False
    assert (fechado.projecao_mes, fechado.percentual_usado) == (200.0, 40.0)
    futuro = periodo(PerfilCasa(meta_mensal=500), mes="2027-01").financeiro.uso_meta
    assert futuro.projecao_mes is None


def test_parte_da_renda_com_referencia_da_pof():
    renda = periodo(PerfilCasa(renda_mensal=8000)).financeiro.parte_renda
    assert renda.percentual == 5.0
    assert (
        renda.referencia_percentual == c.REFERENCIA_POF_MEDIA.alimentacao_em_casa_na_despesa_total
    )
    assert "POF 2017-2018" in renda.referencia_fonte


@pytest.mark.parametrize(
    "salarios, referencia",
    [
        (1.0, c.REFERENCIA_POF_ATE_2_SM),
        (2.0, c.REFERENCIA_POF_ATE_2_SM),
        (2.01, c.REFERENCIA_POF_MEDIA),
        (25.0, c.REFERENCIA_POF_MEDIA),
        (25.01, c.REFERENCIA_POF_ACIMA_25_SM),
    ],
)
def test_classe_da_pof_pela_renda_em_salarios_minimos(salarios, referencia):
    assert referencia_pof(salarios * c.SALARIO_MINIMO_REFERENCIA) == referencia


@pytest.mark.parametrize(
    "ref", [c.REFERENCIA_POF_ATE_2_SM, c.REFERENCIA_POF_MEDIA, c.REFERENCIA_POF_ACIMA_25_SM]
)
def test_alimentacao_em_casa_e_o_produto_das_duas_colunas_da_pof(ref):
    calculado = ref.alimentacao_na_despesa_total * ref.parte_da_alimentacao_em_casa / 100
    assert round(calculado, 1) == ref.alimentacao_em_casa_na_despesa_total


@pytest.mark.parametrize(
    "dados",
    [
        {"renda_mensal": -1},
        {"renda_mensal": 0},
        {"meta_mensal": -10},
        {"pessoas": 0},
        {"adultos": -1},
        {"pessoas": 2, "adultos": 1},
        {"adultos": 0, "criancas": 0},
    ],
)
def test_perfil_invalido(dados):
    with pytest.raises(ValidationError):
        PerfilCasa(**dados)


def test_valor_antigo_fora_do_enum_vira_nao_identificado():
    antiga = linha("2026-12", "Categoria Antiga", "Grupo Antigo", 10.0)
    assert antiga.categoria_financeira.value == NAO_ID
    assert antiga.classificacao_nutricional.value == NAO_ID


def test_indicadores_da_nota():
    itens = [
        {
            "nome_padronizado": "Refri",
            "valor_total": 20.0,
            "eh_alimento": True,
            "categoria_financeira": "Bebidas",
            "classificacao_nutricional": ULTRA,
        },
        {
            "nome_padronizado": "Arroz",
            "valor_total": 30.0,
            "eh_alimento": True,
            "categoria_financeira": "Alimentação Básica",
            "classificacao_nutricional": IN_NATURA,
        },
        {
            "nome_padronizado": "Oleo",
            "valor_total": 10.0,
            "eh_alimento": True,
            "categoria_financeira": "Alimentação Básica",
            "classificacao_nutricional": INGREDIENTE,
        },
        {
            "nome_padronizado": "Pao",
            "valor_total": 40.0,
            "eh_alimento": True,
            "categoria_financeira": "Laticínios e Padaria",
            "classificacao_nutricional": PROCESSADO,
        },
    ]
    ind = calcular_indicadores_nota(itens)
    assert ind.financeiro.total_itens == 100.0
    assert ind.financeiro.divisao.essenciais.percentual == 80.0
    assert ind.financeiro.maiores_itens[0].nome == "Pao"
    assert ind.nutricional.percentual_ultraprocessados == 20.0
    assert ind.nutricional.faixa_ultraprocessados.value == "bom"
    assert ind.nutricional.tendencia is None
