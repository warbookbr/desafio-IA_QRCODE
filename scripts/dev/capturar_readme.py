"""Captura do README: grava o Resumo do painel com dados de exemplo em uma imagem.

Sobe o servidor de demonstração (scripts/dev/servidor_demo.py) com o banco vazio
(`DEMO_SEM_NOTAS=1`), abre o painel com o Playwright na largura de desktop, entra nos
dados de exemplo, esconde a faixa amarela de "dados de exemplo" e recorta o Resumo do
topo até o fim da seção "Para onde vai o dinheiro". Não usa internet nem o data/app.db.

Roda sob demanda, nunca no pre-commit: precisa de navegador e a imagem varia entre
computadores (fontes, renderização). O Gate 1 lembra de rodar quando a interface muda.

Uso, a partir da raiz do repositório:

    python scripts/dev/capturar_readme.py
    python scripts/dev/capturar_readme.py --saida outra/pasta/painel.png

Variáveis de ambiente (opcionais):

- `DEMO_PORT`: porta do servidor de demonstração (padrão: uma porta livre).

Requer `pip install -r requirements-dev.txt` e, uma vez, `python -m playwright install chromium`.
"""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from scripts.dev.auditar_interface import (  # noqa: E402
    SERVIDOR_DEMO,
    _abrir_chromium,
    _esperar_rede,
    _esperar_servidor,
    _porta_livre,
)

SAIDA_PADRAO = RAIZ / "docs" / "imagens" / "painel_resumo.png"
LARGURA = 1366
ALTURA_MINIMA = 900
CSS_SEM_FAIXA = "#faixa-exemplo { display: none !important; }"
MEDIR_FIM = """() => {
    const r = document.querySelector('#secao-categorias').getBoundingClientRect();
    return Math.ceil(r.bottom + window.scrollY);
}"""


def subir_servidor_vazio(pasta_dados: Path) -> tuple[subprocess.Popen, str]:
    """Sobe o servidor de demonstração com o banco vazio e devolve (processo, url)."""
    pasta_dados.mkdir(parents=True, exist_ok=True)
    porta = int(os.getenv("DEMO_PORT") or _porta_livre())
    ambiente = {
        **os.environ,
        "DEMO_PORT": str(porta),
        "DEMO_PASTA_DADOS": str(pasta_dados),
        "DEMO_SEM_NOTAS": "1",
        "PYTHONIOENCODING": "utf-8",
    }
    log = (pasta_dados / "servidor_demo.log").open("w", encoding="utf-8")
    processo = subprocess.Popen(
        [sys.executable, str(SERVIDOR_DEMO)],
        cwd=RAIZ,
        env=ambiente,
        stdout=log,
        stderr=subprocess.STDOUT,
    )
    url = f"http://127.0.0.1:{porta}"
    try:
        _esperar_servidor(url, processo)
    except Exception:
        encerrar(processo)
        raise
    return processo, url


def encerrar(processo: subprocess.Popen) -> None:
    processo.terminate()
    try:
        processo.wait(timeout=10)
    except subprocess.TimeoutExpired:
        processo.kill()


def capturar(url: str, saida: Path) -> int:
    """Abre o painel, entra nos dados de exemplo e grava o recorte. Devolve a altura."""
    from playwright.sync_api import sync_playwright

    saida.parent.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        navegador = _abrir_chromium(playwright)
        try:
            pagina = navegador.new_page(
                viewport={"width": LARGURA, "height": ALTURA_MINIMA}, device_scale_factor=1
            )
            pagina.goto(f"{url}/")
            pagina.click("#btn-exemplos")
            pagina.wait_for_selector("#resumo-painel", state="visible")
            _esperar_rede(pagina)
            pagina.add_style_tag(content=CSS_SEM_FAIXA)
            pagina.wait_for_timeout(500)
            fim = int(pagina.evaluate(MEDIR_FIM))
            pagina.set_viewport_size({"width": LARGURA, "height": max(fim, ALTURA_MINIMA)})
            pagina.screenshot(
                path=str(saida), clip={"x": 0, "y": 0, "width": LARGURA, "height": fim}
            )
        finally:
            navegador.close()
    return fim


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Captura do Resumo para o README.")
    parser.add_argument("--saida", default=str(SAIDA_PADRAO), help="caminho da imagem PNG")
    args = parser.parse_args(argv)
    saida = Path(args.saida)

    with tempfile.TemporaryDirectory(prefix="captura_readme_") as pasta:
        processo, url = subir_servidor_vazio(Path(pasta))
        try:
            altura = capturar(url, saida)
        finally:
            encerrar(processo)
    print(f"Captura gravada em {saida} ({LARGURA} x {altura} px).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
