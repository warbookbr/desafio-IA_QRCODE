"""Auditoria da interface: abre o painel no navegador e lista o que deu errado.

Sobe o servidor de demonstração (scripts/dev/servidor_demo.py), abre o painel com o
Playwright no tamanho de desktop, de celular e em duas larguras intermediárias (1024 e
820 px), passa pelas três áreas (Resumo, Notas e
Perfil da casa), confere o Resumo em camadas (aberto no computador e recolhido no celular,
com prévia; abre pelo teclado e pelo "Abrir tudo", o gráfico ganha tamanho ao abrir e o
estado volta ao recarregar), confere a ajuda "?" (só uma aberta, fecha com Esc e clique
fora), simula o perfil da casa, lê uma nota pelo link (SEFAZ simulada), confere o voltar do
navegador e salva screenshots. Sobe também um segundo servidor de demonstração com o banco
vazio, para conferir a oferta de dados de exemplo, as áreas com os exemplos, a leitura da
nota de exemplo (tabela com quem classificou cada item) e a volta aos dados reais, que
continuam vazios. Confere também que nada se sobrepõe nem transborda (itens da nota,
números da faixa, linhas do histórico), que os números de cada linha da faixa ficam na
mesma altura (até 2px de diferença), que cada ajuda "?" aberta cabe na janela e, com o
perfil salvo, a faixa do perfil da casa no Resumo. Lista erros do console, erros de JavaScript, requisições que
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
import json
import os
import socket
import subprocess
import sys
import time
import urllib.request
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

RAIZ = Path(__file__).resolve().parents[2]
SERVIDOR_DEMO = RAIZ / "scripts" / "dev" / "servidor_demo.py"
PASTA_PADRAO = RAIZ / "auditoria_interface"

TELAS: dict[str, dict[str, Any]] = {
    "desktop": {"viewport": {"width": 1366, "height": 900}},
    # Larguras intermediárias: notebook pequeno e tablet (ou janela redimensionada).
    "largura_1024": {"viewport": {"width": 1024, "height": 768}},
    "largura_820": {"viewport": {"width": 820, "height": 1180}, "has_touch": True},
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


def _abrir_pagina(navegador, opcoes: dict, base: str, sem_internet: bool, relatorio, prefixo):
    """Contexto novo do navegador, com os ouvintes do relatório."""
    contexto = navegador.new_context(**opcoes)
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


# Procura, na página, elementos que se sobrepõem (células de um item da nota, partes de um
# número da faixa, uma linha do histórico) e caixas cujo conteúdo transborda para o lado.
_SOBREPOSICAO_JS = """
() => {
  const problemas = [];
  const visivel = (e) => e.getClientRects().length > 0;
  const cruza = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1
    && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const grupos = [
    ...document.querySelectorAll(".tabela-itens tbody tr"),
    ...document.querySelectorAll(".numero"),
    ...document.querySelectorAll(".historico-lista summary"),
  ].filter(visivel);
  for (const grupo of grupos) {
    const filhos = [...grupo.children].filter(visivel).map((e) => e.getBoundingClientRect());
    const par = filhos.some((a, i) => filhos.slice(i + 1).some((b) => cruza(a, b)));
    if (par) {
      problemas.push(`sobreposição em ${grupo.className || grupo.tagName}: `
        + grupo.textContent.trim().slice(0, 40));
    }
  }
  const caixas = ".tabela-rolagem, .caixa-lista, .numero, .camada-cabeca, .cabecalho-interno, .cartao";
  for (const caixa of [...document.querySelectorAll(caixas)].filter(visivel)) {
    if (caixa.scrollWidth > caixa.clientWidth + 1) {
      problemas.push(`conteúdo transborda em ${caixa.className}: `
        + `${caixa.scrollWidth}px numa caixa de ${caixa.clientWidth}px`);
    }
  }
  return problemas;
}
"""


# Em cada faixa de números visível, os cartões de uma mesma linha (mesmo topo) precisam ter
# os números na mesma altura: no máximo 2px de diferença entre os topos.
_NUMEROS_ALINHADOS_JS = """
() => {
  const problemas = [];
  const visivel = (e) => e.getClientRects().length > 0;
  for (const faixa of [...document.querySelectorAll(".numeros")].filter(visivel)) {
    const linhas = new Map();
    for (const cartao of [...faixa.querySelectorAll(":scope > .numero")].filter(visivel)) {
      const valor = cartao.querySelector(".numero-valor");
      if (!valor || !visivel(valor)) continue;
      const topo = Math.round(cartao.getBoundingClientRect().top);
      const linha = [...linhas.keys()].find((t) => Math.abs(t - topo) <= 2) ?? topo;
      if (!linhas.has(linha)) linhas.set(linha, []);
      linhas.get(linha).push(valor.getBoundingClientRect().top);
    }
    for (const topos of linhas.values()) {
      const diferenca = Math.max(...topos) - Math.min(...topos);
      if (topos.length > 1 && diferenca > 2) {
        problemas.push(`números desalinhados em ${faixa.id || faixa.className}: `
          + `${Math.round(diferenca)}px entre os topos de ${topos.length} cartões`);
      }
    }
  }
  return problemas;
}
"""


def _conferir_sobreposicao(pagina, relatorio: Relatorio, prefixo: str) -> None:
    """Sobreposição, conteúdo transbordando e números da faixa fora da mesma altura."""
    for problema in pagina.evaluate(_SOBREPOSICAO_JS) + pagina.evaluate(_NUMEROS_ALINHADOS_JS):
        relatorio.problemas_de_layout.append(f"{prefixo} {problema}")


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


# Com uma ajuda aberta, cada outro "?" visível na tela continua por cima (dá para clicar).
_CODIGO_COBERTOS = """(aberto) => {
  const janela = [document.documentElement.clientWidth, document.documentElement.clientHeight];
  return [...document.querySelectorAll(".ajuda-botao")]
    .filter((b) => b !== aberto && b.offsetParent !== null)
    .filter((b) => {
      const r = b.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x > janela[0] || y > janela[1]) return false;
      return document.elementFromPoint(x, y)?.closest(".ajuda-botao") !== b;
    })
    .map((b) => b.getAttribute("aria-label"));
}"""


def _conferir_ajudas_na_janela(pagina, relatorio: Relatorio, prefixo: str) -> None:
    """Cada "?" visível, aberto, mostra o texto inteiro dentro da janela e não cobre o "?"
    de outro cartão."""
    botoes = pagina.locator(".ajuda-botao:visible")
    for i in range(botoes.count()):
        botao = botoes.nth(i)
        botao.scroll_into_view_if_needed()
        botao.click()
        fora = pagina.evaluate(
            """(id) => {
              const r = document.getElementById(id).getBoundingClientRect();
              const janela = document.documentElement.clientWidth;
              return r.left < 0 || r.right > janela ? `${Math.round(r.left)} a `
                + `${Math.round(r.right)}px numa janela de ${janela}px` : "";
            }""",
            botao.get_attribute("aria-controls"),
        )
        if fora:
            relatorio.problemas_de_layout.append(
                f"{prefixo} ajuda {botao.get_attribute('aria-label')!r} fora da janela: {fora}"
            )
        cobertos = pagina.evaluate(
            _CODIGO_COBERTOS, pagina.query_selector(".ajuda-botao[aria-expanded='true']")
        )
        if cobertos:
            relatorio.problemas_de_layout.append(
                f"{prefixo} ajuda {botao.get_attribute('aria-label')!r} aberta cobre: {cobertos}"
            )
        pagina.keyboard.press("Escape")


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
    """Sem média (zero) ou sem meses para comparar: texto que diz o caso e nenhum marcador.
    O texto de abertura diz quem o redigiu."""
    detalhe = pagina.inner_text("#num-gasto-detalhe")
    marcadores = pagina.locator("#num-gasto-detalhe .selo").count()
    sem_media = detalhe.strip() in ("Primeiro mês com notas", "Sem notas nos 3 meses anteriores")
    if "R$ 0,00" in detalhe or (sem_media and marcadores):
        relatorio.problemas_de_layout.append(f"{prefixo} cartão do gasto: {detalhe!r}")
    if not pagina.inner_text("#resumo-origem").startswith("Texto "):
        relatorio.problemas_de_layout.append(f"{prefixo} Resumo sem dizer quem redigiu o texto")


def _abertas(pagina) -> int:
    return pagina.locator(".camada:visible .camada-botao[aria-expanded='true']").count()


def _conferir_camadas(pagina, pasta, nome_tela, relatorio: Relatorio, prefixo: str) -> None:
    """Resumo em camadas: aberto no computador e recolhido no celular; cada seção tem prévia;
    abre pelo teclado e pelo "Abrir tudo"; o gráfico ganha tamanho ao abrir e o estado
    escolhido volta depois de recarregar a página."""
    problemas = relatorio.problemas_de_layout
    _conferir_gasto(pagina, relatorio, prefixo)
    secoes = pagina.locator(".camada:visible")
    esperadas = 0 if nome_tela == "celular" else secoes.count()
    if _abertas(pagina) != esperadas:
        problemas.append(
            f"{prefixo} camadas: {_abertas(pagina)} abertas no início, e não {esperadas}"
        )
    if _abertas(pagina):
        pagina.click("#btn-camadas")  # "Recolher tudo"
        if _abertas(pagina) or pagina.inner_text("#btn-camadas") != "Abrir tudo":
            problemas.append(f"{prefixo} camadas: Recolher tudo deixou seções abertas")
    for i in range(secoes.count()):
        if not secoes.nth(i).locator(".camada-previa").inner_text().strip():
            problemas.append(f"{prefixo} camadas: seção {i + 1} sem prévia")
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_painel_recolhido"))

    # Uma seção pelo teclado: "Gasto por mês", que tem o gráfico. Ela volta sozinha ao recarregar.
    pagina.focus("#secao-mes .camada-botao")
    pagina.keyboard.press("Enter")
    _visivel(pagina, "#camada-mes")
    pagina.wait_for_function("Chart.getChart('chart-mensal')?.width > 0", timeout=10_000)
    pagina.wait_for_timeout(400)  # a seta termina de girar
    pagina.evaluate("document.activeElement.blur()")
    _conferir_grafico(pagina, relatorio, prefixo)
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_painel_uma_aberta"))
    pagina.reload(wait_until="load")
    _visivel(pagina, "#resumo-painel")
    _esperar_rede(pagina)
    if _abertas(pagina) != 1 or not pagina.is_visible("#camada-mes"):
        problemas.append(f"{prefixo} camadas: a seção aberta não voltou depois de recarregar")

    pagina.click("#btn-camadas")
    if _abertas(pagina) != secoes.count() or pagina.inner_text("#btn-camadas") != "Recolher tudo":
        problemas.append(
            f"{prefixo} camadas: Abrir tudo abriu {_abertas(pagina)} de {secoes.count()}"
        )
    pagina.wait_for_function("Chart.getChart('chart-mensal')?.width > 0", timeout=10_000)
    pagina.wait_for_timeout(400)
    _conferir_grafico(pagina, relatorio, prefixo)
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_painel_aberto"))
    _conferir_largura(pagina, relatorio, f"{prefixo}[resumo aberto]")
    _conferir_sobreposicao(pagina, relatorio, f"{prefixo}[resumo aberto]")


def _conferir_nota_lida(pagina, relatorio: Relatorio, prefixo: str, raiz: str) -> None:
    """O detalhe da nota tem a faixa de destaques, a frase, a linha de quem classificou e
    a tabela, com o selo da NOVA, a certeza e os itens do maior para o menor valor."""
    problemas = relatorio.problemas_de_layout
    numeros = pagina.locator(f"{raiz} .numeros-nota .numero").count()
    if numeros != 4:
        problemas.append(f"{prefixo} detalhe da nota com {numeros} destaques, e não 4")
    if not pagina.inner_text(f"{raiz} .texto-nota").strip():
        problemas.append(f"{prefixo} detalhe da nota sem a frase")
    if not pagina.inner_text(f"{raiz} .procedencia").strip():
        problemas.append(f"{prefixo} detalhe da nota sem a linha de quem classificou")
    linhas = pagina.locator(f"{raiz} .tabela-itens tbody tr")
    if not linhas.count() or not pagina.locator(f"{raiz} .tabela-itens .selo-nova").count():
        problemas.append(f"{prefixo} detalhe da nota sem itens ou sem selo da NOVA")
    totais = linhas.evaluate_all(
        "linhas => linhas.map(l => Number(l.cells[2].textContent"
        ".replace(/[^0-9,]/g, '').replace(',', '.')))"
    )
    if totais != sorted(totais, reverse=True):
        problemas.append(f"{prefixo} itens da nota fora da ordem de valor: {totais}")


def _conferir_lista_encurtada(pagina, relatorio: Relatorio, nome_tela: str, prefixo: str) -> None:
    """No celular, a nota lida mostra 5 itens e o botão "Ver os N itens"; fora dele, todos."""
    linhas = "#nota-lida .tabela-itens tbody tr"
    total = pagina.locator(linhas).count()
    visiveis = pagina.locator(f"{linhas}:visible").count()
    botao = pagina.locator("#nota-lida .botao-mais-itens")
    problemas = relatorio.problemas_de_layout
    if nome_tela != "celular":
        if visiveis != total or (botao.count() and botao.is_visible()):
            problemas.append(f"{prefixo} {visiveis} de {total} itens visíveis")
        return
    if total <= 5:
        return
    if visiveis != 5 or not botao.is_visible():
        problemas.append(f"{prefixo} lista do celular com {visiveis} itens")
        return
    botao.click()
    abertos = pagina.locator(f"{linhas}:visible").count()
    if abertos != total or botao.inner_text() != "Mostrar menos":
        problemas.append(f"{prefixo} Ver os itens mostrou {abertos} de {total}")
    botao.click()


def _roteiro_com_notas(pagina, pasta, nome_tela, links, relatorio, prefixo) -> None:
    """Resumo, Notas, simulação do perfil, leitura de uma nota pelo link e o voltar."""
    _visivel(pagina, "#resumo-painel")
    _esperar_rede(pagina)
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_painel"))
    _conferir_largura(pagina, relatorio, f"{prefixo}[resumo]")
    _conferir_camadas(pagina, pasta, nome_tela, relatorio, prefixo)
    _conferir_ajuda(pagina, relatorio, f"{prefixo}[resumo]")
    _conferir_ajudas_na_janela(pagina, relatorio, f"{prefixo}[resumo]")

    _ir_para(pagina, "notas")
    # O "Ler nota" do cabeçalho fica em todas as áreas: some só se algo o quebrar.
    if not pagina.is_visible("#btn-ler-nota"):
        relatorio.problemas_de_layout.append(
            f'{prefixo} "Ler nota" sumiu do cabeçalho na área Notas'
        )
    pagina.click("#historico-lista summary")
    _visivel(pagina, "#historico-lista details[open] .numeros-nota")
    _conferir_nota_lida(
        pagina, relatorio, f"{prefixo}[histórico]", "#historico-lista details[open]"
    )
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_notas"))
    _conferir_largura(pagina, relatorio, f"{prefixo}[notas]")
    _conferir_sobreposicao(pagina, relatorio, f"{prefixo}[notas]")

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
    _conferir_sobreposicao(pagina, relatorio, f"{prefixo}[simulação]")
    pagina.click("#btn-fim-simulacao")
    _esperar_rede(pagina)

    # Perfil salvo: o Resumo mostra a faixa do perfil da casa, no desenho da faixa de números.
    pagina.fill("#perfil-renda", "4500")
    pagina.click("#modo-total")
    pagina.fill("#perfil-pessoas", "3")
    pagina.fill("#perfil-meta", "900")
    pagina.click("#btn-salvar")
    _esperar_rede(pagina)
    _ir_para(pagina, "resumo")
    _visivel(pagina, "#resumo-perfil")
    pagina.locator("#resumo-perfil").scroll_into_view_if_needed()
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_resumo_com_perfil"))
    _conferir_largura(pagina, relatorio, f"{prefixo}[resumo com perfil]")
    _conferir_sobreposicao(pagina, relatorio, f"{prefixo}[resumo com perfil]")
    if pagina.locator("#resumo-perfil-numeros > .numero").count() < 2:
        relatorio.problemas_de_layout.append(f"{prefixo} faixa do perfil sem os números")
    _ir_para(pagina, "perfil")

    if links:
        pagina.click("#btn-ler-nota")
        _visivel(pagina, "#area-notas")
        pagina.fill("#url-input", links[0])
        pagina.click("#btn-submit")
        pagina.wait_for_function("!document.getElementById('btn-submit').disabled", timeout=30_000)
        _esperar_rede(pagina)
        relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_apos_leitura_por_link"))
        _conferir_nota_lida(pagina, relatorio, f"{prefixo}[leitura por link]", "#nota-lida")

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
        _conferir_sobreposicao(pagina, relatorio, f"{prefixo}[exemplo {area}]")
        _conferir_ajudas_na_janela(pagina, relatorio, f"{prefixo}[exemplo {area}]")

    # Leitura da nota de exemplo: SEFAZ simulada, sem internet, só no banco de exemplo.
    _ir_para(pagina, "notas")
    problemas = relatorio.problemas_de_layout
    if pagina.is_visible("#scan-form") or pagina.is_visible("#leitura-abas"):
        problemas.append(f"{prefixo} formulário de leitura real à mostra nos dados de exemplo")
    if pagina.locator(".faixa-exemplo:visible, .aviso:visible").count() != 1:
        problemas.append(f"{prefixo} mais de uma faixa de aviso nos dados de exemplo")
    if not pagina.is_visible("#btn-ler-minha-nota"):
        problemas.append(f"{prefixo} sem caminho para ler uma nota real nos dados de exemplo")
    pagina.click("#btn-ler-exemplo")
    _visivel(pagina, "#diagnostico-card")
    _esperar_rede(pagina)
    _conferir_nota_lida(pagina, relatorio, f"{prefixo}[nota de exemplo]", "#nota-lida")
    pagina.locator("#diagnostico-card").scroll_into_view_if_needed()
    relatorio.screenshots.append(_foto(pagina, pasta, f"{nome_tela}_exemplo_notas_nota_lida"))
    _conferir_largura(pagina, relatorio, f"{prefixo}[nota de exemplo]")
    _conferir_sobreposicao(pagina, relatorio, f"{prefixo}[nota de exemplo]")
    _conferir_lista_encurtada(pagina, relatorio, nome_tela, f"{prefixo}[nota de exemplo]")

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
            for nome, opcoes in TELAS.items():
                prefixo = f"[{nome}]"
                contexto, pagina = _abrir_pagina(
                    navegador, opcoes, url, sem_internet, relatorio, prefixo
                )
                pagina.goto(url, wait_until="load")
                _roteiro_com_notas(pagina, pasta, nome, links, relatorio, prefixo)
                contexto.close()

                if url_vazio:
                    contexto, pagina = _abrir_pagina(
                        navegador, opcoes, url_vazio, sem_internet, relatorio, prefixo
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
