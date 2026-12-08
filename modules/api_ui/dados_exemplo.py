"""Dados de exemplo: um banco separado, escolhido por requisição, para ver o painel cheio.

- `POST /api/exemplos` recria o banco de exemplo (`storage.caminho_banco_exemplo()`) com as
  notas sintéticas de `exemplos/notas_exemplo.json`, cobrindo o mês atual e os 3 anteriores.
- Toda requisição com o cabeçalho `X-Dados-Exemplo: 1` usa o banco de exemplo no lugar do
  real (`MiddlewareDadosExemplo`). Sem o cabeçalho, nada muda.
- `POST /api/exemplos/ler-nota` (só com o cabeçalho) lê uma nota de exemplo sem internet:
  a página da SEFAZ simulada (`exemplos/nota_sefaz_exemplo.html`, anonimizada) passa pelo
  mesmo parser (`qr_sefaz`) e classificador e é gravada só no banco de exemplo.

Este módulo só orquestra: a classificação é do `ai_categorizer`, o texto da nota é o do
código (sem IA externa) e quem grava é o `storage`.
"""

import calendar
import json
from datetime import date, datetime
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from modules.ai_categorizer import categorizar_itens
from modules.ai_categorizer.feedback import texto_nota_pelo_codigo
from modules.indicadores import calcular_indicadores_nota
from modules.qr_sefaz import ErroLeituraNota, NotaFiscalExtraida, parse_nfce_html
from modules.storage import (
    BancoExemploInvalido,
    banco_exemplo_ativo,
    buscar_nota_por_chave,
    recriar_banco_exemplo,
    salvar_nota_completa,
    usar_banco_exemplo,
)

CABECALHO_EXEMPLO = "x-dados-exemplo"
ARQUIVO_NOTAS = Path(__file__).resolve().parent / "exemplos" / "notas_exemplo.json"
URL_ORIGEM_EXEMPLO = "https://exemplo.invalid/nfce"
ARQUIVO_NOTA_SEFAZ = Path(__file__).resolve().parent / "exemplos" / "nota_sefaz_exemplo.html"
URL_SEFAZ_SIMULADA = "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx"

router_exemplos = APIRouter(prefix="/api", tags=["Dados de exemplo"])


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
    """Recria o banco de exemplo e grava as notas. Tudo dentro do banco de exemplo."""
    notas = ler_notas_exemplo() if notas is None else notas
    meses: set[str] = set()
    with usar_banco_exemplo():
        recriar_banco_exemplo()
        for numero, nota in enumerate(notas, start=1):
            data = _data_da_nota(nota, hoje)
            itens = categorizar_itens(_itens_da_nota(nota))
            soma = sum(item["valor_total"] for item in itens)
            valor_pago = round(soma - nota.desconto, 2)
            texto = texto_nota_pelo_codigo(
                nota.estabelecimento, valor_pago, calcular_indicadores_nota(itens)
            )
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


def ler_nota_sefaz_exemplo(hoje: date, arquivo: Path = ARQUIVO_NOTA_SEFAZ) -> dict[str, Any]:
    """Lê a nota da SEFAZ simulada e grava no banco de exemplo (já ativo na requisição).

    A data da nota vira a de hoje, para a nota aparecer no mês atual do Resumo. O texto é o
    do código, sem IA externa, como nas outras notas de exemplo.
    """
    nota = parse_nfce_html(arquivo.read_text(encoding="utf-8"), url_origem=URL_SEFAZ_SIMULADA)
    nota = nota.model_copy(
        update={"data_emissao": datetime.combine(hoje, nota.data_emissao.time())}
    )
    existente = buscar_nota_por_chave(nota.chave_acesso)
    if existente:
        return {"duplicada": True, "nota": existente}
    _gravar_nota_lida(nota)
    return {"duplicada": False, "nota": buscar_nota_por_chave(nota.chave_acesso)}


def _gravar_nota_lida(nota: NotaFiscalExtraida) -> None:
    itens = categorizar_itens([item.model_dump() for item in nota.itens])
    texto = texto_nota_pelo_codigo(
        nota.estabelecimento, nota.valor_total, calcular_indicadores_nota(itens)
    )
    cabecalho = {
        "chave_acesso": nota.chave_acesso,
        "url_origem": nota.url_origem,
        "estabelecimento": nota.estabelecimento,
        "cnpj": nota.cnpj,
        "data_emissao": nota.data_emissao.isoformat(),
        "valor_total": nota.valor_total,
    }
    salvar_nota_completa(cabecalho, itens, texto)


@router_exemplos.post("/exemplos/ler-nota")
def ler_nota_de_exemplo() -> dict[str, Any]:
    """Lê a nota de exemplo. Só existe no modo de exemplo (cabeçalho `X-Dados-Exemplo: 1`):
    sem ele, responde 404 e nada é gravado no banco real."""
    if not banco_exemplo_ativo():
        raise HTTPException(status_code=404, detail="Not Found")
    try:
        return ler_nota_sefaz_exemplo(_hoje())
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
