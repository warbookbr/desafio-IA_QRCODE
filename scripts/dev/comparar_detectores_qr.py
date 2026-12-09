"""Compara detectores de QR Code: QRCodeDetector, WeChatQRCode (com e sem modelos) e o do projeto.

Uso, a partir da raiz do repositório:

    python scripts/dev/comparar_detectores_qr.py --fotos PASTA_COM_FOTOS

Para medir outra versão do OpenCV, use um ambiente virtual separado (o pacote contrib
não pode ficar instalado junto com outro pacote do OpenCV):

    python -m venv .venv-wechat
    .venv-wechat/bin/python -m pip install opencv-contrib-python-headless httpx beautifulsoup4 pydantic
    .venv-wechat/bin/python scripts/dev/comparar_detectores_qr.py --modelos PASTA --fotos PASTA

(No Windows, troque `.venv-wechat/bin/python` por `.venv-wechat\\Scripts\\python.exe`.)

- `--modelos`: pasta com os modelos de rede neural do WeChatQRCode. No OpenCV 4.x:
  detect.prototxt, detect.caffemodel, sr.prototxt e sr.caffemodel (repositório
  WeChatCV/opencv_3rdparty, branch `wechat_qrcode`). No OpenCV 5.x: detect.onnx e
  sr.onnx (lista de modelos do opencv_extra, `testdata/dnn/download_models.py`).
  Também pode vir da variável de ambiente `WECHAT_QR_MODELOS`.
- `--fotos`: pasta com fotos reais de QR Code de notas (JPG ou PNG). Também pode vir da
  variável `QR_FOTOS_REAIS`. As fotos não entram no repositório: a chave dá acesso à nota.

Detectores comparados: `QRCodeDetector` (o usado até o plano 003), `WeChatQRCode` sem e
com modelos e o que o projeto usa hoje (`decodificar_qr_bytes`: WeChatQRCode com modelos e,
se falhar, QRCodeDetector). Sem o pacote contrib, o WeChatQRCode fica de fora.

Desde o plano 003 o projeto já usa o `opencv-contrib-python-headless` 4.x, então o
`.venv` do projeto serve para rodar a comparação; o ambiente separado só é necessário
para medir outra versão do OpenCV (por exemplo, a 5.x, que usa modelos ONNX).
"""

from __future__ import annotations

import argparse
import os
import sys
import time
from collections.abc import Callable
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

import cv2  # noqa: E402
import numpy as np  # noqa: E402

from modules.qr_sefaz.decoder import PASTA_MODELOS_WECHAT, decodificar_qr_bytes  # noqa: E402
from modules.qr_sefaz.erros import QrCodeIlegivel  # noqa: E402
from scripts.dev.qr_sintetico import TEXTO_PADRAO, gerar_casos, para_png  # noqa: E402

# OpenCV 4.x usa os modelos Caffe; o OpenCV 5.x usa os mesmos modelos em ONNX.
MODELOS_CAFFE = ("detect.prototxt", "detect.caffemodel", "sr.prototxt", "sr.caffemodel")
MODELOS_ONNX = ("detect.onnx", "sr.onnx")
EXTENSOES_FOTO = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}

Detector = Callable[[bytes], str]


def detector_qrcodedetector(dados: bytes) -> str:
    """O detector usado até o plano 003: QRCodeDetector na imagem, em cinza e binarizada."""
    img = cv2.imdecode(np.frombuffer(dados, dtype=np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        return ""
    detector = cv2.QRCodeDetector()
    cinza = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    _, binaria = cv2.threshold(cinza, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    for versao in (img, cinza, binaria):
        texto, _, _ = detector.detectAndDecode(versao)
        if texto:
            return texto.strip()
    return ""


def detector_projeto(dados: bytes) -> str:
    """O que o projeto usa hoje (`decodificar_qr_bytes`), com todas as tentativas."""
    try:
        return decodificar_qr_bytes(dados)
    except QrCodeIlegivel:
        return ""


def _criar_wechat(pasta_modelos: Path | None) -> Detector:
    if not hasattr(cv2, "wechat_qrcode_WeChatQRCode"):
        raise RuntimeError("O OpenCV instalado não tem o WeChatQRCode (opencv-contrib).")
    if pasta_modelos is None:
        wechat = cv2.wechat_qrcode_WeChatQRCode()
    elif cv2.__version__.startswith("4."):
        wechat = cv2.wechat_qrcode_WeChatQRCode(*[str(pasta_modelos / n) for n in MODELOS_CAFFE])
    else:
        wechat = cv2.wechat_qrcode_WeChatQRCode(*[str(pasta_modelos / n) for n in MODELOS_ONNX])

    def detectar(dados: bytes) -> str:
        img = cv2.imdecode(np.frombuffer(dados, dtype=np.uint8), cv2.IMREAD_COLOR)
        if img is None:
            return ""
        textos, _ = wechat.detectAndDecode(img)
        return textos[0].strip() if textos else ""

    return detectar


def montar_detectores(pasta_modelos: Path | None) -> dict[str, Detector]:
    detectores: dict[str, Detector] = {"QRCodeDetector": detector_qrcodedetector}
    if not hasattr(cv2, "wechat_qrcode_WeChatQRCode"):
        print("Aviso: este OpenCV não tem o WeChatQRCode (instale opencv-contrib-python-headless).")
        detectores["projeto (decodificar_qr_bytes)"] = detector_projeto
        return detectores
    detectores["WeChatQRCode sem modelos"] = _criar_wechat(None)
    if pasta_modelos is not None:
        necessarios = MODELOS_CAFFE if cv2.__version__.startswith("4.") else MODELOS_ONNX
        faltando = [n for n in necessarios if not (pasta_modelos / n).is_file()]
        if faltando:
            print(f"Aviso: modelos ausentes em {pasta_modelos}: {', '.join(faltando)}")
        else:
            detectores["WeChatQRCode com modelos"] = _criar_wechat(pasta_modelos)
    detectores["projeto (decodificar_qr_bytes)"] = detector_projeto
    return detectores


def _medir(detector: Detector, dados: bytes) -> tuple[str, float]:
    inicio = time.perf_counter()
    texto = detector(dados)
    return texto, (time.perf_counter() - inicio) * 1000


def comparar_sinteticos(detectores: dict[str, Detector]) -> None:
    casos = gerar_casos()
    nomes = list(detectores)
    print(f"\n## Imagens sintéticas ({len(casos)} casos)\n")
    print("| Caso | " + " | ".join(nomes) + " |")
    print("|---|" + "---|" * len(nomes))
    acertos = dict.fromkeys(nomes, 0)
    tempos = dict.fromkeys(nomes, 0.0)
    for caso in casos:
        dados = para_png(caso.imagem)
        linha = []
        for nome, detector in detectores.items():
            texto, ms = _medir(detector, dados)
            ok = texto == TEXTO_PADRAO
            acertos[nome] += ok
            tempos[nome] += ms
            linha.append("lê" if ok else "não lê")
        print(f"| {caso.nome} | " + " | ".join(linha) + " |")
    print("| **Total** | " + " | ".join(f"**{acertos[n]}/{len(casos)}**" for n in nomes) + " |")
    print("| Tempo médio | " + " | ".join(f"{tempos[n] / len(casos):.0f} ms" for n in nomes) + " |")


def comparar_fotos(detectores: dict[str, Detector], pasta: Path) -> None:
    fotos = sorted(p for p in pasta.iterdir() if p.suffix.lower() in EXTENSOES_FOTO)
    nomes = list(detectores)
    print(f"\n## Fotos reais ({len(fotos)} fotos em {pasta})\n")
    if not fotos:
        print("Nenhuma foto encontrada.")
        return
    # Sem gabarito: conta como lida a foto cujo texto é um link de SEFAZ (.gov.br).
    print("| Foto | " + " | ".join(nomes) + " |")
    print("|---|" + "---|" * len(nomes))
    acertos = dict.fromkeys(nomes, 0)
    for numero, foto in enumerate(fotos, start=1):
        dados = foto.read_bytes()
        linha = []
        for nome, detector in detectores.items():
            texto, ms = _medir(detector, dados)
            ok = texto.startswith("http") and ".gov.br" in texto
            acertos[nome] += ok
            linha.append(f"{'lê' if ok else 'não lê'} ({ms:.0f} ms)")
        # O nome do arquivo não é impresso: pode conter dados da nota.
        print(f"| foto {numero} | " + " | ".join(linha) + " |")
    print("| **Total** | " + " | ".join(f"**{acertos[n]}/{len(fotos)}**" for n in nomes) + " |")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    # Padrão: os modelos Caffe que o projeto já traz (servem para o OpenCV 4.x).
    parser.add_argument("--modelos", default=os.getenv("WECHAT_QR_MODELOS", PASTA_MODELOS_WECHAT))
    parser.add_argument("--fotos", default=os.getenv("QR_FOTOS_REAIS"))
    args = parser.parse_args(argv)

    pasta_modelos = Path(args.modelos) if args.modelos else None
    detectores = montar_detectores(pasta_modelos)
    print(f"OpenCV {cv2.__version__}")
    comparar_sinteticos(detectores)
    if args.fotos:
        comparar_fotos(detectores, Path(args.fotos))
    return 0


if __name__ == "__main__":
    sys.exit(main())
