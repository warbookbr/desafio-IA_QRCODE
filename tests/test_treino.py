"""Testes dos dados de treino e do conjunto de avaliação do modelo próprio (REQ-03).

Nenhum teste usa internet: o recorte do Open Food Facts é simulado por uma amostra
sintética em `tests/fixtures/open_food_facts_amostra.csv`.
"""

import io
import random

from modules.ai_categorizer.schemas import CategoriaFinanceira, ClassificacaoNOVA
from scripts.treino import dados_treino
from scripts.treino.baixar_open_food_facts import COLUNAS, filtrar_brasil
from tests.conftest import PASTA_FIXTURES

AMOSTRA_OFF = PASTA_FIXTURES / "open_food_facts_amostra.csv"


def test_filtro_mantem_so_produtos_do_brasil_com_nome():
    cabecalho = "\t".join(["code", "product_name", "countries_tags", "categories_tags", "outra"])
    linhas = [
        cabecalho,
        "1\tRefrigerante Limão\ten:brazil\ten:beverages\tx",
        "2\tYogur Natural\ten:chile\ten:dairies\tx",
        "3\tBiscoito\ten:argentina,en:brazil\ten:biscuits\tx",
        "4\t\ten:brazil\ten:biscuits\tx",
    ]
    saida = io.StringIO()

    lidos, mantidos = filtrar_brasil(io.StringIO("\n".join(linhas) + "\n"), saida)

    assert (lidos, mantidos) == (4, 2)
    texto = saida.getvalue()
    assert texto.splitlines()[0] == ",".join(COLUNAS)
    assert "Refrigerante Limão" in texto and "Biscoito" in texto
    assert "Yogur" not in texto


def test_mapa_de_categorias_prefere_a_mais_especifica():
    iogurte = "en:dairies,en:fermented-milk-products,en:yogurts,en:desserts"
    assert dados_treino.mapear_categoria(iogurte) == (True, CategoriaFinanceira.LATICINIOS_PADARIA)
    doce_de_leite = "en:dairies,en:dulce-de-leche,en:sweet-spreads"
    assert dados_treino.mapear_categoria(doce_de_leite) == (True, CategoriaFinanceira.LANCHES_DOCES)
    assert dados_treino.mapear_categoria("en:beverages,en:sodas")[1] == CategoriaFinanceira.BEBIDAS
    # Suplemento é descartado; sem categoria conhecida, não casa.
    assert dados_treino.mapear_categoria("en:dietary-supplements") == (True, None)
    assert dados_treino.mapear_categoria("en:algo-desconhecido") == (False, None)


def test_variacoes_imitam_o_texto_da_nfce():
    rng = random.Random(1)
    variacoes = dados_treino.gerar_variacoes("Refrigerante Sabor Limão", "2 L", rng, quantas=8)

    assert variacoes[0] == "REFRIGERANTE SABOR LIMAO"
    for texto in variacoes:
        assert texto == texto.upper()
        assert "Ã" not in texto
    abreviadas = [t for t in variacoes if t.split()[0] in {"REFRI", "REFRIG", "REF"}]
    assert abreviadas, "a palavra REFRIGERANTE deveria aparecer abreviada em alguma variação"
    assert any("2L" in t.replace(" ", "") or "2LT" in t.replace(" ", "") for t in variacoes)
    # Mesma semente, mesmas variações: o treino é reproduzível.
    repetidas = dados_treino.gerar_variacoes("Refrigerante Sabor Limão", "2 L", random.Random(1), 8)
    assert repetidas == variacoes


def test_exemplos_da_amostra_do_open_food_facts():
    linhas = dados_treino.ler_open_food_facts(AMOSTRA_OFF)
    exemplos = list(dados_treino.exemplos_open_food_facts(linhas, random.Random(0)))

    grupos = {e.grupo for e in exemplos}
    assert "off:0000000000017" not in grupos  # suplemento descartado
    assert "off:0000000000020" not in grupos  # sem categoria e sem NOVA
    sem_categoria = [e for e in exemplos if e.grupo == "off:0000000000019"]
    assert sem_categoria and all(e.categoria is None for e in sem_categoria)
    assert all(e.nova == ClassificacaoNOVA.PROCESSADO for e in sem_categoria)
    refri = [e for e in exemplos if e.grupo == "off:0000000000001"]
    assert all(e.categoria == CategoriaFinanceira.BEBIDAS for e in refri)
    assert all(e.nova == ClassificacaoNOVA.ULTRAPROCESSADO for e in refri)


def test_listas_proprias_sao_validas():
    rng = random.Random(0)
    granel = list(dados_treino.exemplos_granel(rng))
    nao_alimentos = list(dados_treino.exemplos_nao_alimentos(rng))

    assert {e.categoria for e in granel} >= {
        CategoriaFinanceira.HORTIFRUTI,
        CategoriaFinanceira.CARNES_PROTEINAS,
    }
    assert all(e.nova is not None for e in granel)
    assert {e.categoria for e in nao_alimentos} == {
        CategoriaFinanceira.LIMPEZA_HIGIENE,
        CategoriaFinanceira.UTILIDADES_OUTROS,
    }
    assert all(e.nova is None for e in nao_alimentos)


def test_mapa_tira_tapioca_e_granola_do_hortifruti():
    tapioca = "en:vegetables,en:tapioca,en:cereals-and-potatoes"
    assert dados_treino.mapear_categoria(tapioca)[1] == CategoriaFinanceira.ALIMENTACAO_BASICA
    granola = "en:fruits-based-foods,en:mueslis,en:vegetables"
    assert dados_treino.mapear_categoria(granola)[1] == CategoriaFinanceira.ALIMENTACAO_BASICA
    assert (
        dados_treino.mapear_categoria("en:fruits,en:bananas")[1] == CategoriaFinanceira.HORTIFRUTI
    )
    assert dados_treino.mapear_categoria("en:Helados")[1] == CategoriaFinanceira.LANCHES_DOCES
    assert dados_treino.mapear_categoria("en:Proteínas en polvo") == (True, None)


def test_granel_combina_o_nome_com_complementos(tmp_path):
    arquivo = tmp_path / "granel.csv"
    arquivo.write_text(
        "# comentário\n"
        "nomes;categoria;nova;complementos\n"
        "Costela Bovina|Chuleta;Carnes e Proteínas;1;Resfriado|Congelado\n"
        "Laranja Pera;Hortifruti;1;\n",
        encoding="utf-8",
    )

    exemplos = list(dados_treino.exemplos_granel(random.Random(3), arquivo))

    costela = [e for e in exemplos if e.grupo == "granel:Costela Bovina"]
    assert any(e.texto.startswith("COSTELA BOVINA RESFRIADO") for e in costela)
    assert any(e.texto.startswith("COSTELA BOVINA CONGELADO") for e in costela)
    assert all(e.categoria == CategoriaFinanceira.CARNES_PROTEINAS for e in costela)
    assert all(e.nova == ClassificacaoNOVA.IN_NATURA_MINIMO for e in costela)
    laranja = [e for e in exemplos if e.grupo == "granel:Laranja Pera"]
    assert laranja and all("RESFRIADO" not in e.texto for e in laranja)


def test_nao_alimentos_aceitam_item_sem_marca(tmp_path):
    arquivo = tmp_path / "nao_alimentos.csv"
    arquivo.write_text(
        "tipos;categoria;marcas;tamanhos\nFrigideira|Panela;Utilidades e Outros;Inox|;24cm\n",
        encoding="utf-8",
    )

    exemplos = list(dados_treino.exemplos_nao_alimentos(random.Random(0), arquivo))

    textos = {e.texto for e in exemplos}
    assert "FRIGIDEIRA INOX 24CM" in textos
    assert "FRIGIDEIRA 24CM" in textos  # o trecho vazio depois de "|" vale "sem marca"
    # Marcas diferentes do mesmo tipo ficam juntas na divisão entre treino e validação.
    assert {e.grupo for e in exemplos} == {"nao_alimento:Frigideira", "nao_alimento:Panela"}
