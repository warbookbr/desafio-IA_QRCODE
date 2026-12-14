"""Dados de exemplo: um banco separado, escolhido por requisição, para ver o painel cheio.

- `POST /api/exemplos` recria o banco de exemplo (`storage.caminho_banco_exemplo()`) com as
  notas sintéticas de `exemplos/notas_exemplo.json`, cobrindo o mês atual e os 3 anteriores.
- Toda requisição com o cabeçalho `X-Dados-Exemplo: 1` usa o banco de exemplo no lugar do
  real (`MiddlewareDadosExemplo`). Sem o cabeçalho, nada muda.
- `POST /api/exemplos/ler-nota` (só com o cabeçalho) lê uma nota de exemplo sem internet
  (`servicos.ler_nota_de_exemplo`: a página da SEFAZ simulada, anonimizada, passa pelo
  mesmo parser e classificador) e grava só no banco de exemplo.

Este módulo só orquestra: a classificação é do `ai_categorizer`, o texto da nota é o do
código (sem IA externa) e quem grava é o `storage`.
"""

import calendar
import json
import threading
from datetime import date
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from modules.ai_categorizer import categorizar_itens
from modules.ai_categorizer.feedback import gerar_diagnostico_nota
from modules.qr_sefaz import ErroLeituraNota
from modules.servicos import RespostaLeitura, ler_nota_de_exemplo
from modules.storage import (
    BancoExemploInvalido,
    banco_exemplo_ativo,
    recriar_banco_exemplo,
    salvar_nota_completa,
    usar_banco_exemplo,
)

CABECALHO_EXEMPLO = "x-dados-exemplo"
ARQUIVO_NOTAS = Path(__file__).resolve().parent / "exemplos" / "notas_exemplo.json"
URL_ORIGEM_EXEMPLO = "https://exemplo.invalid/nfce"

router_exemplos = APIRouter(prefix="/api", tags=["Dados de exemplo"])

# Trava do processo: preparar os exemplos apaga e recria o banco de exemplo.
_trava_exemplos = threading.Lock()


class NotaExemplo(BaseModel):
    meses_atras: int = Field(..., ge=0, le=24)
    dia: int = Field(..., ge=1, le=31)
    estabelecimento: str
    desconto: float = Field(default=0, ge=0)
    itens: list[tuple[str, float, str, float]] = Field(..., min_length=1)


class ArquivoExemplos(BaseModel):
    notas: list[NotaExemplo]


class RespostaExemplos(BaseModel):
    notas: int
    meses: list[str]


def ler_notas_exemplo(arquivo: Path = ARQUIVO_NOTAS) -> list[NotaExemplo]:
    return ArquivoExemplos.model_validate(json.loads(arquivo.read_text(encoding="utf-8"))).notas


def _data_da_nota(nota: NotaExemplo, hoje: date) -> date:
    """Data relativa a hoje: `meses_atras` meses antes, no dia pedido (sem passar de hoje)."""
    indice = hoje.year * 12 + hoje.month - 1 - nota.meses_atras
    ano, mes = divmod(indice, 12)
    mes += 1
    dia = min(nota.dia, calendar.monthrange(ano, mes)[1])
    if nota.meses_atras == 0:
        dia = min(dia, hoje.day)
    return date(ano, mes, dia)


def _itens_da_nota(nota: NotaExemplo) -> list[dict[str, Any]]:
    return [
        {
            "descricao_original": descricao,
            "quantidade": quantidade,
            "unidade": unidade,
            "valor_unitario": valor_unitario,
            "valor_total": round(quantidade * valor_unitario, 2),
        }
        for descricao, quantidade, unidade, valor_unitario in nota.itens
    ]


def preparar_dados_exemplo(hoje: date, notas: list[NotaExemplo] | None = None) -> RespostaExemplos:
    """Recria o banco de exemplo e grava as notas. Tudo dentro do banco de exemplo.

    Dois pedidos ao mesmo tempo (dois cliques, duas abas) esperam um pelo outro: sem a trava,
    um apagaria o banco enquanto o outro grava.
    """
    with _trava_exemplos:
        return _preparar_dados_exemplo(hoje, notas)


def _preparar_dados_exemplo(hoje: date, notas: list[NotaExemplo] | None) -> RespostaExemplos:
    notas = ler_notas_exemplo() if notas is None else notas
    meses: set[str] = set()
    with usar_banco_exemplo():
        recriar_banco_exemplo()
        for numero, nota in enumerate(notas, start=1):
            data = _data_da_nota(nota, hoje)
            itens = categorizar_itens(_itens_da_nota(nota))
            soma = sum(item["valor_total"] for item in itens)
            valor_pago = round(soma - nota.desconto, 2)
            texto = gerar_diagnostico_nota(itens)
            cabecalho = {
                "chave_acesso": f"99{numero:042d}",
                "url_origem": URL_ORIGEM_EXEMPLO,
                "estabelecimento": nota.estabelecimento,
                "cnpj": None,
                "data_emissao": f"{data.isoformat()}T10:00:00",
                "valor_total": valor_pago,
            }
            salvar_nota_completa(cabecalho, itens, texto)
            meses.add(data.strftime("%Y-%m"))
    return RespostaExemplos(notas=len(notas), meses=sorted(meses))


def _hoje() -> date:
    return date.today()


@router_exemplos.post("/exemplos")
def criar_dados_exemplo() -> RespostaExemplos:
    """Prepara (do zero) o banco de exemplo. O banco real não é tocado."""
    try:
        return preparar_dados_exemplo(_hoje())
    except BancoExemploInvalido as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router_exemplos.post("/exemplos/ler-nota", response_model=RespostaLeitura)
def rota_ler_nota_de_exemplo() -> dict[str, Any]:
    """Lê a nota de exemplo. Só existe no modo de exemplo (cabeçalho `X-Dados-Exemplo: 1`):
    sem ele, responde 404 e nada é gravado no banco real."""
    if not banco_exemplo_ativo():
        raise HTTPException(status_code=404, detail="Not Found")
    try:
        with _trava_exemplos:
            return ler_nota_de_exemplo(_hoje())
    except ErroLeituraNota as exc:
        raise HTTPException(status_code=exc.status_http, detail=exc.mensagem) from exc
    except BancoExemploInvalido as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


class MiddlewareDadosExemplo:
    """Middleware ASGI: com `X-Dados-Exemplo: 1`, a requisição usa o banco de exemplo."""

    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http" or not _pediu_exemplo(scope):
            await self.app(scope, receive, send)
            return
        with usar_banco_exemplo():
            await self.app(scope, receive, send)


def _pediu_exemplo(scope) -> bool:
    for nome, valor in scope.get("headers", []):
        if nome.decode("latin-1").lower() == CABECALHO_EXEMPLO:
            return valor.decode("latin-1").strip() == "1"
    return False
