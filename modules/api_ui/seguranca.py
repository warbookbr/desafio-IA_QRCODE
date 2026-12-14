"""Conferência do Host e da origem dos pedidos (middleware ASGI).

O app não tem login e escuta no próprio computador. Duas proteções simples:
- Host: só os nomes de `APP_HOSTS_PERMITIDOS` (padrão `localhost` e `127.0.0.1`). Barra o
  DNS rebinding, em que um site de fora faz o navegador falar com o app por outro nome.
- Origem: POST, PUT, PATCH e DELETE com o cabeçalho `Origin` só passam se a origem for o
  próprio app (mesmo host e porta do `Host`). Barra outro site mandando o navegador gravar
  notas ou o perfil. Sem `Origin` (agente de terminal, `curl`), o pedido passa.
"""

import json
from urllib.parse import urlsplit

from modules.configuracao import carregar_configuracao

# Envio da foto: com `Content-Length` acima do limite da imagem (mais a folga do multipart),
# a resposta 413 sai antes de o corpo ser lido.
ROTA_ENVIO_FOTO = "/api/scan"
FOLGA_MULTIPART = 64 * 1024

METODOS_QUE_GRAVAM = frozenset({"POST", "PUT", "PATCH", "DELETE"})


def _cabecalho(scope, nome: bytes) -> str | None:
    for chave, valor in scope.get("headers", []):
        if chave.lower() == nome:
            return valor.decode("latin-1").strip()
    return None


def _nome_do_host(host: str) -> str:
    """Tira a porta: `127.0.0.1:8000` vira `127.0.0.1`; `[::1]:8000` vira `::1`."""
    if host.startswith("["):
        return host[1 : host.find("]")].lower() if "]" in host else ""
    return host.rsplit(":", 1)[0].lower() if host.count(":") == 1 else host.lower()


def host_permitido(host: str | None, permitidos: tuple[str, ...]) -> bool:
    if "*" in permitidos:
        return True
    return bool(host) and _nome_do_host(host or "") in permitidos


def origem_do_proprio_app(origem: str, host: str | None) -> bool:
    """A origem (`http://127.0.0.1:8000`) aponta para o mesmo host e porta do pedido."""
    try:
        partes = urlsplit(origem)
    except ValueError:
        return False
    return (
        partes.scheme in ("http", "https")
        and bool(host)
        and partes.netloc.lower() == (host or "").lower()
    )


class MiddlewareHostEOrigem:
    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        host = _cabecalho(scope, b"host")
        permitidos = carregar_configuracao().app_hosts_permitidos
        if not host_permitido(host, permitidos):
            await _recusar(
                send,
                400,
                "Endereço não permitido. Abra o painel por http://127.0.0.1 ou "
                "http://localhost, ou inclua o nome em APP_HOSTS_PERMITIDOS.",
            )
            return
        if scope.get("path") == ROTA_ENVIO_FOTO and _corpo_grande_demais(scope):
            from modules.api_ui.routes import MENSAGEM_IMAGEM_GRANDE

            await _recusar(send, 413, MENSAGEM_IMAGEM_GRANDE)
            return
        origem = _cabecalho(scope, b"origin")
        if (
            scope.get("method") in METODOS_QUE_GRAVAM
            and origem is not None
            and not origem_do_proprio_app(origem, host)
        ):
            await _recusar(send, 403, "Pedido vindo de outro site recusado.")
            return
        await self.app(scope, receive, send)


def _corpo_grande_demais(scope) -> bool:
    from modules.api_ui.routes import LIMITE_BYTES_IMAGEM

    tamanho = _cabecalho(scope, b"content-length")
    return bool(
        tamanho and tamanho.isdigit() and int(tamanho) > LIMITE_BYTES_IMAGEM + FOLGA_MULTIPART
    )


async def _recusar(send, status: int, mensagem: str) -> None:
    corpo = json.dumps({"detail": mensagem}, ensure_ascii=False).encode("utf-8")
    await send(
        {
            "type": "http.response.start",
            "status": status,
            "headers": [
                (b"content-type", b"application/json; charset=utf-8"),
                (b"content-length", str(len(corpo)).encode()),
            ],
        }
    )
    await send({"type": "http.response.body", "body": corpo})
