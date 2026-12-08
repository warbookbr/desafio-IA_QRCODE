"""Consultas e gravação da revisão dos itens por um agente de terminal.

Aqui só se lê e grava. Quem decide o que precisa de revisão e valida a classificação do
agente é o `ai_categorizer` (`revisao.py`).
"""

from typing import Any

from modules.storage.database import get_connection
from modules.storage.repository import gravar_cache_na_conexao, normalizar_descricao


def listar_itens_gravados(db_path: str | None = None) -> list[dict[str, Any]]:
    """Todos os itens gravados, com a data e a chave da nota, da nota mais recente primeiro."""
    with get_connection(db_path) as conn:
        linhas = conn.execute(
            """
            SELECT i.id, i.descricao_original, i.nome_padronizado, i.valor_total,
                   i.eh_alimento, i.categoria_financeira, i.classificacao_nutricional,
                   i.origem_classificacao, i.certeza_categoria, i.certeza_nova,
                   n.chave_acesso, n.data_emissao
            FROM itens_nota i
            JOIN notas_fiscais n ON n.id = i.nota_id
            ORDER BY n.data_emissao DESC, i.id
            """
        ).fetchall()
    return [{**dict(linha), "eh_alimento": bool(linha["eh_alimento"])} for linha in linhas]


def gravar_classificacoes_revisadas(
    classificacoes: list[dict[str, Any]], db_path: str | None = None
) -> dict[str, int]:
    """Grava, numa transação só, cada classificação no cache e em todos os itens iguais.

    Cada classificação traz `descricao_original`, `nome_padronizado`, `eh_alimento`,
    `categoria_financeira`, `classificacao_nutricional`, `origem` e `versao`. Itens
    "iguais" são os de mesma descrição normalizada (a chave do cache). Os itens deixam de
    ser "do cache" e perdem a certeza do modelo, que não vale mais para eles.

    Devolve quantos itens foram atualizados por descrição normalizada.
    """
    atualizados: dict[str, int] = {}
    with get_connection(db_path) as conn:
        ids_por_chave: dict[str, list[int]] = {}
        for linha in conn.execute("SELECT id, descricao_original FROM itens_nota"):
            chave = normalizar_descricao(linha["descricao_original"])
            ids_por_chave.setdefault(chave, []).append(linha["id"])

        for classificacao in classificacoes:
            chave = normalizar_descricao(classificacao["descricao_original"])
            ids = ids_por_chave.get(chave, [])
            for id_item in ids:
                conn.execute(
                    """
                    UPDATE itens_nota SET
                        nome_padronizado = ?, eh_alimento = ?, categoria_financeira = ?,
                        classificacao_nutricional = ?, origem_classificacao = ?,
                        classificacao_do_cache = 0, certeza_categoria = NULL,
                        certeza_nova = NULL
                    WHERE id = ?
                    """,
                    (
                        classificacao["nome_padronizado"],
                        1 if classificacao["eh_alimento"] else 0,
                        classificacao["categoria_financeira"],
                        classificacao["classificacao_nutricional"],
                        classificacao["origem"],
                        id_item,
                    ),
                )
            gravar_cache_na_conexao(conn, classificacao["descricao_original"], classificacao)
            atualizados[chave] = atualizados.get(chave, 0) + len(ids)
    return atualizados
