"""Robustez da leitura do QR Code com imagens sintéticas degradadas (REQ-01).

As imagens são geradas no próprio teste (scripts/dev/qr_sintetico.py), sem fotos reais.
"""

import numpy as np
import pytest

from modules.qr_sefaz import decodificar_qr_bytes
from scripts.dev import comparar_detectores_qr
from scripts.dev.qr_sintetico import TEXTO_PADRAO, gerar_casos, para_png

CASOS = {caso.nome: caso for caso in gerar_casos()}


def test_casos_sinteticos_sao_deterministicos():
    outra_geracao = {caso.nome: caso for caso in gerar_casos()}
    assert len(CASOS) == 25
    for nome, caso in CASOS.items():
        assert np.array_equal(caso.imagem, outra_geracao[nome].imagem), nome


def test_qr_limpo_e_lido():
    assert decodificar_qr_bytes(para_png(CASOS["original"].imagem)) == TEXTO_PADRAO


@pytest.mark.lento
def test_comparacao_de_detectores_roda(capsys):
    assert comparar_detectores_qr.main([]) == 0
    saida = capsys.readouterr().out
    assert "atual (QRCodeDetector)" in saida
    assert "| **Total** |" in saida
