"""Imagens sintéticas de QR Code com degradações típicas de foto de celular.

Usado pelos testes de robustez (`tests/test_qr_robustez.py`) e pela comparação de
detectores (`scripts/dev/comparar_detectores_qr.py`). Tudo é gerado em memória,
de forma determinística (mesma semente, mesma imagem), sem fotos reais: a chave
da nota daria acesso a ela.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

import cv2
import numpy as np

# Link no formato real do QR Code da SEFAZ-RS, com chave e código fictícios.
TEXTO_PADRAO = (
    "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx?"
    "p=43261188587357008909650520000000011000000014|2|1|1|"
    "0000000000000000000000000000000000000000"
)

PIXELS_POR_MODULO = 6
TAMANHO_FUNDO = 900


@dataclass(frozen=True)
class CasoSintetico:
    nome: str
    degradacao: str
    nivel: str
    imagem: np.ndarray


def gerar_qr(texto: str = TEXTO_PADRAO, pixels_por_modulo: int = PIXELS_POR_MODULO) -> np.ndarray:
    """QR Code limpo, em tons de cinza, com margem branca."""
    modulos = cv2.QRCodeEncoder.create().encode(texto)
    qr = cv2.resize(
        modulos,
        None,
        fx=pixels_por_modulo,
        fy=pixels_por_modulo,
        interpolation=cv2.INTER_NEAREST,
    )
    margem = 4 * pixels_por_modulo
    return cv2.copyMakeBorder(qr, margem, margem, margem, margem, cv2.BORDER_CONSTANT, value=255)


def _em_papel(qr: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    """Coloca o QR Code no meio de um fundo cinza claro com textura leve, como um cupom."""
    fundo = np.full((TAMANHO_FUNDO, TAMANHO_FUNDO), 235, dtype=np.float32)
    fundo += rng.normal(0, 4, fundo.shape)
    altura, largura = qr.shape
    y = (TAMANHO_FUNDO - altura) // 2
    x = (TAMANHO_FUNDO - largura) // 2
    fundo[y : y + altura, x : x + largura] = qr
    return np.clip(fundo, 0, 255).astype(np.uint8)


def borrar(img: np.ndarray, sigma: float) -> np.ndarray:
    return cv2.GaussianBlur(img, (0, 0), sigma)


def borrar_movimento(img: np.ndarray, comprimento: int) -> np.ndarray:
    nucleo = np.zeros((comprimento, comprimento), dtype=np.float32)
    nucleo[comprimento // 2, :] = 1.0 / comprimento
    return cv2.filter2D(img, -1, nucleo, borderType=cv2.BORDER_REPLICATE)


def girar(img: np.ndarray, graus: float) -> np.ndarray:
    altura, largura = img.shape[:2]
    matriz = cv2.getRotationMatrix2D((largura / 2, altura / 2), graus, 1.0)
    return cv2.warpAffine(img, matriz, (largura, altura), borderValue=235)


def inclinar(img: np.ndarray, intensidade: float) -> np.ndarray:
    """Perspectiva: o topo da imagem fica mais estreito, como foto tirada de lado."""
    altura, largura = img.shape[:2]
    recuo = intensidade * largura
    origem = np.array([[0, 0], [largura, 0], [largura, altura], [0, altura]], dtype=np.float32)
    destino = np.array(
        [[recuo, recuo * 0.5], [largura - recuo, 0], [largura, altura], [0, altura - recuo * 0.3]],
        dtype=np.float32,
    )
    matriz = cv2.getPerspectiveTransform(origem, destino)
    return cv2.warpPerspective(img, matriz, (largura, altura), borderValue=235)


def reduzir(img: np.ndarray, fator: float) -> np.ndarray:
    """Baixa resolução: reduz e mantém pequena (o servidor recebe a foto assim)."""
    return cv2.resize(img, None, fx=fator, fy=fator, interpolation=cv2.INTER_AREA)


def baixar_contraste(img: np.ndarray, contraste: float) -> np.ndarray:
    """Aproxima preto e branco de um cinza médio (papel térmico desbotado)."""
    centro = 150.0
    return np.clip(centro + (img.astype(np.float32) - centro) * contraste, 0, 255).astype(np.uint8)


def iluminar_desigual(img: np.ndarray, intensidade: float) -> np.ndarray:
    """Sombra em gradiente diagonal, como a mão ou o celular fazendo sombra."""
    altura, largura = img.shape[:2]
    y, x = np.mgrid[0:altura, 0:largura].astype(np.float32)
    gradiente = 1.0 - intensidade * (x / largura + y / altura) / 2
    return np.clip(img.astype(np.float32) * gradiente, 0, 255).astype(np.uint8)


def ruido(img: np.ndarray, desvio: float, rng: np.random.Generator) -> np.ndarray:
    return np.clip(img.astype(np.float32) + rng.normal(0, desvio, img.shape), 0, 255).astype(
        np.uint8
    )


def jpeg(img: np.ndarray, qualidade: int) -> np.ndarray:
    _, dados = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, qualidade])
    imagem = cv2.imdecode(dados, cv2.IMREAD_GRAYSCALE)
    if imagem is None:
        raise ValueError("O OpenCV não conseguiu reabrir a imagem em JPEG.")
    return imagem


def _foto_de_celular(intensidade: float, rng: np.random.Generator) -> Callable:
    """Combinação: inclinação, sombra, borrão, ruído e compressão JPEG."""

    def aplicar(img: np.ndarray) -> np.ndarray:
        img = inclinar(img, 0.10 * intensidade)
        img = girar(img, 8 * intensidade)
        img = iluminar_desigual(img, 0.5 * intensidade)
        img = borrar(img, 1.0 + 1.5 * intensidade)
        img = ruido(img, 4 + 6 * intensidade, rng)
        img = reduzir(img, 1.0 - 0.35 * intensidade)
        return jpeg(img, int(80 - 30 * intensidade))

    return aplicar


def gerar_casos(texto: str = TEXTO_PADRAO, semente: int = 2026) -> list[CasoSintetico]:
    """Conjunto fixo de casos: cada degradação em níveis leve, medio e forte."""
    rng = np.random.default_rng(semente)
    base = _em_papel(gerar_qr(texto), rng)

    receitas: dict[str, dict[str, Callable[[np.ndarray], np.ndarray]]] = {
        "borrao": {
            "leve": lambda i: borrar(i, 1.5),
            "medio": lambda i: borrar(i, 3.0),
            "forte": lambda i: borrar(i, 4.5),
        },
        "movimento": {
            "leve": lambda i: borrar_movimento(i, 5),
            "medio": lambda i: borrar_movimento(i, 9),
            "forte": lambda i: borrar_movimento(i, 13),
        },
        "rotacao": {
            "leve": lambda i: girar(i, 15),
            "medio": lambda i: girar(i, 30),
            "forte": lambda i: girar(i, 45),
        },
        "perspectiva": {
            "leve": lambda i: inclinar(i, 0.10),
            "medio": lambda i: inclinar(i, 0.20),
            "forte": lambda i: inclinar(i, 0.28),
        },
        "baixa_resolucao": {
            "leve": lambda i: reduzir(i, 0.5),
            "medio": lambda i: reduzir(i, 0.33),
            "forte": lambda i: reduzir(i, 0.25),
        },
        "baixo_contraste": {
            "leve": lambda i: baixar_contraste(i, 0.35),
            "medio": lambda i: baixar_contraste(i, 0.15),
            "forte": lambda i: baixar_contraste(i, 0.07),
        },
        "sombra": {
            "leve": lambda i: iluminar_desigual(i, 0.4),
            "medio": lambda i: iluminar_desigual(i, 0.7),
            "forte": lambda i: iluminar_desigual(i, 0.9),
        },
        "foto_celular": {
            "leve": _foto_de_celular(0.4, rng),
            "medio": _foto_de_celular(0.7, rng),
            "forte": _foto_de_celular(1.0, rng),
        },
    }

    casos = [CasoSintetico("original", "original", "nenhum", base)]
    for degradacao, niveis in receitas.items():
        for nivel, aplicar in niveis.items():
            casos.append(
                CasoSintetico(f"{degradacao}_{nivel}", degradacao, nivel, aplicar(base.copy()))
            )
    return casos


def para_png(img: np.ndarray) -> bytes:
    return cv2.imencode(".png", img)[1].tobytes()
