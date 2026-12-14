"""Orquestra a classificação dos itens.

Classificação: cache -> modelo próprio -> plano B por regras (só quando o modelo não
está disponível). A IA externa não classifica itens; configurada no `.env`, ela só reescreve
o texto de feedback (`feedback.py`), a partir dos indicadores calculados pelo código.
"""

import logging
import re
from typing import Any

from modules.ai_categorizer.modelo_proprio import ModeloItens, carregar_modelo
from modules.ai_categorizer.regras import VERSAO_REGRAS, classificar_por_regras
from modules.ai_categorizer.schemas import (
    PRIORIDADE_ORIGEM,
    CategoriaFinanceira,
    ClassificacaoEmCache,
    ClassificacaoNOVA,
    ContagemProcedencia,
    ItemCategorizadoIA,
    OrigemClassificacao,
    PrevisaoModelo,
    ProcedenciaItem,
)
from modules.storage.repository import buscar_cache_item, salvar_cache_item

logger = logging.getLogger(__name__)

_CODIGO_PRODUTO = re.compile(r"^\d{4,}$")


def padronizar_nome(descricao: str) -> str:
    """Nome legível: palavras com inicial maiúscula e sem o código do produto no fim."""
    palavras = [p for p in descricao.split() if not _CODIGO_PRODUTO.match(p)]
    return " ".join(palavras).title() or descricao.strip()


def _tem_nao_identificado(classif: ItemCategorizadoIA) -> bool:
    return (
        classif.categoria_financeira == CategoriaFinanceira.NAO_IDENTIFICADO
        or classif.classificacao_nutricional == ClassificacaoNOVA.NAO_IDENTIFICADO
    )


def _classificar_com_modelo(
    modelo: ModeloItens, descricoes: list[str]
) -> dict[str, tuple[ItemCategorizadoIA, PrevisaoModelo]]:
    previsoes = modelo.prever(descricoes)
    return {
        desc: (
            ItemCategorizadoIA(
                descricao_original=desc,
                nome_padronizado=padronizar_nome(desc),
                eh_alimento=prev.eh_alimento,
                categoria_financeira=prev.categoria_financeira,
                classificacao_nutricional=prev.classificacao_nutricional,
            ),
            prev,
        )
        for desc, prev in zip(descricoes, previsoes, strict=True)
    }


def cache_serve(
    cache: ClassificacaoEmCache, origem_atual: OrigemClassificacao, versao_atual: str | None
) -> bool:
    """Diz se uma entrada do cache pode ser reaproveitada pelo classificador atual.

    Serve se veio de uma origem de prioridade maior, ou da mesma origem e da mesma
    versão. Entradas de versão desconhecida (bancos antigos) nunca servem para a
    mesma origem, e assim são refeitas.
    """
    if PRIORIDADE_ORIGEM[cache.origem] > PRIORIDADE_ORIGEM[origem_atual]:
        return True
    return (
        cache.origem == origem_atual and cache.versao is not None and (cache.versao == versao_atual)
    )


def _ler_cache(desc: str, db_path: str | None) -> ClassificacaoEmCache | None:
    bruto = buscar_cache_item(desc, db_path=db_path)
    if not bruto:
        return None
    try:
        return ClassificacaoEmCache.model_validate(bruto)
    except ValueError:
        # Entrada com valor fora dos enums atuais: trata como ausente e refaz.
        return None


def categorizar_itens(
    itens: list[dict[str, Any]],
    db_path: str | None = None,
) -> list[dict[str, Any]]:
    """Enriquece os itens da NFC-e: cache -> modelo próprio -> plano B por regras.

    Cada item ganha também a procedência da classificação (`ProcedenciaItem`): quem
    classificou, se veio do cache e a certeza do modelo, quando houver.
    """
    modelo = carregar_modelo()
    if modelo is not None:
        origem_atual, versao_atual = OrigemClassificacao.MODELO_PROPRIO, modelo.versao
    else:
        origem_atual, versao_atual = OrigemClassificacao.REGRAS, VERSAO_REGRAS

    resultados: dict[int, dict[str, Any]] = {}
    pendentes: list[tuple[int, str]] = []

    for idx, item in enumerate(itens):
        desc = item["descricao_original"]
        cache = _ler_cache(desc, db_path)
        if cache and cache_serve(cache, origem_atual, versao_atual):
            procedencia = ProcedenciaItem(
                origem=cache.origem,
                do_cache=True,
                certeza_categoria=cache.certeza_categoria,
                certeza_nova=cache.certeza_nova,
            )
            resultados[idx] = {
                **item,
                "nome_padronizado": cache.nome_padronizado,
                "eh_alimento": cache.eh_alimento,
                "categoria_financeira": cache.categoria_financeira.value,
                "classificacao_nutricional": cache.classificacao_nutricional.value,
                **procedencia.como_campos(),
            }
        else:
            pendentes.append((idx, desc))

    if pendentes:
        descricoes_unicas = list(dict.fromkeys(desc for _, desc in pendentes))
        mapa_modelo: dict[str, tuple[ItemCategorizadoIA, PrevisaoModelo]] = {}
        if modelo is not None:
            try:
                mapa_modelo = _classificar_com_modelo(modelo, descricoes_unicas)
            except Exception as erro:
                # Modelo com defeito não derruba a nota: segue pelo plano B, com aviso no log
                # (só o tipo do erro: a mensagem pode trazer a descrição dos itens).
                logger.warning(
                    "Modelo próprio falhou (%s); %d itens seguem pelo plano B por regras.",
                    type(erro).__name__,
                    len(descricoes_unicas),
                )
                mapa_modelo = {}

        for idx, desc in pendentes:
            if desc in mapa_modelo:
                classif, previsao = mapa_modelo[desc]
                origem, versao = OrigemClassificacao.MODELO_PROPRIO, versao_atual
                procedencia = ProcedenciaItem(
                    origem=origem,
                    certeza_categoria=previsao.certeza_categoria,
                    certeza_nova=previsao.certeza_nova,
                )
            else:
                classif = classificar_por_regras(desc)
                origem, versao = OrigemClassificacao.REGRAS, VERSAO_REGRAS
                procedencia = ProcedenciaItem(origem=origem)
            payload = {
                "nome_padronizado": classif.nome_padronizado,
                "eh_alimento": classif.eh_alimento,
                "categoria_financeira": classif.categoria_financeira.value,
                "classificacao_nutricional": classif.classificacao_nutricional.value,
            }
            # "Não identificado" não vai para o cache: o item é classificado de novo
            # na próxima vez (por exemplo, por um modelo mais novo).
            if not _tem_nao_identificado(classif):
                salvar_cache_item(
                    desc,
                    {
                        **payload,
                        "origem": origem.value,
                        "versao": versao,
                        "certeza_categoria": procedencia.certeza_categoria,
                        "certeza_nova": procedencia.certeza_nova,
                    },
                    db_path=db_path,
                )
            resultados[idx] = {**itens[idx], **payload, **procedencia.como_campos()}

    _registrar_classificacao(list(resultados.values()))
    return [resultados[i] for i in range(len(itens))]


def _registrar_classificacao(itens: list[dict[str, Any]]) -> None:
    """Log com a contagem de itens por origem (sem as descrições dos itens)."""
    contagem = resumir_procedencia(itens)
    por_origem = ", ".join(
        f"{c.origem.value if c.origem else 'sem origem'}={c.quantidade}" for c in contagem
    )
    do_cache = sum(c.do_cache for c in contagem)
    logger.info(
        "Classificação: %d itens por origem (%s); %d do cache.", len(itens), por_origem, do_cache
    )


def resumir_procedencia(itens: list[dict[str, Any]]) -> list[ContagemProcedencia]:
    """Contagem de itens por origem da classificação, da origem mais frequente para a menos."""
    contagem: dict[OrigemClassificacao | None, list[int]] = {}
    for item in itens:
        origem = item.get("origem_classificacao")
        chave = OrigemClassificacao(origem) if origem is not None else None
        par = contagem.setdefault(chave, [0, 0])
        par[0] += 1
        par[1] += 1 if item.get("classificacao_do_cache") else 0
    ordenado = sorted(contagem.items(), key=lambda par: -par[1][0])
    return [
        ContagemProcedencia(origem=origem, quantidade=quantidade, do_cache=do_cache)
        for origem, (quantidade, do_cache) in ordenado
    ]
