"""Configuração do app e do treino: todas as variáveis do `.env.example`, com tipos e padrões.

- Valor vazio (ou só espaços) vale o padrão, em todas as variáveis.
- `carregar_configuracao()` é tolerante: um valor inválido vale o padrão. Quem valida é a
  partida de cada processo, com `validar_configuracao_partida(CAMPOS_...)`, só nos campos
  que aquele processo usa. Assim, um erro numa variável do treino não impede o app de subir.
- O objeto fica em cache enquanto as variáveis não mudam; `limpar_cache_configuracao()`
  esvazia o cache (os testes chamam antes de cada teste).
"""

import logging
import os
from pathlib import Path
from typing import Any, NamedTuple

from pydantic import (
    BaseModel,
    ConfigDict,
    ValidationError,
    ValidationInfo,
    field_validator,
    model_validator,
)

# Valor de exemplo de `IA_API_KEY` no `.env.example`: conta como "sem chave".
VALOR_EXEMPLO_CHAVE = "sua_chave_aqui"

NIVEIS_LOG = ("DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL")
VALORES_LIGADO = ("1", "true", "sim", "on")
VALORES_DESLIGADO = ("0", "false", "nao", "não", "off")
PORTA_MINIMA, PORTA_MAXIMA = 1, 65535

# Variável de ambiente → campo do objeto. Todas estão no `.env.example` (há teste).
VARIAVEIS: dict[str, str] = {
    "IA_BASE_URL": "ia_base_url",
    "IA_API_KEY": "ia_api_key",
    "IA_MODELO": "ia_modelo",
    "DATABASE_PATH": "database_path",
    "DATABASE_EXEMPLO_PATH": "database_exemplo_path",
    "APP_PORT": "app_port",
    "APP_HOST": "app_host",
    "APP_HOSTS_PERMITIDOS": "app_hosts_permitidos",
    "MODO_DEMONSTRACAO": "modo_demonstracao",
    "MODELO_PROPRIO_PASTA": "modelo_proprio_pasta",
    "PASTA_DADOS_TREINO": "pasta_dados_treino",
    "LOG_NIVEL": "log_nivel",
}
_CAMPO_PARA_VARIAVEL = {campo: nome for nome, campo in VARIAVEIS.items()}
CAMPOS_IA = frozenset({"ia_base_url", "ia_api_key", "ia_modelo"})

# O que cada processo usa e, portanto, valida na partida.
CAMPOS_APP = frozenset(set(VARIAVEIS.values()) - {"pasta_dados_treino"})
CAMPOS_AGENTE = frozenset(
    {"database_path", "database_exemplo_path", "modelo_proprio_pasta", "log_nivel"}
)
CAMPOS_TREINO = frozenset({"pasta_dados_treino", "modelo_proprio_pasta"})


class ErroConfiguracao(ValueError):
    """Alguma variável de ambiente tem valor inválido. A mensagem diz qual e por quê."""


class ConfigIA(NamedTuple):
    """Serviço de IA externa no padrão compatível com a OpenAI."""

    base_url: str
    api_key: str
    modelo: str


def _caminho(valor: Any, obrigatorio: bool) -> Path | None:
    """Caminho de arquivo ou pasta. Recusa caractere nulo e o "." sozinho (a pasta atual)."""
    texto = str(valor).strip()
    if "\x00" in texto:
        raise ValueError("o caminho tem um caractere inválido")
    if texto in (".", "./", ".\\"):
        raise ValueError("informe um caminho de arquivo ou pasta, não só um ponto")
    if not texto:
        if obrigatorio:
            raise ValueError("informe um caminho")
        return None
    return Path(texto)


class Configuracao(BaseModel):
    """Configuração validada. Os nomes dos campos seguem as variáveis de `VARIAVEIS`."""

    model_config = ConfigDict(frozen=True)

    ia_base_url: str = ""
    ia_api_key: str = ""
    ia_modelo: str = ""
    database_path: Path = Path("data/app.db")
    database_exemplo_path: Path | None = None
    app_port: int = 8000
    app_host: str = "127.0.0.1"
    # Nomes aceitos no cabeçalho Host (e na origem dos POST e PUT). Barra o DNS rebinding.
    app_hosts_permitidos: tuple[str, ...] = ("localhost", "127.0.0.1")
    modo_demonstracao: bool = False
    modelo_proprio_pasta: Path | None = None
    pasta_dados_treino: Path = Path("dados_treino")
    log_nivel: str = "INFO"

    @field_validator("ia_base_url", mode="before")
    @classmethod
    def _url_sem_barra(cls, valor: Any) -> str:
        return str(valor).strip().rstrip("/")

    @field_validator("ia_api_key", mode="before")
    @classmethod
    def _chave(cls, valor: Any) -> str:
        texto = str(valor).strip()
        return "" if texto == VALOR_EXEMPLO_CHAVE else texto

    @field_validator("ia_modelo", "app_host", mode="before")
    @classmethod
    def _texto(cls, valor: Any) -> str:
        return str(valor).strip()

    @field_validator("app_hosts_permitidos", mode="before")
    @classmethod
    def _lista_de_hosts(cls, valor: Any) -> tuple[str, ...]:
        nomes = valor.split(",") if isinstance(valor, str) else list(valor)
        hosts = tuple(dict.fromkeys(n.strip().lower() for n in nomes if n.strip()))
        if not hosts:
            raise ValueError("informe ao menos um nome, separado por vírgula")
        return hosts

    @field_validator("database_path", "pasta_dados_treino", mode="before")
    @classmethod
    def _caminho_obrigatorio(cls, valor: Any) -> Path | None:
        return _caminho(valor, obrigatorio=True)

    @field_validator("database_exemplo_path", "modelo_proprio_pasta", mode="before")
    @classmethod
    def _caminho_opcional(cls, valor: Any) -> Path | None:
        return _caminho(valor, obrigatorio=False)

    @field_validator("app_port", mode="before")
    @classmethod
    def _porta(cls, valor: Any) -> int:
        texto = str(valor).strip()
        if not texto.isdigit():
            raise ValueError(f"use um número inteiro de {PORTA_MINIMA} a {PORTA_MAXIMA}")
        porta = int(texto)
        if not PORTA_MINIMA <= porta <= PORTA_MAXIMA:
            raise ValueError(f"a porta precisa ficar entre {PORTA_MINIMA} e {PORTA_MAXIMA}")
        return porta

    @field_validator("modo_demonstracao", mode="before")
    @classmethod
    def _ligado_ou_desligado(cls, valor: Any) -> bool:
        if isinstance(valor, bool):
            return valor
        texto = str(valor).strip().lower()
        if texto in VALORES_LIGADO:
            return True
        if texto in VALORES_DESLIGADO:
            return False
        aceitos = ", ".join(VALORES_LIGADO + VALORES_DESLIGADO)
        raise ValueError(f"use um destes valores: {aceitos}")

    @field_validator("log_nivel", mode="before")
    @classmethod
    def _nivel_conhecido(cls, valor: Any) -> str:
        texto = str(valor).strip().upper()
        if texto not in NIVEIS_LOG:
            raise ValueError(f"use um destes níveis: {', '.join(NIVEIS_LOG)}")
        return texto

    @model_validator(mode="after")
    def _ia_completa(self, info: ValidationInfo) -> "Configuracao":
        """Quando o processo usa a IA externa, ela tem as três variáveis ou nenhuma.

        Fora da partida, a IA pela metade só fica desligada.
        """
        usados = (info.context or {}).get("usados") or frozenset()
        if not CAMPOS_IA <= usados:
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
    """Lê cada variável pelo nome (o gate do `.env.example` confere os nomes).

    Valor vazio ou só com espaços fica de fora: vale o padrão do campo.
    """
    lidas = {
        "IA_BASE_URL": os.environ.get("IA_BASE_URL"),
        "IA_API_KEY": os.environ.get("IA_API_KEY"),
        "IA_MODELO": os.environ.get("IA_MODELO"),
        "DATABASE_PATH": os.environ.get("DATABASE_PATH"),
        "DATABASE_EXEMPLO_PATH": os.environ.get("DATABASE_EXEMPLO_PATH"),
        "APP_PORT": os.environ.get("APP_PORT"),
        "APP_HOST": os.environ.get("APP_HOST"),
        "APP_HOSTS_PERMITIDOS": os.environ.get("APP_HOSTS_PERMITIDOS"),
        "MODO_DEMONSTRACAO": os.environ.get("MODO_DEMONSTRACAO"),
        "MODELO_PROPRIO_PASTA": os.environ.get("MODELO_PROPRIO_PASTA"),
        "PASTA_DADOS_TREINO": os.environ.get("PASTA_DADOS_TREINO"),
        "LOG_NIVEL": os.environ.get("LOG_NIVEL"),
    }
    return {VARIAVEIS[nome]: valor for nome, valor in lidas.items() if valor and valor.strip()}


def _campo(erro: Any) -> str:
    return str(erro["loc"][0]) if erro["loc"] else ""


def _mensagem(erros: list[Any]) -> str:
    """Uma linha por variável errada, em português e sem repetir o valor (pode ser chave)."""
    linhas = []
    for erro in erros:
        campo = _campo(erro)
        texto = str((erro.get("ctx") or {}).get("error") or "valor inválido")
        linhas.append(f"- {_CAMPO_PARA_VARIAVEL[campo]}: {texto}" if campo else f"- {texto}")
    return "Configuração inválida no .env ou no ambiente:\n" + "\n".join(linhas)


def _validar(usados: frozenset[str], estrito: bool) -> Configuracao:
    """Valida o ambiente. Erros fora de `usados` (ou todos, se não for estrito) valem o padrão."""
    dados = _ler_ambiente()
    try:
        return Configuracao.model_validate(dados, context={"usados": usados})
    except ValidationError as erro:
        erros = erro.errors()
    relevantes = [e for e in erros if _campo(e) in usados or not _campo(e)]
    if estrito and relevantes:
        raise ErroConfiguracao(_mensagem(relevantes)) from None
    ruins = {_campo(e) for e in erros}
    restantes = {campo: valor for campo, valor in dados.items() if campo not in ruins}
    return Configuracao.model_validate(restantes)


_cache: dict[tuple[tuple[str, str], ...], Configuracao] = {}


def carregar_configuracao() -> Configuracao:
    """Configuração atual, em cache enquanto as variáveis não mudam. Valor inválido vale o padrão."""
    chave = tuple(sorted(_ler_ambiente().items()))
    config = _cache.get(chave)
    if config is None:
        config = _cache[chave] = _validar(frozenset(), estrito=False)
    return config


def limpar_cache_configuracao() -> None:
    """Esvazia o cache da configuração (usado pelos testes)."""
    _cache.clear()


def validar_configuracao_partida(usados: frozenset[str] = CAMPOS_APP) -> Configuracao:
    """Validação da partida: erro claro em qualquer campo que o processo usa.

    Com os campos da IA externa em `usados`, também recusa a IA preenchida pela metade.
    """
    return _validar(usados, estrito=True)
