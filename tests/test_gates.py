"""Testes dos gates de qualidade (scripts/gates.py)."""

import pytest

from scripts import gates


@pytest.mark.parametrize(
    "arquivos, esperado",
    [
        (["modules/qr_sefaz/decoder.py"], ["tests/test_qr_sefaz.py"]),
        (["modules/storage/repository.py"], ["tests/test_storage.py"]),
        (["modules/ai_categorizer/classifier.py"], ["tests/test_ai_categorizer.py"]),
        (["modules/api_ui/static/app.js"], ["tests/test_api_dashboard.py"]),
        (["main.py"], ["tests/test_api_dashboard.py"]),
        (["tests/test_storage.py"], ["tests/test_storage.py"]),
        (
            ["modules/storage/database.py", "modules/qr_sefaz/scraper.py"],
            ["tests/test_qr_sefaz.py", "tests/test_storage.py"],
        ),
        (["README.md", "docs/ROADMAP.md"], []),
        (["modules\\storage\\database.py"], ["tests/test_storage.py"]),
    ],
    ids=[
        "qr_sefaz",
        "storage",
        "ai_categorizer",
        "api_ui",
        "main",
        "teste-alterado",
        "dois-modulos",
        "so-documentacao",
        "barra-do-windows",
    ],
)
def test_mapa_modulo_para_testes(arquivos, esperado):
    assert gates.testes_para_arquivos(arquivos) == esperado


@pytest.mark.parametrize(
    "arquivo",
    [
        "tests/conftest.py",
        "requirements.txt",
        "requirements-dev.txt",
        "pytest.ini",
        "modules/qr_sefaz/schemas.py",
        "modules/novo_modulo/codigo.py",
    ],
)
def test_arquivos_globais_rodam_todos_os_testes(arquivo):
    assert gates.testes_para_arquivos([arquivo]) == gates.TODOS
