"""Módulo de persistência SQLite, deduplicação de notas e cache de IA."""

from modules.storage.database import get_connection, get_db_path, init_db
from modules.storage.repository import (
    buscar_cache_item,
    buscar_nota_por_chave,
    normalizar_descricao,
    nota_existe,
    obter_analytics,
    salvar_cache_item,
    salvar_nota_completa,
)

__all__ = [
    "buscar_cache_item",
    "buscar_nota_por_chave",
    "get_connection",
    "get_db_path",
    "init_db",
    "normalizar_descricao",
    "nota_existe",
    "obter_analytics",
    "salvar_cache_item",
    "salvar_nota_completa",
]
