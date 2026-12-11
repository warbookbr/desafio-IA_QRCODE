"""Objeto de configuração: valores padrão, tipos e validação na partida do app."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from modules.configuracao import (
    VARIAVEIS,
    Configuracao,
    ErroConfiguracao,
    carregar_configuracao,
    validar_configuracao_partida,
)
from scripts.gates import PADRAO_VARIAVEL_ENV

RAIZ = Path(__file__).resolve().parent.parent


@pytest.fixture
def ambiente_limpo(monkeypatch: pytest.MonkeyPatch) -> pytest.MonkeyPatch:
    for variavel in VARIAVEIS:
        monkeypatch.delenv(variavel, raising=False)
    return monkeypatch


def test_configuracao_padrao(ambiente_limpo):
    config = carregar_configuracao()
    assert config.app_port == 8000
    assert config.app_host == "127.0.0.1"
    assert config.database_path == Path("data/app.db")
    assert config.database_exemplo_path is None
    assert config.log_nivel == "INFO"
    assert config.modo_demonstracao is False
    assert config.modelo_proprio_pasta is None
    assert config.pasta_dados_treino == Path("dados_treino")
    assert config.ia() is None
    # O valor de exemplo do .env.example conta como "sem chave".
    ambiente_limpo.setenv("IA_API_KEY", "sua_chave_aqui")
    assert validar_configuracao_partida().ia() is None


def test_configuracao_le_e_converte_os_valores(ambiente_limpo):
    ambiente_limpo.setenv("APP_PORT", " 8123 ")
    ambiente_limpo.setenv("APP_HOST", "  ")
    ambiente_limpo.setenv("LOG_NIVEL", "debug")
    ambiente_limpo.setenv("MODO_DEMONSTRACAO", "Sim")
    ambiente_limpo.setenv("IA_BASE_URL", "https://ia.exemplo.test/v1/")
    ambiente_limpo.setenv("IA_API_KEY", "k")
    ambiente_limpo.setenv("IA_MODELO", "m")
    config = validar_configuracao_partida()
    assert (config.app_host, config.app_port, config.log_nivel) == ("127.0.0.1", 8123, "DEBUG")
    assert config.modo_demonstracao is True
    ia = config.ia()
    assert ia is not None and ia.base_url == "https://ia.exemplo.test/v1"


@pytest.mark.parametrize(
    "variaveis, trecho",
    [
        ({"APP_PORT": "70000"}, "APP_PORT"),
        ({"APP_PORT": "0"}, "APP_PORT"),
        ({"APP_PORT": "oito mil"}, "APP_PORT"),
        ({"LOG_NIVEL": "BARULHENTO"}, "LOG_NIVEL"),
        ({"MODO_DEMONSTRACAO": "talvez"}, "MODO_DEMONSTRACAO"),
        ({"IA_BASE_URL": "https://ia.exemplo.test/v1"}, "IA_API_KEY"),
        ({"IA_BASE_URL": "https://ia.exemplo.test/v1", "IA_API_KEY": "k"}, "IA_MODELO"),
        ({"IA_MODELO": "m", "IA_API_KEY": "sua_chave_aqui"}, "IA_BASE_URL"),
    ],
    ids=[
        "porta-alta",
        "porta-zero",
        "porta-texto",
        "nivel",
        "modo",
        "ia-sem-chave",
        "ia-sem-modelo",
        "ia-sem-url",
    ],
)
def test_configuracao_invalida_para_a_partida(ambiente_limpo, variaveis, trecho):
    for nome, valor in variaveis.items():
        ambiente_limpo.setenv(nome, valor)
    with pytest.raises(ErroConfiguracao) as erro:
        validar_configuracao_partida()
    mensagem = str(erro.value)
    assert trecho in mensagem
    assert ".env" in mensagem
    # Nenhum valor de chave aparece na mensagem.
    assert "sua_chave_aqui" not in mensagem


def test_ia_pela_metade_durante_o_uso_so_desliga_a_ia(ambiente_limpo):
    ambiente_limpo.setenv("IA_BASE_URL", "https://ia.exemplo.test/v1")
    assert carregar_configuracao().ia() is None


def test_app_nao_sobe_com_configuracao_invalida(ambiente_limpo, tmp_path):
    from main import app

    ambiente_limpo.setenv("DATABASE_PATH", str(tmp_path / "app.db"))
    ambiente_limpo.setenv("APP_PORT", "99999")
    with pytest.raises(ErroConfiguracao, match="APP_PORT"):
        with TestClient(app):
            pass
    assert not (tmp_path / "app.db").exists()


def test_configuracao_cobre_o_env_exemplo():
    texto = (RAIZ / ".env.example").read_text(encoding="utf-8")
    no_exemplo = set(PADRAO_VARIAVEL_ENV.findall(texto))
    assert no_exemplo == set(VARIAVEIS)
    assert set(VARIAVEIS.values()) == set(Configuracao.model_fields)
