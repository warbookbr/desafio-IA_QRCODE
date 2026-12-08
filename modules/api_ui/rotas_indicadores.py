"""Rotas do perfil da casa e dos indicadores do período. Só orquestram os outros módulos."""

from datetime import date

from fastapi import APIRouter, Query
from pydantic import BaseModel

from modules.ai_categorizer.feedback import feedback_periodo
from modules.ai_categorizer.schemas import FeedbackTexto
from modules.indicadores import (
    GastoAteODia,
    IndicadoresPeriodo,
    ItemAgregado,
    LinhaAgregada,
    PerfilCasa,
    calcular_indicadores_periodo,
    dias_passados_se_em_andamento,
)
from modules.indicadores.schemas import PADRAO_MES
from modules.storage import banco_exemplo_ativo
from modules.storage.agregados import (
    consultar_agregados_mensais,
    consultar_gastos_ate_o_dia,
    consultar_itens_do_mes,
)
from modules.storage.perfil import ler_perfil, salvar_perfil

router_indicadores = APIRouter(prefix="/api", tags=["Indicadores"])


class RespostaPerfil(BaseModel):
    salvo: bool
    perfil: PerfilCasa


class RespostaIndicadores(BaseModel):
    indicadores: IndicadoresPeriodo
    feedback: FeedbackTexto
    perfil_usado: bool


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


_PARAM_MES = Query(
    default=None, pattern=PADRAO_MES, description="Mês AAAA-MM; sem ele, o mês atual."
)


@router_indicadores.get("/perfil")
def consultar_perfil() -> RespostaPerfil:
    """Perfil da casa salvo (campos vazios se nunca foi salvo)."""
    perfil = perfil_salvo()
    return RespostaPerfil(salvo=perfil is not None, perfil=perfil or PerfilCasa())


@router_indicadores.put("/perfil")
def gravar_perfil(perfil: PerfilCasa) -> RespostaPerfil:
    """Salva o perfil da casa (substitui o anterior; campos vazios apagam o valor)."""
    salvar_perfil(perfil.model_dump())
    return RespostaPerfil(salvo=True, perfil=perfil)


@router_indicadores.get("/indicadores")
def consultar_indicadores(mes: str | None = _PARAM_MES) -> RespostaIndicadores:
    """Indicadores e feedback do mês, com o perfil salvo (se houver).

    Só aqui o texto pode ser reescrito pela IA externa (com cache); nos dados de exemplo, não.
    """
    return montar_indicadores(mes, perfil_salvo(), usar_ia=not banco_exemplo_ativo())


@router_indicadores.post("/indicadores/simular")
def simular_indicadores(perfil: PerfilCasa, mes: str | None = _PARAM_MES) -> RespostaIndicadores:
    """Indicadores e feedback com o perfil enviado, sem salvar nada (texto do código)."""
    return montar_indicadores(mes, perfil, usar_ia=False)
