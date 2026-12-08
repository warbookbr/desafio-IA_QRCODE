"""Testes da DESCMERC no treino: mapa NCM, conversão em exemplos e amostragem (REQ-03).

Nenhum teste usa internet nem a base real: `tests/fixtures/descmerc_amostra.csv` é uma
amostra pequena e sintética, no mesmo formato do arquivo da DESCMERC.
"""

import zipfile
from collections import Counter

import pytest

from modules.ai_categorizer.modelo_proprio import ModeloItens, normalizar_texto_item
from modules.ai_categorizer.schemas import CategoriaFinanceira
from scripts.treino import baixar_descmerc, dados_descmerc
from scripts.treino.dados_descmerc import (
    ITENS_DESCMERC,
    amostrar_por_categoria,
    exemplos_descmerc,
    ler_descmerc,
    ler_mapa_ncm,
    normalizar_ncm,
    regra_para,
)
from scripts.treino.dados_treino import Exemplo, ler_open_food_facts, montar_exemplos
from scripts.treino.experimento_descmerc import escolher_configuracao
from scripts.treino.treinar_modelo import remover_itens_de_avaliacao, treinar
from tests.conftest import PASTA_FIXTURES

AMOSTRA = PASTA_FIXTURES / "descmerc_amostra.csv"
C = CategoriaFinanceira


def _exemplos_da_amostra() -> tuple[dict[str, Exemplo], Counter]:
    exemplos, contagem = exemplos_descmerc(ler_descmerc(AMOSTRA), ler_mapa_ncm())
    return {e.texto: e for e in exemplos}, contagem


def test_mapa_ncm_versionado_e_valido():
    regras = ler_mapa_ncm()

    gerais = {r.item: r.categoria for r in regras if not r.ncm}
    # Rótulos que não dependem do NCM; alimento sem posição aceita fica de fora.
    assert gerais == {
        "30": C.BEBIDAS,
        "31": C.BEBIDAS,
        "38": C.LIMPEZA_HIGIENE,
        "39": C.LIMPEZA_HIGIENE,
        "40": None,
        "41": C.UTILIDADES_OUTROS,
        "42": C.UTILIDADES_OUTROS,
    }
    assert all(r.motivo for r in regras)
    assert {r.item for r in regras} == set(ITENS_DESCMERC)
    # A DESCMERC não tem hortifruti fresco: nenhuma linha manda para essa categoria.
    assert C.HORTIFRUTI not in {r.categoria for r in regras}


def test_ncm_perde_o_zero_a_esquerda_na_base():
    assert normalizar_ncm("4069010") == "04069010"
    assert normalizar_ncm(" 19053100 ") == "19053100"
    assert normalizar_ncm("123") == ""
    assert normalizar_ncm("abc") == ""
    assert normalizar_ncm("") == ""


def test_vale_o_prefixo_de_ncm_mais_longo():
    regras = ler_mapa_ncm()

    assert regra_para(regras, "40", "4069010").categoria == C.LATICINIOS_PADARIA
    # 2008 fica de fora (frutas em calda, polpas), mas amendoim e palmito entram.
    assert regra_para(regras, "40", "20089900").categoria is None
    assert regra_para(regras, "40", "20081100").categoria == C.LANCHES_DOCES
    assert regra_para(regras, "40", "20089100").categoria == C.ALIMENTACAO_BASICA
    # Margarina fica de fora; só o óleo composto da mesma posição entra.
    assert regra_para(regras, "40", "15171000").categoria is None
    assert regra_para(regras, "40", "15179010").categoria == C.ALIMENTACAO_BASICA
    # Posição sem linha própria e NCM inválido caem na regra geral do rótulo.
    assert regra_para(regras, "40", "10063021").categoria is None
    assert regra_para(regras, "40", "123").categoria is None
    assert regra_para(regras, "38", "123").categoria == C.LIMPEZA_HIGIENE
    assert regra_para(regras, "38", "39241000").categoria == C.UTILIDADES_OUTROS
    assert regra_para(regras, "39", "96031000").categoria is None
    assert regra_para(regras, "99", "22021000") is None


@pytest.mark.parametrize(
    ("linha", "erro"),
    [
        ("77;;Bebidas;rótulo que não existe", "rótulo desconhecido"),
        ("40;19x5;Bebidas;NCM com letra", "prefixo de até 8 dígitos"),
        ("40;0401;Laticínios e Padaria;", "precisa de um motivo"),
        ("40;;fora;linha repetida", "linha repetida"),
        ("40;0401;Não identificado;categoria errada", 'use "fora"'),
    ],
)
def test_mapa_com_erro_e_recusado(tmp_path, linha: str, erro: str):
    arquivo = tmp_path / "mapa.csv"
    gerais = "".join(f"{item};;fora;regra geral\n" for item in ITENS_DESCMERC)
    arquivo.write_text(f"item;ncm;categoria;motivo\n{gerais}{linha}\n", encoding="utf-8")

    with pytest.raises(ValueError, match=erro):
        ler_mapa_ncm(arquivo)


def test_mapa_sem_regra_geral_e_recusado(tmp_path):
    arquivo = tmp_path / "mapa.csv"
    arquivo.write_text("item;ncm;categoria;motivo\n30;;Bebidas;só um rótulo\n", encoding="utf-8")

    with pytest.raises(ValueError, match="falta a linha geral"):
        ler_mapa_ncm(arquivo)


def test_descmerc_vira_exemplos_so_de_categoria():
    exemplos, contagem = _exemplos_da_amostra()

    esperado = {
        "AGUARD SERRA AZUL OURO 965ML CX / 12": C.BEBIDAS,
        "VH TTO VALE NOVO MERLOT 750ML": C.BEBIDAS,
        "SH FLOR DO CAMPO 2EM1 350ML": C.LIMPEZA_HIGIENE,
        "COPO DESC TRANSP 200ML C/100": C.UTILIDADES_OUTROS,
        "DET LIQ CRISTALINO NEUTRO 500ML": C.LIMPEZA_HIGIENE,
        "TUBO PVC SOLD 25MM 6M": C.UTILIDADES_OUTROS,
        "CABO FLEX 2,5MM AZUL 100M": C.UTILIDADES_OUTROS,
        "QJ MUSS FAT SERRA BRANCA 150G": C.LATICINIOS_PADARIA,
        "LING TOSC SUINA VALE VERDE KG": C.CARNES_PROTEINAS,
        "BISC RECH CHOC ESTRELINHA 130G": C.LANCHES_DOCES,
        "REFRI GUARANA SERRANO 2L": C.BEBIDAS,
        "EXT TOMATE DA HORTA 340G": C.ALIMENTACAO_BASICA,
        "RACAO CAES AMIGO FIEL 10KG": C.UTILIDADES_OUTROS,
    }
    for texto, categoria in esperado.items():
        assert exemplos[texto].categoria == categoria, texto
    # A DESCMERC nunca ensina o grupo NOVA.
    assert all(e.nova is None and e.fonte == "descmerc" for e in exemplos.values())
    # O estrato é a linha do mapa; o grupo junta produtos com o mesmo começo.
    assert exemplos["QJ MUSS FAT SERRA BRANCA 150G"].estrato == "40:0406"
    assert exemplos["SH FLOR DO CAMPO 2EM1 350ML"].estrato == "38:*"
    assert exemplos["QJ MUSS FAT SERRA BRANCA 150G"].grupo == "descmerc:QJ MUSS"
    assert contagem["linhas"] == 27
    assert contagem["exemplos"] == len(exemplos)


def test_posicoes_ambiguas_e_ncm_invalido_ficam_de_fora():
    exemplos, contagem = _exemplos_da_amostra()
    textos = " ".join(exemplos)

    for fora in ("MARG", "CEREAL MATINAL", "ACHOC", "ARROZ", "BALA GOMA", "VASSOURA", "FREEZER"):
        assert fora not in textos
    assert contagem["fora_do_mapa"] == 7
    assert contagem["sem_descricao"] == 1


def test_descricoes_repetidas_viram_uma_e_conflito_de_categoria_sai():
    exemplos, contagem = _exemplos_da_amostra()

    # "150G" e "500G" são o mesmo texto depois da normalização (os números viram 0).
    queijos = [t for t in exemplos if t.startswith("QJ MUSS")]
    assert len(queijos) == 1
    # A descrição entre aspas é lida sem as aspas e conta como repetida da outra.
    aguas = [t for t in exemplos if t.startswith("AGUA SANIT")]
    assert aguas == ["AGUA SANIT CLARA 02L"]
    # O mesmo texto com duas categorias (doce e higiene) não entra.
    assert not [t for t in exemplos if t.startswith("KIT PROMO")]
    assert contagem["categorias_em_conflito"] == 1
    assert contagem["repetidas"] == 3
    normalizados = [normalizar_texto_item(t) for t in exemplos]
    assert len(set(normalizados)) == len(normalizados)


def _exemplo(numero: int, categoria: CategoriaFinanceira, estrato: str) -> Exemplo:
    return Exemplo(f"ITEM {estrato} {numero}", categoria, None, f"g{numero}", "descmerc", estrato)


def test_amostra_limita_por_categoria_e_reparte_entre_as_linhas_do_mapa():
    exemplos = (
        [_exemplo(i, C.BEBIDAS, "31:*") for i in range(900)]
        + [_exemplo(i, C.BEBIDAS, "40:2009") for i in range(100)]
        + [_exemplo(i, C.BEBIDAS, "40:0901") for i in range(4)]
        + [_exemplo(i, C.CARNES_PROTEINAS, "40:1601") for i in range(30)]
    )

    amostra = amostrar_por_categoria(exemplos, 200, semente=7)

    por_categoria = Counter(e.categoria for e in amostra)
    # Categoria pequena entra inteira; a grande fica no limite.
    assert por_categoria == {C.BEBIDAS: 200, C.CARNES_PROTEINAS: 30}
    por_estrato = Counter(e.estrato for e in amostra)
    # Cota pela raiz do tamanho: o vinho (90% das bebidas) não toma 90% da amostra.
    assert por_estrato["40:0901"] == 4
    assert por_estrato["40:2009"] > 200 * 0.10
    assert por_estrato["31:*"] < 200 * 0.90
    assert len({e.texto for e in amostra}) == len(amostra)
    # Mesma semente, mesma amostra; sem a DESCMERC (0 por categoria), amostra vazia.
    assert amostrar_por_categoria(exemplos, 200, semente=7) == amostra
    assert amostrar_por_categoria(exemplos, 0, semente=7) == []


def test_treino_aceita_exemplos_so_de_categoria_sem_mexer_na_nova():
    """Com a DESCMERC, a regressão do grupo NOVA recebe os mesmos exemplos e fica igual."""
    linhas = ler_open_food_facts(PASTA_FIXTURES / "open_food_facts_amostra.csv")
    atuais = montar_exemplos(linhas, semente=1)
    da_descmerc = list(_exemplos_da_amostra()[0].values())

    _, pesos_sem = treinar(atuais)
    metadados, pesos_com = treinar(atuais + da_descmerc)

    assert (pesos_sem["coef_nova"] == pesos_com["coef_nova"]).all()
    assert (pesos_sem["intercepto_nova"] == pesos_com["intercepto_nova"]).all()
    assert (pesos_sem["coef_categoria"] != pesos_com["coef_categoria"]).any()
    previsao = ModeloItens(metadados, pesos_com).prever(["VH TTO VALE NOVO MERLOT 750ML"], 0.0)[0]
    assert previsao.categoria_financeira == C.BEBIDAS


def test_filtro_da_avaliacao_vale_para_a_descmerc():
    exemplos = list(_exemplos_da_amostra()[0].values())
    proibidos = {normalizar_texto_item("Refri Guarana Serrano 3L 7891234")}

    mantidos, removidos = remover_itens_de_avaliacao(exemplos, proibidos)

    assert removidos == 1
    assert not [e for e in mantidos if e.texto.startswith("REFRI GUARANA")]


def test_configuracao_e_escolhida_so_pelos_produtos_separados():
    def resultado(por_categoria: int, atuais: float, descmerc: float) -> dict:
        return {
            "por_categoria": por_categoria,
            "atuais": {"acerto_categoria": atuais},
            "descmerc_medio": descmerc,
        }

    sem = resultado(0, 0.880, 0.60)
    # A maior amostra acerta mais na própria DESCMERC, mas perde demais nas fontes atuais.
    resultados = [sem, resultado(1000, 0.879, 0.80), resultado(10000, 0.860, 0.95)]
    assert escolher_configuracao(resultados)["por_categoria"] == 1000
    # Entre as que respeitam a perda máxima, vale o maior acerto na DESCMERC separada.
    resultados = [sem, resultado(1000, 0.879, 0.80), resultado(3000, 0.876, 0.85)]
    assert escolher_configuracao(resultados)["por_categoria"] == 3000
    # Se todas perdem demais, fica a de menor perda.
    resultados = [sem, resultado(1000, 0.870, 0.80), resultado(3000, 0.860, 0.85)]
    assert escolher_configuracao(resultados)["por_categoria"] == 1000


def test_zip_da_descmerc_e_tratado_como_dado(tmp_path):
    arquivo_zip = tmp_path / "base.zip"
    with zipfile.ZipFile(arquivo_zip, "w") as pacote:
        pacote.writestr("BaseDESC_NCM.csv", "XPROD\tNCM\trotulo\tItem\n")
        pacote.writestr("../fora_da_pasta.csv", "x")
        pacote.writestr("pasta/script.py", "print('nunca roda')")
        pacote.writestr("leia.exe", "x")
    destino = tmp_path / "descmerc"
    destino.mkdir()

    extraidos = baixar_descmerc.descompactar(arquivo_zip, destino)

    # Só arquivos de dados, sempre dentro da pasta de destino.
    assert sorted(a.name for a in extraidos) == ["BaseDESC_NCM.csv", "fora_da_pasta.csv"]
    assert all(a.parent == destino for a in extraidos)
    assert not (tmp_path / "fora_da_pasta.csv").exists()
    assert not list(destino.rglob("*.py")) and not list(destino.rglob("*.exe"))
    # O arquivo de dados é o maior da pasta.
    assert baixar_descmerc.arquivo_descmerc(destino).name == "BaseDESC_NCM.csv"
    assert baixar_descmerc.arquivo_descmerc(tmp_path / "nao_existe") is None


def test_baixar_descmerc_grava_na_pasta_de_dados_de_treino(monkeypatch, tmp_path):
    monkeypatch.setenv("PASTA_DADOS_TREINO", str(tmp_path / "dados"))

    assert baixar_descmerc.pasta_descmerc() == tmp_path / "dados" / "descmerc"
    assert dados_descmerc.ARQUIVO_MAPA_NCM.is_file()
