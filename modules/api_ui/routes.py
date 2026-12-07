"""Rotas da API FastAPI para escaneamento de NFC-e e analytics."""

from typing import Any, Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
import httpx

from modules.ai_categorizer import categorizar_itens, gerar_diagnostico_nota
from modules.qr_sefaz import (
    NotaFiscalExtraida,
    buscar_e_extrair_nfce,
    decodificar_qr_bytes,
    extrair_chave_acesso,
    parse_nfce_html,
)
from modules.storage import (
    buscar_nota_por_chave,
    obter_analytics,
    salvar_nota_completa,
)

router = APIRouter(prefix="/api", tags=["NFC-e"])


def _processar_nota_extraida(nota: NotaFiscalExtraida) -> dict[str, Any]:
    """Categoriza, gera diagnóstico e persiste uma nota fiscal extraída."""
    existente = buscar_nota_por_chave(nota.chave_acesso)
    if existente:
        return {"duplicada": True, "nota": existente}

    itens_dict = [item.model_dump() for item in nota.itens]
    itens_categorizados = categorizar_itens(itens_dict)
    diagnostico = gerar_diagnostico_nota(
        estabelecimento=nota.estabelecimento,
        valor_total=nota.valor_total,
        itens_categorizados=itens_categorizados,
    )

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
    return {"duplicada": False, "nota": salva}


@router.get("/health")
def health_check() -> dict[str, str]:
    """Verifica a disponibilidade da API."""
    return {"status": "ok"}


@router.post("/scan")
async def escanear_nfce(
    url: Optional[str] = Form(default=None),
    file: Optional[UploadFile] = File(default=None),
) -> dict[str, Any]:
    """Recebe uma URL da SEFAZ ou imagem com QR Code, extrai, categoriza e salva."""
    if not url and not file:
        raise HTTPException(status_code=400, detail="Envie uma URL da NFC-e ou uma imagem com QR Code.")

    target_url = (url or "").strip()
    if file is not None:
        raw_bytes = await file.read()
        try:
            target_url = decodificar_qr_bytes(raw_bytes)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    try:
        chave = extrair_chave_acesso(target_url)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    existente = buscar_nota_por_chave(chave)
    if existente:
        return {"duplicada": True, "nota": existente}

    try:
        nota = await buscar_e_extrair_nfce(target_url)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Falha ao consultar a SEFAZ: {exc}") from exc

    return _processar_nota_extraida(nota)


@router.post("/scan-html")
async def escanear_html_local(
    html: str = Form(...),
    url_origem: str = Form(default="https://nfce.sefaz.rs.gov.br/"),
) -> dict[str, Any]:
    """Processa HTML de NFC-e enviado diretamente (útil para testes e demonstração offline)."""
    try:
        nota = parse_nfce_html(html, url_origem=url_origem)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _processar_nota_extraida(nota)


@router.get("/analytics")
def consultar_analytics() -> dict[str, Any]:
    """Retorna os agregados financeiros, série temporal e perfil nutricional NOVA."""
    return obter_analytics()


@router.get("/receipts/{chave_acesso}")
def consultar_nota(chave_acesso: str) -> dict[str, Any]:
    """Retorna os detalhes e itens de uma nota específica pela chave de 44 dígitos."""
    nota = buscar_nota_por_chave(chave_acesso)
    if not nota:
        raise HTTPException(status_code=404, detail="Nota fiscal não encontrada.")
    return nota
