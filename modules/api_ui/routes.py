"""Rotas da API FastAPI para escaneamento de NFC-e e analytics."""

from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from starlette.concurrency import run_in_threadpool

from modules.configuracao import carregar_configuracao
from modules.qr_sefaz import ErroLeituraNota, decodificar_qr_bytes, parse_nfce_html
from modules.servicos import (
    NotaDetalhe,
    RespostaAnalytics,
    RespostaLeitura,
    detalhar_nota,
    ler_nota_pelo_link,
    processar_nota_extraida,
)
from modules.storage import buscar_nota_por_chave, obter_analytics

router = APIRouter(prefix="/api", tags=["NFC-e"])

# Teto da foto do QR Code. Uma foto de celular tem poucos MB; a leitura para ao passar disto.
LIMITE_BYTES_IMAGEM = 10 * 1024 * 1024
TAMANHO_BLOCO_LEITURA = 256 * 1024
MENSAGEM_IMAGEM_GRANDE = (
    "A imagem passa de 10 MB. Envie uma foto menor do QR Code (ou recorte só o QR Code)."
)


async def ler_imagem_com_limite(arquivo: UploadFile, limite: int = LIMITE_BYTES_IMAGEM) -> bytes:
    """Lê o arquivo em blocos e para ao passar do limite (413), sem guardar o excesso."""
    partes: list[bytes] = []
    total = 0
    while bloco := await arquivo.read(TAMANHO_BLOCO_LEITURA):
        total += len(bloco)
        if total > limite:
            raise HTTPException(status_code=413, detail=MENSAGEM_IMAGEM_GRANDE)
        partes.append(bloco)
    return b"".join(partes)


def modo_demonstracao_ligado() -> bool:
    """Lê a variável de ambiente a cada requisição, para valer sem reiniciar o app."""
    return carregar_configuracao().modo_demonstracao


@router.get("/health")
def health_check() -> dict[str, str]:
    """Verifica a disponibilidade da API."""
    return {"status": "ok"}


@router.post("/scan", response_model=RespostaLeitura)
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
            dados = await ler_imagem_com_limite(file)
            # Decodificar a imagem usa a CPU: roda fora do laço de eventos.
            target_url = await run_in_threadpool(decodificar_qr_bytes, dados)
            return await ler_nota_pelo_link(target_url)
        return await ler_nota_pelo_link((url or "").strip(), colado=True)
    except ErroLeituraNota as exc:
        raise HTTPException(status_code=exc.status_http, detail=exc.mensagem) from exc


@router.post("/scan-html", response_model=RespostaLeitura)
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


@router.get("/analytics", response_model=RespostaAnalytics)
def consultar_analytics() -> dict[str, Any]:
    """Retorna os agregados financeiros, série temporal e perfil nutricional NOVA."""
    return obter_analytics()


@router.get("/receipts/{chave_acesso}", response_model=NotaDetalhe)
def consultar_nota(chave_acesso: str) -> dict[str, Any]:
    """Retorna os detalhes e itens de uma nota específica pela chave de 44 dígitos."""
    nota = buscar_nota_por_chave(chave_acesso)
    if not nota:
        raise HTTPException(status_code=404, detail="Nota fiscal não encontrada.")
    return detalhar_nota(nota)
