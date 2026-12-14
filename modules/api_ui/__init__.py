"""Módulo de API FastAPI e interface web do dashboard."""

from modules.api_ui.dados_exemplo import MiddlewareDadosExemplo, router_exemplos
from modules.api_ui.rotas_indicadores import router_indicadores
from modules.api_ui.routes import router
from modules.api_ui.seguranca import MiddlewareHostEOrigem

__all__ = [
    "MiddlewareDadosExemplo",
    "MiddlewareHostEOrigem",
    "router",
    "router_exemplos",
    "router_indicadores",
]
