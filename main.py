"""Ponto de entrada principal da aplicação NFC-e SEFAZ + IA."""

import sys
from contextlib import asynccontextmanager
from pathlib import Path

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from modules.api_ui import (
    MiddlewareDadosExemplo,
    MiddlewareHostEOrigem,
    router_exemplos,
    router_indicadores,
)
from modules.api_ui import router as api_router
from modules.configuracao import (
    ErroConfiguracao,
    carregar_configuracao,
    validar_configuracao_partida,
)
from modules.logs import (
    LOGGER_APP,
    LOGGERS_SILENCIADOS,
    configurar_logs,
    instalar_filtros_uvicorn,
    linhas_do_erro,
    logger,
    modelos_de_rota,
    rota_do_codigo,
)
from modules.storage import ErroVersaoBanco, init_db

load_dotenv()

STATIC_DIR = Path(__file__).resolve().parent / "modules" / "api_ui" / "static"
SAIDA_ERRO_PARTIDA = 2

__all__ = ["LOGGER_APP", "LOGGERS_SILENCIADOS", "app", "configurar_logs", "instalar_log_de_erros"]


def instalar_log_de_erros(aplicacao: FastAPI) -> None:
    """Registra no log os erros não tratados com o tipo, a rota e as linhas do código.

    A rota vem no formato do código (`/api/receipts/{chave_acesso}`), nunca com os valores, e
    a mensagem da exceção fica de fora: as duas podem ter a chave de acesso ou um link.
    """

    @aplicacao.exception_handler(Exception)
    async def erro_nao_tratado(request: Request, erro: Exception) -> JSONResponse:
        rota = getattr(request.scope.get("route"), "path", None) or rota_do_codigo(
            modelos_de_rota(aplicacao), request.url.path
        )
        logger.error(
            "Erro não tratado em %s %s: %s\n%s",
            request.method,
            rota,
            type(erro).__name__,
            linhas_do_erro(erro),
        )
        return JSONResponse(status_code=500, content={"detail": "Erro interno do servidor."})


@asynccontextmanager
async def lifespan(aplicacao: FastAPI):
    """Valida a configuração, liga os logs e inicializa o banco na subida da aplicação."""
    validar_configuracao_partida()
    configurar_logs()
    instalar_filtros_uvicorn(lambda: modelos_de_rota(aplicacao))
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
# Por último: é o primeiro a rodar. Só aceita os hosts de APP_HOSTS_PERMITIDOS e recusa
# POST e PUT vindos de outro site.
app.add_middleware(MiddlewareHostEOrigem)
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


def preparar_partida() -> tuple[str, int]:
    """Valida a configuração e o banco antes de subir o servidor. Levanta erro claro."""
    validar_configuracao_partida()
    configurar_logs()
    init_db()
    return endereco_servidor()


def principal() -> int:
    """Sobe o servidor. Erro de configuração ou de versão do banco sai limpo, sem traceback."""
    # No Windows o terminal pode usar outra codificação: a mensagem sai em UTF-8.
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")
    try:
        host, porta = preparar_partida()
    except (ErroConfiguracao, ErroVersaoBanco) as erro:
        print(f"O app não subiu.\n{erro}", file=sys.stderr)
        return SAIDA_ERRO_PARTIDA
    uvicorn.run("main:app", host=host, port=porta, reload=False)
    return 0


if __name__ == "__main__":
    sys.exit(principal())
