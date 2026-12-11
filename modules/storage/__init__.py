"""Módulo de persistência SQLite, deduplicação de notas e cache de IA."""

from modules.storage.database import (
    BancoExemploInvalido,
    banco_exemplo_ativo,
    caminho_banco_exemplo,
    get_connection,
    get_db_path,
    init_db,
    recriar_banco_exemplo,
    usar_banco_exemplo,
)
from modules.storage.migracoes import VERSAO_ATUAL, ErroVersaoBanco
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
    "ErroVersaoBanco",
    "VERSAO_ATUAL",
    "BancoExemploInvalido",
    "banco_exemplo_ativo",
    "caminho_banco_exemplo",
    "recriar_banco_exemplo",
    "usar_banco_exemplo",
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
