"""Extrator e parser resiliente de HTML de NFC-e da SEFAZ."""

import re
from datetime import datetime

import httpx
from bs4 import BeautifulSoup

from modules.qr_sefaz.decoder import DOMINIO_OFICIAL, extrair_chave_acesso, validar_url_sefaz
from modules.qr_sefaz.erros import LinkInvalido, NotaNaoEncontrada, SefazIndisponivel
from modules.qr_sefaz.schemas import ItemNota, NotaFiscalExtraida

BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
}

DATE_REGEX = re.compile(r"(\d{2}/\d{2}/\d{4}(?:\s+\d{2}:\d{2}:\d{2})?)")
EMISSAO_REGEX = re.compile(r"Emiss[ãa]o:?\s*(\d{2}/\d{2}/\d{4}(?:\s+\d{2}:\d{2}:\d{2})?)", re.I)
# Mensagens de erro da SEFAZ: "Motivo: ..." ou "902 - Parâmetros informados inválidos."
MOTIVO_SEFAZ_REGEXES = (
    re.compile(r"Motivo:\s*([^.]{3,100})"),
    re.compile(r"\b(\d{3}\s+-\s+[^.]{3,100})"),
)
# Ordem de preferência: "valor a pagar" já desconta descontos; "valor total" é o plano B.
ROTULOS_TOTAL = ("valor a pagar", "valor total")
CNPJ_REGEX = re.compile(r"(\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2})")
FLOAT_REGEX = re.compile(r"[\d.]+,\d+|\d+(?:\.\d+)?")


def _parse_br_float(texto: str, default: float = 0.0) -> float:
    """Converte número em formato brasileiro (ex.: '1.234,56') para float."""
    if not texto:
        return default
    match = FLOAT_REGEX.search(texto.replace("\xa0", " "))
    if not match:
        return default
    num_str = match.group(0)
    if "," in num_str:
        num_str = num_str.replace(".", "").replace(",", ".")
    try:
        return float(num_str)
    except ValueError:
        return default


def _parse_data_emissao(texto_pagina: str) -> datetime:
    """Extrai a data de emissão da NFC-e. Sem data na página, recusa a nota."""
    match = EMISSAO_REGEX.search(texto_pagina) or DATE_REGEX.search(texto_pagina)
    if match:
        raw = match.group(1)
        for fmt in ("%d/%m/%Y %H:%M:%S", "%d/%m/%Y"):
            try:
                return datetime.strptime(raw, fmt)
            except ValueError:
                continue
    raise NotaNaoEncontrada("A página da SEFAZ não informa a data de emissão da nota.")


def _extrair_valor_total(soup: BeautifulSoup) -> float | None:
    """Lê o valor pago no bloco de totais, pelo rótulo (não pela posição)."""
    linhas = soup.select("#totalNota > div")
    for rotulo_alvo in ROTULOS_TOTAL:
        for linha in linhas:
            rotulo = linha.find("label")
            valor = linha.select_one("span.totalNumb")
            if rotulo and valor and rotulo_alvo in rotulo.get_text(" ", strip=True).lower():
                return _parse_br_float(valor.get_text(), default=0.0)
    return None


def _mensagem_erro_sefaz(texto_pagina: str) -> str:
    """Monta a mensagem para uma página da SEFAZ que não trouxe a nota."""
    base = (
        "A SEFAZ não retornou os itens desta nota. "
        "Confira se o QR Code é de uma NFC-e e tente novamente."
    )
    for regex in MOTIVO_SEFAZ_REGEXES:
        motivo = regex.search(texto_pagina)
        if motivo:
            return f"{base} Resposta da SEFAZ: {motivo.group(1).strip()}."
    return base


def _extrair_itens_tabela(soup: BeautifulSoup) -> list[ItemNota]:
    """Extrai os itens da tabela padrão 'tabResult' utilizada pelas SEFAZs."""
    itens: list[ItemNota] = []
    rows = soup.select("table#tabResult tr, table.table tr")
    for row in rows:
        nome_el = row.select_one("span.txtTit, span.txtTit2")
        if not nome_el:
            continue
        descricao = " ".join(nome_el.get_text(strip=True).split())
        if not descricao:
            continue

        cod_el = row.select_one("span.RCod")
        codigo = None
        if cod_el:
            cod_match = re.search(r"(\d+)", cod_el.get_text())
            if cod_match:
                codigo = cod_match.group(1)

        qtd_el = row.select_one("span.Rqtd")
        un_el = row.select_one("span.RUN")
        vunit_el = row.select_one("span.RvlUnit")
        vtot_el = row.select_one("span.valor")

        quantidade = _parse_br_float(qtd_el.get_text() if qtd_el else "", default=1.0)
        if quantidade <= 0:
            quantidade = 1.0

        unidade = "UN"
        if un_el:
            un_txt = un_el.get_text(strip=True).replace("UN:", "").strip()
            if un_txt:
                unidade = un_txt[:10]

        valor_total = _parse_br_float(vtot_el.get_text() if vtot_el else "", default=0.0)
        valor_unitario = _parse_br_float(
            vunit_el.get_text() if vunit_el else "",
            default=round(valor_total / quantidade, 2) if quantidade else 0.0,
        )

        itens.append(
            ItemNota(
                descricao_original=descricao,
                codigo_produto=codigo,
                quantidade=quantidade,
                unidade=unidade,
                valor_unitario=valor_unitario,
                valor_total=valor_total,
            )
        )
    return itens


def parse_nfce_html(
    html: str, url_origem: str, chave_hint: str | None = None
) -> NotaFiscalExtraida:
    """Faz o parsing de um HTML de NFC-e da SEFAZ para NotaFiscalExtraida."""
    if not html or not html.strip():
        raise ValueError("Conteúdo HTML da NFC-e está vazio.")

    soup = BeautifulSoup(html, "html.parser")
    texto_completo = soup.get_text(" ", strip=True)

    itens = _extrair_itens_tabela(soup)
    if not itens:
        raise NotaNaoEncontrada(_mensagem_erro_sefaz(texto_completo))

    chave = chave_hint
    if not chave:
        chave_el = soup.select_one("span.chave")
        fonte_chave = (
            chave_el.get_text(" ", strip=True).replace(" ", "")
            if chave_el
            else texto_completo.replace(" ", "")
        )
        try:
            chave = extrair_chave_acesso(fonte_chave)
        except LinkInvalido:
            try:
                chave = extrair_chave_acesso(url_origem)
            except LinkInvalido as exc:
                raise NotaNaoEncontrada("A página não informa a chave de acesso da nota.") from exc

    estab_el = soup.select_one("div.txtTopo, #u20, .txtCenter .txtTopo")
    estabelecimento = (
        " ".join(estab_el.get_text(strip=True).split())
        if estab_el
        else "Estabelecimento não identificado"
    )

    cnpj_match = CNPJ_REGEX.search(texto_completo)
    cnpj = cnpj_match.group(1) if cnpj_match else None

    valor_total = _extrair_valor_total(soup)
    if not valor_total:
        # Sem bloco de totais: usa a soma dos itens (calculada, não inventada).
        valor_total = round(sum(item.valor_total for item in itens), 2)

    return NotaFiscalExtraida(
        chave_acesso=chave,
        url_origem=url_origem,
        estabelecimento=estabelecimento,
        cnpj=cnpj,
        data_emissao=_parse_data_emissao(texto_completo),
        valor_total=valor_total,
        itens=itens,
    )


async def _validar_salto(request: httpx.Request) -> None:
    """Confere cada requisição, inclusive as de redirecionamento, contra os domínios aceitos."""
    host = (request.url.host or "").lower()
    if request.url.scheme not in ("http", "https") or not host.endswith(DOMINIO_OFICIAL):
        raise LinkInvalido(
            f"A SEFAZ redirecionou para '{host}', que não é um site oficial da SEFAZ (.gov.br)."
        )


async def buscar_e_extrair_nfce(url: str, timeout: float = 15.0) -> NotaFiscalExtraida:
    """Consulta a URL da SEFAZ e retorna os dados estruturados da NFC-e."""
    url_valida = validar_url_sefaz(url)
    chave = extrair_chave_acesso(url_valida)

    try:
        async with httpx.AsyncClient(
            headers=BROWSER_HEADERS,
            follow_redirects=True,
            timeout=timeout,
            event_hooks={"request": [_validar_salto]},
        ) as client:
            response = await client.get(url_valida)
    except httpx.TimeoutException as exc:
        raise SefazIndisponivel(
            "A SEFAZ demorou demais para responder. Tente de novo em alguns minutos."
        ) from exc
    except httpx.HTTPError as exc:
        raise SefazIndisponivel(
            "Não foi possível conectar à SEFAZ. Verifique a internet e tente de novo."
        ) from exc

    if response.status_code in (401, 403, 429):
        raise SefazIndisponivel(
            "A SEFAZ recusou a consulta (acesso bloqueado ou muitas tentativas). "
            "Tente de novo mais tarde."
        )
    if response.status_code >= 400:
        raise SefazIndisponivel(
            f"A SEFAZ está com problemas (código {response.status_code}). Tente de novo mais tarde."
        )
    return parse_nfce_html(response.text, url_origem=url_valida, chave_hint=chave)
