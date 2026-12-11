"""Ponto de entrada principal da aplicação NFC-e SEFAZ + IA."""

import logging
from contextlib import asynccontextmanager
from pathlib import Path

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from modules.api_ui import MiddlewareDadosExemplo, router_exemplos, router_indicadores
from modules.api_ui import router as api_router
from modules.configuracao import carregar_configuracao, validar_configuracao_partida
from modules.storage import init_db

load_dotenv()

STATIC_DIR = Path(__file__).resolve().parent / "modules" / "api_ui" / "static"

# Logger de todo o app: cada arquivo de `modules/` usa `logging.getLogger(__name__)`.
LOGGER_APP = "modules"
FORMATO_LOG = "%(asctime)s %(levelname)s %(name)s: %(message)s"
# Bibliotecas que registram o endereço pedido (o link do QR Code tem a chave de acesso):
# só avisos e erros delas, nunca as linhas de requisição.
LOGGERS_SILENCIADOS = ("httpx", "httpcore")
logger = logging.getLogger(LOGGER_APP)


def configurar_logs() -> None:
    """Configura os logs do app uma vez, com o nível de `LOG_NIVEL` (padrão INFO).

    Chamar de novo só troca o nível: o manipulador não é duplicado.
    """
    logger.setLevel(carregar_configuracao().nivel_log())
    for nome in LOGGERS_SILENCIADOS:
        logging.getLogger(nome).setLevel(logging.WARNING)
    if not any(getattr(h, "_monitor_nfce", False) for h in logger.handlers):
        manipulador = logging.StreamHandler()
        manipulador.setFormatter(logging.Formatter(FORMATO_LOG))
        manipulador._monitor_nfce = True  # type: ignore[attr-defined]  # marca do app
        logger.addHandler(manipulador)


def instalar_log_de_erros(aplicacao: FastAPI) -> None:
    """Registra no log os erros não tratados, só com o tipo e a rota.

    A rota vem no formato do código (`/api/receipts/{chave_acesso}`), nunca com os valores:
    o caminho real pode ter a chave de acesso da nota.
    """

    @aplicacao.exception_handler(Exception)
    async def erro_nao_tratado(request: Request, erro: Exception) -> JSONResponse:
        rota = getattr(request.scope.get("route"), "path", "rota desconhecida")
        logger.error("Erro não tratado em %s %s: %s", request.method, rota, type(erro).__name__)
        return JSONResponse(status_code=500, content={"detail": "Erro interno do servidor."})


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Valida a configuração, liga os logs e inicializa o banco na subida da aplicação."""
    validar_configuracao_partida()
    configurar_logs()
    init_db()
    yield


app = FastAPI(
    title="Monitor NFC-e SEFAZ + IA",
    description="Leitura de QR Code da SEFAZ, categorização financeira e escala NOVA.",
    version="1.0.0",
    lifespan=lifespan,
)

app.include_router(api_router)
app.include_router(router_indicadores)
app.include_router(router_exemplos)
# Requisições com `X-Dados-Exemplo: 1` usam o banco de exemplo, nunca o real.
app.add_middleware(MiddlewareDadosExemplo)
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
instalar_log_de_erros(app)


@app.get("/", include_in_schema=False)
def serve_dashboard() -> FileResponse:
    """Serve a interface web principal do dashboard."""
    return FileResponse(STATIC_DIR / "index.html")


def endereco_servidor() -> tuple[str, int]:
    """Host e porta do servidor. Por padrão só o próprio computador acessa (127.0.0.1)."""
    config = carregar_configuracao()
    return config.app_host, config.app_port


if __name__ == "__main__":
    validar_configuracao_partida()
    configurar_logs()
    host, porta = endereco_servidor()
    uvicorn.run("main:app", host=host, port=porta, reload=False)
