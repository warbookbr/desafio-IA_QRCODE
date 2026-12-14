"""Largura e altura de uma imagem lidas só do cabeçalho, antes de decodificar.

Uma foto pequena em bytes pode declarar dimensões absurdas (bomba de descompressão) e
ocupar gigabytes de memória ao ser aberta pelo OpenCV. Por isso as dimensões são
conferidas no cabeçalho (PNG, JPEG, GIF, BMP e WebP), sem abrir os pixels.
"""

import struct

from modules.qr_sefaz.erros import QrCodeIlegivel

# Limites da foto do QR Code. Uma foto de celular de 50 megapixels tem cerca de 8000 px de
# lado; acima disso a imagem não é uma foto de nota.
MAXIMO_LADO_PX = 12_000
MAXIMO_PIXELS = 60_000_000

MENSAGEM_FORMATO = "Não foi possível abrir a imagem. Envie uma foto em JPG ou PNG."

# Marcadores SOF do JPEG (os que trazem a altura e a largura do quadro).
_MARCADORES_SOF = {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}


class ImagemGrandeDemais(QrCodeIlegivel):
    """A imagem declara dimensões grandes demais para uma foto de QR Code."""


def _dimensoes_jpeg(dados: bytes) -> tuple[int, int] | None:
    pos = 2
    while pos + 4 <= len(dados):
        if dados[pos] != 0xFF:
            return None
        marcador = dados[pos + 1]
        if marcador == 0xFF:  # preenchimento
            pos += 1
            continue
        if marcador in (0xD8, 0x01) or 0xD0 <= marcador <= 0xD7:
            pos += 2
            continue
        (tamanho,) = struct.unpack(">H", dados[pos + 2 : pos + 4])
        if marcador in _MARCADORES_SOF:
            if pos + 9 > len(dados):
                return None
            altura, largura = struct.unpack(">HH", dados[pos + 5 : pos + 9])
            return largura, altura
        pos += 2 + tamanho
    return None


def _dimensoes_webp(dados: bytes) -> tuple[int, int] | None:
    bloco = dados[12:16]
    if bloco == b"VP8 " and len(dados) >= 30:
        largura, altura = struct.unpack("<HH", dados[26:30])
        return largura & 0x3FFF, altura & 0x3FFF
    if bloco == b"VP8L" and len(dados) >= 25:
        bits = int.from_bytes(dados[21:25], "little")
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    if bloco == b"VP8X" and len(dados) >= 30:
        largura = int.from_bytes(dados[24:27], "little") + 1
        altura = int.from_bytes(dados[27:30], "little") + 1
        return largura, altura
    return None


def dimensoes_da_imagem(dados: bytes) -> tuple[int, int] | None:
    """(largura, altura) lidas do cabeçalho; None se o formato não é reconhecido."""
    if dados.startswith(b"\x89PNG\r\n\x1a\n") and len(dados) >= 24:
        largura, altura = struct.unpack(">II", dados[16:24])
        return largura, altura
    if dados.startswith(b"\xff\xd8"):
        return _dimensoes_jpeg(dados)
    if dados[:6] in (b"GIF87a", b"GIF89a") and len(dados) >= 10:
        largura, altura = struct.unpack("<HH", dados[6:10])
        return largura, altura
    if dados.startswith(b"BM") and len(dados) >= 26:
        largura, altura = struct.unpack("<ii", dados[18:26])
        return abs(largura), abs(altura)
    if dados[:4] == b"RIFF" and dados[8:12] == b"WEBP":
        return _dimensoes_webp(dados)
    return None


def conferir_dimensoes(dados: bytes) -> tuple[int, int]:
    """Recusa, com mensagem clara, imagem de formato desconhecido ou grande demais."""
    dimensoes = dimensoes_da_imagem(dados)
    if dimensoes is None or 0 in dimensoes:
        raise QrCodeIlegivel(MENSAGEM_FORMATO)
    largura, altura = dimensoes
    if max(largura, altura) > MAXIMO_LADO_PX:
        limite = f"o lado maior passa do máximo de {MAXIMO_LADO_PX} pixels"
    elif largura * altura > MAXIMO_PIXELS:
        limite = f"o total passa do máximo de {MAXIMO_PIXELS // 1_000_000} megapixels"
    else:
        return dimensoes
    raise ImagemGrandeDemais(
        f"A imagem tem {largura} x {altura} pixels, grande demais para uma foto de QR Code: "
        f"{limite}. Envie uma foto menor ou recortada."
    )
