"""Objeto de configuração: valores padrão, tipos e validação na partida do app."""

import os
import sqlite3
import subprocess
import sys
from contextlib import closing
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from modules.configuracao import (
    CAMPOS_AGENTE,
    CAMPOS_APP,
    CAMPOS_TREINO,
    VARIAVEIS,
    Configuracao,
    ErroConfiguracao,
    carregar_configuracao,
    limpar_cache_configuracao,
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
        ({"DATABASE_PATH": "."}, "DATABASE_PATH"),
        ({"DATABASE_PATH": "data/a\x00b.db"}, "DATABASE_PATH"),
        ({"MODELO_PROPRIO_PASTA": "."}, "MODELO_PROPRIO_PASTA"),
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
        "banco-ponto",
        "banco-nulo",
        "modelo-ponto",
        "ia-sem-chave",
        "ia-sem-modelo",
        "ia-sem-url",
    ],
)
def test_configuracao_invalida_para_a_partida(ambiente_limpo, variaveis, trecho):
    for nome, valor in variaveis.items():
        if "\x00" in valor:  # o sistema não aceita o caractere nulo no ambiente
            import modules.configuracao as m

            lidos = {VARIAVEIS[nome]: valor}
            ambiente_limpo.setattr(m, "_ler_ambiente", lambda lidos=lidos: lidos)
        else:
            ambiente_limpo.setenv(nome, valor)
    with pytest.raises(ErroConfiguracao) as erro:
        validar_configuracao_partida()
    mensagem = str(erro.value)
    assert trecho in mensagem
    assert ".env" in mensagem
    # Nenhum valor de chave aparece na mensagem, e ela está em português.
    assert "sua_chave_aqui" not in mensagem
    for termo_em_ingles in ("Input should", "Value error", "valid integer", "less than"):
        assert termo_em_ingles not in mensagem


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


def test_valor_vazio_vale_o_padrao_em_todas_as_variaveis(ambiente_limpo):
    for nome in VARIAVEIS:
        ambiente_limpo.setenv(nome, "   ")
    assert validar_configuracao_partida() == Configuracao()
    assert validar_configuracao_partida(CAMPOS_TREINO) == Configuracao()


def test_mensagens_em_portugues_com_os_valores_aceitos(ambiente_limpo):
    ambiente_limpo.setenv("APP_PORT", "70000")
    ambiente_limpo.setenv("LOG_NIVEL", "barulhento")
    ambiente_limpo.setenv("MODO_DEMONSTRACAO", "talvez")
    with pytest.raises(ErroConfiguracao) as erro:
        validar_configuracao_partida()
    mensagem = str(erro.value)
    assert "APP_PORT: a porta precisa ficar entre 1 e 65535" in mensagem
    assert "LOG_NIVEL: use um destes níveis: DEBUG, INFO, WARNING, ERROR, CRITICAL" in mensagem
    assert "MODO_DEMONSTRACAO: use um destes valores: 1, true, sim, on, 0, false" in mensagem


def test_cada_processo_valida_so_o_que_usa(ambiente_limpo):
    ambiente_limpo.setenv("PASTA_DADOS_TREINO", ".")
    validar_configuracao_partida(CAMPOS_APP)  # o app não usa a pasta do treino
    with pytest.raises(ErroConfiguracao, match="PASTA_DADOS_TREINO"):
        validar_configuracao_partida(CAMPOS_TREINO)

    ambiente_limpo.delenv("PASTA_DADOS_TREINO")
    ambiente_limpo.setenv("APP_PORT", "0")
    ambiente_limpo.setenv("IA_BASE_URL", "https://ia.exemplo.test/v1")
    validar_configuracao_partida(CAMPOS_AGENTE)  # o agente não sobe servidor nem chama a IA
    validar_configuracao_partida(CAMPOS_TREINO)
    with pytest.raises(ErroConfiguracao, match="APP_PORT"):
        validar_configuracao_partida(CAMPOS_APP)
    # Fora da partida, o valor inválido vale o padrão.
    assert carregar_configuracao().app_port == 8000


def test_configuracao_fica_em_cache_ate_o_ambiente_mudar(ambiente_limpo):
    primeira = carregar_configuracao()
    assert carregar_configuracao() is primeira
    ambiente_limpo.setenv("APP_PORT", "8123")
    segunda = carregar_configuracao()
    assert segunda.app_port == 8123
    ambiente_limpo.delenv("APP_PORT")
    assert carregar_configuracao() is primeira
    limpar_cache_configuracao()
    assert carregar_configuracao() is not primeira


def _rodar_main(ambiente: dict[str, str], tmp_path) -> subprocess.CompletedProcess[str]:
    env = {k: v for k, v in os.environ.items() if k not in VARIAVEIS}
    env.update({"DATABASE_PATH": str(tmp_path / "app.db"), "PYTHONIOENCODING": "utf-8", **ambiente})
    return subprocess.run(
        [sys.executable, str(RAIZ / "main.py")],
        cwd=tmp_path,  # sem o .env da raiz
        env=env,
        capture_output=True,
        encoding="utf-8",
        timeout=60,
    )


def test_main_com_configuracao_invalida_sai_com_mensagem_limpa(tmp_path):
    resultado = _rodar_main({"APP_PORT": "99999"}, tmp_path)
    assert resultado.returncode == 2
    assert "O app não subiu." in resultado.stderr
    assert "APP_PORT: a porta precisa ficar entre 1 e 65535" in resultado.stderr
    assert "Traceback" not in resultado.stderr


def test_main_com_banco_mais_novo_sai_com_mensagem_limpa(tmp_path):
    from modules.storage import VERSAO_ATUAL

    banco = tmp_path / "app.db"
    with closing(sqlite3.connect(banco)) as conn:
        conn.execute(f"PRAGMA user_version = {VERSAO_ATUAL + 5}")
    resultado = _rodar_main({}, tmp_path)
    assert resultado.returncode == 2
    assert f"versão {VERSAO_ATUAL + 5}" in resultado.stderr
    assert "Traceback" not in resultado.stderr
