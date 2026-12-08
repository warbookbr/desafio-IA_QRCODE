"""Orquestra a classificação dos itens (cache, Gemini, plano B por regras) e o diagnóstico."""

import os
from typing import Any

from google import genai
from google.genai import types

from modules.ai_categorizer.prompts import (
    SYSTEM_CLASSIFICACAO,
    montar_prompt_diagnostico,
    montar_prompt_lote,
)
from modules.ai_categorizer.regras import VERSAO_REGRAS, classificar_por_regras
from modules.ai_categorizer.schemas import (
    PRIORIDADE_ORIGEM,
    ClassificacaoEmCache,
    ClassificacaoNOVA,
    ItemCategorizadoIA,
    LoteCategorizadoIA,
    OrigemClassificacao,
)
from modules.storage.repository import buscar_cache_item, salvar_cache_item

DEFAULT_MODEL = "gemini-2.5-flash"


def _api_key_disponivel() -> str | None:
    chave = os.getenv("GEMINI_API_KEY", "").strip()
    if not chave or chave == "sua_chave_aqui":
        return None
    return chave


def _modelo_gemini() -> str:
    return os.getenv("GEMINI_MODEL", DEFAULT_MODEL)


def _chamar_gemini_lote(descricoes: list[str], api_key: str) -> dict[str, ItemCategorizadoIA]:
    """Chama o Gemini com Structured Outputs para classificar um lote de itens."""
    client = genai.Client(api_key=api_key)
    modelo = _modelo_gemini()
    response = client.models.generate_content(
        model=modelo,
        contents=montar_prompt_lote(descricoes),
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_CLASSIFICACAO,
            response_mime_type="application/json",
            response_schema=LoteCategorizadoIA,
            temperature=0.1,
        ),
    )
    lote = LoteCategorizadoIA.model_validate_json(response.text)
    return {item.descricao_original: item for item in lote.itens}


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
    """Enriquece os itens da NFC-e usando o cache local + Gemini (ou plano B por regras)."""
    api_key = _api_key_disponivel()
    if api_key:
        origem_atual, versao_atual = OrigemClassificacao.IA_EXTERNA, _modelo_gemini()
    else:
        origem_atual, versao_atual = OrigemClassificacao.REGRAS, VERSAO_REGRAS

    resultados: dict[int, dict[str, Any]] = {}
    pendentes: list[tuple[int, str]] = []

    for idx, item in enumerate(itens):
        desc = item["descricao_original"]
        cache = _ler_cache(desc, db_path)
        if cache and cache_serve(cache, origem_atual, versao_atual):
            resultados[idx] = {
                **item,
                "nome_padronizado": cache.nome_padronizado,
                "eh_alimento": cache.eh_alimento,
                "categoria_financeira": cache.categoria_financeira.value,
                "classificacao_nutricional": cache.classificacao_nutricional.value,
            }
        else:
            pendentes.append((idx, desc))

    if pendentes:
        descricoes_unicas = list(dict.fromkeys(desc for _, desc in pendentes))
        mapa_ia: dict[str, ItemCategorizadoIA] = {}
        if api_key:
            try:
                mapa_ia = _chamar_gemini_lote(descricoes_unicas, api_key)
            except Exception:
                mapa_ia = {}

        for idx, desc in pendentes:
            if desc in mapa_ia:
                classif = mapa_ia[desc]
                origem, versao = OrigemClassificacao.IA_EXTERNA, _modelo_gemini()
            else:
                classif = classificar_por_regras(desc)
                origem, versao = OrigemClassificacao.REGRAS, VERSAO_REGRAS
            payload = {
                "nome_padronizado": classif.nome_padronizado,
                "eh_alimento": classif.eh_alimento,
                "categoria_financeira": classif.categoria_financeira.value,
                "classificacao_nutricional": classif.classificacao_nutricional.value,
            }
            # "Não identificado" não vai para o cache: o item volta a ser
            # classificado quando houver uma IA disponível.
            if classif.classificacao_nutricional != ClassificacaoNOVA.NAO_IDENTIFICADO:
                salvar_cache_item(
                    desc, {**payload, "origem": origem.value, "versao": versao}, db_path=db_path
                )
            resultados[idx] = {**itens[idx], **payload}

    return [resultados[i] for i in range(len(itens))]


def gerar_diagnostico_nota(
    estabelecimento: str,
    valor_total: float,
    itens_categorizados: list[dict[str, Any]],
) -> str:
    """Gera o feedback textual financeiro e nutricional da nota fiscal."""
    resumo_fin: dict[str, float] = {}
    resumo_nova: dict[str, float] = {}

    for item in itens_categorizados:
        cat = item["categoria_financeira"]
        resumo_fin[cat] = round(resumo_fin.get(cat, 0.0) + item["valor_total"], 2)
        if item["eh_alimento"]:
            nova = item["classificacao_nutricional"]
            resumo_nova[nova] = round(resumo_nova.get(nova, 0.0) + item["valor_total"], 2)

    api_key = _api_key_disponivel()
    if api_key:
        try:
            client = genai.Client(api_key=api_key)
            modelo = os.getenv("GEMINI_MODEL", DEFAULT_MODEL)
            resp = client.models.generate_content(
                model=modelo,
                contents=montar_prompt_diagnostico(
                    estabelecimento, valor_total, resumo_fin, resumo_nova
                ),
                config=types.GenerateContentConfig(temperature=0.3),
            )
            if resp.text and resp.text.strip():
                return resp.text.strip()
        except Exception:
            pass

    nao_identificado = ClassificacaoNOVA.NAO_IDENTIFICADO.value
    identificadas = {c: v for c, v in resumo_fin.items() if c != nao_identificado}
    maior_cat = max(identificadas.items(), key=lambda x: x[1])[0] if identificadas else "Geral"
    total_alim = sum(v for c, v in resumo_nova.items() if c != nao_identificado)
    ultra = resumo_nova.get(ClassificacaoNOVA.ULTRAPROCESSADO.value, 0.0)
    pct_ultra = round((ultra / total_alim) * 100, 1) if total_alim > 0 else 0.0
    total_itens = sum(resumo_fin.values())
    sem_classificacao = resumo_fin.get(nao_identificado, 0.0)
    pct_sem = round((sem_classificacao / total_itens) * 100, 1) if total_itens > 0 else 0.0
    aviso = (
        f" {pct_sem}% do valor ficou sem classificação e não entrou nesse cálculo."
        if sem_classificacao > 0
        else ""
    )
    return (
        f"Compra total de R$ {valor_total:.2f} em {estabelecimento}, com maior concentração financeira em "
        f"{maior_cat}. Entre os alimentos identificados, {pct_ultra}% do valor foi destinado a "
        f"ultraprocessados pela escala NOVA.{aviso} "
        "Priorize itens in natura e minimamente processados na próxima compra para melhorar o equilíbrio nutricional."
    )
