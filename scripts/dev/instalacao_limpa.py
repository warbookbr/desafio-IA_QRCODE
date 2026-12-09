"""Instalação limpa: o pacote de entrega instala e roda do zero, só com o `requirements.txt`.

Uso, a partir da raiz do repositório:

    python scripts/dev/instalacao_limpa.py
    python scripts/dev/instalacao_limpa.py --manter-pasta   # não apaga a pasta (depuração)

Passos, cada um impresso na tela (para na primeira falha, com código diferente de zero):

1. Gera o zip do HEAD com `scripts/empacotar.py` (alterações não commitadas ficam de fora).
2. Descompacta numa pasta temporária nova.
3. Cria um ambiente virtual com o Python atual e instala só o `requirements.txt` (o pip
   usa o próprio cache, se houver; a instalação sempre acontece).
4. Sobe o `main.py` desse ambiente numa porta livre, com bancos temporários
   (`DATABASE_PATH` e `DATABASE_EXEMPLO_PATH`) e sem IA externa.
5. Confere por HTTP: o painel (`GET /`), os dados de exemplo (`POST /api/exemplos` e os
   indicadores e notas com o cabeçalho `X-Dados-Exemplo: 1`) e a leitura da nota de
   exemplo (`POST /api/exemplos/ler-nota`).

Sem internet além do PyPI na instalação. Usa só a biblioteca padrão, para rodar sem as
dependências de desenvolvimento. Funciona em Windows e Linux.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from scripts import empacotar  # noqa: E402
from scripts.gates import _usar_utf8_na_saida  # noqa: E402

CABECALHO_EXEMPLO = {"X-Dados-Exemplo": "1"}
TEMPO_SUBIDA = 90  # segundos para o servidor responder
TEMPO_PIP = 900  # segundos para instalar o requirements.txt
TEMPO_REQUISICAO = 60


class FalhaInstalacao(Exception):
    """Um passo da instalação limpa falhou; a mensagem diz qual e por quê."""


def passo(texto: str) -> None:
    print(f"==> {texto}", flush=True)


def python_do_venv(pasta_venv: Path) -> Path:
    """Caminho do Python de um ambiente virtual (Windows: Scripts/python.exe)."""
    if os.name == "nt":
        return pasta_venv / "Scripts" / "python.exe"
    return pasta_venv / "bin" / "python"


def porta_livre() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as conexao:
        conexao.bind(("127.0.0.1", 0))
        return conexao.getsockname()[1]


def rodar(comando: list, cwd: Path, timeout: int) -> None:
    print("$", " ".join(str(parte) for parte in comando), flush=True)
    resultado = subprocess.run([str(parte) for parte in comando], cwd=cwd, timeout=timeout)
    if resultado.returncode != 0:
        raise FalhaInstalacao(f"o comando terminou com código {resultado.returncode}.")


def requisitar(url: str, metodo: str = "GET", cabecalhos: dict | None = None) -> tuple[int, bytes]:
    """Faz a requisição e devolve (status, corpo), também para status de erro."""
    pedido = urllib.request.Request(url, method=metodo, headers=cabecalhos or {})
    if metodo == "POST":
        pedido.data = b""
    # Só o servidor local: nunca passa por proxy.
    abridor = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with abridor.open(pedido, timeout=TEMPO_REQUISICAO) as resposta:
            return resposta.status, resposta.read()
    except urllib.error.HTTPError as erro:
        return erro.code, erro.read()


def requisitar_json(url: str, metodo: str = "GET", cabecalhos: dict | None = None) -> dict:
    status, corpo = requisitar(url, metodo, cabecalhos)
    if status != 200:
        texto = corpo.decode("utf-8", errors="replace")[:500]
        raise FalhaInstalacao(f"{metodo} {url} respondeu {status}: {texto}")
    return json.loads(corpo)


def gerar_e_descompactar(pasta: Path) -> Path:
    """Gera o zip do HEAD, confere e descompacta. Devolve a pasta do projeto."""
    nome = RAIZ.name
    passo("Gerando o pacote (git archive do HEAD)")
    pendentes = empacotar.alteracoes_nao_commitadas()
    if pendentes:
        print("Aviso: há alterações não commitadas; elas NÃO entram no pacote.")
    caminho_zip = empacotar.gerar_pacote(pasta / "zip", nome)
    problemas, arquivos = empacotar.conferir_zip(caminho_zip, nome)
    if problemas:
        raise FalhaInstalacao("o pacote não passou na conferência: " + "; ".join(problemas))
    print(f"Pacote: {caminho_zip} ({arquivos} arquivos)")

    passo("Descompactando numa pasta nova")
    destino = pasta / "projeto"
    with zipfile.ZipFile(caminho_zip) as pacote:
        pacote.extractall(destino)
    projeto = destino / nome
    if not (projeto / "main.py").is_file():
        raise FalhaInstalacao(f"main.py não encontrado em {projeto}.")
    print(f"Projeto: {projeto}")
    return projeto


def criar_ambiente(projeto: Path, pasta: Path) -> Path:
    """Cria o ambiente virtual e instala só o requirements.txt. Devolve o Python dele."""
    pasta_venv = pasta / "venv"
    passo(f"Criando o ambiente virtual com {sys.executable}")
    rodar([sys.executable, "-m", "venv", pasta_venv], cwd=projeto, timeout=300)
    python = python_do_venv(pasta_venv)
    if not python.is_file():
        raise FalhaInstalacao(f"o Python do ambiente virtual não existe: {python}")

    passo("Instalando só o requirements.txt (sem as dependências de desenvolvimento)")
    rodar(
        [python, "-m", "pip", "install", "--disable-pip-version-check", "-r", "requirements.txt"],
        cwd=projeto,
        timeout=TEMPO_PIP,
    )
    return python


def ambiente_do_servidor(pasta: Path, porta: int) -> dict[str, str]:
    """Bancos temporários, porta livre e IA externa desligada (nada de internet)."""
    ambiente = {
        chave: valor
        for chave, valor in os.environ.items()
        if not chave.startswith(("IA_", "DATABASE_", "MODELO_PROPRIO", "VIRTUAL_ENV"))
        and chave not in {"MODO_DEMONSTRACAO", "PYTHONPATH", "PYTHONHOME"}
    }
    pasta_dados = pasta / "dados"
    pasta_dados.mkdir(parents=True, exist_ok=True)
    ambiente.update(
        {
            "DATABASE_PATH": str(pasta_dados / "app.db"),
            "DATABASE_EXEMPLO_PATH": str(pasta_dados / "exemplo.db"),
            "APP_PORT": str(porta),
            "IA_API_KEY": "",
            "IA_BASE_URL": "",
            "IA_MODELO": "",
            "PYTHONIOENCODING": "utf-8",
        }
    )
    return ambiente


def esperar_servidor(processo: subprocess.Popen, url: str) -> None:
    limite = time.monotonic() + TEMPO_SUBIDA
    while time.monotonic() < limite:
        if processo.poll() is not None:
            raise FalhaInstalacao(f"o servidor terminou na subida (código {processo.returncode}).")
        try:
            status, _ = requisitar(f"{url}/api/health")
            if status == 200:
                return
        except (urllib.error.URLError, ConnectionError, TimeoutError, OSError):
            pass
        time.sleep(0.5)
    raise FalhaInstalacao(f"o servidor não respondeu em {TEMPO_SUBIDA} s.")


def conferir_app(url: str) -> None:
    """As conferências por HTTP. Levanta FalhaInstalacao na primeira que falhar."""
    passo("GET / (painel)")
    status, corpo = requisitar(f"{url}/")
    if status != 200 or b"<html" not in corpo.lower():
        raise FalhaInstalacao(f"GET / respondeu {status}, sem o HTML do painel.")
    print("OK: o painel respondeu 200.")

    passo("POST /api/exemplos (prepara os dados de exemplo)")
    exemplos = requisitar_json(f"{url}/api/exemplos", "POST")
    if exemplos.get("notas", 0) <= 0 or not exemplos.get("meses"):
        raise FalhaInstalacao(f"os dados de exemplo vieram vazios: {exemplos}")
    print(f"OK: {exemplos['notas']} notas de exemplo em {len(exemplos['meses'])} meses.")

    passo("GET /api/analytics e /api/indicadores no modo de exemplo")
    analytics = requisitar_json(f"{url}/api/analytics", cabecalhos=CABECALHO_EXEMPLO)
    if analytics.get("total_notas") != exemplos["notas"]:
        raise FalhaInstalacao(f"o modo de exemplo não tem as notas: {analytics}")
    indicadores = requisitar_json(f"{url}/api/indicadores", cabecalhos=CABECALHO_EXEMPLO)
    periodo = indicadores["indicadores"]
    if periodo["meses_disponiveis"] != exemplos["meses"]:
        raise FalhaInstalacao(f"meses dos indicadores diferentes: {periodo['meses_disponiveis']}")
    if periodo["financeiro"]["total_itens"] <= 0 or not indicadores["feedback"]:
        raise FalhaInstalacao("os indicadores do mês vieram sem gasto ou sem feedback.")
    print(
        f"OK: {analytics['total_notas']} notas; mês {periodo['mes']} com "
        f"R$ {periodo['financeiro']['total_itens']:.2f} em itens."
    )
    real = requisitar_json(f"{url}/api/analytics")
    if real.get("total_notas") != 0:
        raise FalhaInstalacao(f"os dados de exemplo apareceram no banco real: {real}")
    print("OK: o banco real continua vazio.")

    passo("POST /api/exemplos/ler-nota (nota de exemplo, sem internet)")
    leitura = requisitar_json(f"{url}/api/exemplos/ler-nota", "POST", CABECALHO_EXEMPLO)
    itens = leitura.get("nota", {}).get("itens", [])
    if not itens:
        raise FalhaInstalacao(f"a nota de exemplo veio sem itens: {leitura}")
    print(f"OK: nota de {leitura['nota']['estabelecimento']} com {len(itens)} itens.")


def subir_e_conferir(projeto: Path, python: Path, pasta: Path) -> None:
    porta = porta_livre()
    url = f"http://127.0.0.1:{porta}"
    log = pasta / "servidor.log"
    passo(f"Subindo o main.py do ambiente novo na porta {porta}")
    with log.open("wb") as saida:
        processo = subprocess.Popen(
            [str(python), "main.py"],
            cwd=projeto,
            env=ambiente_do_servidor(pasta, porta),
            stdout=saida,
            stderr=subprocess.STDOUT,
        )
        try:
            esperar_servidor(processo, url)
            print(f"OK: o servidor respondeu em {url}.")
            conferir_app(url)
        except FalhaInstalacao:
            print("--- saída do servidor ---")
            print(log.read_text(encoding="utf-8", errors="replace")[-4000:])
            raise
        finally:
            passo("Desligando o servidor")
            processo.terminate()
            try:
                processo.wait(timeout=20)
            except subprocess.TimeoutExpired:
                processo.kill()
                processo.wait(timeout=20)


def instalar_e_conferir(pasta: Path) -> None:
    projeto = gerar_e_descompactar(pasta)
    python = criar_ambiente(projeto, pasta)
    subir_e_conferir(projeto, python, pasta)


def main(argv: list[str] | None = None) -> int:
    _usar_utf8_na_saida()
    parser = argparse.ArgumentParser(description="Instala o pacote do zero e confere o app.")
    parser.add_argument(
        "--manter-pasta", action="store_true", help="Não apaga a pasta temporária no fim."
    )
    args = parser.parse_args(argv)

    pasta = Path(tempfile.mkdtemp(prefix="instalacao_limpa_"))
    print(f"Pasta temporária: {pasta}")
    codigo = 0
    try:
        instalar_e_conferir(pasta)
        print("Instalação limpa: tudo certo.")
    except (FalhaInstalacao, subprocess.TimeoutExpired, subprocess.CalledProcessError) as erro:
        print(f"FALHOU: {erro}")
        codigo = 1
    finally:
        if args.manter_pasta:
            print(f"Pasta mantida: {pasta}")
        else:
            shutil.rmtree(pasta, ignore_errors=True)
    return codigo


if __name__ == "__main__":
    sys.exit(main())
