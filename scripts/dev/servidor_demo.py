"""Servidor de demonstração: o app completo, sem internet e sem tocar no data/app.db.

- Usa um banco temporário (nunca o `DATABASE_PATH` do .env).
- Carrega notas das fixtures como dados de exemplo.
- Simula a SEFAZ com as mesmas fixtures dos testes: um link de QR Code com a chave de
  uma fixture devolve aquela nota; qualquer outra chave devolve a página de erro da SEFAZ.
- Desliga a IA externa: os itens são classificados pelo modelo próprio, sem internet.

Uso, a partir da raiz do repositório:

    python scripts/dev/servidor_demo.py

Variáveis de ambiente (todas opcionais):

- `DEMO_PORT`: porta do servidor (padrão 8001).
- `DEMO_PASTA_DADOS`: pasta do banco de demonstração (padrão: `nfce_demo` na pasta
  temporária do sistema). O `demo.db` dessa pasta é recriado a cada subida.
- `DEMO_PASTA_FIXTURES`: pasta das notas em HTML (padrão: `tests/fixtures`).
- `DEMO_SEM_NOTAS`: com `1`, sobe com o banco vazio (para ver a oferta de dados de exemplo).

O banco dos dados de exemplo (botão "Ver com dados de exemplo") fica na mesma pasta,
como `exemplo.db`.
"""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

import httpx  # noqa: E402

PORTA_PADRAO = 8001
PASTA_FIXTURES_PADRAO = RAIZ / "tests" / "fixtures"
PASTA_DADOS_PADRAO = Path(tempfile.gettempdir()) / "nfce_demo"
NOME_BANCO = "demo.db"

# Notas gravadas na subida. As demais notas válidas das fixtures ficam só na SEFAZ
# simulada, para testar a leitura por link.
NOTAS_EXEMPLO = ("nfce_exemplo.html", "nfce_rs_6_itens.html")
FIXTURE_ERRO_SEFAZ = "nfce_erro_sefaz.html"

URL_SEFAZ_RS = "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx"


def montar_link_qr(chave: str) -> str:
    """Link no formato do QR Code da SEFAZ-RS para uma chave (código de segurança fictício)."""
    return f"{URL_SEFAZ_RS}?p={chave}|2|1|1|{'0' * 40}"


def preparar_ambiente(pasta_dados: Path) -> Path:
    """Aponta o banco para a pasta de demonstração, desliga a IA externa e liga o modo de demonstração.

    Precisa rodar antes de importar `main`, porque o `load_dotenv()` de lá não
    sobrescreve variáveis que já existem.
    """
    pasta_dados.mkdir(parents=True, exist_ok=True)
    banco = pasta_dados / NOME_BANCO
    os.environ["DATABASE_PATH"] = str(banco)
    # Os dados de exemplo também ficam na pasta de demonstração, nunca em data/.
    os.environ["DATABASE_EXEMPLO_PATH"] = str(pasta_dados / "exemplo.db")
    # Sem IA externa: as três variáveis vazias (pela metade, a partida do app recusaria).
    for variavel in ("IA_BASE_URL", "IA_API_KEY", "IA_MODELO"):
        os.environ[variavel] = ""
    # Libera a rota /api/scan-html, que carrega as notas de exemplo.
    os.environ["MODO_DEMONSTRACAO"] = "1"
    return banco


def notas_dos_arquivos(caminhos) -> dict[str, str]:
    """Chave de acesso -> HTML, para cada arquivo que é uma nota válida."""
    from modules.qr_sefaz import ErroLeituraNota, parse_nfce_html

    notas: dict[str, str] = {}
    for caminho in sorted(caminhos):
        html = caminho.read_text(encoding="utf-8")
        try:
            nota = parse_nfce_html(html, url_origem=URL_SEFAZ_RS)
        except (ErroLeituraNota, ValueError):
            continue
        notas[nota.chave_acesso] = html
    return notas


def mapear_notas(pasta_fixtures: Path) -> dict[str, str]:
    return notas_dos_arquivos(pasta_fixtures.glob("*.html"))


def instalar_sefaz_simulada(pasta_fixtures: Path) -> list[str]:
    """Troca a rede do httpx por respostas das fixtures. Devolve a lista de URLs pedidas."""
    from modules.qr_sefaz import LinkInvalido, extrair_chave_acesso

    notas = mapear_notas(pasta_fixtures)
    html_erro = (pasta_fixtures / FIXTURE_ERRO_SEFAZ).read_text(encoding="utf-8")
    chamadas: list[str] = []
    cliente_original = httpx.AsyncClient

    def responder(request: httpx.Request) -> httpx.Response:
        chamadas.append(str(request.url))
        try:
            chave = extrair_chave_acesso(str(request.url))
        except LinkInvalido:
            chave = ""
        return httpx.Response(200, text=notas.get(chave, html_erro))

    def cliente_simulado(*args, **kwargs):
        kwargs["transport"] = httpx.MockTransport(responder)
        return cliente_original(*args, **kwargs)

    # Troca proposital da classe por uma função que monta o cliente com a SEFAZ simulada.
    httpx.AsyncClient = cliente_simulado  # type: ignore[misc, assignment]
    return chamadas


def carregar_exemplos(app, pasta_fixtures: Path) -> int:
    """Grava as notas de exemplo pela própria API (rota /api/scan-html)."""
    from fastapi.testclient import TestClient

    carregadas = 0
    # Host 127.0.0.1: o app só aceita os hosts de APP_HOSTS_PERMITIDOS (não o `testserver`).
    with TestClient(app, base_url="http://127.0.0.1") as cliente:
        for nome in NOTAS_EXEMPLO:
            caminho = pasta_fixtures / nome
            if not caminho.is_file():
                continue
            resposta = cliente.post(
                "/api/scan-html",
                data={"html": caminho.read_text(encoding="utf-8"), "url_origem": URL_SEFAZ_RS},
            )
            resposta.raise_for_status()
            carregadas += 1
    return carregadas


def links_para_testar(pasta_fixtures: Path) -> list[str]:
    """Links de notas que estão na SEFAZ simulada mas não foram carregadas na subida."""
    exemplos = notas_dos_arquivos(
        pasta_fixtures / nome for nome in NOTAS_EXEMPLO if (pasta_fixtures / nome).is_file()
    )
    return [
        montar_link_qr(chave) for chave in mapear_notas(pasta_fixtures) if chave not in exemplos
    ]


def criar_app_demo(
    pasta_dados: Path, pasta_fixtures: Path = PASTA_FIXTURES_PADRAO, com_notas: bool = True
):
    """Prepara o ambiente, simula a SEFAZ, carrega os exemplos e devolve o app FastAPI."""
    preparar_ambiente(pasta_dados)
    # Importa o app antes de trocar o httpx, para nenhum módulo guardar o cliente simulado.
    from main import app

    instalar_sefaz_simulada(pasta_fixtures)

    if com_notas:
        carregar_exemplos(app, pasta_fixtures)
    return app


def main() -> int:
    import uvicorn

    porta = int(os.getenv("DEMO_PORT", str(PORTA_PADRAO)))
    pasta_fixtures = Path(os.getenv("DEMO_PASTA_FIXTURES", str(PASTA_FIXTURES_PADRAO)))
    pasta_dados = Path(os.getenv("DEMO_PASTA_DADOS", str(PASTA_DADOS_PADRAO)))

    # Cada subida começa do zero: só os exemplos, nada das sessões anteriores.
    for sufixo in ("", "-wal", "-shm"):  # com WAL, o banco tem também -wal e -shm
        (pasta_dados / f"{NOME_BANCO}{sufixo}").unlink(missing_ok=True)
    com_notas = os.getenv("DEMO_SEM_NOTAS", "").strip() != "1"
    app = criar_app_demo(pasta_dados, pasta_fixtures, com_notas=com_notas)
    print(f"Servidor de demonstração em http://127.0.0.1:{porta}")
    print(f"Banco de demonstração: {pasta_dados / NOME_BANCO}")
    for link in links_para_testar(pasta_fixtures):
        print(f"Link para testar a leitura (SEFAZ simulada): {link}")
    sys.stdout.flush()
    uvicorn.run(app, host="127.0.0.1", port=porta, log_level="warning")
    return 0


if __name__ == "__main__":
    sys.exit(main())
