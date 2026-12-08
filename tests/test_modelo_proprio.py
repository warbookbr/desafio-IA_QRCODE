"""Testes do modelo próprio de classificação de itens (REQ-03).

Os testes rápidos usam um modelo pequeno, treinado na hora com a amostra sintética do
Open Food Facts e as listas próprias; não dependem do modelo real nem de internet.
Os testes que usam o modelo real (`modules/ai_categorizer/modelo/`) são `lento`.
"""

import json
from pathlib import Path

import numpy as np
import pytest

from modules.ai_categorizer import modelo_proprio
from modules.ai_categorizer.modelo_proprio import (
    ModeloItens,
    ler_modelo,
    normalizar_texto_item,
)
from modules.ai_categorizer.schemas import CategoriaFinanceira, ClassificacaoNOVA, PrevisaoModelo
from modules.qr_sefaz import parse_nfce_html
from scripts.treino import dados_treino
from scripts.treino.avaliar_modelo import (
    LIMITES_CANDIDATOS,
    PISO_ACERTO_CATEGORIA,
    escolher_limite,
    ler_conjunto_avaliacao,
    medir,
    textos_proibidos_no_treino,
)
from scripts.treino.treinar_modelo import pesos_das_classes, versao_dos_pesos
from tests.conftest import PASTA_FIXTURES, ler_fixture


@pytest.fixture
def modelo_pequeno(pasta_modelo_pequeno: Path) -> ModeloItens:
    modelo = ler_modelo(pasta_modelo_pequeno)
    assert modelo is not None
    return modelo


def test_normalizar_texto_item():
    assert normalizar_texto_item("Refri Sprite Limão Original 2 L 56274") == (
        "REFRI SPRITE LIMAO ORIGINAL 0 L"
    )
    assert normalizar_texto_item("Coxa S.Coxa Frango Cong Kg 3000037") == (
        "COXA S COXA FRANGO CONG KG"
    )
    assert normalizar_texto_item("Mortadela Mini S/Toucinho 400G") == (
        "MORTADELA MINI S TOUCINHO 0G"
    )


def test_modelo_salvo_e_lido_sem_pickle(pasta_modelo_pequeno: Path):
    metadados = json.loads((pasta_modelo_pequeno / "modelo_itens.json").read_text("utf-8"))
    assert metadados["versao"] == "teste-pequeno"
    # Os pesos abrem sem pickle: o formato não depende da versão do scikit-learn.
    with np.load(pasta_modelo_pequeno / "modelo_itens.npz", allow_pickle=False) as pesos:
        assert pesos["coef_categoria"].dtype == np.float16
        assert pesos["coef_categoria"].shape[0] == len(metadados["classes_categoria"])


def test_modelo_classifica_com_saida_validada(modelo_pequeno: ModeloItens):
    previsoes = modelo_pequeno.prever(
        ["DETERGENTE LIQUIDO YPE 500ML", "BISC RECH CHOC 130G", "BANANA PRATA KG"], limite=0.0
    )

    assert all(isinstance(p, PrevisaoModelo) for p in previsoes)
    detergente, biscoito, banana = previsoes
    assert detergente.categoria_financeira == CategoriaFinanceira.LIMPEZA_HIGIENE
    assert detergente.eh_alimento is False
    assert detergente.classificacao_nutricional == ClassificacaoNOVA.NAO_APLICAVEL
    assert biscoito.categoria_financeira == CategoriaFinanceira.LANCHES_DOCES
    assert banana.categoria_financeira == CategoriaFinanceira.HORTIFRUTI
    assert banana.eh_alimento is True


def test_abaixo_do_limite_vira_nao_identificado(modelo_pequeno: ModeloItens):
    descricoes = ["BANANA PRATA KG", "XPTO 123"]
    sem_limite = modelo_pequeno.prever(descricoes, limite=0.0)
    assert all(p.categoria_financeira != CategoriaFinanceira.NAO_IDENTIFICADO for p in sem_limite)

    tudo_duvidoso = modelo_pequeno.prever(descricoes, limite=1.01)
    for previsao in tudo_duvidoso:
        assert previsao.categoria_financeira == CategoriaFinanceira.NAO_IDENTIFICADO
        assert previsao.classificacao_nutricional == ClassificacaoNOVA.NAO_IDENTIFICADO
        assert previsao.certeza_categoria < 1.01


def test_sem_arquivos_ou_com_arquivo_invalido_nao_ha_modelo(tmp_path: Path, monkeypatch):
    assert ler_modelo(tmp_path) is None
    (tmp_path / "modelo_itens.json").write_text("{invalido", encoding="utf-8")
    (tmp_path / "modelo_itens.npz").write_bytes(b"nao e npz")
    assert ler_modelo(tmp_path) is None

    monkeypatch.setenv("MODELO_PROPRIO_PASTA", str(tmp_path / "nao_existe"))
    assert modelo_proprio.carregar_modelo() is None


def test_versao_muda_quando_os_pesos_mudam():
    from datetime import date

    pesos = {"a": np.zeros(3, dtype=np.float16)}
    outros = {"a": np.ones(3, dtype=np.float16)}
    dia = date(2026, 12, 8)
    assert versao_dos_pesos(pesos, dia).startswith("2026-12-08-")
    assert versao_dos_pesos(pesos, dia) == versao_dos_pesos(pesos, dia)
    assert versao_dos_pesos(pesos, dia) != versao_dos_pesos(outros, dia)


def test_pesos_das_classes_compensam_as_classes_pequenas():
    rotulos = ["ultra"] * 90 + ["natura"] * 10

    total = pesos_das_classes(rotulos, 1.0)
    parcial = pesos_das_classes(rotulos, 0.5)
    nenhum = pesos_das_classes(rotulos, 0.0)

    # Compensação total: as duas classes somam o mesmo peso no ajuste.
    assert total["ultra"] * 90 == pytest.approx(total["natura"] * 10)
    assert nenhum == {"ultra": 1.0, "natura": 1.0}
    assert nenhum["natura"] < parcial["natura"] < total["natura"]
    assert total["ultra"] < parcial["ultra"] < nenhum["ultra"]


def test_limite_escolhido_tem_o_maior_saldo_sem_cair_do_piso(modelo_pequeno: ModeloItens):
    itens = ler_conjunto_avaliacao()
    limite = escolher_limite(modelo_pequeno, itens)
    escolhida = medir(modelo_pequeno, itens, limite)
    medicoes = [medir(modelo_pequeno, itens, candidato) for candidato in LIMITES_CANDIDATOS]
    no_piso = [m for m in medicoes if m.acerto_categoria >= PISO_ACERTO_CATEGORIA]
    if no_piso:
        assert escolhida.acerto_categoria >= PISO_ACERTO_CATEGORIA
        assert escolhida.saldo == max(m.saldo for m in no_piso)
        # Entre os empatados, o mais cauteloso.
        assert all(m.limite <= limite for m in no_piso if m.saldo == escolhida.saldo)
    else:
        assert escolhida.acerto_categoria == max(m.acerto_categoria for m in medicoes)


def test_regra_do_limite_em_numeros_conhecidos(monkeypatch):
    """Saldo manda; o piso exclui limites que acertam pouco, mesmo com saldo alto."""
    from scripts.treino import avaliar_modelo
    from scripts.treino.avaliar_modelo import Medicao

    # limite: (acertos, erros, não identificados) em 10 itens
    tabela = {0.0: (8, 2, 0), 0.4: (8, 1, 1), 0.5: (8, 1, 1), 0.6: (7, 0, 3)}
    monkeypatch.setattr(avaliar_modelo, "LIMITES_CANDIDATOS", list(tabela))

    def medir_falso(_modelo, _itens, limite):
        acertos, erros, nao = tabela[limite]
        return Medicao(limite, 10, acertos, erros, nao, 10, acertos)

    monkeypatch.setattr(avaliar_modelo, "medir", medir_falso)
    # Saldo 7 em 0,4, 0,5 e 0,6; 0,6 tem só 70% de acerto e fica fora pelo piso.
    assert avaliar_modelo.escolher_limite(None, []) == 0.5


def test_conjunto_de_avaliacao_tem_os_itens_reais_das_fixtures():
    itens = ler_conjunto_avaliacao()
    descricoes_fixtures = set()
    for nome in ("nfce_rs_6_itens.html", "nfce_rs_15_itens.html"):
        nota = parse_nfce_html(ler_fixture(nome), url_origem="https://www.sefaz.rs.gov.br/")
        descricoes_fixtures.update(item.descricao_original for item in nota.itens)

    # As fixtures entram inteiras; o resto vem de outras notas reais (só as descrições).
    assert descricoes_fixtures <= {item.descricao for item in itens}
    assert len(itens) >= 150  # meta do plano 004
    assert len({item.descricao for item in itens}) == len(itens)  # sem repetidos
    for item in itens:
        nao_alimento = item.categoria in {
            CategoriaFinanceira.LIMPEZA_HIGIENE,
            CategoriaFinanceira.UTILIDADES_OUTROS,
        }
        assert nao_alimento == (item.nova == ClassificacaoNOVA.NAO_APLICAVEL)
    cabecalho = Path(PASTA_FIXTURES / "avaliacao_itens_reais.csv").read_text(encoding="utf-8")
    assert "agente de IA" in cabecalho  # o cabeçalho diz quem fez os rótulos


def test_itens_de_avaliacao_nunca_entram_no_treino():
    from scripts.treino.treinar_modelo import remover_itens_de_avaliacao

    proibidos = textos_proibidos_no_treino(ler_conjunto_avaliacao())
    linhas = dados_treino.ler_open_food_facts(PASTA_FIXTURES / "open_food_facts_amostra.csv")
    exemplos = dados_treino.montar_exemplos(linhas, semente=3)
    # Um exemplo igual a um item de avaliação (só muda o código do produto) é removido.
    exemplos.append(
        dados_treino.Exemplo(
            "MANGA KG 123456", CategoriaFinanceira.HORTIFRUTI, None, "teste", "teste"
        )
    )

    mantidos, removidos = remover_itens_de_avaliacao(exemplos, proibidos)

    assert removidos >= 1
    assert not {normalizar_texto_item(e.texto) for e in mantidos} & proibidos


# --- Modelo real (Gate 3) ---------------------------------------------------------


@pytest.fixture
def modelo_real(monkeypatch: pytest.MonkeyPatch) -> ModeloItens:
    monkeypatch.delenv("MODELO_PROPRIO_PASTA", raising=False)
    modelo = ler_modelo(modelo_proprio.PASTA_MODELO_PADRAO)
    assert modelo is not None, "modelo real ausente: rode scripts/treino/treinar_modelo.py"
    return modelo


@pytest.mark.lento
def test_modelo_real_e_pequeno_e_tem_versao_dos_pesos(modelo_real: ModeloItens):
    pasta = modelo_proprio.PASTA_MODELO_PADRAO
    for arquivo in pasta.glob("modelo_itens.*"):
        assert arquivo.stat().st_size < 1024 * 1024, f"{arquivo.name} passou de 1 MB"
    metadados = json.loads((pasta / "modelo_itens.json").read_text("utf-8"))
    with np.load(pasta / "modelo_itens.npz", allow_pickle=False) as dados:
        pesos = {nome: dados[nome] for nome in dados.files}
    from datetime import date

    dia = date.fromisoformat(metadados["treinado_em"])
    assert metadados["versao"] == versao_dos_pesos(pesos, dia)


@pytest.mark.lento
def test_acerto_do_modelo_real_no_conjunto_de_avaliacao(modelo_real: ModeloItens):
    """Os números documentados batem com o modelo versionado."""
    pasta = modelo_proprio.PASTA_MODELO_PADRAO
    metadados = json.loads((pasta / "modelo_itens.json").read_text("utf-8"))
    documentado = metadados["medicao_conjunto_avaliacao"]
    itens = ler_conjunto_avaliacao()

    medicao = medir(modelo_real, itens, modelo_real.limite_certeza)

    assert medicao.total == documentado["itens"]
    assert round(medicao.acerto_categoria, 4) == documentado["acerto_categoria"]
    assert round(medicao.acerto_nova, 4) == documentado["acerto_nova"]
    assert round(medicao.taxa_nao_identificado, 4) == documentado["taxa_nao_identificado"]
    assert escolher_limite(modelo_real, itens) == modelo_real.limite_certeza
    # Piso de segurança: o modelo não pode ficar pior que o plano B por regras.
    assert medicao.acerto_categoria >= 0.8
