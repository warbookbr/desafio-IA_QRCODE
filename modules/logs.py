"""Logs do app: configuração única e filtros que tiram dados pessoais das linhas.

Usado pelo `main.py` (app web) e pelo agente de terminal. Os logs nunca trazem CPF, chave de
acesso, link do QR Code, renda nem chave de API:
- o log de acesso do uvicorn mostra a rota no formato do código (`/api/receipts/{chave_acesso}`),
  sem o caminho real nem a query;
- erro não tratado vai para o log com o tipo, a rota e as linhas do código, sem a mensagem da
  exceção (que pode ter um link ou um valor); o uvicorn não repete a exceção.
"""

import logging
import re
import sys
import traceback
from collections.abc import Callable, Iterable
from typing import Any

from modules.configuracao import carregar_configuracao

LOGGER_APP = "modules"
FORMATO_LOG = "%(asctime)s %(levelname)s %(name)s: %(message)s"
# Bibliotecas que registram o endereço pedido (o link do QR Code tem a chave de acesso).
LOGGERS_SILENCIADOS = ("httpx", "httpcore")
ROTA_DESCONHECIDA = "rota desconhecida"

logger = logging.getLogger(LOGGER_APP)


class _SaidaDeErro(logging.StreamHandler):
    """Escreve no `sys.stderr` do momento (os testes trocam o stderr a cada teste)."""

    _monitor_nfce = True

    def __init__(self) -> None:
        super().__init__(sys.stderr)

    @property
    def stream(self) -> Any:
        return sys.stderr

    @stream.setter
    def stream(self, _valor: Any) -> None:
        pass


def configurar_logs() -> None:
    """Configura os logs do app uma vez, com o nível de `LOG_NIVEL` (padrão INFO).

    Chamar de novo só troca o nível: o manipulador não é duplicado.
    """
    logger.setLevel(carregar_configuracao().nivel_log())
    for nome in LOGGERS_SILENCIADOS:
        logging.getLogger(nome).setLevel(logging.WARNING)
    if not any(getattr(h, "_monitor_nfce", False) for h in logger.handlers):
        manipulador = _SaidaDeErro()
        manipulador.setFormatter(logging.Formatter(FORMATO_LOG))
        logger.addHandler(manipulador)


def modelos_de_rota(aplicacao: Any) -> list[str]:
    """Rotas do app no formato do código: as da API (pelo OpenAPI) e as montadas (`/static`)."""
    modelos = set(aplicacao.openapi().get("paths", {}))
    modelos |= {r.path for r in aplicacao.routes if isinstance(getattr(r, "path", None), str)}
    return sorted(modelos)


def _regex_do_modelo(modelo: str) -> re.Pattern[str]:
    partes = re.split(r"(\{[^}]+\})", modelo)
    corpo = "".join("[^/]+" if p.startswith("{") else re.escape(p) for p in partes)
    return re.compile(corpo)


def rota_do_codigo(modelos: Iterable[str], caminho: str) -> str:
    """Rota no formato do código para um caminho real, sem os valores nem a query."""
    caminho = caminho.split("?", 1)[0]
    lista = list(modelos)
    if caminho in lista:
        return caminho
    for modelo in lista:
        if "{" in modelo and _regex_do_modelo(modelo).fullmatch(caminho):
            return modelo
    for modelo in lista:  # rotas montadas, como `/static`
        if modelo not in ("", "/") and caminho.startswith(modelo.rstrip("/") + "/"):
            return modelo.rstrip("/") + "/{arquivo}"
    return ROTA_DESCONHECIDA


class FiltroAcesso(logging.Filter):
    """Troca o caminho do log de acesso do uvicorn pela rota no formato do código."""

    _monitor_nfce = True

    def __init__(self, modelos: Callable[[], Iterable[str]]) -> None:
        super().__init__()
        self._modelos = modelos

    def filter(self, record: logging.LogRecord) -> bool:
        args = record.args
        if isinstance(args, tuple) and len(args) >= 3:
            caminho = str(args[2])
            record.args = (
                args[0],
                args[1],
                rota_do_codigo(self._modelos(), caminho),
                *args[3:],
            )
        return True


class FiltroErroServidor(logging.Filter):
    """O uvicorn não repete a exceção (com a mensagem): o app já registrou o erro limpo."""

    _monitor_nfce = True

    def filter(self, record: logging.LogRecord) -> bool:
        if record.exc_info:
            tipo = record.exc_info[0].__name__ if record.exc_info[0] else "Exception"
            record.msg = "Erro não tratado (%s); detalhes no log do app."
            record.args = (tipo,)
            record.exc_info = None
            record.exc_text = None
        return True


def instalar_filtros_uvicorn(modelos: Callable[[], Iterable[str]]) -> None:
    """Põe os filtros nos loggers do uvicorn, uma vez só."""
    for nome, filtro in (
        ("uvicorn.access", FiltroAcesso(modelos)),
        ("uvicorn.error", FiltroErroServidor()),
    ):
        alvo = logging.getLogger(nome)
        if not any(getattr(f, "_monitor_nfce", False) for f in alvo.filters):
            alvo.addFilter(filtro)


def linhas_do_erro(erro: BaseException) -> str:
    """Traceback só com o tipo e as linhas do código, sem a mensagem da exceção."""
    quadros = traceback.format_list(traceback.extract_tb(erro.__traceback__))
    return "".join(quadros) + type(erro).__name__
