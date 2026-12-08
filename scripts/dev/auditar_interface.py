"""Auditoria da interface: abre o painel no navegador e lista o que deu errado.

Sobe o servidor de demonstração (scripts/dev/servidor_demo.py), abre o painel com o
Playwright no tamanho de desktop e de celular, nos dois temas (papel e tinta e contraste,
conferindo o botão que troca o tema), passa pelas três áreas (Resumo, Notas e
Perfil da casa), confere o Resumo em camadas (recolhido com prévia, abre pelo teclado e
pelo "Abrir tudo", o gráfico ganha tamanho ao abrir e o estado volta ao recarregar), confere
a ajuda "?" (só uma aberta, fecha com Esc e clique fora), simula
o perfil da casa, lê uma nota pelo link (SEFAZ simulada), confere o voltar do navegador e
salva screenshots. Sobe também um segundo servidor de demonstração com o banco vazio, para
conferir a oferta de dados de exemplo, as áreas com os exemplos e a volta aos dados reais. Lista erros do console, erros de JavaScript, requisições que
falharam (por exemplo, bibliotecas de CDN que não carregaram), respostas com erro e
rolagem horizontal no celular. Termina com código 1 se encontrar problemas.

Uso, a partir da raiz do repositório:

    python scripts/dev/auditar_interface.py
    python scripts/dev/auditar_interface.py --sem-internet   # bloqueia tudo fora do servidor local
    python scripts/dev/auditar_interface.py --url http://127.0.0.1:8001  # servidor já no ar

Variáveis de ambiente (opcionais):

- `AUDITORIA_PASTA`: onde salvar screenshots e relatório (padrão: `auditoria_interface/`,
  ignorada pelo git).
- `DEMO_PORT`: porta do servidor de demonstração (padrão: uma porta livre).
- `CHROMIUM_EXECUTAVEL`: caminho de um Chromium já instalado, se o do Playwright não estiver.

Requer `pip install -r requirements-dev.txt` e, uma vez, `python -m playwright install chromium`.
"""

from __future__ import annotations

import argparse
import itertools
import json
import os
import socket
import subprocess
import sys
import time
import urllib.request
from dataclasses import asdict, dataclass, field
from pathlib import Path
from urllib.parse import urlparse

RAIZ = Path(__file__).resolve().parents[2]
SERVIDOR_DEMO = RAIZ / "scripts" / "dev" / "servidor_demo.py"
PASTA_PADRAO = RAIZ / "auditoria_interface"

# Temas do painel: "papel" é o padrão; "contraste" é escolhido pelo botão do cabeçalho e
# guardado no localStorage. Os screenshots do contraste levam "_contraste" no nome.
TEMAS = ("papel", "contraste")
CHAVE_TEMA = "nfce-tema"

TELAS = {
    "desktop": {"viewport": {"width": 1366, "height": 900}},
    "celular": {
        "viewport": {"width": 390, "height": 844},
        "device_scale_factor": 2,
        "is_mobile": True,
        "has_touch": True,
    },
}


@dataclass
class Relatorio:
    url: str
    screenshots: list[str] = field(default_factory=list)
    erros_console: list[str] = field(default_factory=list)
    erros_javascript: list[str] = field(default_factory=list)
    requisicoes_com_falha: list[str] = field(default_factory=list)
    respostas_com_erro: list[str] = field(default_factory=list)
    problemas_de_layout: list[str] = field(default_factory=list)

    def problemas(self) -> int:
        return sum(
            len(lista)
            for lista in (
                self.erros_console,
                self.erros_javascript,
                self.requisicoes_com_falha,
                self.respostas_com_erro,
                self.problemas_de_layout,
            )
        )


def _porta_livre() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def _esperar_servidor(url: str, processo: subprocess.Popen | None, limite: float = 60) -> None:
    fim = time.monotonic() + limite
    while time.monotonic() < fim:
        if processo is not None and processo.poll() is not None:
            raise RuntimeError("O servidor de demonstração terminou antes de responder.")
        try:
            with urllib.request.urlopen(f"{url}/api/health", timeout=2) as resposta:
                if resposta.status == 200:
                    return
        except OSError:
            time.sleep(0.3)
    raise RuntimeError(f"O servidor não respondeu em {url} dentro de {limite:.0f} s.")


def subir_servidor_demo(
    pasta_dados: Path, sem_notas: bool = False
) -> tuple[subprocess.Popen, str, list[str]]:
    """Sobe o servidor de demonstração e devolve (processo, url, links para testar)."""
    pasta_dados.mkdir(parents=True, exist_ok=True)
    porta = int((not sem_notas and os.getenv("DEMO_PORT")) or _porta_livre())
    ambiente = {
        **os.environ,
        "DEMO_PORT": str(porta),
        "DEMO_PASTA_DADOS": str(pasta_dados),
        "DEMO_SEM_NOTAS": "1" if sem_notas else "",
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
    _esperar_servidor(url, processo)
    log.flush()
    texto = (pasta_dados / "servidor_demo.log").read_text(encoding="utf-8")
    links = [
        linha.split(": ", 1)[1].strip()
        for linha in texto.splitlines()
        if linha.startswith("Link para testar a leitura")
    ]
    return processo, url, links


def _abrir_chromium(playwright):
    """Abre o Chromium do Playwright; se não estiver instalado, procura outro já instalado."""
    executavel = os.getenv("CHROMIUM_EXECUTAVEL")
    if executavel:
        return playwright.chromium.launch(executable_path=executavel)
    try:
        return playwright.chromium.launch()
    except Exception as erro:
        if "Executable doesn't exist" not in str(erro):
            raise
        alternativo = _chromium_ja_instalado()
        if alternativo is None:
            raise RuntimeError(
                "Chromium do Playwright não encontrado. Rode uma vez: "
                "python -m playwright install chromium"
            ) from erro
        print(f"Aviso: usando o Chromium já instalado em {alternativo}")
        return playwright.chromium.launch(executable_path=str(alternativo))


def _chromium_ja_instalado() -> Path | None:
    """Procura um Chromium em PLAYWRIGHT_BROWSERS_PATH (por exemplo, de outra versão)."""
    pasta = os.getenv("PLAYWRIGHT_BROWSERS_PATH")
    if not pasta or not Path(pasta).is_dir():
        return None
    candidatos = [Path(pasta) / "chromium"]
    for padrao in ("chromium-*/chrome-linux*/chrome", "chromium-*/chrome-win*/chrome.exe"):
        candidatos.extend(sorted(Path(pasta).glob(padrao), reverse=True))
    return next((c for c in candidatos if c.is_file()), None)


def _local(url: str, base: str) -> bool:
    return urlparse(url).netloc == urlparse(base).netloc or url.startswith(("data:", "blob:"))


def _abrir_pagina(
    navegador, opcoes: dict, base: str, sem_internet: bool, relatorio, prefixo, tema="papel"
):
    """Contexto novo do navegador, com o tema escolhido e os ouvintes do relatório."""
    contexto = navegador.new_context(**opcoes)
    if tema != "papel":
        contexto.add_init_script(f"window.localStorage.setItem('{CHAVE_TEMA}', '{tema}')")
    if sem_internet:
        contexto.route(
            "**/*",
            lambda rota: (
                rota.continue_()
                if _local(rota.request.url, base)
                else rota.abort("internetdisconnected")
            ),
        )
    pagina = contexto.new_page()
    pagina.on(
        "console",
        lambda msg: (
            relatorio.erros_console.append(f"{prefixo} {msg.text}") if msg.type == "error" else None
        ),
    )
    pagina.on("pageerror", lambda erro: relatorio.erros_javascript.append(f"{prefixo} {erro}"))
    pagina.on(
        "requestfailed",
        lambda req: relatorio.requisicoes_com_falha.append(
            f"{prefixo} {req.method} {req.url} ({req.failure})"
        ),
    )
    pagina.on(
        "response",
        lambda resp: (
            relatorio.respostas_com_erro.append(
                f"{prefixo} {resp.status} {resp.request.method} {resp.url}"
            )
            if resp.status >= 400
            else None
        ),
    )
    return contexto, pagina


def _conferir_largura(pagina, relatorio: Relatorio, prefixo: str) -> None:
    largura = pagina.evaluate("document.documentElement.scrollWidth")
    visivel = pagina.evaluate("window.innerWidth")
    if largura > visivel:
        relatorio.problemas_de_layout.append(
            f"{prefixo} rolagem horizontal: conteúdo com {largura}px numa tela de {visivel}px"
        )


def _visivel(pagina, seletor: str) -> None:
    pagina.wait_for_selector(f"{seletor}:not(.hidden)", state="visible", timeout=30_000)


def _ir_para(pagina, area: str) -> None:
    """Troca de área pelo menu do topo e espera a área aparecer."""
    pagina.click(f".navegacao a[data-area='{area}']")
    _visivel(pagina, f"#area-{area}")


def _conferir_ajuda(pagina, relatorio: Relatorio, prefixo: str) -> None:
    """O "?" abre com clique, só um fica aberto e fecha com Esc e com clique fora."""
    botoes = pagina.locator(".ajuda-botao:visible")
    if botoes.count() < 2:
        relatorio.problemas_de_layout.append(f"{prefixo} menos de dois botões de ajuda visíveis")
        return
    botoes.nth(0).click()
    botoes.last.click()  # um "?" de outra linha, que o texto aberto não cobre
    abertos = pagina.locator(".ajuda-botao[aria-expanded='true']").count()
    if abertos != 1 or pagina.locator(".ajuda-texto:visible").count() != 1:
        relatorio.problemas_de_layout.append(f"{prefixo} ajuda: {abertos} abertas ao mesmo tempo")
    pagina.keyboard.press("Escape")
    if pagina.locator(".ajuda-texto:visible").count():
        relatorio.problemas_de_layout.append(f"{prefixo} ajuda não fechou com Esc")
    botoes.nth(0).click()
    pagina.click("#resumo-titulo")
    if pagina.locator(".ajuda-texto:visible").count():
        relatorio.problemas_de_layout.append(f"{prefixo} ajuda não fechou ao clicar fora")


def _conferir_tema(pagina, tema: str, relatorio: Relatorio, prefixo: str) -> None:
    """O tema pedido foi aplicado, e o botão do cabeçalho troca e destroca o tema."""
    atual = pagina.evaluate("document.documentElement.dataset.tema")
    if atual != tema:
        relatorio.problemas_de_layout.append(f"{prefixo} tema aplicado: {atual}, pedido: {tema}")
    outro = "papel" if tema == "contraste" else "contraste"
    for esperado in (outro, tema):
        pagina.click("#btn-tema")
        _esperar_rede(pagina)
        aplicado = pagina.evaluate("document.documentElement.dataset.tema")
        pressionado = pagina.get_attribute("#btn-tema", "aria-pressed")
        guardado = pagina.evaluate(f"window.localStorage.getItem('{CHAVE_TEMA}')")
        if (aplicado, pressionado, guardado) != (
            esperado,
            str(esperado == "contraste").lower(),
            esperado,
        ):
            relatorio.problemas_de_layout.append(
                f"{prefixo} botão de tema: {aplicado}, aria-pressed={pressionado}, "
                f"guardado={guardado}; esperado {esperado}"
            )


def _conferir_grafico(pagina, relatorio: Relatorio, prefixo: str) -> None:
    """O gráfico ocupa a largura do conteúdo da seção aberta."""
    larguras = pagina.evaluate(
        "[Chart.getChart('chart-mensal').width,"
        " document.querySelector('#camada-mes .grafico').clientWidth]"
    )
    if abs(larguras[0] - larguras[1]) > 2:
        relatorio.problemas_de_layout.append(
            f"{prefixo} gráfico com {larguras[0]}px numa seção de {larguras[1]}px"
        )


def _conferir_gasto(pagina, relatorio: Relatorio, prefixo: str) -> None:
    """Sem média (zero) ou sem comparação: "Sem comparação" e nenhum marcador."""
    detalhe = pagina.inner_text("#num-gasto-detalhe")
    marcadores = pagina.locator("#num-gasto-detalhe .selo").count()
    if "R$ 0,00" in detalhe or (detalhe.strip() == "Sem comparação" and marcadores):
        relatorio.problemas_de_layout.append(f"{prefixo} cartão do gasto: {detalhe!r}")


def _conferir_camadas(pagina, pasta, nome_tela, relatorio: Relatorio, prefixo: str) -> None:
    """Resumo em camadas: tudo recolhido com prévia; abre pelo teclado e pelo "Abrir tudo";
    o gráfico ganha tamanho ao abrir e o estado volta depois de recarregar a página."""
    problemas = relatorio.problemas_de_layout
    _conferir_gasto(pagina, relatorio, prefixo)
    secoes = pagina.locator(".camada:visible")
    if pagina.locator(".camada-botao[aria-expanded='true']").count():
        problemas.append(f"{prefixo} camadas: alguma seção começou aberta")
    for i in range(secoes.count()):
        if not secoes.nth(i).locator(".camada-previa").inner_text().strip():
            problemas.append(f"{prefixo} camadas: seção {i + 1} sem prévia")

    # Uma seção pelo teclado: "Gasto por mês", que tem o gráfico.
    pagina.focus("#secao-mes .camada-botao")
    pagina.keyboard.press("Enter")
    _visivel(pagina, "#camada-mes")
    pagina.wait_for_function("Chart.getChart('chart-mensal')?.width > 0", timeout=10_000)
    pagina.wait_for_timeout(400)  # a seta termina de girar
    pagina.evaluate("document.activeElement.blur()")
    _conferir_grafico(pagina, relatorio, prefixo)
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_painel_uma_aberta"))

    pagina.click("#btn-camadas")
    abertas = pagina.locator(".camada:visible .camada-botao[aria-expanded='true']").count()
    if abertas != secoes.count() or pagina.inner_text("#btn-camadas") != "Recolher tudo":
        problemas.append(f"{prefixo} camadas: Abrir tudo abriu {abertas} de {secoes.count()}")
    pagina.reload(wait_until="load")
    _visivel(pagina, "#resumo-painel")
    _esperar_rede(pagina)
    if pagina.locator(".camada:visible .camada-botao[aria-expanded='true']").count() != abertas:
        problemas.append(f"{prefixo} camadas: as seções abertas não voltaram depois de recarregar")
    pagina.wait_for_function("Chart.getChart('chart-mensal')?.width > 0", timeout=10_000)
    _conferir_grafico(pagina, relatorio, prefixo)
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_painel_aberto"))
    _conferir_largura(pagina, relatorio, f"{prefixo}[resumo aberto]")


def _roteiro_com_notas(pagina, pasta, nome_tela, links, relatorio, prefixo, tema) -> None:
    """Resumo, Notas, simulação do perfil, leitura de uma nota pelo link e o voltar."""
    _visivel(pagina, "#resumo-painel")
    _esperar_rede(pagina)
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_painel"))
    _conferir_largura(pagina, relatorio, f"{prefixo}[resumo]")
    _conferir_camadas(pagina, pasta, nome_tela, relatorio, prefixo)
    _conferir_ajuda(pagina, relatorio, f"{prefixo}[resumo]")
    _conferir_tema(pagina, tema, relatorio, f"{prefixo}[tema]")

    _ir_para(pagina, "notas")
    pagina.click("#historico-lista summary")
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_notas"))
    _conferir_largura(pagina, relatorio, f"{prefixo}[notas]")

    _ir_para(pagina, "perfil")
    pagina.fill("#perfil-renda", "4500")
    pagina.click("#modo-total")
    pagina.fill("#perfil-pessoas", "3")
    pagina.fill("#perfil-meta", "900")
    pagina.click("#btn-simular")
    _visivel(pagina, "#aviso-simulacao")
    _esperar_rede(pagina)
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_simulacao_perfil"))
    _conferir_largura(pagina, relatorio, f"{prefixo}[simulação]")
    pagina.click("#btn-fim-simulacao")
    _esperar_rede(pagina)

    if links:
        pagina.click("#btn-ler-nota")
        _visivel(pagina, "#area-notas")
        pagina.fill("#url-input", links[0])
        pagina.click("#btn-submit")
        pagina.wait_for_function("!document.getElementById('btn-submit').disabled", timeout=30_000)
        _esperar_rede(pagina)
        relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_apos_leitura_por_link"))

    # O voltar do navegador leva à área anterior, sem recarregar a página.
    pagina.go_back()
    if not pagina.is_visible("#area-perfil"):
        relatorio.problemas_de_layout.append(f"{prefixo} o voltar do navegador não trocou de área")


def _roteiro_banco_vazio(pagina, pasta, nome_tela, relatorio, prefixo) -> None:
    """Banco vazio: oferta de exemplos, as três áreas com os exemplos e a volta aos dados reais."""
    _visivel(pagina, "#oferta-exemplo")
    _esperar_rede(pagina)
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_vazio"))
    _conferir_largura(pagina, relatorio, f"{prefixo}[vazio]")

    pagina.click("#btn-exemplos")
    _visivel(pagina, "#faixa-exemplo")
    _visivel(pagina, "#resumo-painel")
    _esperar_rede(pagina)
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_exemplo"))
    _conferir_gasto(pagina, relatorio, f"{prefixo}[exemplo]")
    _conferir_largura(pagina, relatorio, f"{prefixo}[exemplo]")
    for area in ("notas", "perfil"):
        _ir_para(pagina, area)
        relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_exemplo_{area}"))
        _conferir_largura(pagina, relatorio, f"{prefixo}[exemplo {area}]")

    pagina.click("#btn-sair-exemplo")
    _visivel(pagina, "#oferta-exemplo")
    if pagina.is_visible("#faixa-exemplo") or pagina.is_visible("#resumo-painel"):
        relatorio.problemas_de_layout.append(
            f"{prefixo} ao voltar dos exemplos, o painel ainda mostra os dados de exemplo"
        )


def auditar(
    url: str,
    pasta: Path,
    sem_internet: bool,
    links: list[str],
    url_vazio: str | None = None,
) -> Relatorio:
    from playwright.sync_api import sync_playwright

    relatorio = Relatorio(url=url)
    pasta.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as playwright:
        navegador = _abrir_chromium(playwright)
        try:
            for (nome_tela, opcoes), tema in itertools.product(TELAS.items(), TEMAS):
                nome = nome_tela if tema == "papel" else f"{nome_tela}_{tema}"
                prefixo = f"[{nome}]"
                contexto, pagina = _abrir_pagina(
                    navegador, opcoes, url, sem_internet, relatorio, prefixo, tema
                )
                pagina.goto(url, wait_until="load")
                _roteiro_com_notas(pagina, pasta, nome, links, relatorio, prefixo, tema)
                contexto.close()

                if url_vazio:
                    contexto, pagina = _abrir_pagina(
                        navegador, opcoes, url_vazio, sem_internet, relatorio, prefixo, tema
                    )
                    pagina.goto(url_vazio, wait_until="load")
                    _roteiro_banco_vazio(pagina, pasta, nome, relatorio, prefixo)
                    contexto.close()
        finally:
            navegador.close()

    (pasta / "relatorio.json").write_text(
        json.dumps(asdict(relatorio), ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return relatorio


def _esperar_rede(pagina) -> None:
    try:
        pagina.wait_for_load_state("networkidle", timeout=10_000)
    except Exception:
        pass  # Requisições penduradas aparecem no relatório; não travam a auditoria.


def _foto(pagina, pasta: Path, nome: str) -> str:
    caminho = pasta / f"{nome}.png"
    pagina.screenshot(path=str(caminho), full_page=True)
    return str(caminho)


def imprimir(relatorio: Relatorio) -> None:
    print(f"Auditoria de {relatorio.url}")
    print("Screenshots:")
    for caminho in relatorio.screenshots:
        print(f"  {caminho}")
    secoes = {
        "Erros no console": relatorio.erros_console,
        "Erros de JavaScript": relatorio.erros_javascript,
        "Requisições com falha": relatorio.requisicoes_com_falha,
        "Respostas com erro (4xx/5xx)": relatorio.respostas_com_erro,
        "Problemas de layout": relatorio.problemas_de_layout,
    }
    for titulo, itens in secoes.items():
        print(f"{titulo}: {len(itens)}")
        for item in itens:
            print(f"  - {item}")
    total = relatorio.problemas()
    print("Nenhum problema encontrado." if total == 0 else f"{total} problema(s) encontrado(s).")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Auditoria da interface com o Playwright.")
    parser.add_argument("--url", help="audita um servidor já no ar, em vez de subir o de demo")
    parser.add_argument(
        "--sem-internet",
        action="store_true",
        help="bloqueia no navegador tudo que não for o servidor local",
    )
    parser.add_argument("--pasta", default=os.getenv("AUDITORIA_PASTA", str(PASTA_PADRAO)))
    args = parser.parse_args(argv)

    pasta = Path(args.pasta)
    pasta.mkdir(parents=True, exist_ok=True)
    processos: list[subprocess.Popen] = []
    links: list[str] = []
    url_vazio = None
    try:
        if args.url:
            url = args.url.rstrip("/")
            _esperar_servidor(url, None, limite=10)
        else:
            processo, url, links = subir_servidor_demo(pasta / "dados_demo")
            processos.append(processo)
            processo, url_vazio, _ = subir_servidor_demo(pasta / "dados_demo_vazio", sem_notas=True)
            processos.append(processo)
        relatorio = auditar(url, pasta, args.sem_internet, links, url_vazio)
    finally:
        for processo in processos:
            processo.terminate()
            try:
                processo.wait(timeout=10)
            except subprocess.TimeoutExpired:
                processo.kill()

    imprimir(relatorio)
    return 1 if relatorio.problemas() else 0


if __name__ == "__main__":
    sys.exit(main())
