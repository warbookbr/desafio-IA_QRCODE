"""Rotas da API FastAPI para escaneamento de NFC-e e analytics."""

import os
from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from starlette.concurrency import run_in_threadpool

from modules.qr_sefaz import ErroLeituraNota, decodificar_qr_bytes, parse_nfce_html
from modules.servicos import detalhar_nota, ler_nota_pelo_link, processar_nota_extraida
from modules.storage import buscar_nota_por_chave, obter_analytics

router = APIRouter(prefix="/api", tags=["NFC-e"])

VARIAVEL_MODO_DEMONSTRACAO = "MODO_DEMONSTRACAO"
VALORES_LIGADO = {"1", "true", "sim", "on"}


def modo_demonstracao_ligado() -> bool:
    """Lê a variável de ambiente a cada requisição, para valer sem reiniciar o app."""
    return os.getenv(VARIAVEL_MODO_DEMONSTRACAO, "").strip().lower() in VALORES_LIGADO


@router.get("/health")
def health_check() -> dict[str, str]:
    """Verifica a disponibilidade da API."""
    return {"status": "ok"}


@router.post("/scan")
async def escanear_nfce(
    url: str | None = Form(default=None),
    file: UploadFile | None = File(default=None),
) -> dict[str, Any]:
    """Recebe uma URL da SEFAZ ou imagem com QR Code, extrai, categoriza e salva."""
    if not url and not file:
        raise HTTPException(
            status_code=400,
            detail="Cole o link do QR Code ou envie uma foto do QR Code da nota.",
        )

    try:
        if file is not None:
            target_url = decodificar_qr_bytes(await file.read())
        else:
            target_url = (url or "").strip()
        return await ler_nota_pelo_link(target_url)
    except ErroLeituraNota as exc:
        raise HTTPException(status_code=exc.status_http, detail=exc.mensagem) from exc


@router.post("/scan-html")
async def escanear_html_local(
    html: str = Form(...),
    url_origem: str = Form(default="https://nfce.sefaz.rs.gov.br/"),
) -> dict[str, Any]:
    """Processa HTML de NFC-e enviado direto. Só existe no modo de demonstração."""
    if not modo_demonstracao_ligado():
        raise HTTPException(status_code=404, detail="Not Found")
    try:
        nota = parse_nfce_html(html, url_origem=url_origem)
    except ErroLeituraNota as exc:
        raise HTTPException(status_code=exc.status_http, detail=exc.mensagem) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    # Classificação e diagnóstico podem chamar a IA e demorar: rodam fora do
    # laço de eventos para não travar as outras requisições.
    return await run_in_threadpool(processar_nota_extraida, nota)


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
    return detalhar_nota(nota)
