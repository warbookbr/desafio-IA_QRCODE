"""Módulo de decodificação de QR Code e extração de NFC-e da SEFAZ."""

from modules.qr_sefaz.decoder import (
    decodificar_qr_bytes,
    extrair_chave_acesso,
    validar_url_sefaz,
)
from modules.qr_sefaz.erros import (
    ErroLeituraNota,
    LinkInvalido,
    NotaNaoEncontrada,
    NotaSemValorFiscal,
    QrCodeIlegivel,
    SefazIndisponivel,
)
from modules.qr_sefaz.schemas import ItemNota, NotaFiscalExtraida
from modules.qr_sefaz.scraper import buscar_e_extrair_nfce, parse_nfce_html, uf_da_chave

__all__ = [
    "ErroLeituraNota",
    "ItemNota",
    "LinkInvalido",
    "NotaFiscalExtraida",
    "NotaNaoEncontrada",
    "NotaSemValorFiscal",
    "QrCodeIlegivel",
    "SefazIndisponivel",
    "buscar_e_extrair_nfce",
    "decodificar_qr_bytes",
    "extrair_chave_acesso",
    "parse_nfce_html",
    "uf_da_chave",
    "validar_url_sefaz",
]
