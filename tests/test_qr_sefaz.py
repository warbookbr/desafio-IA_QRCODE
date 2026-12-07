"""Testes do módulo qr_sefaz (REQ-01 e REQ-02)."""

from pathlib import Path
import pytest

from modules.qr_sefaz import (
    decodificar_qr_bytes,
    extrair_chave_acesso,
    parse_nfce_html,
    validar_url_sefaz,
)

FIXTURE_HTML = Path(__file__).parent / "fixtures" / "nfce_exemplo.html"


def test_extrair_chave_acesso_da_url():
    url = "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx?p=43261212345678000199650010000012341000012345|2|1|1|ABC"
    chave = extrair_chave_acesso(url)
    assert len(chave) == 44
    assert chave == "43261212345678000199650010000012341000012345"


def test_validar_url_sefaz_rejeita_texto_invalido():
    with pytest.raises(ValueError):
        validar_url_sefaz("nao_e_uma_url")


def test_decodificar_qr_bytes_vazio_levanta_erro():
    with pytest.raises(ValueError):
        decodificar_qr_bytes(b"")


def test_parse_nfce_html_fixture():
    html = FIXTURE_HTML.read_text(encoding="utf-8")
    nota = parse_nfce_html(html, url_origem="https://www.sefaz.rs.gov.br/NFCE/")
    assert nota.estabelecimento == "SUPERMERCADO MODELO LTDA"
    assert nota.chave_acesso == "43261212345678000199650010000012341000012345"
    assert nota.valor_total == 61.90
    assert len(nota.itens) == 4
    assert nota.itens[1].descricao_original == "BANANA PRATA KG"
    assert nota.itens[1].quantidade == 1.5
    assert nota.itens[1].unidade == "KG"
