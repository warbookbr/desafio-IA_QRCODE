"""Extrator e parser resiliente de HTML de NFC-e da SEFAZ."""

import re
import unicodedata
from datetime import datetime
from urllib.parse import urljoin, urlparse

import httpx
from bs4 import BeautifulSoup

from modules.qr_sefaz.decoder import (
    DOMINIO_OFICIAL,
    MENSAGEM_LINK_MALFORMADO,
    extrair_chave_acesso,
    validar_url_sefaz,
)
from modules.qr_sefaz.erros import (
    LinkInvalido,
    NotaNaoEncontrada,
    NotaSemValorFiscal,
    SefazIndisponivel,
)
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
# SEFAZ-GO: a página do QR Code é só uma casca; a nota vem desta rota, num XML <Map> com o
# HTML do DANFE escapado (o mesmo leiaute nacional das outras SEFAZ). Pesquisa 003.
ROTA_NOTA_GO_REGEX = re.compile(r"/nfeweb/sites/nfce/render/html/danfeNFCe\?chNFe=\d{44}")
# Nota cancelada ou denegada: a consulta pública mostra a nota com um aviso de documento
# inválido. Só frases do Manual de Padrões Técnicos do DANFE NFC-e e QR Code 5.1 (ENCAT):
# tabela 6 (códigos 229, 240 e 241) e figuras 13 e 14. Comparadas sem acento, em minúsculas
# e com o travessão trocado por hífen. Nada genérico, como "cancelada" ou "sem valor fiscal"
# sozinhos (a nota de homologação traz "sem valor fiscal"), para não recusar nota válida.
# Não verificado ao vivo: falta uma página real de nota cancelada (pesquisa 003).
MARCADORES_CANCELADA = (
    "nfc-e cancelada - documento cancelado pelo emitente",  # tabela 6, código 240
    "nota fiscal do consumidor cancelada",  # tabela 6, código 229
    "a nfc-e esta cancelada",  # tabela 6, código 229 (texto para o consumidor)
    "documento fiscal eletronico cancelado em",  # figura 13
    "nota cancelada pelo emitente",  # figura 13
)
MARCADORES_DENEGADA = (
    "nfc-e denegada - emitente nao autorizado pelo fisco",  # tabela 6 (241) e figura 14
    "emitente nao autorizado pelo fisco",  # figura 14
)
MARCADORES_SEM_VALOR = ("documento invalido - sem valor fiscal",)  # tabela 6 e figura 14
# Código IBGE da UF (dois primeiros dígitos da chave de acesso), para a mensagem de erro.
UF_POR_CODIGO = {
    "11": "RO", "12": "AC", "13": "AM", "14": "RR", "15": "PA", "16": "AP", "17": "TO",
    "21": "MA", "22": "PI", "23": "CE", "24": "RN", "25": "PB", "26": "PE", "27": "AL",
    "28": "SE", "29": "BA", "31": "MG", "32": "ES", "33": "RJ", "35": "SP", "41": "PR",
    "42": "SC", "43": "RS", "50": "MS", "51": "MT", "52": "GO", "53": "DF",
}  # fmt: skip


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


def uf_da_chave(chave: str) -> str | None:
    """Sigla da UF pelos dois primeiros dígitos da chave de acesso."""
    return UF_POR_CODIGO.get(chave[:2])


def _uf_da_nota(chave: str | None, url_origem: str) -> str | None:
    """Sigla da UF pela chave de acesso (ou pelo link), se der para saber."""
    if not chave:
        try:
            chave = extrair_chave_acesso(url_origem)
        except LinkInvalido:
            return None
    return uf_da_chave(chave)


def _mensagem_erro_sefaz(texto_pagina: str, uf: str | None = None) -> str:
    """Monta a mensagem para uma página da SEFAZ que não trouxe a nota.

    Com um código e motivo da SEFAZ, é uma resposta de erro (nota inexistente, QR Code
    inválido...). Sem eles, a página veio num formato que o leitor não conhece.
    """
    for regex in MOTIVO_SEFAZ_REGEXES:
        motivo = regex.search(texto_pagina)
        if motivo:
            return (
                "A SEFAZ não retornou os itens desta nota. "
                "Confira se o QR Code é de uma NFC-e e tente novamente. "
                f"Resposta da SEFAZ: {motivo.group(1).strip()}."
            )
    estado = f"do seu estado ({uf})" if uf else "do seu estado"
    return (
        "Não consegui ler os itens desta nota. "
        f"O site da SEFAZ {estado} pode ter um formato que o app ainda não lê."
    )


def _texto_comparavel(texto: str) -> str:
    """Minúsculas, sem acento, com travessões como hífen e espaços simples."""
    sem_acento = unicodedata.normalize("NFKD", texto)
    sem_acento = "".join(c for c in sem_acento if not unicodedata.combining(c))
    sem_acento = re.sub(r"[\u2010-\u2015\u2212]", "-", sem_acento.lower())
    return " ".join(sem_acento.split())


def situacao_sem_valor_fiscal(texto_pagina: str) -> str | None:
    """'cancelada', 'denegada' ou 'sem valor' quando a página traz o aviso da SEFAZ; senão None."""
    texto = _texto_comparavel(texto_pagina)
    if any(marcador in texto for marcador in MARCADORES_CANCELADA):
        return "cancelada"
    if any(marcador in texto for marcador in MARCADORES_DENEGADA):
        return "denegada"
    if any(marcador in texto for marcador in MARCADORES_SEM_VALOR):
        return "sem valor"
    return None


def _recusar_nota_sem_valor_fiscal(texto_pagina: str) -> None:
    situacao = situacao_sem_valor_fiscal(texto_pagina)
    if situacao is None:
        return
    inicio = {
        "cancelada": "Nota cancelada na SEFAZ",
        "denegada": "Nota denegada na SEFAZ",
    }.get(situacao, "Nota cancelada ou denegada na SEFAZ")
    raise NotaSemValorFiscal(
        f"{inicio}: a consulta mostra que ela é um documento inválido, sem valor fiscal. "
        "Ela não foi salva e não entra nos gastos."
    )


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

        # Não inventar dados: sem quantidade positiva ou sem valor, a nota é recusada.
        quantidade = _parse_br_float(qtd_el.get_text() if qtd_el else "", default=-1.0)
        valor_total = _parse_br_float(vtot_el.get_text() if vtot_el else "", default=-1.0)
        if quantidade <= 0 or valor_total < 0:
            falta = "quantidade" if quantidade <= 0 else "valor"
            raise NotaNaoEncontrada(
                f"A página da SEFAZ traz o item '{descricao}' sem {falta} válido. "
                "A nota não foi salva para não inventar dados; tente ler de novo mais tarde."
            )

        unidade = "UN"
        if un_el:
            un_txt = un_el.get_text(strip=True).replace("UN:", "").strip()
            if un_txt:
                unidade = un_txt[:10]

        # Sem o valor unitário, ele é calculado (total / quantidade), não inventado.
        valor_unitario = _parse_br_float(
            vunit_el.get_text() if vunit_el else "",
            default=round(valor_total / quantidade, 2),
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
    # Antes dos itens: a nota cancelada ou denegada aparece completa, com o aviso.
    _recusar_nota_sem_valor_fiscal(texto_completo)

    itens = _extrair_itens_tabela(soup)
    if not itens:
        uf = _uf_da_nota(chave_hint, url_origem)
        raise NotaNaoEncontrada(_mensagem_erro_sefaz(texto_completo, uf))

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


def _conferir_status(response: httpx.Response) -> None:
    if response.status_code in (401, 403, 429):
        raise SefazIndisponivel(
            "A SEFAZ recusou a consulta (acesso bloqueado ou muitas tentativas). "
            "Tente de novo mais tarde."
        )
    if response.status_code >= 400:
        raise SefazIndisponivel(
            f"A SEFAZ está com problemas (código {response.status_code}). Tente de novo mais tarde."
        )


def _rota_da_nota_na_casca(html: str, url_pagina: str) -> str | None:
    """Endereço da nota quando a página é só uma casca (SEFAZ-GO); None nos demais casos."""
    if "tabResult" in html:
        return None
    rota = ROTA_NOTA_GO_REGEX.search(html)
    return urljoin(url_pagina, rota.group(0)) if rota else None


def html_da_resposta_go(conteudo: str) -> str:
    """Tira o HTML do DANFE do XML `<Map>` da SEFAZ-GO.

    Formato: `<Map><MESSAGE/><STATUS>SUCCESS</STATUS><PARAMS><DANFE_NFCE_HTML>` com o HTML
    escapado. Com STATUS de erro, a mensagem da SEFAZ vai para o usuário.
    """
    if "<map" not in conteudo[:2000].lower():
        return conteudo
    xml = BeautifulSoup(conteudo, "html.parser")
    status = xml.find("status")
    bloco = xml.find("danfe_nfce_html")
    if status and status.get_text(strip=True).upper() == "SUCCESS" and bloco:
        return bloco.get_text()
    mensagem = xml.find("message")
    detalhe = mensagem.get_text(" ", strip=True) if mensagem else ""
    raise NotaNaoEncontrada(
        "A SEFAZ não retornou os itens desta nota. "
        "Confira se o QR Code é de uma NFC-e e tente novamente."
        + (f" Resposta da SEFAZ: {detalhe}." if detalhe else "")
    )


# Teto da resposta da SEFAZ: uma página de NFC-e tem dezenas de kB; passou disso, não é nota.
LIMITE_BYTES_RESPOSTA_SEFAZ = 5 * 1024 * 1024


async def _baixar_pagina(client: httpx.AsyncClient, url: str) -> tuple[str, str]:
    """GET com teto de bytes. Devolve o texto e o endereço final (depois dos redirecionamentos)."""
    async with client.stream("GET", url) as response:
        _conferir_status(response)
        partes: list[bytes] = []
        total = 0
        async for parte in response.aiter_bytes():
            total += len(parte)
            if total > LIMITE_BYTES_RESPOSTA_SEFAZ:
                raise SefazIndisponivel(
                    "A resposta da SEFAZ veio grande demais para ser uma nota fiscal. "
                    "Confira o link do QR Code e tente de novo."
                )
            partes.append(parte)
        texto = b"".join(partes).decode(response.encoding or "utf-8", errors="replace")
        return texto, str(response.url)


def _host_de_sp(url: str) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return host == "fazenda.sp.gov.br" or host.endswith(".fazenda.sp.gov.br")


async def buscar_e_extrair_nfce(url: str, timeout: float = 15.0) -> NotaFiscalExtraida:
    """Consulta a URL da SEFAZ e retorna os dados estruturados da NFC-e."""
    url_valida = validar_url_sefaz(url)
    chave = extrair_chave_acesso(url_valida)
    # Só para SP: o firewall da SEFAZ-SP recusa o "|" cru no parâmetro p (pesquisa 003).
    # Nos demais estados o link vai exatamente como veio no QR Code.
    url_requisicao = url_valida
    if _uf_da_nota(chave, url_valida) == "SP" or _host_de_sp(url_valida):
        url_requisicao = url_valida.replace("|", "%7C")

    try:
        async with httpx.AsyncClient(
            headers=BROWSER_HEADERS,
            follow_redirects=True,
            timeout=timeout,
            event_hooks={"request": [_validar_salto]},
        ) as client:
            html, url_final = await _baixar_pagina(client, url_requisicao)
            rota_nota = _rota_da_nota_na_casca(html, url_final)
            if rota_nota:
                # Mesmo cliente: a SEFAZ-GO exige o cookie de sessão da primeira página.
                conteudo, _ = await _baixar_pagina(client, rota_nota)
                html = html_da_resposta_go(conteudo)
    except httpx.InvalidURL as exc:
        raise LinkInvalido(MENSAGEM_LINK_MALFORMADO) from exc
    except httpx.TimeoutException as exc:
        raise SefazIndisponivel(
            "A SEFAZ demorou demais para responder. Tente de novo em alguns minutos."
        ) from exc
    except httpx.HTTPError as exc:
        raise SefazIndisponivel(
            "Não foi possível conectar à SEFAZ. Verifique a internet e tente de novo."
        ) from exc

    return parse_nfce_html(html, url_origem=url_valida, chave_hint=chave)
