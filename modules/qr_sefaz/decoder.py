"""Decodificação de QR Code de NFC-e (imagem) e extração da chave de acesso."""

import re
import threading
from functools import lru_cache
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import cv2
import numpy as np

from modules.qr_sefaz.erros import LinkInvalido, QrCodeIlegivel
from modules.qr_sefaz.imagem import MENSAGEM_FORMATO, conferir_dimensoes

# Modelos de rede neural do WeChatQRCode (Caffe, para o OpenCV 4.x), versionados com o
# módulo. Origem: github.com/WeChatCV/opencv_3rdparty, branch wechat_qrcode (Apache 2.0).
PASTA_MODELOS_WECHAT = Path(__file__).resolve().parent / "modelos_wechat"
MODELOS_WECHAT = ("detect.prototxt", "detect.caffemodel", "sr.prototxt", "sr.caffemodel")

_trava_wechat = threading.Lock()

CHAVE_REGEX = re.compile(r"\b(\d{44})\b")

# Todos os portais oficiais de consulta de NFC-e das SEFAZ ficam sob .gov.br.
DOMINIO_OFICIAL = ".gov.br"

MENSAGEM_TEXTO_NAO_E_LINK = "O texto colado não é um link. Cole o link do QR Code da nota."
MENSAGEM_LINK_MALFORMADO = (
    "O link está malformado (tem caracteres inválidos ou o endereço não se lê). "
    "Copie de novo o link do QR Code ou envie uma foto dele."
)


@lru_cache(maxsize=1)
def _criar_wechat():
    """Cria o WeChatQRCode uma vez. Devolve None se o OpenCV instalado não o tiver."""
    if not hasattr(cv2, "wechat_qrcode_WeChatQRCode"):
        return None
    caminhos = [PASTA_MODELOS_WECHAT / nome for nome in MODELOS_WECHAT]
    if all(caminho.is_file() for caminho in caminhos):
        try:
            return cv2.wechat_qrcode_WeChatQRCode(*[str(caminho) for caminho in caminhos])
        except cv2.error:
            pass
    # Sem os modelos, o WeChatQRCode ainda funciona, com menos acertos.
    return cv2.wechat_qrcode_WeChatQRCode()


def _ler_com_wechat(img: np.ndarray) -> str:
    wechat = _criar_wechat()
    if wechat is None:
        return ""
    with _trava_wechat:
        textos, _ = wechat.detectAndDecode(img)
    return textos[0].strip() if textos else ""


def decodificar_qr_bytes(image_bytes: bytes) -> str:
    """Decodifica um QR Code a partir dos bytes de uma imagem."""
    if not image_bytes:
        raise QrCodeIlegivel("O arquivo de imagem está vazio.")
    # Antes de abrir os pixels: imagem que declara dimensões absurdas é recusada.
    conferir_dimensoes(image_bytes)

    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise QrCodeIlegivel(MENSAGEM_FORMATO)

    texto = _ler_com_wechat(img)
    if texto:
        return texto

    # Segunda tentativa: detector padrão do OpenCV.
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

    raise QrCodeIlegivel(
        "Não encontramos um QR Code legível na imagem. "
        "Tente uma foto mais próxima e nítida, ou cole o link do QR Code."
    )


def extrair_chave_acesso(url_ou_texto: str) -> str:
    """Extrai a chave de acesso de 44 dígitos da URL ou parâmetro da NFC-e."""
    texto = url_ou_texto.strip()
    if not texto:
        raise LinkInvalido("Informe o link do QR Code ou envie uma foto dele.")

    try:
        params = parse_qs(urlparse(texto).query)
    except ValueError as exc:
        raise LinkInvalido(MENSAGEM_LINK_MALFORMADO) from exc

    for param_name in ("p", "chNFe", "chave"):
        if param_name in params and params[param_name]:
            match = CHAVE_REGEX.search(params[param_name][0])
            if match:
                return match.group(1)

    match = CHAVE_REGEX.search(texto)
    if match:
        return match.group(1)

    raise LinkInvalido("O link não traz a chave de acesso da nota (44 dígitos).")


def validar_url_sefaz(url: str, colado: bool = False) -> str:
    """Aceita apenas links http/https de portais oficiais (.gov.br) com a chave da nota.

    `colado`: o texto veio do campo de link (e não de um QR Code), para a mensagem certa.
    Link malformado (caractere de controle, endereço que não se lê) vira `LinkInvalido`.
    """
    texto = url.strip()
    if any(ord(caractere) < 32 or ord(caractere) == 127 for caractere in texto):
        raise LinkInvalido(MENSAGEM_LINK_MALFORMADO)
    somente_digitos = re.sub(r"\D", "", texto)
    if len(somente_digitos) == 44 and not texto.lower().startswith("http"):
        raise LinkInvalido(
            "Só a chave de 44 dígitos não basta: a SEFAZ exige o link completo do QR Code. "
            "Cole o link (começa com https://) ou envie uma foto do QR Code."
        )

    try:
        parsed = urlparse(texto)
        host = (parsed.hostname or "").lower()
    except ValueError as exc:
        raise LinkInvalido(MENSAGEM_LINK_MALFORMADO) from exc
    if parsed.scheme not in ("http", "https") or not host:
        if colado:
            raise LinkInvalido(MENSAGEM_TEXTO_NAO_E_LINK)
        raise LinkInvalido("O QR Code não contém um link. Confira se é o QR Code da nota fiscal.")
    if not host.endswith(DOMINIO_OFICIAL):
        raise LinkInvalido(
            f"O link aponta para '{host}', que não é um site oficial da SEFAZ (.gov.br)."
        )

    extrair_chave_acesso(texto)
    return texto
