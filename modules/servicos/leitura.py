"""Leitura da nota pelo link do QR Code: busca na SEFAZ, classifica, grava e detalha.

Usada pela rota `/api/scan` (e `/api/scan-html`) e pelo `ler-nota` do agente de terminal.
Erros de leitura saem como `ErroLeituraNota`, com mensagem clara; cada interface traduz.
"""

import asyncio
from typing import Any

from modules.ai_categorizer import categorizar_itens, gerar_diagnostico_nota
from modules.qr_sefaz import (
    NotaFiscalExtraida,
    buscar_e_extrair_nfce,
    extrair_chave_acesso,
    validar_url_sefaz,
)
from modules.servicos.detalhe_nota import resposta_de_leitura
from modules.storage import buscar_nota_por_chave, salvar_nota_completa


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
    salvar_nota_completa(nota_payload, itens_categorizados, diagnostico)
    salva = buscar_nota_por_chave(nota.chave_acesso)
    if salva is None:
        raise RuntimeError("A nota não foi encontrada no banco logo depois de gravada.")
    return resposta_de_leitura(False, salva)


async def ler_nota_pelo_link(link: str) -> dict[str, Any]:
    """Lê a nota do link do QR Code: devolve a já gravada ou busca na SEFAZ e grava."""
    url_valida = validar_url_sefaz(link)
    existente = buscar_nota_por_chave(extrair_chave_acesso(url_valida))
    if existente:
        return resposta_de_leitura(True, existente)

    nota = await buscar_e_extrair_nfce(url_valida)
    # A classificação pode demorar (modelo próprio): roda fora do laço de eventos para
    # não travar as outras requisições.
    return await asyncio.to_thread(processar_nota_extraida, nota)
