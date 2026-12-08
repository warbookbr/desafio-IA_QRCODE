"""Módulo de API FastAPI e interface web do dashboard."""

from modules.api_ui.dados_exemplo import MiddlewareDadosExemplo, router_exemplos
from modules.api_ui.rotas_indicadores import router_indicadores
from modules.api_ui.routes import router

__all__ = ["MiddlewareDadosExemplo", "router", "router_exemplos", "router_indicadores"]
