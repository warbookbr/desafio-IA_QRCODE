"""Revisão dos itens incertos por um agente de terminal.

O modelo próprio classifica sempre. Depois, um agente pode revisar só os itens que ficaram
"Não identificado" ou com certeza baixa (o mesmo critério do selo "baixa" do painel) e
gravar a classificação dele, com origem `agente`. Essa origem tem a maior prioridade no
cache: numa nova leitura do mesmo item, a classificação do agente é reaproveitada.
"""

from typing import Any

from modules.ai_categorizer.classifier import padronizar_nome
from modules.ai_categorizer.schemas import (
    LIMITE_CERTEZA_BAIXA,
    CategoriaFinanceira,
    ClassificacaoAgente,
    ClassificacaoNOVA,
    MotivoRevisao,
    OrigemClassificacao,
)
from modules.storage.repository import normalizar_descricao
from modules.storage.revisao import gravar_classificacoes_revisadas, listar_itens_gravados

# Versão gravada no cache para as classificações do agente. Como `agente` é a origem de
# maior prioridade, a entrada serve para qualquer classificador, seja qual for a versão.
VERSAO_AGENTE = "agente-1"


class ErroRevisao(ValueError):
    """Classificação do agente recusada. A mensagem diz o que corrigir."""


def certeza_baixa(certeza: float | None) -> bool:
    """Certeza do modelo abaixo do limite do selo "baixa". Sem certeza (regras), não."""
    return certeza is not None and certeza < LIMITE_CERTEZA_BAIXA


def motivo_revisao(item: dict[str, Any]) -> MotivoRevisao | None:
    """Por que o item precisa de revisão; None se não precisa.

    Item já revisado pelo agente não volta para a lista.
    """
    if item.get("origem_classificacao") == OrigemClassificacao.AGENTE.value:
        return None
    if (
        item.get("categoria_financeira") == CategoriaFinanceira.NAO_IDENTIFICADO.value
        or item.get("classificacao_nutricional") == ClassificacaoNOVA.NAO_IDENTIFICADO.value
    ):
        return MotivoRevisao.NAO_IDENTIFICADO
    if certeza_baixa(item.get("certeza_categoria")):
        return MotivoRevisao.CERTEZA_BAIXA
    return None


def itens_para_revisao(db_path: str | None = None) -> list[dict[str, Any]]:
    """Itens gravados que precisam de revisão, um por descrição (chave do cache).

    Cada um traz o motivo, quantas vezes aparece nas notas e o valor somado, do maior
    valor para o menor.
    """
    agrupados: dict[str, dict[str, Any]] = {}
    for item in listar_itens_gravados(db_path):
        motivo = motivo_revisao(item)
        if motivo is None:
            continue
        chave = normalizar_descricao(item["descricao_original"])
        grupo = agrupados.get(chave)
        if grupo is None:
            agrupados[chave] = {**item, "motivo": motivo, "ocorrencias": 1}
        else:
            grupo["ocorrencias"] += 1
            grupo["valor_total"] = round(grupo["valor_total"] + item["valor_total"], 2)
    return sorted(agrupados.values(), key=lambda item: -item["valor_total"])


def gravar_classificacoes_do_agente(
    classificacoes: list[ClassificacaoAgente], db_path: str | None = None
) -> dict[str, int]:
    """Grava as classificações do agente nos itens e no cache, com origem `agente`.

    Recusa tudo (nada é gravado) se a lista vier vazia, repetir um item ou trouxer um
    item que não está em nenhuma nota gravada. Devolve quantos itens cada descrição
    atualizou (pela descrição normalizada).
    """
    if not classificacoes:
        raise ErroRevisao("Nenhum item para gravar: envie ao menos uma classificação.")
    gravados = {
        normalizar_descricao(i["descricao_original"]) for i in listar_itens_gravados(db_path)
    }
    vistos: set[str] = set()
    for classificacao in classificacoes:
        chave = normalizar_descricao(classificacao.descricao_original)
        if chave in vistos:
            raise ErroRevisao(
                f"O item '{classificacao.descricao_original}' aparece mais de uma vez."
            )
        if chave not in gravados:
            raise ErroRevisao(
                f"O item '{classificacao.descricao_original}' não está em nenhuma nota lida. "
                "Use a descrição exatamente como o comando revisar mostra."
            )
        vistos.add(chave)

    return gravar_classificacoes_revisadas(
        [
            {
                "descricao_original": c.descricao_original,
                "nome_padronizado": c.nome_padronizado or padronizar_nome(c.descricao_original),
                "eh_alimento": c.eh_alimento,
                "categoria_financeira": c.categoria_financeira.value,
                "classificacao_nutricional": c.classificacao_nutricional.value,
                "origem": OrigemClassificacao.AGENTE.value,
                "versao": VERSAO_AGENTE,
            }
            for c in classificacoes
        ],
        db_path=db_path,
    )
