"""Testes do módulo qr_sefaz (REQ-01 e REQ-02). Nenhum teste usa internet."""

import asyncio
import re
from datetime import datetime

import cv2
import httpx
import numpy as np
import pytest

from modules.qr_sefaz import (
    LinkInvalido,
    NotaNaoEncontrada,
    NotaSemValorFiscal,
    QrCodeIlegivel,
    SefazIndisponivel,
    buscar_e_extrair_nfce,
    decodificar_qr_bytes,
    extrair_chave_acesso,
    parse_nfce_html,
    validar_url_sefaz,
)
from modules.qr_sefaz.scraper import html_da_resposta_go, situacao_sem_valor_fiscal
from tests.conftest import PASTA_FIXTURES, URL_NOTA_6_ITENS, ler_fixture

URL_RS = "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx"

# Nota real da SEFAZ-GO (fixture com licença MIT, dados fictícios; pesquisa 003).
CHAVE_GO = "52260112345678000195651100000400899000857068"
URL_GO = (
    f"https://nfeweb.sefaz.go.gov.br/nfeweb/sites/nfce/danfeNFCe?p={CHAVE_GO}|2|1|09|210.63|"
    "0123456789abcdef0123456789abcdef|1|0123456789abcdef0123456789abcdef01234567"
)
# Link no formato do QR Code da SEFAZ-MG, com chave fictícia (UF 31), para o leiaute desconhecido.
URL_MG = (
    "https://portalsped.fazenda.mg.gov.br/portalnfce/sistema/qrcode.xhtml?"
    "p=31261212345678000199650010000012341000012345|2|1|1|"
    "0000000000000000000000000000000000000000"
)

# Valores conferidos com as notas impressas (fixtures anonimizadas de notas reais).
NOTAS_REAIS = [
    pytest.param(
        "nfce_rs_6_itens.html",
        6,
        51.10,
        datetime(2026, 11, 24, 17, 17, 23),
        "43261188587357008909650520000000011000000014",
        id="nota-6-itens",
    ),
    pytest.param(
        "nfce_rs_15_itens.html",
        15,
        385.80,
        datetime(2026, 12, 3, 18, 33, 59),
        "43261288587357008909650510000000021000000027",
        id="nota-15-itens",
    ),
]


# --- Chave e link ---------------------------------------------------------


def test_extrair_chave_acesso_da_url():
    url = f"{URL_RS}?p=43261212345678000199650010000012341000012345|2|1|1|ABC"
    assert extrair_chave_acesso(url) == "43261212345678000199650010000012341000012345"


def test_validar_url_sefaz_aceita_link_oficial():
    assert validar_url_sefaz(URL_NOTA_6_ITENS) == URL_NOTA_6_ITENS


def test_validar_url_sefaz_rejeita_texto_que_nao_e_link():
    with pytest.raises(LinkInvalido, match="não contém um link"):
        validar_url_sefaz("nao_e_uma_url")


def test_validar_url_sefaz_rejeita_site_que_nao_e_da_sefaz():
    url = "https://site-qualquer.com/NFCE?p=43261188587357008909650520000000011000000014|2|1|1|x"
    with pytest.raises(LinkInvalido, match="não é um site oficial"):
        validar_url_sefaz(url)


def test_validar_url_sefaz_rejeita_dominio_que_imita_gov_br():
    url = "https://sefaz.rs.gov.br.golpe.com/?p=43261188587357008909650520000000011000000014"
    with pytest.raises(LinkInvalido, match="não é um site oficial"):
        validar_url_sefaz(url)


def test_validar_url_sefaz_explica_que_so_a_chave_nao_basta():
    with pytest.raises(LinkInvalido, match="exige o link completo"):
        validar_url_sefaz("4326 1188 5873 5700 8909 6505 2000 0000 0110 0000 0014")


def test_validar_url_sefaz_rejeita_link_sem_chave():
    with pytest.raises(LinkInvalido, match="chave de acesso"):
        validar_url_sefaz("https://www.sefaz.rs.gov.br/NFCE/")


# --- Imagem do QR Code ----------------------------------------------------


def _imagem_qr_png(texto: str) -> bytes:
    """Gera um PNG de QR Code como o de uma nota (borda branca, ampliado)."""
    qr = cv2.QRCodeEncoder.create().encode(texto)
    qr = cv2.resize(qr, None, fx=8, fy=8, interpolation=cv2.INTER_NEAREST)
    qr = cv2.copyMakeBorder(qr, 40, 40, 40, 40, cv2.BORDER_CONSTANT, value=255)
    ok, png = cv2.imencode(".png", qr)
    assert ok
    return png.tobytes()


def test_decodificar_qr_de_imagem_real():
    assert decodificar_qr_bytes(_imagem_qr_png(URL_NOTA_6_ITENS)) == URL_NOTA_6_ITENS


def test_decodificar_qr_bytes_vazio_levanta_erro():
    with pytest.raises(QrCodeIlegivel):
        decodificar_qr_bytes(b"")


def test_decodificar_arquivo_que_nao_e_imagem():
    with pytest.raises(QrCodeIlegivel, match="Não foi possível abrir a imagem"):
        decodificar_qr_bytes(b"isto nao e uma imagem")


def test_decodificar_imagem_sem_qr_code():
    branco = np.full((200, 200), 255, dtype=np.uint8)
    _, png = cv2.imencode(".png", branco)
    with pytest.raises(QrCodeIlegivel, match="QR Code legível"):
        decodificar_qr_bytes(png.tobytes())


# --- Leitura da página da SEFAZ -------------------------------------------


@pytest.mark.parametrize("arquivo, qtd_itens, total, emissao, chave", NOTAS_REAIS)
def test_parse_notas_reais(arquivo, qtd_itens, total, emissao, chave):
    nota = parse_nfce_html(ler_fixture(arquivo), url_origem=URL_RS)

    assert nota.estabelecimento == "COOPERATIVA SANTA CLARA LTDa"
    assert nota.cnpj == "88.587.357/0089-09"
    assert nota.chave_acesso == chave
    assert nota.data_emissao == emissao
    assert len(nota.itens) == qtd_itens
    assert nota.valor_total == total
    assert round(sum(i.valor_total for i in nota.itens), 2) == total


def test_parse_nota_real_le_item_pesado():
    nota = parse_nfce_html(ler_fixture("nfce_rs_6_itens.html"), url_origem=URL_RS)
    laranja = nota.itens[1]
    assert laranja.descricao_original == "Laranja Valencia Kg"
    assert laranja.codigo_produto == "677767"
    assert laranja.quantidade == 1.342
    assert laranja.unidade == "Kg"
    assert laranja.valor_unitario == 5.14
    assert laranja.valor_total == 6.90


def test_fixtures_nao_tem_dados_pessoais():
    for arquivo in [*PASTA_FIXTURES.glob("*.html"), *PASTA_FIXTURES.glob("*.xml")]:
        assert not re.search(r"\d{3}\.\d{3}\.\d{3}-\d{2}", arquivo.read_text(encoding="utf-8")), (
            arquivo
        )


def test_parse_nfce_html_fixture_sintetica():
    nota = parse_nfce_html(ler_fixture("nfce_exemplo.html"), url_origem=URL_RS)
    assert nota.estabelecimento == "SUPERMERCADO MODELO LTDA"
    assert nota.chave_acesso == "43261212345678000199650010000012341000012345"
    assert nota.valor_total == 61.90
    assert len(nota.itens) == 4
    assert nota.itens[1].descricao_original == "BANANA PRATA KG"
    assert nota.itens[1].quantidade == 1.5
    assert nota.itens[1].unidade == "KG"


def test_pagina_de_erro_da_sefaz_vira_erro_claro():
    with pytest.raises(NotaNaoEncontrada, match="902 - Parâmetros informados inválidos"):
        parse_nfce_html(ler_fixture("nfce_erro_sefaz.html"), url_origem=URL_NOTA_6_ITENS)


def test_parse_nota_real_de_goias():
    nota = parse_nfce_html(
        html_da_resposta_go(ler_fixture("nfce_go_render.xml")), url_origem=URL_GO
    )
    assert nota.estabelecimento == "SUPERMERCADO EXEMPLO LTDA"
    assert nota.cnpj == "12.345.678/0001-95"
    assert nota.chave_acesso == CHAVE_GO
    assert nota.data_emissao == datetime(2026, 1, 15, 10, 20, 30)
    assert len(nota.itens) == 29
    assert nota.valor_total == 210.63
    assert round(sum(i.valor_total for i in nota.itens), 2) == 210.63
    tomate = next(i for i in nota.itens if i.descricao_original == "TOMATE KG")
    assert (tomate.quantidade, tomate.unidade, tomate.valor_unitario) == (0.57, "KG", 9.99)
    assert tomate.valor_total == 5.69


def test_casca_da_sefaz_go_sozinha_nao_vira_nota():
    with pytest.raises(NotaNaoEncontrada, match=r"formato que o app ainda não lê"):
        parse_nfce_html(ler_fixture("nfce_go_qr.html"), url_origem=URL_GO)


def test_resposta_de_erro_da_sefaz_go_vira_erro_claro():
    xml = "<Map><MESSAGE>Nota nao encontrada</MESSAGE><STATUS>ERROR</STATUS><PARAMS/></Map>"
    with pytest.raises(NotaNaoEncontrada, match="Resposta da SEFAZ: Nota nao encontrada"):
        html_da_resposta_go(xml)


def test_leiaute_desconhecido_diz_que_o_formato_nao_e_lido():
    html = "<html><body><h1>Consulta NFC-e</h1><table><tr><td>ARROZ 5KG</td>"
    html += "<td>28,90</td></tr></table></body></html>"
    with pytest.raises(NotaNaoEncontrada) as erro:
        parse_nfce_html(html, url_origem=URL_MG)
    assert erro.value.mensagem == (
        "Não consegui ler os itens desta nota. O site da SEFAZ do seu estado (MG) "
        "pode ter um formato que o app ainda não lê."
    )


def test_nota_sem_data_de_emissao_nao_inventa_data():
    html = re.sub(r"\d{2}/\d{2}/\d{4}", "", ler_fixture("nfce_rs_6_itens.html"))
    with pytest.raises(NotaNaoEncontrada, match="data de emissão"):
        parse_nfce_html(html, url_origem=URL_RS)


def test_item_de_valor_zero_brinde_e_aceito():
    html = re.sub(
        r'(<span class="valor">)[^<]*', r"\g<1>0,00", ler_fixture("nfce_rs_6_itens.html"), count=1
    )
    nota = parse_nfce_html(html, url_origem=URL_RS)
    assert nota.itens[0].valor_total == 0.0
    assert len(nota.itens) == 6


@pytest.mark.parametrize(
    "trocar, falta",
    [
        (lambda h: re.sub(r'(<span class="valor">)[^<]*', r"\1", h, count=1), "valor"),
        (
            lambda h: re.sub(
                r'(<span class="Rqtd">)(<strong>[^<]*</strong>)?[^<]*', r"\1\2 0", h, count=1
            ),
            "quantidade",
        ),
    ],
    ids=["sem-valor", "quantidade-zero"],
)
def test_item_sem_valor_ou_quantidade_nao_e_inventado(trocar, falta):
    html = trocar(ler_fixture("nfce_rs_6_itens.html"))
    with pytest.raises(NotaNaoEncontrada, match=f"sem {falta} válido") as erro:
        parse_nfce_html(html, url_origem=URL_RS)
    assert "não foi salva" in erro.value.mensagem


# --- Nota cancelada ou denegada (marcadores do manual da ENCAT; pesquisa 003) ---


def test_nota_cancelada_vira_erro_claro():
    with pytest.raises(NotaSemValorFiscal) as erro:
        parse_nfce_html(ler_fixture("nfce_rs_6_itens_cancelada.html"), url_origem=URL_RS)
    assert erro.value.mensagem.startswith("Nota cancelada na SEFAZ")
    assert "não foi salva" in erro.value.mensagem


def test_nota_denegada_vira_erro_claro():
    aviso = (
        "<p>Documento inválido - Sem valor fiscal - NFC-e DENEGADA - "
        "Emitente não autorizado pelo fisco.</p>"
    )
    html = ler_fixture("nfce_rs_6_itens.html").replace(
        '<div data-role="header"', aviso + '<div data-role="header"', 1
    )
    with pytest.raises(NotaSemValorFiscal, match="^Nota denegada na SEFAZ"):
        parse_nfce_html(html, url_origem=URL_RS)


@pytest.mark.parametrize(
    "texto, situacao",
    [
        ("240 NFC-e CANCELADA - Documento cancelado pelo emitente.", "cancelada"),
        ("229 Nota Fiscal do Consumidor CANCELADA.", "cancelada"),
        ("A NFC-e está CANCELADA", "cancelada"),
        ("Documento fiscal eletrônico cancelado em 23/06/2015 13:16:17.", "cancelada"),
        ("241 NFC-e DENEGADA – Emitente não autorizado pelo fisco.", "denegada"),
        ("DOCUMENTO INVÁLIDO – SEM VALOR FISCAL", "sem valor"),
        # Textos que podem aparecer em nota válida não bastam.
        ("EMITIDA EM AMBIENTE DE HOMOLOGAÇÃO – SEM VALOR FISCAL", None),
        ("Troca de mercadoria; pedido cancelado 123", None),
        ("SABÃO EM PÓ DENEGADA", None),
    ],
)
def test_marcadores_de_nota_sem_valor_fiscal(texto, situacao):
    assert situacao_sem_valor_fiscal(texto) == situacao


@pytest.mark.parametrize(
    "arquivo",
    ["nfce_rs_6_itens.html", "nfce_rs_15_itens.html", "nfce_exemplo.html", "nfce_go_render.xml"],
)
def test_notas_validas_nao_tem_marcador_de_nota_cancelada(arquivo):
    html = ler_fixture(arquivo)
    if arquivo.endswith(".xml"):
        html = html_da_resposta_go(html)
    assert situacao_sem_valor_fiscal(html) is None


# --- Consulta à SEFAZ (rede simulada) -------------------------------------


def test_buscar_nota_na_sefaz(sefaz_simulada):
    chamadas = sefaz_simulada(
        lambda req: httpx.Response(200, text=ler_fixture("nfce_rs_6_itens.html"))
    )
    nota = asyncio.run(buscar_e_extrair_nfce(URL_NOTA_6_ITENS))
    assert len(chamadas) == 1 and "43261188587357008909650520000000011000000014" in chamadas[0]
    assert nota.valor_total == 51.10
    assert len(nota.itens) == 6


def test_buscar_codifica_a_barra_vertical_so_em_sp(sefaz_simulada):
    chamadas = sefaz_simulada(
        lambda req: httpx.Response(200, text=ler_fixture("nfce_rs_6_itens.html"))
    )
    # RS: o link vai exatamente como veio no QR Code.
    asyncio.run(buscar_e_extrair_nfce(URL_NOTA_6_ITENS))
    assert chamadas[0] == URL_NOTA_6_ITENS
    # SP (UF 35 na chave, host da SEFAZ-SP): o "|" vai como %7C; o link guardado é o original.
    url_sp = (
        "https://www.nfce.fazenda.sp.gov.br/qrcode?"
        "p=35261212345678000199650010000012341000012345|2|1|1|"
        "0000000000000000000000000000000000000000"
    )
    nota = asyncio.run(buscar_e_extrair_nfce(url_sp))
    assert "|" not in chamadas[1] and "%7C2%7C1%7C1%7C" in chamadas[1]
    assert nota.url_origem == url_sp


def test_buscar_nota_de_goias_segue_a_casca_com_a_mesma_sessao(sefaz_simulada):
    def handler(req):
        if req.url.path == "/nfeweb/sites/nfce/danfeNFCe":
            return httpx.Response(
                200,
                text=ler_fixture("nfce_go_qr.html"),
                headers={"set-cookie": "JSESSIONID=abc; Path=/nfeweb"},
            )
        if req.url.path == "/nfeweb/sites/nfce/render/html/danfeNFCe":
            if req.headers.get("cookie") != "JSESSIONID=abc":
                return httpx.Response(200, text="<html>Sessão expirada</html>")
            return httpx.Response(200, text=ler_fixture("nfce_go_render.xml"))
        return httpx.Response(404)

    chamadas = sefaz_simulada(handler)
    nota = asyncio.run(buscar_e_extrair_nfce(URL_GO))
    assert len(chamadas) == 2
    assert chamadas[1].endswith(f"/nfeweb/sites/nfce/render/html/danfeNFCe?chNFe={CHAVE_GO}")
    assert len(nota.itens) == 29 and nota.valor_total == 210.63
    assert nota.url_origem == URL_GO


def test_buscar_sefaz_fora_do_ar(sefaz_simulada):
    def tempo_esgotado(req):
        raise httpx.ConnectTimeout("tempo esgotado", request=req)

    sefaz_simulada(tempo_esgotado)
    with pytest.raises(SefazIndisponivel, match="demorou demais"):
        asyncio.run(buscar_e_extrair_nfce(URL_NOTA_6_ITENS))


def test_buscar_sefaz_bloqueando(sefaz_simulada):
    sefaz_simulada(lambda req: httpx.Response(403, text="Forbidden"))
    with pytest.raises(SefazIndisponivel, match="recusou a consulta"):
        asyncio.run(buscar_e_extrair_nfce(URL_NOTA_6_ITENS))


def test_buscar_sefaz_com_erro_interno(sefaz_simulada):
    sefaz_simulada(lambda req: httpx.Response(500, text="erro"))
    with pytest.raises(SefazIndisponivel, match="código 500"):
        asyncio.run(buscar_e_extrair_nfce(URL_NOTA_6_ITENS))


def test_buscar_nota_inexistente(sefaz_simulada):
    sefaz_simulada(lambda req: httpx.Response(200, text=ler_fixture("nfce_erro_sefaz.html")))
    with pytest.raises(NotaNaoEncontrada):
        asyncio.run(buscar_e_extrair_nfce(URL_NOTA_6_ITENS))


def test_buscar_nota_cancelada(sefaz_simulada):
    sefaz_simulada(
        lambda req: httpx.Response(200, text=ler_fixture("nfce_rs_6_itens_cancelada.html"))
    )
    with pytest.raises(NotaSemValorFiscal, match="Nota cancelada na SEFAZ"):
        asyncio.run(buscar_e_extrair_nfce(URL_NOTA_6_ITENS))


def test_buscar_nao_segue_redirecionamento_para_fora_da_sefaz(sefaz_simulada):
    def handler(req):
        if req.url.host.endswith(".gov.br"):
            return httpx.Response(302, headers={"Location": "https://site-falso.com/nota"})
        return httpx.Response(200, text=ler_fixture("nfce_rs_6_itens.html"))

    sefaz_simulada(handler)
    with pytest.raises(LinkInvalido, match="site-falso.com"):
        asyncio.run(buscar_e_extrair_nfce(URL_NOTA_6_ITENS))


def test_buscar_valida_salto_intermediario_mesmo_voltando_para_a_sefaz(sefaz_simulada):
    def handler(req):
        if req.url.host == "www.sefaz.rs.gov.br":
            return httpx.Response(302, headers={"Location": "https://rastreador.exemplo.com/x"})
        if req.url.host == "rastreador.exemplo.com":
            return httpx.Response(302, headers={"Location": URL_NOTA_6_ITENS})
        return httpx.Response(200, text=ler_fixture("nfce_rs_6_itens.html"))

    chamadas = sefaz_simulada(handler)
    with pytest.raises(LinkInvalido, match="rastreador.exemplo.com"):
        asyncio.run(buscar_e_extrair_nfce(URL_NOTA_6_ITENS))
    assert len(chamadas) == 1  # o salto proibido nem chega a ser enviado


def test_buscar_segue_redirecionamento_entre_portais_oficiais(sefaz_simulada):
    def handler(req):
        if req.url.host == "www.sefaz.rs.gov.br":
            return httpx.Response(
                302, headers={"Location": "https://nfce.sefaz.rs.gov.br/consulta"}
            )
        return httpx.Response(200, text=ler_fixture("nfce_rs_6_itens.html"))

    sefaz_simulada(handler)
    nota = asyncio.run(buscar_e_extrair_nfce(URL_NOTA_6_ITENS))
    assert len(nota.itens) == 6
