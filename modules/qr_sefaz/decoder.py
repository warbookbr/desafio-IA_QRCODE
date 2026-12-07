"""Decodificação de QR Code de NFC-e (imagem) e extração da chave de acesso."""

import re
from urllib.parse import parse_qs, urlparse

import cv2
import numpy as np

CHAVE_REGEX = re.compile(r"\b(\d{44})\b")


def decodificar_qr_bytes(image_bytes: bytes) -> str:
    """Decodifica um QR Code a partir dos bytes de uma imagem."""
    if not image_bytes:
        raise ValueError("Arquivo de imagem vazio.")

    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Não foi possível ler a imagem enviada.")

    detector = cv2.QRCodeDetector()
    texto, _, _ = detector.detectAndDecode(img)
    if texto:
        return texto.strip()

    # Fallback em escala de cinza para fotos com baixa iluminação
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    texto, _, _ = detector.detectAndDecode(gray)
    if texto:
        return texto.strip()

    # Fallback binarizado para maior contraste
    _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    texto, _, _ = detector.detectAndDecode(thresh)
    if texto:
        return texto.strip()

    raise ValueError("Nenhum QR Code válido foi encontrado na imagem.")


def extrair_chave_acesso(url_ou_texto: str) -> str:
    """Extrai a chave de acesso de 44 dígitos da URL ou parâmetro da NFC-e."""
    texto = url_ou_texto.strip()
    if not texto:
        raise ValueError("URL ou texto do QR Code vazio.")

    parsed = urlparse(texto)
    params = parse_qs(parsed.query)

    for param_name in ("p", "chNFe", "chave"):
        if param_name in params and params[param_name]:
            match = CHAVE_REGEX.search(params[param_name][0])
            if match:
                return match.group(1)

    match = CHAVE_REGEX.search(texto)
    if match:
        return match.group(1)

    raise ValueError("Chave de acesso de 44 dígitos não encontrada no QR Code.")


def validar_url_sefaz(url: str) -> str:
    """Valida se o conteúdo decodificado é uma URL HTTP/HTTPS válida."""
    texto = url.strip()
    parsed = urlparse(texto)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("O QR Code não contém uma URL válida da SEFAZ.")
    return texto
