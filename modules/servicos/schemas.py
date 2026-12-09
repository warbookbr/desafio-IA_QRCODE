"""Schemas Pydantic do que os serviços devolvem às interfaces."""

from pydantic import BaseModel

from modules.ai_categorizer.schemas import FeedbackTexto
from modules.indicadores import IndicadoresPeriodo


class RespostaIndicadores(BaseModel):
    indicadores: IndicadoresPeriodo
    feedback: FeedbackTexto
    perfil_usado: bool
