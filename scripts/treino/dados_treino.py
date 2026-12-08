"""Monta os exemplos de treino do modelo próprio.

Fontes:

- Recorte brasileiro do Open Food Facts (ODbL), baixado por `baixar_open_food_facts.py`:
  as categorias do Open Food Facts viram categorias de gasto do projeto e o
  `nova_group` vira o grupo NOVA.
- `itens_granel.csv`: lista própria de itens vendidos a granel ou no balcão
  (hortifruti, açougue, padaria, frios), quase ausentes do Open Food Facts porque
  não têm código de barras.
- `nao_alimentos.csv`: lista própria de limpeza, higiene e utilidades (o Open Food
  Facts só tem alimentos).

Os nomes completos ("Refrigerante Sprite Limão 2 L") ganham variações no formato da
NFC-e ("REFRI SPRITE LIM 2L 56274"): maiúsculas, sem acento, abreviadas, com peso e
código do produto.
"""

from __future__ import annotations

import csv
import random
import re
import sys
import unicodedata
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from modules.ai_categorizer.schemas import CategoriaFinanceira, ClassificacaoNOVA  # noqa: E402

PASTA_LISTAS = Path(__file__).resolve().parent
ARQUIVO_GRANEL = PASTA_LISTAS / "itens_granel.csv"
ARQUIVO_NAO_ALIMENTOS = PASTA_LISTAS / "nao_alimentos.csv"

# Quantos complementos (estado, embalagem, marca) cada nome da lista a granel recebe.
COMPLEMENTOS_POR_NOME = 3

C = CategoriaFinanceira
NOVA_POR_GRUPO = {
    "1": ClassificacaoNOVA.IN_NATURA_MINIMO,
    "2": ClassificacaoNOVA.INGREDIENTE_CULINARIO,
    "3": ClassificacaoNOVA.PROCESSADO,
    "4": ClassificacaoNOVA.ULTRAPROCESSADO,
}

# Categoria do Open Food Facts -> categoria de gasto. A primeira regra que casar com
# alguma categoria do produto vence, por isso as específicas vêm antes das genéricas.
# None descarta o produto (suplementos e ração não são compras de mercado típicas).
MAPA_CATEGORIAS: list[tuple[str, CategoriaFinanceira | None]] = [
    ("en:dietary-supplements", None),
    ("en:bodybuilding-supplements", None),
    ("en:Suplementos", None),
    ("en:pet-food", None),
    ("en:Suplementos alimenticios", None),
    ("en:suplementos-alimenticios", None),
    ("en:suplementos", None),
    ("en:proteinas", None),
    ("en:Proteínas en polvo", None),
    # Laticínios antes de bebidas e sobremesas (iogurte também é "sobremesa láctea").
    ("en:dulce-de-leche", C.LANCHES_DOCES),
    ("en:yogurts", C.LATICINIOS_PADARIA),
    ("en:fermented-milk-products", C.LATICINIOS_PADARIA),
    ("en:milks", C.LATICINIOS_PADARIA),
    ("en:cheeses", C.LATICINIOS_PADARIA),
    ("en:cream-cheeses", C.LATICINIOS_PADARIA),
    ("en:creams", C.LATICINIOS_PADARIA),
    ("en:butters", C.LATICINIOS_PADARIA),
    ("en:margarines", C.LATICINIOS_PADARIA),
    ("en:dairy-drinks", C.LATICINIOS_PADARIA),
    # Achocolatado em pó fica com doces, como no plano B por regras.
    ("en:cocoa-and-chocolate-powders", C.LANCHES_DOCES),
    ("en:beverages", C.BEBIDAS),
    ("en:alcoholic-beverages", C.BEBIDAS),
    ("en:beverages-and-beverages-preparations", C.BEBIDAS),
    ("en:coffees", C.BEBIDAS),
    ("en:teas", C.BEBIDAS),
    ("en:waters", C.BEBIDAS),
    ("en:bebidas", C.BEBIDAS),
    ("en:Bebidas", C.BEBIDAS),
    ("en:Bebidas alcohólicas", C.BEBIDAS),
    ("en:honeys", C.ALIMENTACAO_BASICA),
    ("en:panettone", C.LANCHES_DOCES),
    ("en:cakes", C.LANCHES_DOCES),
    ("en:breads", C.LATICINIOS_PADARIA),
    ("en:Pan", C.LATICINIOS_PADARIA),
    ("en:viennoiseries", C.LATICINIOS_PADARIA),
    ("en:pizzas", C.LANCHES_DOCES),
    ("en:meals", C.LANCHES_DOCES),
    ("en:sandwiches", C.LANCHES_DOCES),
    ("en:ice-creams-and-sorbets", C.LANCHES_DOCES),
    ("en:frozen-desserts", C.LANCHES_DOCES),
    ("en:desserts", C.LANCHES_DOCES),
    ("en:confectioneries", C.LANCHES_DOCES),
    ("en:chocolates", C.LANCHES_DOCES),
    ("en:biscuits-and-cakes", C.LANCHES_DOCES),
    ("en:biscuits", C.LANCHES_DOCES),
    ("en:Galletas", C.LANCHES_DOCES),
    ("en:salty-snacks", C.LANCHES_DOCES),
    ("en:sweet-snacks", C.LANCHES_DOCES),
    ("en:sweet-spreads", C.LANCHES_DOCES),
    ("en:Dulces", C.LANCHES_DOCES),
    ("en:meats-and-their-products", C.CARNES_PROTEINAS),
    ("en:meats", C.CARNES_PROTEINAS),
    ("en:prepared-meats", C.CARNES_PROTEINAS),
    ("en:seafood", C.CARNES_PROTEINAS),
    ("en:fishes-and-their-products", C.CARNES_PROTEINAS),
    ("en:eggs", C.CARNES_PROTEINAS),
    ("en:Carnes", C.CARNES_PROTEINAS),
    ("en:Pescados", C.CARNES_PROTEINAS),
    ("en:canned-plant-based-foods", C.ALIMENTACAO_BASICA),
    ("en:canned-vegetables", C.ALIMENTACAO_BASICA),
    ("en:fruit-and-vegetable-preserves", C.ALIMENTACAO_BASICA),
    # Tapioca, amidos, granola e coco ralado aparecem como "vegetais" ou "frutas" no
    # Open Food Facts, mas no mercado ficam na mercearia, não no hortifruti.
    ("en:tapioca", C.ALIMENTACAO_BASICA),
    ("en:starches", C.ALIMENTACAO_BASICA),
    ("en:breakfast-cereals", C.ALIMENTACAO_BASICA),
    ("en:mueslis", C.ALIMENTACAO_BASICA),
    ("en:coconuts", C.ALIMENTACAO_BASICA),
    ("en:dried-fruits", C.LANCHES_DOCES),
    ("en:fresh-fruits", C.HORTIFRUTI),
    ("en:fresh-vegetables", C.HORTIFRUTI),
    ("en:fruits", C.HORTIFRUTI),
    ("en:vegetables", C.HORTIFRUTI),
    ("en:cereals-and-potatoes", C.ALIMENTACAO_BASICA),
    ("en:cereals-and-their-products", C.ALIMENTACAO_BASICA),
    ("en:legumes", C.ALIMENTACAO_BASICA),
    ("en:legumes-and-their-products", C.ALIMENTACAO_BASICA),
    ("en:pastas", C.ALIMENTACAO_BASICA),
    ("en:rices", C.ALIMENTACAO_BASICA),
    ("en:flours", C.ALIMENTACAO_BASICA),
    ("en:fats", C.ALIMENTACAO_BASICA),
    ("en:sugars", C.ALIMENTACAO_BASICA),
    ("en:sweeteners", C.ALIMENTACAO_BASICA),
    ("en:condiments", C.ALIMENTACAO_BASICA),
    ("en:sauces", C.ALIMENTACAO_BASICA),
    ("en:spices", C.ALIMENTACAO_BASICA),
    ("en:groceries", C.ALIMENTACAO_BASICA),
    ("pt:groceries", C.ALIMENTACAO_BASICA),
    ("en:canned-foods", C.ALIMENTACAO_BASICA),
    ("en:seeds", C.ALIMENTACAO_BASICA),
    ("en:snacks", C.LANCHES_DOCES),
    ("en:dairies", C.LATICINIOS_PADARIA),
    ("en:Lácteos", C.LATICINIOS_PADARIA),
    ("en:lacteos", C.LATICINIOS_PADARIA),
    # Categorias em espanhol (parte do recorte "Brasil" vem de países vizinhos) e as que
    # sobravam sem categoria de gasto.
    ("en:Postres", C.LANCHES_DOCES),
    ("en:postres", C.LANCHES_DOCES),
    ("en:Postres congelados", C.LANCHES_DOCES),
    ("en:Helados", C.LANCHES_DOCES),
    ("en:helados", C.LANCHES_DOCES),
    ("en:Dulces untables", C.LANCHES_DOCES),
    ("en:Mermeladas", C.LANCHES_DOCES),
    ("en:Comidas preparadas", C.LANCHES_DOCES),
    ("en:dessert-mixes", C.LANCHES_DOCES),
    ("en:nuts-and-their-products", C.LANCHES_DOCES),
    ("en:nuts", C.LANCHES_DOCES),
    ("en:peanuts", C.LANCHES_DOCES),
    ("en:Cereales", C.ALIMENTACAO_BASICA),
    ("en:cereales", C.ALIMENTACAO_BASICA),
    ("en:Salsas", C.ALIMENTACAO_BASICA),
    ("en:Mayonesas", C.ALIMENTACAO_BASICA),
    ("en:Panes", C.LATICINIOS_PADARIA),
    ("en:Panadería", C.LATICINIOS_PADARIA),
    ("en:bebidas-alcoholicas", C.BEBIDAS),
    ("en:carnes", C.CARNES_PROTEINAS),
]

# Abreviações comuns nas NFC-e. A palavra pode virar qualquer uma das formas.
ABREVIACOES: dict[str, list[str]] = {
    "REFRIGERANTE": ["REFRI", "REFRIG", "REF"],
    "BISCOITO": ["BISC", "BISCOITO", "BISCT"],
    "CHOCOLATE": ["CHOC", "CHOCOL"],
    "QUEIJO": ["QJO", "QJ", "QUEIJO"],
    "LEITE": ["LEITE", "LT"],
    "IOGURTE": ["IOG", "IOGUR"],
    "MUSSARELA": ["MUSS", "MUSSAR"],
    "MUCARELA": ["MUSS", "MUC"],
    "PRESUNTO": ["PRES", "PRESUN"],
    "FRANGO": ["FGO", "FRANGO", "FRG"],
    "MARGARINA": ["MARG"],
    "MACARRAO": ["MAC", "MACARR"],
    "FEIJAO": ["FEIJ", "FEIJAO"],
    "REQUEIJAO": ["REQ", "REQUEIJ"],
    "MAIONESE": ["MAION", "MAIO"],
    "ACHOCOLATADO": ["ACHOC", "ACHOCOL"],
    "DETERGENTE": ["DET", "DETERG"],
    "SABONETE": ["SAB", "SABON"],
    "AMACIANTE": ["AMAC"],
    "DESINFETANTE": ["DESINF"],
    "LIMPADOR": ["LIMP"],
    "SANITARIA": ["SANIT"],
    "HIGIENICO": ["HIG"],
    "CONDICIONADOR": ["COND"],
    "DESODORANTE": ["DES", "DESOD"],
    "TRADICIONAL": ["TRAD", "TRADIC"],
    "ORIGINAL": ["ORIG", "ORIGINAL"],
    "INTEGRAL": ["INT", "INTEG"],
    "CONGELADO": ["CONG"],
    "CONGELADA": ["CONG"],
    "RESFRIADO": ["RESF"],
    "TEMPERADO": ["TEMP"],
    "BANDEJA": ["BDJ", "BAND"],
    "PACOTE": ["PCT", "PC"],
    "CAIXA": ["CX"],
    "GARRAFA": ["GF", "GARR"],
    "UNIDADES": ["UN", "UNID"],
    "UNIDADE": ["UN"],
    "SABOR": ["SAB"],
    "MORANGO": ["MOR", "MORANG"],
    "LIMAO": ["LIM"],
    "LARANJA": ["LAR", "LARANJA"],
    "TOMATE": ["TOM"],
    "EXTRATO": ["EXT"],
    "BEBIDA": ["BEB"],
    "LACTEA": ["LAC"],
    "CERVEJA": ["CERV"],
    "SALGADINHO": ["SALG"],
    "SALSICHA": ["SALS"],
    "LINGUICA": ["LING"],
    "MORTADELA": ["MORT"],
    "PEITO": ["PTO"],
    "SOBRECOXA": ["SCOXA", "S COXA"],
    "MOIDA": ["MOID"],
    "GROSSA": ["GR"],
    "AZEITE": ["AZ"],
    "MOLHO": ["MLH", "MOLHO"],
    "TEMPERO": ["TEMP"],
    "CREME": ["CR"],
    "DENTAL": ["DENT"],
    "PAPEL": ["PAP"],
    "TOALHA": ["TOAL"],
}
LIGACOES = {"DE", "DA", "DO", "DAS", "DOS", "E", "EM", "PARA"}
TROCAS_LIGACAO = {"COM": "C/", "SEM": "S/"}
VOGAIS = set("AEIOU")

_QUANTIDADE = re.compile(
    r"(\d+(?:[.,]\d+)?)\s*(kg|g|gr|grs|ml|l|lt|lts|un|unid|unidades)\b", re.IGNORECASE
)
_UNIDADES = {
    "kg": ["KG", "KG", "K"],
    "g": ["G", "G", "GR", "GRS"],
    "ml": ["ML", "ML"],
    "l": ["L", "LT", "L"],
    "un": ["UN", "UNID"],
}


@dataclass
class Exemplo:
    """Um exemplo de treino: texto no formato da NFC-e e os rótulos que ele tem."""

    texto: str
    categoria: CategoriaFinanceira | None
    nova: ClassificacaoNOVA | None
    grupo: str  # produto de origem (variações do mesmo produto ficam juntas na divisão)
    fonte: str
    estrato: str = ""  # só na DESCMERC: linha do mapa NCM que aceitou o exemplo (amostragem)


def sem_acento_maiusculo(texto: str) -> str:
    decomposto = unicodedata.normalize("NFKD", texto)
    return "".join(c for c in decomposto if not unicodedata.combining(c)).upper()


def mapear_categoria(categorias_tags: str) -> tuple[bool, CategoriaFinanceira | None]:
    """Devolve (casou, categoria). Casou com None significa produto descartado."""
    tags = {t.strip() for t in categorias_tags.split(",") if t.strip()}
    for tag, categoria in MAPA_CATEGORIAS:
        if tag in tags:
            return True, categoria
    return False, None


def extrair_quantidade(texto: str) -> tuple[str, str] | None:
    """Primeira quantidade do texto, como (número, unidade básica): ("2", "l")."""
    achado = _QUANTIDADE.search(texto)
    if not achado:
        return None
    numero = achado.group(1).replace(",", ".")
    if "." in numero:
        numero = numero.rstrip("0").rstrip(".")
    unidade = achado.group(2).lower()
    unidade = {"gr": "g", "grs": "g", "lt": "l", "lts": "l", "unid": "un", "unidades": "un"}.get(
        unidade, unidade
    )
    return numero, unidade


def _abreviar_palavra(palavra: str, rng: random.Random) -> str:
    if palavra in ABREVIACOES:
        return rng.choice(ABREVIACOES[palavra])
    if len(palavra) <= 4 or not palavra.isalpha():
        return palavra
    sorteio = rng.random()
    if sorteio < 0.5:
        return palavra[: rng.randint(3, min(6, len(palavra) - 1))]
    consoantes = palavra[0] + "".join(c for c in palavra[1:] if c not in VOGAIS)
    return consoantes if len(consoantes) >= 2 else palavra


def _formatar_quantidade(quantidade: tuple[str, str], rng: random.Random) -> str:
    numero, unidade = quantidade
    sufixo = rng.choice(_UNIDADES.get(unidade, [unidade.upper()]))
    return f"{numero}{rng.choice(['', ' '])}{sufixo}"


def gerar_variacoes(
    nome: str, quantidade_campo: str, rng: random.Random, quantas: int = 3
) -> list[str]:
    """Gera textos no formato da NFC-e a partir do nome completo de um produto."""
    base = re.sub(r"[^A-Z0-9/., ]+", " ", sem_acento_maiusculo(nome))
    base = " ".join(base.replace(",", " ").split())
    if not base:
        return []
    quantidade = extrair_quantidade(nome) or extrair_quantidade(quantidade_campo or "")
    tem_quantidade_no_nome = extrair_quantidade(nome) is not None

    variacoes = [base]
    palavras = base.split()
    for _ in range(quantas):
        novas: list[str] = []
        taxa = rng.choice([0.2, 0.4, 0.6])
        for palavra in palavras:
            if palavra in LIGACOES and rng.random() < 0.7:
                continue
            if palavra in TROCAS_LIGACAO and rng.random() < 0.6:
                novas.append(TROCAS_LIGACAO[palavra])
                continue
            novas.append(_abreviar_palavra(palavra, rng) if rng.random() < taxa else palavra)
        if quantidade and not tem_quantidade_no_nome and rng.random() < 0.7:
            novas.append(_formatar_quantidade(quantidade, rng))
        if rng.random() < 0.15:
            novas.append("KG")
        texto = " ".join(novas)
        limite = rng.choice([22, 28, 34, 40, 200])
        if len(texto) > limite:
            texto = texto[:limite].rsplit(" ", 1)[0] or texto[:limite]
        if rng.random() < 0.45:
            texto += " " + str(rng.randint(10**3, 10**7))
        variacoes.append(texto)
    return list(dict.fromkeys(variacoes))


def _linhas_csv(arquivo: Path) -> Iterator[dict[str, str]]:
    """Lê um CSV com ";" ignorando linhas de comentário (que começam com #)."""
    with arquivo.open(encoding="utf-8", newline="") as entrada:
        linhas = (linha for linha in entrada if linha.strip() and not linha.startswith("#"))
        yield from csv.DictReader(linhas, delimiter=";")


def exemplos_open_food_facts(
    linhas: Iterable[dict[str, str]], rng: random.Random, variacoes: int = 3
) -> Iterator[Exemplo]:
    for linha in linhas:
        nome = (linha.get("product_name") or "").strip()
        if not nome:
            continue
        casou, categoria = mapear_categoria(linha.get("categories_tags") or "")
        if casou and categoria is None:
            continue
        nova = NOVA_POR_GRUPO.get((linha.get("nova_group") or "").strip())
        if categoria is None and nova is None:
            continue
        marca = (linha.get("brands") or "").split(",")[0].strip()
        nomes = [nome]
        if marca and sem_acento_maiusculo(marca) not in sem_acento_maiusculo(nome):
            nomes.append(f"{nome} {marca}")
        grupo = f"off:{linha.get('code') or nome}"
        for nome_produto in nomes:
            for texto in gerar_variacoes(nome_produto, linha.get("quantity", ""), rng, variacoes):
                yield Exemplo(texto, categoria, nova, grupo, "open_food_facts")


def _opcoes(campo: str | None) -> list[str]:
    """Opções de uma coluna separada por "|". Um trecho vazio ("A|B|") vale "sem nada"."""
    partes = [p.strip() for p in (campo or "").split("|")]
    opcoes = [p for p in partes if p]
    if not opcoes or len(opcoes) < len(partes):
        opcoes.append("")
    return opcoes


def exemplos_granel(
    rng: random.Random,
    arquivo: Path = ARQUIVO_GRANEL,
    variacoes: int = 4,
    complementos_por_nome: int = COMPLEMENTOS_POR_NOME,
) -> Iterator[Exemplo]:
    """Itens de balcão: cada linha tem nomes alternativos separados por "|".

    A coluna opcional `complementos` traz palavras que a nota costuma juntar ao nome
    (estado, embalagem, marca). Cada nome entra sozinho e com alguns complementos
    sorteados; todas as variações de um nome ficam no mesmo grupo.
    """
    sufixos = ["KG", "KG", "", "", "BDJ", "UN", "GRANEL", "KG GRANEL", "PCT", "RESF", "CONG"]
    for linha in _linhas_csv(arquivo):
        categoria = CategoriaFinanceira(linha["categoria"])
        nova = NOVA_POR_GRUPO[linha["nova"]]
        complementos = [c for c in _opcoes(linha.get("complementos")) if c]
        for nome in linha["nomes"].split("|"):
            grupo = f"granel:{nome}"
            for texto in gerar_variacoes(nome, "", rng, variacoes):
                completo = f"{texto} {rng.choice(sufixos)}".strip()
                yield Exemplo(completo, categoria, nova, grupo, "granel")
            sorteados = rng.sample(complementos, min(complementos_por_nome, len(complementos)))
            for complemento in sorteados:
                for texto in gerar_variacoes(f"{nome} {complemento}", "", rng, 2):
                    yield Exemplo(texto, categoria, nova, grupo, "granel")


def exemplos_nao_alimentos(
    rng: random.Random, arquivo: Path = ARQUIVO_NAO_ALIMENTOS, variacoes: int = 2
) -> Iterator[Exemplo]:
    """Não alimentos: cada tipo é combinado com marcas e tamanhos da própria linha.

    Nas utilidades, a coluna `marcas` também guarda material ou modelo ("Inox", "Vidro").
    """
    for linha in _linhas_csv(arquivo):
        categoria = CategoriaFinanceira(linha["categoria"])
        marcas = _opcoes(linha["marcas"])
        tamanhos = _opcoes(linha["tamanhos"])
        for tipo in linha["tipos"].split("|"):
            for marca in marcas:
                nome = " ".join(p for p in (tipo, marca, rng.choice(tamanhos)) if p)
                grupo = f"nao_alimento:{tipo}"
                for texto in gerar_variacoes(nome, "", rng, variacoes):
                    yield Exemplo(texto, categoria, None, grupo, "nao_alimentos")


def ler_open_food_facts(arquivo: Path) -> list[dict[str, str]]:
    with arquivo.open(encoding="utf-8", newline="") as entrada:
        return list(csv.DictReader(entrada))


def montar_exemplos(
    linhas_off: Iterable[dict[str, str]],
    semente: int = 2026,
    arquivo_granel: Path = ARQUIVO_GRANEL,
    arquivo_nao_alimentos: Path = ARQUIVO_NAO_ALIMENTOS,
) -> list[Exemplo]:
    """Todos os exemplos de treino, de forma reproduzível (mesma semente, mesmo resultado)."""
    rng = random.Random(semente)
    exemplos = list(exemplos_open_food_facts(linhas_off, rng))
    exemplos += list(exemplos_granel(rng, arquivo_granel))
    exemplos += list(exemplos_nao_alimentos(rng, arquivo_nao_alimentos))
    return exemplos
