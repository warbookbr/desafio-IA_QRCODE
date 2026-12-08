"""Utilidades compartilhadas pelos testes: fixtures de notas e SEFAZ simulada."""

from collections.abc import Callable
from pathlib import Path

import httpx
import pytest

PASTA_FIXTURES = Path(__file__).parent / "fixtures"

# Link no formato real do QR Code da SEFAZ-RS, com a chave fictícia da fixture de 6 itens.
URL_NOTA_6_ITENS = (
    "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx?"
    "p=43261188587357008909650520000000011000000014|2|1|1|"
    "0000000000000000000000000000000000000000"
)


def ler_fixture(nome: str) -> str:
    return (PASTA_FIXTURES / nome).read_text(encoding="utf-8")


@pytest.fixture
def sefaz_simulada(monkeypatch: pytest.MonkeyPatch) -> Callable:
    """Troca a rede por respostas fixas. Uso: sefaz_simulada(handler) -> lista de URLs pedidas."""
    cliente_original = httpx.AsyncClient

    def instalar(handler: Callable[[httpx.Request], httpx.Response]) -> list[str]:
        chamadas: list[str] = []

        def registrar(request: httpx.Request) -> httpx.Response:
            chamadas.append(str(request.url))
            return handler(request)

        def cliente_falso(*args, **kwargs):
            return cliente_original(*args, transport=httpx.MockTransport(registrar), **kwargs)

        monkeypatch.setattr(httpx, "AsyncClient", cliente_falso)
        return chamadas

    return instalar
