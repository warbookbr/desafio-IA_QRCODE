"""Perfil da casa salvo e indicadores do mês, com o feedback em texto.

Usados pelas rotas do painel e pelo `resumo` do agente de terminal. Só orquestra: as
consultas são do `storage`, os cálculos do `indicadores` e o texto do `ai_categorizer`.
"""

from datetime import date

from modules.ai_categorizer.feedback import feedback_periodo
from modules.indicadores import (
    GastoAteODia,
    ItemAgregado,
    LinhaAgregada,
    PerfilCasa,
    calcular_indicadores_periodo,
    dias_passados_se_em_andamento,
)
from modules.servicos.schemas import RespostaIndicadores
from modules.storage.agregados import (
    consultar_agregados_mensais,
    consultar_gastos_ate_o_dia,
    consultar_itens_do_mes,
)
from modules.storage.perfil import ler_perfil


def _hoje() -> date:
    return date.today()


def _mes_ou_atual(mes: str | None) -> str:
    if mes:
        return mes
    hoje = _hoje()
    return f"{hoje.year:04d}-{hoje.month:02d}"


def perfil_salvo() -> PerfilCasa | None:
    dados = ler_perfil()
    return PerfilCasa.model_validate(dados) if dados else None


def _tem_algum_campo(perfil: PerfilCasa | None) -> bool:
    return perfil is not None and any(v is not None for v in perfil.model_dump().values())


def montar_indicadores(
    mes: str | None, perfil: PerfilCasa | None, usar_ia: bool
) -> RespostaIndicadores:
    """Indicadores e feedback do mês. Usada pelas rotas e pelo agente de terminal."""
    mes_escolhido = _mes_ou_atual(mes)
    hoje = _hoje()
    linhas = [LinhaAgregada.model_validate(linha) for linha in consultar_agregados_mensais()]
    itens = [ItemAgregado.model_validate(item) for item in consultar_itens_do_mes(mes_escolhido)]
    # Mês em andamento: a tendência compara o mesmo período (do dia 1 até hoje).
    dia = dias_passados_se_em_andamento(mes_escolhido, hoje)
    ate_o_dia = [
        GastoAteODia.model_validate(gasto)
        for gasto in (consultar_gastos_ate_o_dia(dia) if dia is not None else [])
    ]
    indicadores = calcular_indicadores_periodo(
        mes_escolhido, linhas, itens, perfil, hoje, ate_o_dia
    )
    return RespostaIndicadores(
        indicadores=indicadores,
        feedback=feedback_periodo(indicadores, usar_ia=usar_ia),
        perfil_usado=_tem_algum_campo(perfil),
    )
