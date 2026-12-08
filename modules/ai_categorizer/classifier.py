"""Orquestra a classificação dos itens e o diagnóstico da nota.

Classificação: cache -> modelo próprio -> plano B por regras (só quando o modelo não
está disponível). O Gemini não classifica itens; com `GEMINI_API_KEY` ele só redige o
texto do diagnóstico, a partir dos números calculados aqui.
"""

import os
import re
from typing import Any

from google import genai
from google.genai import types

from modules.ai_categorizer.modelo_proprio import ModeloItens, carregar_modelo
from modules.ai_categorizer.prompts import montar_prompt_diagnostico
from modules.ai_categorizer.regras import VERSAO_REGRAS, classificar_por_regras
from modules.ai_categorizer.schemas import (
    PRIORIDADE_ORIGEM,
    CategoriaFinanceira,
    ClassificacaoEmCache,
    ClassificacaoNOVA,
    ItemCategorizadoIA,
    OrigemClassificacao,
)
from modules.storage.repository import buscar_cache_item, salvar_cache_item

DEFAULT_MODEL = "gemini-2.5-flash"
_CODIGO_PRODUTO = re.compile(r"^\d{4,}$")


def _api_key_disponivel() -> str | None:
    chave = os.getenv("GEMINI_API_KEY", "").strip()
    if not chave or chave == "sua_chave_aqui":
        return None
    return chave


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
) -> dict[str, ItemCategorizadoIA]:
    previsoes = modelo.prever(descricoes)
    return {
        desc: ItemCategorizadoIA(
            descricao_original=desc,
            nome_padronizado=padronizar_nome(desc),
            eh_alimento=prev.eh_alimento,
            categoria_financeira=prev.categoria_financeira,
            classificacao_nutricional=prev.classificacao_nutricional,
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
    """Enriquece os itens da NFC-e: cache -> modelo próprio -> plano B por regras."""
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
        mapa_modelo: dict[str, ItemCategorizadoIA] = {}
        if modelo is not None:
            try:
                mapa_modelo = _classificar_com_modelo(modelo, descricoes_unicas)
            except Exception:
                # Modelo com defeito não derruba a nota: segue pelo plano B.
                mapa_modelo = {}

        for idx, desc in pendentes:
            if desc in mapa_modelo:
                classif = mapa_modelo[desc]
                origem, versao = OrigemClassificacao.MODELO_PROPRIO, versao_atual
            else:
                classif = classificar_por_regras(desc)
                origem, versao = OrigemClassificacao.REGRAS, VERSAO_REGRAS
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
            modelo_gemini = os.getenv("GEMINI_MODEL", DEFAULT_MODEL)
            resp = client.models.generate_content(
                model=modelo_gemini,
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
