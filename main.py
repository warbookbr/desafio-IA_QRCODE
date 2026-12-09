"""Ponto de entrada principal da aplicação NFC-e SEFAZ + IA."""

import os
from contextlib import asynccontextmanager
from pathlib import Path

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from modules.api_ui import MiddlewareDadosExemplo, router_exemplos, router_indicadores
from modules.api_ui import router as api_router
from modules.storage import init_db

load_dotenv()

STATIC_DIR = Path(__file__).resolve().parent / "modules" / "api_ui" / "static"


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Inicializa o banco SQLite automaticamente na subida da aplicação."""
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


@app.get("/", include_in_schema=False)
def serve_dashboard() -> FileResponse:
    """Serve a interface web principal do dashboard."""
    return FileResponse(STATIC_DIR / "index.html")


def endereco_servidor() -> tuple[str, int]:
    """Host e porta do servidor. Por padrão só o próprio computador acessa (127.0.0.1)."""
    host = os.getenv("APP_HOST", "").strip() or "127.0.0.1"
    porta = int(os.getenv("APP_PORT", "8000"))
    return host, porta


if __name__ == "__main__":
    host, porta = endereco_servidor()
    uvicorn.run("main:app", host=host, port=porta, reload=False)
