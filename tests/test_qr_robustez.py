"""Robustez da leitura do QR Code com imagens sintéticas degradadas (REQ-01).

As imagens são geradas no próprio teste (scripts/dev/qr_sintetico.py), sem fotos reais.
"""

import numpy as np
import pytest

from modules.qr_sefaz import QrCodeIlegivel, decoder, decodificar_qr_bytes
from scripts.dev import comparar_detectores_qr
from scripts.dev.qr_sintetico import TEXTO_PADRAO, gerar_casos, para_png

CASOS = {caso.nome: caso for caso in gerar_casos()}

# Medido em 2026-12-08 (docs/ARCHITECTURE.md): nenhum dos detectores lê estes dois casos.
NAO_LIDOS = {"borrao_forte", "movimento_forte"}

# Casos que o QRCodeDetector sozinho (segunda tentativa) também lê.
LIDOS_SEM_WECHAT = ["original", "borrao_leve", "rotacao_forte", "baixo_contraste_forte"]


def test_casos_sinteticos_sao_deterministicos():
    outra_geracao = {caso.nome: caso for caso in gerar_casos()}
    assert len(CASOS) == 25
    for nome, caso in CASOS.items():
        assert np.array_equal(caso.imagem, outra_geracao[nome].imagem), nome


def test_qr_limpo_e_lido():
    assert decodificar_qr_bytes(para_png(CASOS["original"].imagem)) == TEXTO_PADRAO


def test_wechat_com_modelos_esta_disponivel():
    assert decoder._criar_wechat() is not None
    for nome in decoder.MODELOS_WECHAT:
        assert (decoder.PASTA_MODELOS_WECHAT / nome).is_file(), nome


@pytest.mark.parametrize("nome", sorted(set(CASOS) - NAO_LIDOS))
def test_le_imagens_degradadas(nome):
    assert decodificar_qr_bytes(para_png(CASOS[nome].imagem)) == TEXTO_PADRAO


@pytest.mark.parametrize("nome", sorted(NAO_LIDOS))
def test_imagem_degradada_demais_da_erro_claro(nome):
    with pytest.raises(QrCodeIlegivel, match="cole o link"):
        decodificar_qr_bytes(para_png(CASOS[nome].imagem))


@pytest.mark.parametrize("nome", LIDOS_SEM_WECHAT)
def test_sem_wechat_usa_o_qrcodedetector(monkeypatch, nome):
    monkeypatch.setattr(decoder, "_criar_wechat", lambda: None)
    assert decodificar_qr_bytes(para_png(CASOS[nome].imagem)) == TEXTO_PADRAO


@pytest.mark.lento
def test_comparacao_de_detectores_roda(capsys):
    assert comparar_detectores_qr.main([]) == 0
    saida = capsys.readouterr().out
    assert "WeChatQRCode com modelos" in saida
    assert "| **Total** |" in saida
