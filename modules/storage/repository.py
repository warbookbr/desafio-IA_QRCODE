"""Repositório SQLite para notas fiscais, itens, cache de IA e analytics."""

import re
import sqlite3
import unicodedata
from typing import Any

from modules.storage.database import get_connection


def normalizar_descricao(descricao: str) -> str:
    """Normaliza a descrição do cupom para chave de cache consistente.

    Tira os acentos (AÇÚCAR vira ACUCAR, em vez de perder as letras) e mantém o separador
    decimal entre dígitos como vírgula (1,5L e 1.5L viram 1,5L; antes viravam 15L, igual a
    15L). Bancos antigos são migrados pela migração 3 (`storage/migracoes.py`).
    """
    sem_acento = unicodedata.normalize("NFKD", descricao)
    texto = "".join(c for c in sem_acento if not unicodedata.combining(c)).upper()
    texto = re.sub(r"(?<=\d)[.,](?=\d)", "\x00", texto)
    texto = re.sub(r"[^A-Z0-9 \x00]", "", texto).replace("\x00", ",")
    return " ".join(texto.split())


def nota_existe(chave_acesso: str, db_path: str | None = None) -> bool:
    """Verifica se uma NFC-e já foi importada pela chave de 44 dígitos."""
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT 1 FROM notas_fiscais WHERE chave_acesso = ? LIMIT 1",
            (chave_acesso,),
        ).fetchone()
        return row is not None


def buscar_nota_por_chave(chave_acesso: str, db_path: str | None = None) -> dict[str, Any] | None:
    """Retorna os dados da nota e seus itens caso já exista no banco."""
    with get_connection(db_path) as conn:
        nota = conn.execute(
            "SELECT * FROM notas_fiscais WHERE chave_acesso = ?",
            (chave_acesso,),
        ).fetchone()
        if not nota:
            return None

        itens = conn.execute(
            "SELECT * FROM itens_nota WHERE nota_id = ? ORDER BY id",
            (nota["id"],),
        ).fetchall()

        resultado = dict(nota)
        resultado["itens"] = [_item_lido(item) for item in itens]
        return resultado


def _item_lido(linha) -> dict[str, Any]:
    """Item como sai do banco, com os campos booleanos como bool."""
    item = dict(linha)
    item["eh_alimento"] = bool(item["eh_alimento"])
    item["classificacao_do_cache"] = bool(item.get("classificacao_do_cache"))
    return item


def salvar_nota_completa(
    nota_data: dict[str, Any],
    itens: list[dict[str, Any]],
    diagnostico_ia: str,
    db_path: str | None = None,
) -> int:
    """Persiste uma nota fiscal e seus itens categorizados em transação única."""
    with get_connection(db_path) as conn:
        cursor = conn.execute(
            """
            INSERT INTO notas_fiscais (
                chave_acesso, url_origem, estabelecimento, cnpj,
                data_emissao, valor_total, diagnostico_ia
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                nota_data["chave_acesso"],
                nota_data["url_origem"],
                nota_data["estabelecimento"],
                nota_data.get("cnpj"),
                nota_data["data_emissao"],
                nota_data["valor_total"],
                diagnostico_ia,
            ),
        )
        if cursor.lastrowid is None:
            raise RuntimeError("O SQLite não devolveu o id da nota gravada.")
        nota_id = int(cursor.lastrowid)

        for item in itens:
            conn.execute(
                """
                INSERT INTO itens_nota (
                    nota_id, descricao_original, nome_padronizado,
                    quantidade, unidade, valor_unitario, valor_total,
                    eh_alimento, categoria_financeira, classificacao_nutricional,
                    origem_classificacao, classificacao_do_cache,
                    certeza_categoria, certeza_nova
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    nota_id,
                    item["descricao_original"],
                    item["nome_padronizado"],
                    item["quantidade"],
                    item["unidade"],
                    item["valor_unitario"],
                    item["valor_total"],
                    1 if item["eh_alimento"] else 0,
                    item["categoria_financeira"],
                    item["classificacao_nutricional"],
                    item.get("origem_classificacao"),
                    1 if item.get("classificacao_do_cache") else 0,
                    item.get("certeza_categoria"),
                    item.get("certeza_nova"),
                ),
            )
        return nota_id


def buscar_cache_item(descricao_original: str, db_path: str | None = None) -> dict[str, Any] | None:
    """Consulta o cache local para evitar classificar de novo o mesmo item.

    Devolve também `origem` (quem classificou) e `versao` (do modelo ou das regras;
    None quando desconhecida). Quem decide se a entrada serve é o classificador.
    """
    chave = normalizar_descricao(descricao_original)
    if not chave:
        return None
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM cache_classificacao WHERE descricao_normalizada = ?",
            (chave,),
        ).fetchone()
        if not row:
            return None
        data = dict(row)
        data["eh_alimento"] = bool(data["eh_alimento"])
        return data


def gravar_cache_na_conexao(
    conn: sqlite3.Connection, descricao_original: str, classificacao: dict[str, Any]
) -> None:
    """Grava a entrada do cache numa conexão já aberta (para gravar junto com outras mudanças)."""
    chave = normalizar_descricao(descricao_original)
    if not chave:
        return
    conn.execute(
        """
        INSERT INTO cache_classificacao (
            descricao_normalizada, nome_padronizado, eh_alimento,
            categoria_financeira, classificacao_nutricional, origem, versao,
            certeza_categoria, certeza_nova
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(descricao_normalizada) DO UPDATE SET
            nome_padronizado = excluded.nome_padronizado,
            eh_alimento = excluded.eh_alimento,
            categoria_financeira = excluded.categoria_financeira,
            classificacao_nutricional = excluded.classificacao_nutricional,
            origem = excluded.origem,
            versao = excluded.versao,
            certeza_categoria = excluded.certeza_categoria,
            certeza_nova = excluded.certeza_nova,
            atualizado_em = CURRENT_TIMESTAMP
        """,
        (
            chave,
            classificacao["nome_padronizado"],
            1 if classificacao["eh_alimento"] else 0,
            classificacao["categoria_financeira"],
            classificacao["classificacao_nutricional"],
            classificacao["origem"],
            classificacao.get("versao"),
            classificacao.get("certeza_categoria"),
            classificacao.get("certeza_nova"),
        ),
    )


def salvar_cache_item(
    descricao_original: str,
    classificacao: dict[str, Any],
    db_path: str | None = None,
) -> None:
    """Armazena ou atualiza a classificação de um item no cache local.

    `classificacao` precisa trazer `origem` e `versao`, além dos campos do item.
    """
    if not normalizar_descricao(descricao_original):
        return
    with get_connection(db_path) as conn:
        gravar_cache_na_conexao(conn, descricao_original, classificacao)


def obter_analytics(db_path: str | None = None) -> dict[str, Any]:
    """Calcula métricas financeiras, série temporal e perfil nutricional NOVA."""
    with get_connection(db_path) as conn:
        totais = conn.execute(
            """
            SELECT COUNT(*) AS total_notas, COALESCE(SUM(valor_total), 0.0) AS gasto_total
            FROM notas_fiscais
            """
        ).fetchone()

        por_categoria = conn.execute(
            """
            SELECT categoria_financeira AS label, ROUND(SUM(valor_total), 2) AS total
            FROM itens_nota
            GROUP BY categoria_financeira
            ORDER BY total DESC
            """
        ).fetchall()

        soma_itens = conn.execute(
            "SELECT COALESCE(SUM(valor_total), 0.0) AS soma FROM itens_nota"
        ).fetchone()["soma"]

        por_nova = conn.execute(
            """
            SELECT classificacao_nutricional AS label, ROUND(SUM(valor_total), 2) AS total
            FROM itens_nota
            WHERE eh_alimento = 1
            GROUP BY classificacao_nutricional
            ORDER BY total DESC
            """
        ).fetchall()

        serie_temporal = conn.execute(
            """
            SELECT substr(data_emissao, 1, 10) AS data, ROUND(SUM(valor_total), 2) AS total
            FROM notas_fiscais
            GROUP BY substr(data_emissao, 1, 10)
            ORDER BY data ASC
            """
        ).fetchall()

        notas_recentes = conn.execute(
            """
            SELECT id, chave_acesso, estabelecimento, data_emissao, valor_total, diagnostico_ia
            FROM notas_fiscais
            ORDER BY data_emissao DESC, id DESC
            LIMIT 20
            """
        ).fetchall()

    gasto_total = round(float(totais["gasto_total"]), 2)
    soma_itens = round(float(soma_itens), 2)
    return {
        "total_notas": totais["total_notas"],
        # Valor pago (total das notas). Fecha com as categorias assim:
        # gasto_total = soma_itens + descontos_acrescimos.
        "gasto_total": gasto_total,
        "soma_itens": soma_itens,
        # Negativo = descontos; positivo = acréscimos (frete, taxas, arredondamento).
        "descontos_acrescimos": round(gasto_total - soma_itens, 2),
        "por_categoria_financeira": [dict(r) for r in por_categoria],
        "por_classificacao_nova": [dict(r) for r in por_nova],
        "serie_temporal": [dict(r) for r in serie_temporal],
        "notas_recentes": [dict(r) for r in notas_recentes],
    }
