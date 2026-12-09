"""Experimento do plano 006: a DESCMERC melhora a categoria de gasto do modelo próprio?

Uso (a partir da raiz do repositório, depois de `baixar_open_food_facts.py` e
`baixar_descmerc.py`):

    python scripts/treino/experimento_descmerc.py             # compara com e sem a DESCMERC
    python scripts/treino/experimento_descmerc.py --base      # números da base
    python scripts/treino/experimento_descmerc.py --amostras  # descrições de cada linha do mapa

O experimento não grava modelo nenhum: só mede e imprime as tabelas.

1. Monta os exemplos atuais (Open Food Facts + listas próprias) com a mesma semente do
   treino e separa os mesmos 15% de produtos.
2. Converte a DESCMERC em exemplos só de categoria (`dados_descmerc.py`), tira os iguais
   a itens do conjunto de avaliação e separa 15% dos grupos de produtos.
3. Para cada tamanho de amostra (`AMOSTRAS_POR_CATEGORIA`), treina com os exemplos atuais
   mais a amostra e mede nos produtos separados das duas origens.
4. Escolhe o tamanho **só pelos produtos separados** (`escolher_configuracao`).
5. Só então treina a configuração escolhida com todos os exemplos e mede no conjunto de
   avaliação, ao lado do treino sem a DESCMERC e do modelo versionado.

A decisão (entra ou não entra) segue a regra do plano 006 e é de quem lê a tabela.
"""

from __future__ import annotations

import argparse
import random
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

RAIZ = Path(__file__).resolve().parents[2]
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from modules.ai_categorizer.modelo_proprio import (  # noqa: E402
    ModeloItens,
    carregar_modelo,
    normalizar_texto_item,
)
from modules.ai_categorizer.schemas import CategoriaFinanceira  # noqa: E402
from scripts.treino.avaliar_modelo import (  # noqa: E402
    Medicao,
    escolher_limite,
    ler_conjunto_avaliacao,
    medir,
    textos_proibidos_no_treino,
)
from scripts.treino.baixar_descmerc import arquivo_descmerc  # noqa: E402
from scripts.treino.baixar_open_food_facts import NOME_ARQUIVO, pasta_dados_treino  # noqa: E402
from scripts.treino.dados_descmerc import (  # noqa: E402
    ITENS_DESCMERC,
    amostrar_por_categoria,
    exemplos_descmerc,
    ler_descmerc,
    ler_mapa_ncm,
    normalizar_ncm,
    regra_para,
)
from scripts.treino.dados_treino import Exemplo, ler_open_food_facts, montar_exemplos  # noqa: E402
from scripts.treino.treinar_modelo import (  # noqa: E402
    FRACAO_TESTE,
    SEMENTE,
    acerto_em_exemplos,
    dividir_por_grupo,
    remover_itens_de_avaliacao,
    treinar,
)

# Tamanhos de amostra testados (exemplos da DESCMERC por categoria; 0 = sem a DESCMERC).
AMOSTRAS_POR_CATEGORIA = [0, 1000, 3000, 10000]
# Quantos exemplos separados da DESCMERC, por categoria, medem cada configuração.
SEPARADOS_POR_CATEGORIA = 2000
# Perda máxima aceita nos produtos separados das fontes atuais (ver `escolher_configuracao`).
PERDA_MAXIMA_FONTES_ATUAIS = 0.005


def acerto_medio_por_categoria(modelo: ModeloItens, exemplos: list[Exemplo]) -> float:
    """Média do acerto de cada categoria (todas pesam o mesmo), sem limite de certeza."""
    previsoes = modelo.prever([e.texto for e in exemplos], limite=0.0)
    certos: Counter = Counter()
    total: Counter = Counter()
    for exemplo, previsao in zip(exemplos, previsoes, strict=True):
        total[exemplo.categoria] += 1
        certos[exemplo.categoria] += previsao.categoria_financeira == exemplo.categoria
    return sum(certos[c] / total[c] for c in total) / len(total) if total else 0.0


def escolher_configuracao(resultados: list[dict]) -> dict:
    """Escolhe o tamanho da amostra olhando só os produtos separados do treino.

    Regra fixada antes de rodar: entre as configurações com a DESCMERC que não perdem
    mais de `PERDA_MAXIMA_FONTES_ATUAIS` no acerto da categoria dos produtos separados
    das fontes atuais (em relação ao treino sem ela), fica a de maior acerto médio por
    categoria nos exemplos separados da DESCMERC. Se nenhuma respeita a perda máxima,
    fica a de menor perda. O conjunto de avaliação não participa.
    """
    sem = next(r for r in resultados if r["por_categoria"] == 0)
    com = [r for r in resultados if r["por_categoria"] > 0]
    piso = sem["atuais"]["acerto_categoria"] - PERDA_MAXIMA_FONTES_ATUAIS
    aceitas = [r for r in com if r["atuais"]["acerto_categoria"] >= piso]
    if not aceitas:
        return max(com, key=lambda r: r["atuais"]["acerto_categoria"])
    return max(aceitas, key=lambda r: r["descmerc_medio"])


def _exemplos_atuais(proibidos: set[str]) -> list[Exemplo]:
    arquivo_off = pasta_dados_treino() / NOME_ARQUIVO
    if not arquivo_off.is_file():
        raise SystemExit("Rode antes: python scripts/treino/baixar_open_food_facts.py")
    exemplos, _ = remover_itens_de_avaliacao(
        montar_exemplos(ler_open_food_facts(arquivo_off), SEMENTE), proibidos
    )
    return exemplos


def _arquivo_da_base() -> Path:
    arquivo = arquivo_descmerc()
    if arquivo is None:
        raise SystemExit("Rode antes: python scripts/treino/baixar_descmerc.py")
    return arquivo


def descrever_base() -> None:
    """Etapa 1 do plano: linhas por rótulo, por capítulo NCM, repetidas e iguais à avaliação."""
    linhas = list(ler_descmerc(_arquivo_da_base()))
    regras = ler_mapa_ncm()
    proibidos = textos_proibidos_no_treino(ler_conjunto_avaliacao())
    por_item: Counter = Counter()
    por_capitulo: dict[str, Counter] = defaultdict(Counter)
    descricoes: set[str] = set()
    normalizadas: set[str] = set()
    iguais_avaliacao: set[str] = set()
    linhas_iguais = ncm_invalido = 0
    for linha in linhas:
        item = (linha.get("Item") or "").strip()
        ncm = normalizar_ncm(linha.get("NCM") or "")
        por_item[item] += 1
        por_capitulo[item][ncm[:2] or "inválido"] += 1
        ncm_invalido += not ncm
        descricao = (linha.get("XPROD") or "").strip()
        descricoes.add(descricao)
        texto = normalizar_texto_item(descricao)
        normalizadas.add(texto)
        if texto in proibidos:
            linhas_iguais += 1
            iguais_avaliacao.add(texto)
    print(f"Linhas: {len(linhas)}; NCM inválido (não tem 7 ou 8 dígitos): {ncm_invalido}")
    print(f"Descrições distintas: {len(descricoes)} ({len(linhas) - len(descricoes)} repetidas)")
    print(f"Distintas depois de normalizar_texto_item: {len(normalizadas)}")
    print(
        f"Iguais a itens do conjunto de avaliação: {linhas_iguais} linhas,"
        f" {len(iguais_avaliacao)} de {len(proibidos)} itens distintos"
    )
    for item, nome in ITENS_DESCMERC.items():
        capitulos = ", ".join(f"{c}: {n}" for c, n in por_capitulo[item].most_common(8))
        print(f"  {item} {nome}: {por_item[item]} linhas; capítulos NCM -> {capitulos}")
    exemplos, contagem = exemplos_descmerc(linhas, regras)
    print("Depois do mapa:", dict(contagem))
    print(
        "  por categoria:",
        dict(Counter(e.categoria.value for e in exemplos if e.categoria is not None)),
    )


def mostrar_amostras(quantas: int) -> None:
    """Descrições sorteadas de cada linha do mapa, para revisar o mapa a olho."""
    regras = ler_mapa_ncm()
    por_regra: dict[str, list[str]] = defaultdict(list)
    for linha in ler_descmerc(_arquivo_da_base()):
        regra = regra_para(regras, (linha.get("Item") or "").strip(), linha.get("NCM") or "")
        if regra is not None:
            por_regra[regra.chave].append((linha.get("XPROD") or "").strip())
    rng = random.Random(SEMENTE)
    for regra in regras:
        descricoes = por_regra.get(regra.chave, [])
        destino = regra.categoria.value if regra.categoria else "fora"
        print(f"\n== {regra.chave} -> {destino} ({len(descricoes)} linhas). {regra.motivo}")
        for descricao in rng.sample(descricoes, min(quantas, len(descricoes))):
            print(f"   {descricao[:60]}")


def _linha_avaliacao(nome: str, limite: float, m: Medicao) -> str:
    return (
        f"| {nome} | {limite:.2f} | {m.acertos_categoria}/{m.total} ({m.acerto_categoria:.1%})"
        f" | {m.acertos_nova}/{m.total_nova} ({m.acerto_nova:.1%})"
        f" | {m.nao_identificados}/{m.total} ({m.taxa_nao_identificado:.1%})"
        f" | {m.erros_categoria} |"
    )


def experimento() -> None:
    inicio = time.monotonic()
    itens_avaliacao = ler_conjunto_avaliacao()
    proibidos = textos_proibidos_no_treino(itens_avaliacao)

    atuais = _exemplos_atuais(proibidos)
    treino_atuais, teste_atuais = dividir_por_grupo(atuais, FRACAO_TESTE)
    todos_descmerc, contagem = exemplos_descmerc(ler_descmerc(_arquivo_da_base()), ler_mapa_ncm())
    todos_descmerc, removidos = remover_itens_de_avaliacao(todos_descmerc, proibidos)
    treino_descmerc, teste_descmerc = dividir_por_grupo(todos_descmerc, FRACAO_TESTE)
    separados_descmerc = amostrar_por_categoria(teste_descmerc, SEPARADOS_POR_CATEGORIA, SEMENTE)
    print(f"Exemplos atuais: {len(atuais)} ({len(teste_atuais)} separados)")
    print(f"DESCMERC: {dict(contagem)}; {removidos} removidos por serem iguais à avaliação")
    print(f"  {len(treino_descmerc)} para amostrar, {len(separados_descmerc)} separados para medir")

    print("\nProdutos separados do treino (sem limite de certeza):\n")
    print(
        "| DESCMERC por categoria | Exemplos da DESCMERC | Categoria, fontes atuais"
        " | NOVA, fontes atuais | Categoria, DESCMERC separada | Média por categoria, DESCMERC |"
    )
    print("|---|---|---|---|---|---|")
    resultados: list[dict] = []
    for por_categoria in AMOSTRAS_POR_CATEGORIA:
        amostra = amostrar_por_categoria(treino_descmerc, por_categoria, SEMENTE)
        modelo = ModeloItens(*treinar(treino_atuais + amostra))
        resultado: dict[str, Any] = {
            "por_categoria": por_categoria,
            "exemplos": len(amostra),
            "atuais": acerto_em_exemplos(modelo, teste_atuais, 0.0),
            "descmerc": acerto_em_exemplos(modelo, separados_descmerc, 0.0),
            "descmerc_medio": acerto_medio_por_categoria(modelo, separados_descmerc),
        }
        resultados.append(resultado)
        print(
            f"| {por_categoria} | {len(amostra)} | {resultado['atuais']['acerto_categoria']:.1%}"
            f" | {resultado['atuais']['acerto_nova']:.1%}"
            f" | {resultado['descmerc']['acerto_categoria']:.1%}"
            f" | {resultado['descmerc_medio']:.1%} |",
            flush=True,
        )

    escolhida = escolher_configuracao(resultados)["por_categoria"]
    print(f"\nConfiguração escolhida nos produtos separados: {escolhida} por categoria")

    print(
        "\nConjunto de avaliação (só a configuração escolhida, contra o treino sem a DESCMERC):\n"
    )
    print("| Modelo | Limite | Categoria | NOVA | Não identificado | Erros de categoria |")
    print("|---|---|---|---|---|---|")
    versionado = carregar_modelo()
    # O limite do modelo versionado também é medido, para comparar no mesmo limite.
    limite_versionado = versionado.limite_certeza if versionado is not None else 0.0
    if versionado is not None:
        medicao = medir(versionado, itens_avaliacao, versionado.limite_certeza)
        print(_linha_avaliacao(f"Versionado ({versionado.versao})", medicao.limite, medicao))
    for nome, por_categoria in (
        ("Sem a DESCMERC", 0),
        (f"Com a DESCMERC ({escolhida})", escolhida),
    ):
        amostra = amostrar_por_categoria(todos_descmerc, por_categoria, SEMENTE)
        modelo = ModeloItens(*treinar(atuais + amostra))
        limite = escolher_limite(modelo, itens_avaliacao)
        for candidato in sorted({0.0, limite_versionado, limite}):
            marca = " (limite pela regra)" if candidato == limite else ""
            print(
                _linha_avaliacao(nome + marca, candidato, medir(modelo, itens_avaliacao, candidato))
            )
        erros: Counter = Counter()
        previsoes = modelo.prever([i.descricao for i in itens_avaliacao], limite=limite)
        for item, previsao in zip(itens_avaliacao, previsoes, strict=True):
            if previsao.categoria_financeira not in (
                item.categoria,
                CategoriaFinanceira.NAO_IDENTIFICADO,
            ):
                erros[item.categoria.value] += 1
        print(f"  erros de categoria por categoria esperada ({nome}): {dict(erros)}", flush=True)
    print(f"\nTempo: {(time.monotonic() - inicio) / 60:.1f} min")


def main(argv: list[str] | None = None) -> int:
    analisador = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    analisador.add_argument("--base", action="store_true", help="mostra os números da base")
    analisador.add_argument(
        "--amostras",
        nargs="?",
        const=12,
        type=int,
        metavar="N",
        help="mostra N descrições sorteadas de cada linha do mapa (padrão 12)",
    )
    argumentos = analisador.parse_args(argv)
    if argumentos.base:
        descrever_base()
    elif argumentos.amostras is not None:
        mostrar_amostras(argumentos.amostras)
    else:
        experimento()
    return 0


if __name__ == "__main__":
    sys.exit(main())
