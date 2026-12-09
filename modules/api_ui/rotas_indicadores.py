"""Rotas do perfil da casa e dos indicadores do período. Só orquestram os outros módulos."""

from fastapi import APIRouter, Query
from pydantic import BaseModel

from modules.indicadores import PerfilCasa
from modules.indicadores.schemas import PADRAO_MES
from modules.servicos import RespostaIndicadores, montar_indicadores, perfil_salvo
from modules.storage import banco_exemplo_ativo
from modules.storage.perfil import salvar_perfil

router_indicadores = APIRouter(prefix="/api", tags=["Indicadores"])


class RespostaPerfil(BaseModel):
    salvo: bool
    perfil: PerfilCasa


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
