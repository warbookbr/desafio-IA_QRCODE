"""Cache dos textos de feedback reescritos pela IA externa.

A chave vem pronta de quem chama (hash dos indicadores do prompt, da versão do prompt e
do modelo); aqui só se grava e consulta. Só textos aceitos entram: falha da IA não é
guardada.
"""

from modules.storage.database import get_connection

# Quantos textos guardar. Os mais antigos saem primeiro: cada mudança nos números cria
# uma chave nova e a antiga não volta a ser usada.
MAXIMO_TEXTOS_GUARDADOS = 200


def buscar_texto_reescrito(chave: str, db_path: str | None = None) -> str | None:
    with get_connection(db_path) as conn:
        linha = conn.execute(
            "SELECT texto FROM cache_texto_ia WHERE chave = ?", (chave,)
        ).fetchone()
    return linha["texto"] if linha else None


def salvar_texto_reescrito(chave: str, texto: str, db_path: str | None = None) -> None:
    """Grava (ou substitui) o texto e descarta os mais antigos além do limite."""
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO cache_texto_ia (chave, texto) VALUES (?, ?)
            ON CONFLICT(chave) DO UPDATE SET
                texto = excluded.texto, criado_em = CURRENT_TIMESTAMP
            """,
            (chave, texto),
        )
        conn.execute(
            """
            DELETE FROM cache_texto_ia WHERE rowid NOT IN (
                SELECT rowid FROM cache_texto_ia
                ORDER BY criado_em DESC, rowid DESC LIMIT ?
            )
            """,
            (MAXIMO_TEXTOS_GUARDADOS,),
        )
