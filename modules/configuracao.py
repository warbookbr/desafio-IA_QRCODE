"""Configuração do app: todas as variáveis do `.env.example`, com tipos e valores padrão.

O objeto é lido de `os.environ` a cada chamada de `carregar_configuracao()`, para que uma
mudança no ambiente (por exemplo, nos testes) valha sem reiniciar. A partida do app chama
`validar_configuracao_partida()`, que também recusa a IA externa preenchida pela metade.
"""

import logging
import os
from pathlib import Path
from typing import Any, NamedTuple

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    ValidationError,
    ValidationInfo,
    field_validator,
    model_validator,
)

# Valor de exemplo de `IA_API_KEY` no `.env.example`: conta como "sem chave".
VALOR_EXEMPLO_CHAVE = "sua_chave_aqui"

NIVEIS_LOG = ("CRITICAL", "ERROR", "WARNING", "INFO", "DEBUG")
VALORES_LIGADO = {"1", "true", "sim", "on"}
VALORES_DESLIGADO = {"", "0", "false", "nao", "não", "off"}

# Variável de ambiente → campo do objeto. Todas estão no `.env.example` (há teste).
VARIAVEIS: dict[str, str] = {
    "IA_BASE_URL": "ia_base_url",
    "IA_API_KEY": "ia_api_key",
    "IA_MODELO": "ia_modelo",
    "DATABASE_PATH": "database_path",
    "DATABASE_EXEMPLO_PATH": "database_exemplo_path",
    "APP_PORT": "app_port",
    "APP_HOST": "app_host",
    "MODO_DEMONSTRACAO": "modo_demonstracao",
    "MODELO_PROPRIO_PASTA": "modelo_proprio_pasta",
    "PASTA_DADOS_TREINO": "pasta_dados_treino",
    "LOG_NIVEL": "log_nivel",
}
_CAMPO_PARA_VARIAVEL = {campo: nome for nome, campo in VARIAVEIS.items()}


class ErroConfiguracao(ValueError):
    """Alguma variável de ambiente tem valor inválido. A mensagem diz qual e por quê."""


class ConfigIA(NamedTuple):
    """Serviço de IA externa no padrão compatível com a OpenAI."""

    base_url: str
    api_key: str
    modelo: str


def _vazio_para_none(valor: Any) -> Any:
    if isinstance(valor, str) and not valor.strip():
        return None
    return valor.strip() if isinstance(valor, str) else valor


class Configuracao(BaseModel):
    """Configuração validada. Os nomes dos campos seguem as variáveis de `VARIAVEIS`."""

    model_config = ConfigDict(frozen=True)

    ia_base_url: str = ""
    ia_api_key: str = ""
    ia_modelo: str = ""
    database_path: Path = Path("data/app.db")
    database_exemplo_path: Path | None = None
    app_port: int = Field(default=8000, ge=1, le=65535)
    app_host: str = "127.0.0.1"
    modo_demonstracao: bool = False
    modelo_proprio_pasta: Path | None = None
    pasta_dados_treino: Path = Path("dados_treino")
    log_nivel: str = "INFO"

    @field_validator("ia_base_url", "ia_api_key", "ia_modelo", "app_host", mode="before")
    @classmethod
    def _limpar_texto(cls, valor: Any) -> Any:
        return valor.strip() if isinstance(valor, str) else valor

    @field_validator("ia_base_url")
    @classmethod
    def _sem_barra_no_fim(cls, valor: str) -> str:
        return valor.rstrip("/")

    @field_validator("ia_api_key")
    @classmethod
    def _chave_de_exemplo_e_vazia(cls, valor: str) -> str:
        return "" if valor == VALOR_EXEMPLO_CHAVE else valor

    @field_validator("app_host")
    @classmethod
    def _host_padrao(cls, valor: str) -> str:
        return valor or "127.0.0.1"

    @field_validator("database_exemplo_path", "modelo_proprio_pasta", mode="before")
    @classmethod
    def _caminho_opcional(cls, valor: Any) -> Any:
        return _vazio_para_none(valor)

    @field_validator("database_path", "pasta_dados_treino", "app_port", mode="before")
    @classmethod
    def _sem_espacos(cls, valor: Any) -> Any:
        return valor.strip() if isinstance(valor, str) else valor

    @field_validator("modo_demonstracao", mode="before")
    @classmethod
    def _ligado_ou_desligado(cls, valor: Any) -> Any:
        if not isinstance(valor, str):
            return valor
        texto = valor.strip().lower()
        if texto in VALORES_LIGADO:
            return True
        if texto in VALORES_DESLIGADO:
            return False
        raise ValueError("use 1 para ligar ou 0 para desligar")

    @field_validator("log_nivel", mode="before")
    @classmethod
    def _nivel_conhecido(cls, valor: Any) -> Any:
        texto = str(valor).strip().upper() or "INFO"
        if texto not in NIVEIS_LOG:
            raise ValueError(f"use um destes níveis: {', '.join(NIVEIS_LOG)}")
        return texto

    @model_validator(mode="after")
    def _ia_completa_na_partida(self, info: ValidationInfo) -> "Configuracao":
        """Na partida, a IA externa tem as três variáveis preenchidas ou nenhuma.

        Durante o uso (sem o contexto da partida), a IA pela metade só fica desligada.
        """
        if not (info.context or {}).get("partida"):
            return self
        preenchidas = {
            "IA_BASE_URL": bool(self.ia_base_url),
            "IA_API_KEY": bool(self.ia_api_key),
            "IA_MODELO": bool(self.ia_modelo),
        }
        if any(preenchidas.values()) and not all(preenchidas.values()):
            faltam = ", ".join(nome for nome, ok in preenchidas.items() if not ok)
            raise ValueError(
                "a IA externa está preenchida pela metade: preencha também "
                f"{faltam} ou deixe IA_BASE_URL, IA_API_KEY e IA_MODELO vazias"
            )
        return self

    def ia(self) -> ConfigIA | None:
        """Configuração da IA externa, ou None se faltar a URL, a chave ou o modelo."""
        if not (self.ia_base_url and self.ia_api_key and self.ia_modelo):
            return None
        return ConfigIA(self.ia_base_url, self.ia_api_key, self.ia_modelo)

    def nivel_log(self) -> int:
        return logging.getLevelNamesMapping()[self.log_nivel]


def _ler_ambiente() -> dict[str, str]:
    """Lê cada variável pelo nome, para o gate do `.env.example` conferir os nomes."""
    lidas = {
        "IA_BASE_URL": os.environ.get("IA_BASE_URL"),
        "IA_API_KEY": os.environ.get("IA_API_KEY"),
        "IA_MODELO": os.environ.get("IA_MODELO"),
        "DATABASE_PATH": os.environ.get("DATABASE_PATH"),
        "DATABASE_EXEMPLO_PATH": os.environ.get("DATABASE_EXEMPLO_PATH"),
        "APP_PORT": os.environ.get("APP_PORT"),
        "APP_HOST": os.environ.get("APP_HOST"),
        "MODO_DEMONSTRACAO": os.environ.get("MODO_DEMONSTRACAO"),
        "MODELO_PROPRIO_PASTA": os.environ.get("MODELO_PROPRIO_PASTA"),
        "PASTA_DADOS_TREINO": os.environ.get("PASTA_DADOS_TREINO"),
        "LOG_NIVEL": os.environ.get("LOG_NIVEL"),
    }
    return {VARIAVEIS[nome]: valor for nome, valor in lidas.items() if valor is not None}


def _mensagem(erro: ValidationError) -> str:
    """Uma linha por variável errada, sem repetir o valor (pode ser uma chave)."""
    linhas = []
    for detalhe in erro.errors():
        campo = str(detalhe["loc"][0]) if detalhe["loc"] else ""
        nome = _CAMPO_PARA_VARIAVEL.get(campo, "IA externa")
        texto = str(detalhe["msg"]).removeprefix("Value error, ")
        linhas.append(f"- {nome}: {texto}" if campo else f"- {texto}")
    return "Configuração inválida no .env ou no ambiente:\n" + "\n".join(linhas)


def _validar(partida: bool) -> Configuracao:
    try:
        return Configuracao.model_validate(_ler_ambiente(), context={"partida": partida})
    except ValidationError as erro:
        raise ErroConfiguracao(_mensagem(erro)) from None


def carregar_configuracao() -> Configuracao:
    """Configuração atual, lida do ambiente. Levanta `ErroConfiguracao` se houver valor inválido."""
    return _validar(partida=False)


def validar_configuracao_partida() -> Configuracao:
    """Validação da partida do app: também recusa a IA externa preenchida pela metade."""
    return _validar(partida=True)
