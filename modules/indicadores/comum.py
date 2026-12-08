"""Funções auxiliares dos cálculos: meses, somas e percentuais."""

import calendar
from collections.abc import Iterable

from modules.indicadores.schemas import FatiaGasto


def pct(parte: float, todo: float) -> float:
    """Percentual com uma casa decimal; 0 quando o todo é 0."""
    return round(parte / todo * 100, 1) if todo > 0 else 0.0


def reais(valor: float) -> float:
    return round(valor + 0.0, 2)


def fatia(parte: float, todo: float) -> FatiaGasto:
    return FatiaGasto(valor=reais(parte), percentual=pct(parte, todo))


def mes_anterior(mes: str, passos: int = 1) -> str:
    ano, numero = int(mes[:4]), int(mes[5:7])
    indice = ano * 12 + (numero - 1) - passos
    return f"{indice // 12:04d}-{indice % 12 + 1:02d}"


def dias_no_mes(mes: str) -> int:
    return calendar.monthrange(int(mes[:4]), int(mes[5:7]))[1]


def meses_anteriores_com_dados(mes: str, meses_com_dados: Iterable[str], limite: int) -> list[str]:
    """Os até `limite` meses de calendário antes de `mes` que têm notas, do mais antigo ao mais recente."""
    existentes = set(meses_com_dados)
    janela = [mes_anterior(mes, passo) for passo in range(limite, 0, -1)]
    return [m for m in janela if m in existentes]
