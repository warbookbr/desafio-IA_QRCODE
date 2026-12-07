"""Testes de integração da API FastAPI e dashboard (REQ-04 e REQ-05)."""

from pathlib import Path
from fastapi.testclient import TestClient
import pytest

from main import app
from modules.storage import init_db

FIXTURE_HTML = Path(__file__).parent / "fixtures" / "nfce_exemplo.html"


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "test_api.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    init_db(db_file)
    return TestClient(app)


def test_health_e_dashboard(client: TestClient):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}

    dash = client.get("/")
    assert dash.status_code == 200
    assert "Monitor Inteligente de NFC-e" in dash.text


def test_scan_html_deduplicacao_e_analytics(client: TestClient):
    html = FIXTURE_HTML.read_text(encoding="utf-8")

    r1 = client.post("/api/scan-html", data={"html": html})
    assert r1.status_code == 200
    body1 = r1.json()
    assert body1["duplicada"] is False
    chave = body1["nota"]["chave_acesso"]

    r2 = client.post("/api/scan-html", data={"html": html})
    assert r2.status_code == 200
    assert r2.json()["duplicada"] is True

    analytics = client.get("/api/analytics").json()
    assert analytics["total_notas"] == 1
    assert analytics["gasto_total"] == 61.90

    detalhe = client.get(f"/api/receipts/{chave}")
    assert detalhe.status_code == 200
    assert len(detalhe.json()["itens"]) == 4
