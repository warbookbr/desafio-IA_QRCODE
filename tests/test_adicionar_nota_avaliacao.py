"""Testes do script que inclui notas reais no conjunto de avaliação (sem internet)."""

from pathlib import Path

import pytest

from modules.ai_categorizer.schemas import CategoriaFinanceira, ClassificacaoNOVA
from modules.qr_sefaz import parse_nfce_html
from scripts.treino.adicionar_nota_avaliacao import (
    RotuloInvalido,
    descricoes_novas,
    gravar_pendente,
    incorporar,
    linhas_sugeridas,
    validar_linha,
)
from scripts.treino.avaliar_modelo import ler_conjunto_avaliacao
from tests.conftest import ler_fixture

CABECALHO = "# comentário\ndescricao;categoria;nova;fonte;observacao\n"
LINHA_EXISTENTE = "ARROZ BRANCO 5KG;Alimentação Básica;In natura / Minimamente processado;x;\n"


class PrevisaoFalsa:
    def __init__(self, categoria, nova):
        self.categoria_financeira = categoria
        self.classificacao_nutricional = nova
        self.certeza_categoria = 0.91
        self.certeza_nova = 0.62


class ModeloFalso:
    def prever(self, descricoes, limite=None):
        assert limite == 0.0  # a sugestão sempre traz um rótulo, nunca "Não identificado"
        return [
            PrevisaoFalsa(CategoriaFinanceira.BEBIDAS, ClassificacaoNOVA.ULTRAPROCESSADO)
            for _ in descricoes
        ]


def _avaliacao(tmp_path: Path) -> Path:
    arquivo = tmp_path / "avaliacao.csv"
    arquivo.write_text(CABECALHO + LINHA_EXISTENTE, encoding="utf-8")
    return arquivo


def test_descricoes_novas_ignora_existentes_e_repetidas():
    nota = parse_nfce_html(ler_fixture("nfce_rs_15_itens.html"), url_origem="https://x.gov.br/")
    descricoes = [item.descricao_original for item in nota.itens]
    existente = descricoes[0]

    novas = descricoes_novas(descricoes + ["  A;B  "], {existente})

    assert existente not in novas
    assert len(novas) == len(set(novas))
    assert novas[-1] == "A,B"  # o separador do CSV não entra na descrição


def test_sugestao_vem_marcada_para_revisao(tmp_path: Path):
    linhas = linhas_sugeridas(["REFRI COLA 2L"], ModeloFalso(), "nota_10_itens_2026-12")
    pendente = tmp_path / "pendente.csv"
    gravar_pendente(linhas, pendente)

    texto = pendente.read_text(encoding="utf-8")
    assert texto.startswith("descricao;categoria;nova;fonte;observacao")
    assert "REVISAR: sugestão do modelo" in texto
    # Sem revisão, a linha não pode entrar no conjunto.
    with pytest.raises(RotuloInvalido, match="ainda não foi revisado"):
        incorporar(pendente, _avaliacao(tmp_path))


def test_incorpora_linhas_revisadas_e_limpa_o_pendente(tmp_path: Path):
    avaliacao = _avaliacao(tmp_path)
    pendente = tmp_path / "pendente.csv"
    gravar_pendente(
        [
            {
                "descricao": "REFRI COLA 2L",
                "categoria": "Bebidas",
                "nova": "Alimento ultraprocessado",
                "fonte": "nota_10_itens_2026-12",
                "observacao": "",
            },
            {
                "descricao": "ARROZ BRANCO 5KG",  # já existe: ignorado
                "categoria": "Alimentação Básica",
                "nova": "In natura / Minimamente processado",
                "fonte": "nota_10_itens_2026-12",
                "observacao": "",
            },
        ],
        pendente,
    )

    assert incorporar(pendente, avaliacao) == 1
    assert not pendente.exists()
    descricoes = [item.descricao for item in ler_conjunto_avaliacao(avaliacao)]
    assert descricoes == ["ARROZ BRANCO 5KG", "REFRI COLA 2L"]


@pytest.mark.parametrize(
    "categoria, nova, trecho",
    [
        ("Bebidas", "Não aplicável (Não alimento)", "só elas"),
        ("Limpeza e Higiene", "Alimento processado", "só elas"),
        ("Não identificado", "Não identificado", "rotule o item"),
        ("Bebida", "Alimento processado", "Rótulo inválido"),
    ],
)
def test_rotulo_invalido_nao_entra(categoria, nova, trecho):
    with pytest.raises(RotuloInvalido, match=trecho):
        validar_linha({"descricao": "ITEM", "categoria": categoria, "nova": nova})


def test_linha_invalida_impede_toda_a_incorporacao(tmp_path: Path):
    avaliacao = _avaliacao(tmp_path)
    antes = avaliacao.read_text(encoding="utf-8")
    pendente = tmp_path / "pendente.csv"
    gravar_pendente(
        [
            {"descricao": "BOA", "categoria": "Bebidas", "nova": "Alimento ultraprocessado"},
            {"descricao": "RUIM", "categoria": "Bebidas", "nova": "Não aplicável (Não alimento)"},
        ],
        pendente,
    )
    with pytest.raises(RotuloInvalido):
        incorporar(pendente, avaliacao)
    assert avaliacao.read_text(encoding="utf-8") == antes
    assert pendente.exists()
