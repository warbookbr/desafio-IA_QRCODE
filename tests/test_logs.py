"""Logs do app: o que é registrado e o que nunca pode aparecer (dados pessoais)."""

import json
import logging
import re
from pathlib import Path

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from main import LOGGER_APP, LOGGERS_SILENCIADOS, app, configurar_logs, instalar_log_de_erros
from modules.storage import init_db
from tests.conftest import URL_NOTA_6_ITENS, ler_fixture
from tests.test_feedback import IAExternaFalsa, _indicadores

CHAVE_NOTA = "43261188587357008909650520000000011000000014"
RENDA = 12345.67
CHAVE_API = "chave-de-teste"
PADRAO_CPF = re.compile(r"\d{3}\.?\d{3}\.?\d{3}-?\d{2}")


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "logs.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    for variavel in ("IA_BASE_URL", "IA_API_KEY", "IA_MODELO"):
        monkeypatch.delenv(variavel, raising=False)
    init_db(str(db_file))
    return TestClient(app)


@pytest.fixture
def logs_restaurados():
    """Desfaz o que `configurar_logs` muda nos loggers, para não afetar outros testes."""
    nomes = (LOGGER_APP, *LOGGERS_SILENCIADOS)
    antes = {n: (logging.getLogger(n).level, list(logging.getLogger(n).handlers)) for n in nomes}
    yield
    for nome, (nivel, handlers) in antes.items():
        logging.getLogger(nome).setLevel(nivel)
        logging.getLogger(nome).handlers = handlers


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


def test_chamada_da_ia_externa_registra_resultado_e_tempo(tmp_path, monkeypatch, caplog):
    from modules.ai_categorizer.feedback import feedback_periodo

    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "ia.db"))

    IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": "Texto reescrito."}))
    with caplog.at_level(logging.DEBUG, logger=LOGGER_APP):
        feedback_periodo(_indicadores(), usar_ia=True)
    texto = _mensagens(caplog)
    assert re.search(r"IA externa respondeu em \d+ ms", texto)
    assert "Texto reescrito" not in texto

    caplog.clear()
    IAExternaFalsa(monkeypatch, erro=TimeoutError())
    monkeypatch.setenv("IA_MODELO", "outro-modelo")  # outra chave no cache de textos
    with caplog.at_level(logging.DEBUG, logger=LOGGER_APP):
        feedback_periodo(_indicadores(), usar_ia=True)
    assert re.search(r"IA externa falhou em \d+ ms \(TimeoutError\)", _mensagens(caplog))


def test_erro_nao_tratado_da_api_vai_para_o_log(caplog):
    teste = FastAPI()
    instalar_log_de_erros(teste)

    @teste.get("/api/receipts/{chave}")
    def falhar(chave: str) -> None:
        raise RuntimeError(f"falha inesperada com {chave}")

    with caplog.at_level(logging.INFO, logger=LOGGER_APP):
        resposta = TestClient(teste, raise_server_exceptions=False).get(
            f"/api/receipts/{CHAVE_NOTA}"
        )
    assert resposta.status_code == 500
    assert CHAVE_NOTA not in resposta.text
    erros = [r for r in caplog.records if r.levelno == logging.ERROR]
    assert erros
    mensagem = erros[0].getMessage()
    assert "RuntimeError" in mensagem
    assert "/api/receipts/{chave}" in mensagem
    assert CHAVE_NOTA not in _mensagens(caplog)


def test_logs_nao_tem_dados_pessoais(client, sefaz_simulada, monkeypatch, caplog, logs_restaurados):
    sefaz_simulada(lambda req: httpx.Response(200, text=ler_fixture("nfce_rs_6_itens.html")))
    monkeypatch.setenv("LOG_NIVEL", "DEBUG")
    with caplog.at_level(logging.DEBUG), client:  # o `with` roda a partida (configurar_logs)
        client.post("/api/scan", data={"url": URL_NOTA_6_ITENS})
        client.post("/api/scan", data={"url": URL_NOTA_6_ITENS})
        client.put("/api/perfil", json={"renda_mensal": RENDA, "pessoas": 2})
        IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": "Texto reescrito."}))
        client.get("/api/indicadores")
        IAExternaFalsa(monkeypatch, erro=TimeoutError())
        client.get("/api/indicadores?mes=2026-11")
    assert caplog.records, "esperava algum log"
    texto = "\n".join(
        r.getMessage() + " " + " ".join(map(str, r.args or ())) for r in caplog.records
    )
    assert CHAVE_NOTA not in texto
    assert URL_NOTA_6_ITENS not in texto
    assert "sefaz.rs.gov.br" not in texto
    assert "12345" not in texto and "12.345" not in texto
    assert CHAVE_API not in texto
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
