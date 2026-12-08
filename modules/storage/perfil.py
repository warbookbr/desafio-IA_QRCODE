"""Perfil da casa: uma linha só no SQLite (o app é local e de um usuário, sem login).

A renda fica só neste banco local; nunca vai para a IA externa.
"""

from typing import Any

from modules.storage.database import get_connection

CAMPOS_PERFIL = ("renda_mensal", "pessoas", "adultos", "criancas", "meta_mensal")


def ler_perfil(db_path: str | None = None) -> dict[str, Any] | None:
    """Devolve o perfil salvo, ou None se nunca foi salvo."""
    with get_connection(db_path) as conn:
        linha = conn.execute(
            f"SELECT {', '.join(CAMPOS_PERFIL)} FROM perfil_casa WHERE id = 1"
        ).fetchone()
    return dict(linha) if linha else None


def salvar_perfil(perfil: dict[str, Any], db_path: str | None = None) -> None:
    """Grava (ou substitui) o perfil. Campos ausentes ficam vazios."""
    valores = [perfil.get(campo) for campo in CAMPOS_PERFIL]
    with get_connection(db_path) as conn:
        conn.execute(
            f"""
            INSERT INTO perfil_casa (id, {", ".join(CAMPOS_PERFIL)})
            VALUES (1, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                {", ".join(f"{c} = excluded.{c}" for c in CAMPOS_PERFIL)},
                atualizado_em = CURRENT_TIMESTAMP
            """,
            valores,
        )
