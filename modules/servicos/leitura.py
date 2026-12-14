"""Leitura da nota pelo link do QR Code: busca na SEFAZ, classifica, grava e detalha.

Usada pela rota `/api/scan` (e `/api/scan-html`) e pelo `ler-nota` do agente de terminal.
Erros de leitura saem como `ErroLeituraNota`, com mensagem clara; cada interface traduz.
"""

import asyncio
import logging
import sqlite3
import time
from typing import Any

from modules.ai_categorizer import categorizar_itens, gerar_diagnostico_nota
from modules.qr_sefaz import (
    ErroLeituraNota,
    NotaFiscalExtraida,
    buscar_e_extrair_nfce,
    extrair_chave_acesso,
    uf_da_chave,
    validar_url_sefaz,
)
from modules.servicos.detalhe_nota import resposta_de_leitura
from modules.storage import buscar_nota_por_chave, salvar_nota_completa

# Nunca registre o link, a chave de acesso, o CPF nem a renda: só UF, contagens e tempos.
logger = logging.getLogger(__name__)


def processar_nota_extraida(nota: NotaFiscalExtraida) -> dict[str, Any]:
    """Categoriza, monta a frase da nota e persiste uma nota fiscal extraída."""
    existente = buscar_nota_por_chave(nota.chave_acesso)
    if existente:
        return resposta_de_leitura(True, existente)

    itens_dict = [item.model_dump() for item in nota.itens]
    itens_categorizados = categorizar_itens(itens_dict)
    diagnostico = gerar_diagnostico_nota(itens_categorizados)

    nota_payload = {
        "chave_acesso": nota.chave_acesso,
        "url_origem": nota.url_origem,
        "estabelecimento": nota.estabelecimento,
        "cnpj": nota.cnpj,
        "data_emissao": nota.data_emissao.isoformat(),
        "valor_total": nota.valor_total,
    }
    try:
        salvar_nota_completa(nota_payload, itens_categorizados, diagnostico)
    except sqlite3.IntegrityError:
        # Duas leituras simultâneas da mesma nota: a outra gravou primeiro (chave única).
        # Devolve a nota já gravada, como numa leitura repetida.
        ja_gravada = buscar_nota_por_chave(nota.chave_acesso)
        if ja_gravada is None:
            raise
        logger.info("Nota gravada por outra leitura ao mesmo tempo; devolvida a já gravada.")
        return resposta_de_leitura(True, ja_gravada)
    salva = buscar_nota_por_chave(nota.chave_acesso)
    if salva is None:
        raise RuntimeError("A nota não foi encontrada no banco logo depois de gravada.")
    return resposta_de_leitura(False, salva)


async def ler_nota_pelo_link(link: str, colado: bool = False) -> dict[str, Any]:
    """Lê a nota do link do QR Code: devolve a já gravada ou busca na SEFAZ e grava.

    `colado`: o link veio digitado ou colado (não de uma foto), para a mensagem de erro.
    """
    logger.info("Leitura de nota iniciada.")
    uf: str | None = None
    try:
        url_valida = validar_url_sefaz(link, colado=colado)
        chave = extrair_chave_acesso(url_valida)
        uf = uf_da_chave(chave)
        existente = buscar_nota_por_chave(chave)
        if existente:
            logger.info("Nota já gravada (UF=%s); a SEFAZ não foi consultada.", uf)
            return resposta_de_leitura(True, existente)

        inicio = time.perf_counter()
        nota = await buscar_e_extrair_nfce(url_valida)
    except ErroLeituraNota as erro:
        logger.warning("Leitura de nota falhou (UF=%s): %s.", uf, type(erro).__name__)
        raise
    logger.info(
        "Nota lida na SEFAZ: UF=%s, itens=%d, tempo da SEFAZ=%d ms.",
        uf,
        len(nota.itens),
        round((time.perf_counter() - inicio) * 1000),
    )
    # A classificação pode demorar (modelo próprio): roda fora do laço de eventos para
    # não travar as outras requisições.
    return await asyncio.to_thread(processar_nota_extraida, nota)
