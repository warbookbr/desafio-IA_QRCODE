"""Leitura da nota de exemplo, sem internet: a página da SEFAZ simulada vira uma nota lida.

A página (`exemplos/nota_sefaz_exemplo.html`, cópia anonimizada de uma nota real) passa
pelo mesmo parser (`qr_sefaz`), classificador e gravação da leitura pelo link
(`processar_nota_extraida`). Grava no banco ativo: o `exemplo.db` no botão "Ler uma nota de
exemplo" do painel, ou o `DATABASE_PATH` no `ler-nota --exemplo` do agente de terminal.
"""

from datetime import date, datetime
from pathlib import Path
from typing import Any

from modules.qr_sefaz import parse_nfce_html
from modules.servicos.leitura import processar_nota_extraida

ARQUIVO_NOTA_SEFAZ_EXEMPLO = (
    Path(__file__).resolve().parent / "exemplos" / "nota_sefaz_exemplo.html"
)
URL_SEFAZ_SIMULADA = "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx"


def ler_nota_de_exemplo(hoje: date, arquivo: Path = ARQUIVO_NOTA_SEFAZ_EXEMPLO) -> dict[str, Any]:
    """Lê a nota da SEFAZ simulada e grava no banco ativo (ou devolve a já gravada).

    A data da nota vira a de hoje, para a nota aparecer no mês atual do Resumo. O texto é o
    do código, sem IA externa.
    """
    nota = parse_nfce_html(arquivo.read_text(encoding="utf-8"), url_origem=URL_SEFAZ_SIMULADA)
    nota = nota.model_copy(
        update={"data_emissao": datetime.combine(hoje, nota.data_emissao.time())}
    )
    return processar_nota_extraida(nota)
