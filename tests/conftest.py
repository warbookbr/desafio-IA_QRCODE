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


@pytest.fixture(autouse=True)
def configuracao_sem_cache():
    """Cada teste começa sem configuração em cache (o cache já troca quando o ambiente muda)."""
    from modules.configuracao import limpar_cache_configuracao

    limpar_cache_configuracao()
    yield
    limpar_cache_configuracao()


@pytest.fixture(autouse=True)
def host_do_testclient(monkeypatch: pytest.MonkeyPatch):
    """O `TestClient` usa o host `testserver`: os testes o aceitam junto com os padrões."""
    monkeypatch.setenv("APP_HOSTS_PERMITIDOS", "localhost,127.0.0.1,testserver")


@pytest.fixture(autouse=True)
def sem_modelo_real(tmp_path_factory: pytest.TempPathFactory, monkeypatch: pytest.MonkeyPatch):
    """Os testes rápidos não dependem do modelo versionado: por padrão não há modelo.

    Quem precisa de modelo usa `pasta_modelo_pequeno` (treinado na hora) ou, nos testes
    `lento`, o modelo real.
    """
    monkeypatch.setenv("MODELO_PROPRIO_PASTA", str(tmp_path_factory.getbasetemp() / "sem_modelo"))


@pytest.fixture(scope="session")
def pasta_modelo_pequeno(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """Modelo treinado com a amostra sintética do Open Food Facts e as listas próprias."""
    from modules.ai_categorizer.modelo_proprio import salvar_modelo
    from scripts.treino import dados_treino
    from scripts.treino.treinar_modelo import treinar

    linhas = dados_treino.ler_open_food_facts(PASTA_FIXTURES / "open_food_facts_amostra.csv")
    metadados, pesos = treinar(dados_treino.montar_exemplos(linhas, semente=1))
    metadados.update({"versao": "teste-pequeno", "limite_certeza": 0.3})
    pasta = tmp_path_factory.mktemp("modelo_pequeno")
    salvar_modelo(pasta, metadados, pesos)
    return pasta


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
