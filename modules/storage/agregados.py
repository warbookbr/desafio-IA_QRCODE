"""Consultas agregadas para os indicadores: por mês, categoria, grupo NOVA e item.

A base dos valores é a soma dos itens (`itens_nota.valor_total`), não o valor pago da
nota: descontos e acréscimos da nota ficam de fora.
"""

from typing import Any

from modules.storage.database import get_connection

_MES = "substr(n.data_emissao, 1, 7)"
_DIA = "CAST(substr(n.data_emissao, 9, 2) AS INTEGER)"


def consultar_agregados_mensais(db_path: str | None = None) -> list[dict[str, Any]]:
    """Valor dos itens por mês (AAAA-MM), categoria, grupo NOVA e tipo (alimento ou não)."""
    with get_connection(db_path) as conn:
        linhas = conn.execute(
            f"""
            SELECT {_MES} AS mes,
                   i.categoria_financeira,
                   i.classificacao_nutricional,
                   i.eh_alimento,
                   ROUND(SUM(i.valor_total), 2) AS valor
            FROM itens_nota i
            JOIN notas_fiscais n ON n.id = i.nota_id
            GROUP BY mes, i.categoria_financeira, i.classificacao_nutricional, i.eh_alimento
            ORDER BY mes
            """
        ).fetchall()
    return [{**dict(linha), "eh_alimento": bool(linha["eh_alimento"])} for linha in linhas]


def consultar_gastos_ate_o_dia(dia: int, db_path: str | None = None) -> list[dict[str, Any]]:
    """Valor dos itens por mês e categoria, só das notas do dia 1 até `dia` de cada mês.

    Base da tendência do mês em andamento (mesmo período). Um mês com menos dias que `dia`
    entra inteiro.
    """
    with get_connection(db_path) as conn:
        linhas = conn.execute(
            f"""
            SELECT {_MES} AS mes,
                   i.categoria_financeira,
                   ROUND(SUM(i.valor_total), 2) AS valor
            FROM itens_nota i
            JOIN notas_fiscais n ON n.id = i.nota_id
            WHERE {_DIA} <= ?
            GROUP BY mes, i.categoria_financeira
            ORDER BY mes, i.categoria_financeira
            """,
            (dia,),
        ).fetchall()
    return [dict(linha) for linha in linhas]


def consultar_itens_do_mes(mes: str, db_path: str | None = None) -> list[dict[str, Any]]:
    """Valor de cada item (nome padronizado) no mês AAAA-MM, do maior para o menor."""
    with get_connection(db_path) as conn:
        linhas = conn.execute(
            f"""
            SELECT i.nome_padronizado AS nome,
                   i.categoria_financeira,
                   i.classificacao_nutricional,
                   i.eh_alimento,
                   ROUND(SUM(i.valor_total), 2) AS valor
            FROM itens_nota i
            JOIN notas_fiscais n ON n.id = i.nota_id
            WHERE {_MES} = ?
            GROUP BY i.nome_padronizado, i.categoria_financeira,
                     i.classificacao_nutricional, i.eh_alimento
            ORDER BY valor DESC, nome
            """,
            (mes,),
        ).fetchall()
    return [{**dict(linha), "eh_alimento": bool(linha["eh_alimento"])} for linha in linhas]
