"""Logs do app: o que é registrado e o que nunca pode aparecer (dados pessoais)."""

import json
import logging
import re
import socket
import threading
import time
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

import httpx
import pytest
import uvicorn
from fastapi import FastAPI
from fastapi.testclient import TestClient

from main import app, instalar_log_de_erros
from modules.agente_cli import main as agente
from modules.logs import (
    LOGGER_APP,
    LOGGERS_SILENCIADOS,
    configurar_logs,
    instalar_filtros_uvicorn,
    modelos_de_rota,
)
from modules.storage import init_db
from tests.conftest import URL_NOTA_6_ITENS, ler_fixture
from tests.test_feedback import IAExternaFalsa, _indicadores

CHAVE_NOTA = "43261188587357008909650520000000011000000014"
CHAVE_COM_ESPACOS = "4326 1188 5873 5700 8909 6505 2000 0000 0110 0000 0014"
RENDA = 12345.67
CHAVE_API = "chave-de-teste"
# CPF sintético e falso, nos dois formatos em que a SEFAZ pode mostrar.
CPF_FALSO = "000.000.000-00"
CPF_FALSO_SEM_PONTOS = "00000000000"
PADRAO_CPF = re.compile(r"\d{3}\.\d{3}\.\d{3}-\d{2}")
LOGGERS_UVICORN = ("uvicorn", "uvicorn.access", "uvicorn.error")


@pytest.fixture
def banco(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    db_file = tmp_path / "logs.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    for variavel in ("IA_BASE_URL", "IA_API_KEY", "IA_MODELO"):
        monkeypatch.delenv(variavel, raising=False)
    init_db(str(db_file))
    return db_file


@pytest.fixture
def client(banco: Path) -> TestClient:
    return TestClient(app)


@pytest.fixture
def logs_restaurados():
    """Desfaz o que `configurar_logs` e os filtros mudam nos loggers."""
    nomes = (LOGGER_APP, *LOGGERS_SILENCIADOS, *LOGGERS_UVICORN)
    antes = {
        n: (
            logging.getLogger(n).level,
            list(logging.getLogger(n).handlers),
            list(logging.getLogger(n).filters),
        )
        for n in nomes
    }
    yield
    for nome, (nivel, handlers, filtros) in antes.items():
        alvo = logging.getLogger(nome)
        alvo.setLevel(nivel)
        alvo.handlers = handlers
        alvo.filters = filtros


@pytest.fixture
def nota_com_cpf() -> str:
    """Nota de 6 itens com um consumidor identificado por CPF falso (gerada no teste)."""
    html = ler_fixture("nfce_rs_6_itens.html")
    consumidor = (
        f"<li><strong>CPF: </strong>{CPF_FALSO}</li>"
        f"<li><strong>CPF (sem pontos): </strong>{CPF_FALSO_SEM_PONTOS}</li>"
        "<li><strong>Nome: </strong>CONSUMIDOR FICTICIO DE TESTE</li>"
    )
    assert "<li>CONSUMIDOR NÃO IDENTIFICADO</li>" in html
    return html.replace("<li>CONSUMIDOR NÃO IDENTIFICADO</li>", consumidor)


def _porta_livre() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


@contextmanager
def servidor_real(aplicacao: FastAPI) -> Iterator[httpx.Client]:
    """Sobe o uvicorn de verdade numa thread, sem a configuração de log dele.

    Sem `log_config`, os loggers do uvicorn propagam até a raiz e o `caplog` vê as linhas.
    """
    porta = _porta_livre()
    config = uvicorn.Config(aplicacao, host="127.0.0.1", port=porta, log_config=None)
    servidor = uvicorn.Server(config)
    thread = threading.Thread(target=servidor.run, daemon=True)
    thread.start()
    limite = time.monotonic() + 15
    while not servidor.started:
        assert time.monotonic() < limite, "o uvicorn não subiu"
        time.sleep(0.05)
    try:
        with httpx.Client(base_url=f"http://127.0.0.1:{porta}", trust_env=False) as cliente:
            yield cliente
    finally:
        servidor.should_exit = True
        thread.join(timeout=15)


def _texto_completo(caplog: pytest.LogCaptureFixture) -> str:
    """Mensagens, argumentos e tracebacks (`exc_info`) de todos os registros."""
    partes = [caplog.text]
    for registro in caplog.records:
        partes.append(registro.getMessage())
        partes.extend(map(str, registro.args or ()))
        if registro.exc_info and registro.exc_info[1] is not None:
            partes.append(str(registro.exc_info[1]))
    return "\n".join(partes)


def _mensagens(caplog: pytest.LogCaptureFixture) -> str:
    return "\n".join(r.getMessage() for r in caplog.records)


def test_leitura_de_nota_registra_os_passos(client, sefaz_simulada, caplog):
    sefaz_simulada(lambda req: httpx.Response(200, text=ler_fixture("nfce_rs_6_itens.html")))
    with caplog.at_level(logging.INFO, logger=LOGGER_APP):
        assert client.post("/api/scan", data={"url": URL_NOTA_6_ITENS}).status_code == 200
    texto = _mensagens(caplog)
    assert "Leitura de nota iniciada" in texto
    assert "UF=RS" in texto
    assert "itens=6" in texto
    assert re.search(r"tempo da SEFAZ=\d+ ms", texto)
    assert re.search(r"Classificação: \d+ itens", texto)
    assert "regras=6" in texto


def test_falha_da_sefaz_registra_o_motivo(client, sefaz_simulada, caplog):
    def tempo_esgotado(req):
        raise httpx.ConnectTimeout("tempo esgotado", request=req)

    sefaz_simulada(tempo_esgotado)
    with caplog.at_level(logging.INFO, logger=LOGGER_APP):
        assert client.post("/api/scan", data={"url": URL_NOTA_6_ITENS}).status_code == 502
    falhas = [r for r in caplog.records if r.levelno == logging.WARNING]
    assert falhas
    assert "SefazIndisponivel" in falhas[0].getMessage()
    assert "UF=RS" in falhas[0].getMessage()


def test_chamada_da_ia_externa_registra_resultado_status_e_tempo(tmp_path, monkeypatch, caplog):
    from modules.ai_categorizer.feedback import feedback_periodo

    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "ia.db"))
    IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": "Texto reescrito."}))
    with caplog.at_level(logging.DEBUG, logger=LOGGER_APP):
        feedback_periodo(_indicadores(), usar_ia=True)
    texto = _mensagens(caplog)
    assert re.search(r"IA externa respondeu em \d+ ms \(status HTTP 200", texto)
    assert "Texto reescrito" not in texto

    caplog.clear()
    IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": "x"}), status=500)
    monkeypatch.setenv("IA_MODELO", "outro-modelo")  # outra chave no cache de textos
    with caplog.at_level(logging.DEBUG, logger=LOGGER_APP):
        feedback_periodo(_indicadores(), usar_ia=True)
    assert re.search(
        r"IA externa falhou em \d+ ms \(HTTPStatusError, status HTTP 500\)", _mensagens(caplog)
    )

    caplog.clear()
    IAExternaFalsa(monkeypatch, erro=TimeoutError())
    monkeypatch.setenv("IA_MODELO", "terceiro-modelo")
    with caplog.at_level(logging.DEBUG, logger=LOGGER_APP):
        feedback_periodo(_indicadores(), usar_ia=True)
    assert re.search(r"IA externa falhou em \d+ ms \(TimeoutError", _mensagens(caplog))


def test_texto_da_ia_com_numero_inventado_e_descartado_no_log(tmp_path, monkeypatch, caplog):
    from modules.ai_categorizer.feedback import feedback_periodo

    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "ia.db"))
    IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": "Você gastou R$ 98.765,43."}))
    with caplog.at_level(logging.DEBUG, logger=LOGGER_APP):
        resultado = feedback_periodo(_indicadores(), usar_ia=True)
    assert resultado.origem.value == "codigo"
    texto = _mensagens(caplog)
    assert "descartado por citar número que não veio do código" in texto
    assert "98.765" not in texto


def test_erro_nao_tratado_da_api_vai_para_o_log_sem_a_mensagem(caplog, logs_restaurados):
    teste = FastAPI()
    instalar_log_de_erros(teste)
    instalar_filtros_uvicorn(lambda: modelos_de_rota(teste))
    configurar_logs()  # como na partida do app: o httpx não registra os endereços

    @teste.get("/api/receipts/{chave}")
    def falhar(chave: str) -> None:
        raise RuntimeError(f"falha ao abrir {URL_NOTA_6_ITENS} da nota {chave}")

    with caplog.at_level(logging.INFO), servidor_real(teste) as cliente:
        resposta = cliente.get(f"/api/receipts/{CHAVE_NOTA}")
    assert resposta.status_code == 500
    assert CHAVE_NOTA not in resposta.text

    do_app = [r for r in caplog.records if r.name == LOGGER_APP and r.levelno == logging.ERROR]
    assert len(do_app) == 1
    mensagem = do_app[0].getMessage()
    assert "RuntimeError" in mensagem
    assert "GET /api/receipts/{chave}" in mensagem
    assert 'File "' in mensagem  # as linhas do código continuam no log
    do_uvicorn = [r for r in caplog.records if r.name == "uvicorn.error" and r.levelno >= 40]
    assert do_uvicorn and do_uvicorn[0].exc_info is None
    texto = _texto_completo(caplog)
    assert CHAVE_NOTA not in texto
    assert "sefaz.rs.gov.br" not in texto
    assert f"da nota {CHAVE_NOTA}" not in texto  # a mensagem da exceção fica de fora


def test_log_de_acesso_do_uvicorn_mostra_a_rota_sem_a_chave(banco, caplog, logs_restaurados):
    with caplog.at_level(logging.INFO), servidor_real(app) as cliente:
        assert cliente.get(f"/api/receipts/{CHAVE_NOTA}").status_code == 404
        assert cliente.get(f"/api/health?link={CHAVE_NOTA}").status_code == 200
    acessos = [r.getMessage() for r in caplog.records if r.name == "uvicorn.access"]
    assert any('"GET /api/receipts/{chave_acesso} HTTP/1.1" 404' in a for a in acessos), acessos
    assert any('"GET /api/health HTTP/1.1" 200' in a for a in acessos), acessos
    assert CHAVE_NOTA not in _texto_completo(caplog)


def test_logs_nao_tem_dados_pessoais(
    banco, sefaz_simulada, nota_com_cpf, monkeypatch, caplog, logs_restaurados
):
    sefaz_simulada(lambda req: httpx.Response(200, text=nota_com_cpf))
    monkeypatch.setenv("LOG_NIVEL", "DEBUG")
    with caplog.at_level(logging.DEBUG), servidor_real(app) as cliente:
        assert cliente.post("/api/scan", data={"url": URL_NOTA_6_ITENS}).status_code == 200
        assert cliente.post("/api/scan", data={"url": URL_NOTA_6_ITENS}).status_code == 200
        assert cliente.get(f"/api/receipts/{CHAVE_NOTA}").status_code == 200
        perfil = {"renda_mensal": RENDA, "pessoas": 2}
        assert cliente.put("/api/perfil", json=perfil).status_code == 200
        IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": "Texto reescrito."}))
        assert cliente.get("/api/indicadores").status_code == 200
        IAExternaFalsa(monkeypatch, erro=TimeoutError())
        assert cliente.get("/api/indicadores?mes=2026-11").status_code == 200
    assert any(r.name == "uvicorn.access" for r in caplog.records), "esperava o log de acesso"
    assert any(r.name.startswith(LOGGER_APP) for r in caplog.records), "esperava o log do app"
    texto = _texto_completo(caplog)
    assert CHAVE_NOTA not in texto
    assert CHAVE_COM_ESPACOS not in texto
    assert "sefaz.rs.gov.br" not in texto
    assert "12345" not in texto and "12.345" not in texto
    assert CHAVE_API not in texto
    assert CPF_FALSO not in texto and CPF_FALSO_SEM_PONTOS not in texto
    assert "FICTICIO" not in texto
    assert not PADRAO_CPF.search(texto)


def test_configurar_logs_usa_o_nivel_e_nao_duplica(monkeypatch, logs_restaurados):
    logger = logging.getLogger(LOGGER_APP)

    def do_app() -> int:
        return sum(getattr(h, "_monitor_nfce", False) for h in logger.handlers)

    monkeypatch.setenv("LOG_NIVEL", "DEBUG")
    configurar_logs()
    configurar_logs()
    assert logger.level == logging.DEBUG
    assert do_app() == 1
    assert logging.getLogger("httpx").level == logging.WARNING
    monkeypatch.setenv("LOG_NIVEL", "warning")
    configurar_logs()
    assert logger.level == logging.WARNING
    assert do_app() == 1


def test_agente_de_terminal_registra_logs_no_stderr(banco, capsys, logs_restaurados):
    codigo = agente(["ler-nota", "--exemplo"])
    saida = capsys.readouterr()
    assert codigo == 0
    json.loads(saida.out)  # a saída padrão continua só com o JSON
    assert "Classificação:" in saida.err
