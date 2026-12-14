"""Comandos do agente de terminal. Saída sempre em JSON validado pelos schemas de `schemas.py`.

    python -m modules.agente_cli ler-nota --link "https://...sefaz..."
    python -m modules.agente_cli ler-nota --exemplo   (a nota de exemplo, sem internet)
    python -m modules.agente_cli revisar
    python -m modules.agente_cli classificar --arquivo itens.json   (ou pela entrada padrão)
    python -m modules.agente_cli resumo --mes AAAA-MM

Respeita `DATABASE_PATH` (e o `.env`). Só o `ler-nota --link` usa a internet, para buscar a
nota na SEFAZ; o `ler-nota --exemplo` lê a página da SEFAZ simulada do painel e grava no
mesmo banco. Erros saem também em JSON (`Erro`), com código de saída diferente de zero.
Só orquestra: a leitura, a classificação e os indicadores são os mesmos do painel.
"""

import argparse
import asyncio
import json
import re
import sys
from datetime import date
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from pydantic import BaseModel, ValidationError

from modules.agente_cli.schemas import (
    EntradaClassificar,
    Erro,
    ItemGravado,
    ItemLido,
    ItemParaRevisao,
    RespostaClassificar,
    RespostaLerNota,
    RespostaResumo,
    RespostaRevisar,
)
from modules.ai_categorizer.revisao import (
    ErroRevisao,
    gravar_classificacoes_do_agente,
    itens_para_revisao,
    motivo_revisao,
)
from modules.ai_categorizer.schemas import (
    LIMITE_CERTEZA_BAIXA,
    CategoriaFinanceira,
    ClassificacaoNOVA,
)
from modules.configuracao import CAMPOS_AGENTE, ErroConfiguracao, validar_configuracao_partida
from modules.indicadores.schemas import PADRAO_MES
from modules.logs import configurar_logs
from modules.qr_sefaz import ErroLeituraNota
from modules.servicos import (
    ler_nota_de_exemplo,
    ler_nota_pelo_link,
    montar_indicadores,
    perfil_salvo,
)
from modules.storage.repository import normalizar_descricao

# O que o agente pode gravar: tudo, menos "Não identificado".
CATEGORIAS_VALIDAS: list[CategoriaFinanceira] = [
    c for c in CategoriaFinanceira if c != CategoriaFinanceira.NAO_IDENTIFICADO
]
GRUPOS_NOVA_VALIDOS: list[ClassificacaoNOVA] = [
    g for g in ClassificacaoNOVA if g != ClassificacaoNOVA.NAO_IDENTIFICADO
]

SAIDA_OK = 0
SAIDA_ERRO = 1
SAIDA_USO = 2


class ErroComando(Exception):
    """Erro com mensagem clara, convertido em `Erro` na saída."""

    def __init__(self, erro: Erro, codigo: int = SAIDA_ERRO) -> None:
        super().__init__(erro.erro)
        self.saida = erro
        self.codigo = codigo


class _Parser(argparse.ArgumentParser):
    """Parser que devolve os erros de uso em JSON, em vez de texto no stderr."""

    def error(self, message: str) -> None:  # type: ignore[override]
        raise ErroComando(Erro(erro=f"Uso inválido: {message}", tipo="uso"), SAIDA_USO)


# --- Comandos ------------------------------------------------------------------


def _ler_nota(args: argparse.Namespace) -> RespostaLerNota:
    try:
        if args.exemplo:
            resposta = ler_nota_de_exemplo(date.today())
        else:
            resposta = asyncio.run(ler_nota_pelo_link(args.link.strip(), colado=True))
    except ErroLeituraNota as exc:
        raise ErroComando(Erro(erro=exc.mensagem, tipo="leitura_nota")) from exc
    nota = resposta["nota"]
    itens = [
        ItemLido(
            **{campo: item[campo] for campo in ItemLido.model_fields if campo in item},
            origem=item.get("origem_classificacao"),
            motivo_revisao=motivo_revisao(item),
        )
        for item in nota["itens"]
    ]
    return RespostaLerNota(
        duplicada=resposta["duplicada"],
        chave_acesso=nota["chave_acesso"],
        estabelecimento=nota["estabelecimento"],
        data_emissao=nota["data_emissao"],
        valor_total=nota["valor_total"],
        frase=nota["frase"],
        procedencia=nota["procedencia"],
        # Como no `revisar`: um por descrição, mesmo que o item apareça mais de uma vez.
        itens_para_revisao=len(
            {normalizar_descricao(i.descricao_original) for i in itens if i.motivo_revisao}
        ),
        itens=itens,
    )


def _revisar(_: argparse.Namespace) -> RespostaRevisar:
    itens = [
        ItemParaRevisao(
            **{campo: item[campo] for campo in ItemParaRevisao.model_fields if campo in item},
            origem=item.get("origem_classificacao"),
        )
        for item in itens_para_revisao()
    ]
    return RespostaRevisar(
        total=len(itens),
        limite_certeza_baixa=LIMITE_CERTEZA_BAIXA,
        categorias_validas=CATEGORIAS_VALIDAS,
        grupos_nova_validos=GRUPOS_NOVA_VALIDOS,
        itens=itens,
    )


def _ler_entrada_classificar(arquivo: str | None) -> Any:
    try:
        texto = Path(arquivo).read_text(encoding="utf-8") if arquivo else sys.stdin.read()
    except OSError as exc:
        raise ErroComando(
            Erro(erro=f"Não consegui ler o arquivo '{arquivo}': {exc.strerror}.", tipo="uso"),
            SAIDA_USO,
        ) from exc
    try:
        dados = json.loads(texto)
    except json.JSONDecodeError as exc:
        raise ErroComando(
            Erro(
                erro=f"A entrada não é um JSON válido (linha {exc.lineno}).",
                tipo="entrada_invalida",
            )
        ) from exc
    # Aceita a lista pura ou {"itens": [...]}.
    return {"itens": dados} if isinstance(dados, list) else dados


# Mensagens da validação em português; as outras seguem como o Pydantic escreve.
_MENSAGENS = {
    "missing": "campo obrigatório",
    "string_too_short": "não pode ficar vazio",
    "too_short": "envie ao menos um item",
    "string_type": "precisa ser texto",
    "model_type": 'cada item precisa ser um objeto JSON ({"descricao_original": ...})',
    "list_type": "precisa ser uma lista",
}


def _detalhes_validacao(exc: ValidationError) -> list[str]:
    detalhes = []
    for erro in exc.errors():
        local = ".".join(str(parte) for parte in erro["loc"])
        campo = erro["loc"][-1] if erro["loc"] else ""
        if erro["type"] == "enum":
            validos = CATEGORIAS_VALIDAS if campo == "categoria_financeira" else GRUPOS_NOVA_VALIDOS
            mensagem = f"'{erro['input']}' não é válido. Use um destes: " + ", ".join(
                v.value for v in validos
            )
        else:
            mensagem = _MENSAGENS.get(erro["type"], erro["msg"].removeprefix("Value error, "))
        detalhes.append(f"{local}: {mensagem}")
    return detalhes


def _classificar(args: argparse.Namespace) -> RespostaClassificar:
    try:
        entrada = EntradaClassificar.model_validate(_ler_entrada_classificar(args.arquivo))
    except ValidationError as exc:
        raise ErroComando(
            Erro(
                erro="Classificação recusada: corrija os itens abaixo. Nada foi gravado.",
                tipo="entrada_invalida",
                detalhes=_detalhes_validacao(exc),
            )
        ) from exc
    try:
        atualizados = gravar_classificacoes_do_agente(entrada.itens)
    except ErroRevisao as exc:
        raise ErroComando(Erro(erro=f"{exc} Nada foi gravado.", tipo="item_desconhecido")) from exc
    gravados = [
        ItemGravado(
            descricao_original=c.descricao_original,
            categoria_financeira=c.categoria_financeira,
            classificacao_nutricional=c.classificacao_nutricional,
            itens_atualizados=atualizados.get(normalizar_descricao(c.descricao_original), 0),
        )
        for c in entrada.itens
    ]
    return RespostaClassificar(
        gravados=gravados,
        itens_atualizados=sum(g.itens_atualizados for g in gravados),
        restantes_para_revisao=len(itens_para_revisao()),
    )


def _resumo(args: argparse.Namespace) -> RespostaResumo:
    if args.mes is not None and not re.match(PADRAO_MES, args.mes):
        raise ErroComando(
            Erro(erro=f"Mês inválido: '{args.mes}'. Use AAAA-MM, por exemplo 2026-12.", tipo="uso"),
            SAIDA_USO,
        )
    # Sem IA externa: o agente conversa com a pessoa a partir dos números.
    resposta = montar_indicadores(args.mes, perfil_salvo(), usar_ia=False)
    return RespostaResumo(
        mes=resposta.indicadores.mes,
        itens_para_revisao=len(itens_para_revisao()),
        perfil_usado=resposta.perfil_usado,
        indicadores=resposta.indicadores,
        feedback=resposta.feedback,
    )


# --- Entrada ---------------------------------------------------------------------


def montar_parser() -> argparse.ArgumentParser:
    parser = _Parser(
        prog="python -m modules.agente_cli",
        description="Opera o app pelo terminal. Saída em JSON.",
    )
    sub = parser.add_subparsers(dest="comando", required=True, parser_class=_Parser)

    ler = sub.add_parser("ler-nota", help="Lê a nota pelo link do QR Code e grava, como o painel.")
    fonte = ler.add_mutually_exclusive_group(required=True)
    fonte.add_argument("--link", help="Link do QR Code da nota (SEFAZ).")
    fonte.add_argument(
        "--exemplo",
        action="store_true",
        help="Lê a nota de exemplo do painel, sem internet, e grava no DATABASE_PATH.",
    )
    ler.set_defaults(funcao=_ler_nota)

    revisar = sub.add_parser(
        "revisar", help='Lista os itens "Não identificado" e os de certeza baixa.'
    )
    revisar.set_defaults(funcao=_revisar)

    classificar = sub.add_parser(
        "classificar", help="Grava as classificações do agente (origem agente)."
    )
    classificar.add_argument("--arquivo", help="JSON com os itens; sem ele, lê da entrada padrão.")
    classificar.set_defaults(funcao=_classificar)

    resumo = sub.add_parser("resumo", help="Indicadores do mês, os mesmos do painel.")
    resumo.add_argument("--mes", help="Mês AAAA-MM; sem ele, o mês atual.")
    resumo.set_defaults(funcao=_resumo)
    return parser


def _escrever(modelo: BaseModel) -> None:
    sys.stdout.write(modelo.model_dump_json(indent=2) + "\n")


def main(argv: list[str] | None = None) -> int:
    """Roda um comando e escreve o JSON na saída padrão. Devolve o código de saída."""
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    load_dotenv()
    try:
        args = montar_parser().parse_args(argv)
        # Logs no stderr: a saída padrão fica só com o JSON.
        validar_configuracao_partida(CAMPOS_AGENTE)
        configurar_logs()
        _escrever(args.funcao(args))
        return SAIDA_OK
    except ErroConfiguracao as exc:
        _escrever(Erro(erro=str(exc), tipo="configuracao"))
        return SAIDA_ERRO
    except ErroComando as exc:
        _escrever(exc.saida)
        return exc.codigo
    except Exception as exc:  # qualquer falha sai em JSON, nunca como traceback
        _escrever(Erro(erro=f"Falha inesperada: {exc}", tipo="interno"))
        return SAIDA_ERRO
