"""Baixa o recorte brasileiro do Open Food Facts para o treino do modelo próprio.

Uso (a partir da raiz do repositório):

    python scripts/treino/baixar_open_food_facts.py

Lê o CSV completo do Open Food Facts em streaming (cerca de 1,5 GB compactado),
mantém só os produtos com `en:brazil` em `countries_tags` e grava um CSV pequeno,
com as colunas usadas no treino, em `PASTA_DADOS_TREINO` (padrão `dados_treino/`,
ignorada pelo git). O arquivo completo nunca é gravado em disco.

O app nunca roda este script: ele só serve para reproduzir o treino.

Dados: Open Food Facts (https://world.openfoodfacts.org), licença Open Database
License (ODbL). O recorte gerado é uma obra derivada e segue a mesma licença.
"""

from __future__ import annotations

import csv
import gzip
import io
import os
import sys
import time
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))
from modules.configuracao import CAMPOS_TREINO, validar_configuracao_partida  # noqa: E402

URL_PADRAO = "https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz"
# Identificação genérica pedida pelo Open Food Facts para clientes automáticos.
USER_AGENT = "desafio-ia-treino/0.1"
PAIS = "en:brazil"
COLUNAS = [
    "code",
    "product_name",
    "abbreviated_product_name",
    "generic_name",
    "quantity",
    "brands",
    "categories_tags",
    "main_category",
    "nova_group",
    "pnns_groups_2",
]
NOME_ARQUIVO = "open_food_facts_brasil.csv"


def pasta_dados_treino() -> Path:
    raiz = Path(__file__).resolve().parent.parent.parent
    return raiz / validar_configuracao_partida(CAMPOS_TREINO).pasta_dados_treino


def filtrar_brasil(linhas: io.TextIOBase, saida: io.TextIOBase) -> tuple[int, int]:
    """Copia para `saida` só os produtos do Brasil. Devolve (lidos, mantidos)."""
    csv.field_size_limit(sys.maxsize if sys.maxsize < 2**31 else 2**31 - 1)
    leitor = csv.DictReader(linhas, delimiter="\t", quoting=csv.QUOTE_NONE)
    escritor = csv.DictWriter(saida, fieldnames=COLUNAS, extrasaction="ignore")
    escritor.writeheader()
    lidos = mantidos = 0
    for linha in leitor:
        lidos += 1
        if lidos % 500_000 == 0:
            print(f"  {lidos} produtos lidos, {mantidos} do Brasil", flush=True)
        if PAIS not in (linha.get("countries_tags") or "").split(","):
            continue
        if not (linha.get("product_name") or "").strip():
            continue
        escritor.writerow({c: (linha.get(c) or "").strip() for c in COLUNAS})
        mantidos += 1
    return lidos, mantidos


def main() -> int:
    url = os.getenv("OPEN_FOOD_FACTS_URL", URL_PADRAO)
    pasta = pasta_dados_treino()
    pasta.mkdir(parents=True, exist_ok=True)
    destino = pasta / NOME_ARQUIVO
    temporario = destino.with_suffix(".parcial")

    print(f"Baixando {url} em streaming (filtro: {PAIS})", flush=True)
    inicio = time.monotonic()
    pedido = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(pedido, timeout=120) as resposta:  # noqa: S310
        descompactado = gzip.GzipFile(fileobj=resposta)
        texto = io.TextIOWrapper(descompactado, encoding="utf-8", errors="replace", newline="")
        with temporario.open("w", encoding="utf-8", newline="") as saida:
            lidos, mantidos = filtrar_brasil(texto, saida)
    temporario.replace(destino)

    minutos = (time.monotonic() - inicio) / 60
    print(f"{lidos} produtos lidos, {mantidos} do Brasil, em {minutos:.1f} min -> {destino}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
