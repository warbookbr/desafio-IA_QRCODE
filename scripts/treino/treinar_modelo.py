"""Treina o modelo próprio de classificação de itens e grava em `modules/ai_categorizer/modelo/`.

Uso (a partir da raiz do repositório, depois de `baixar_open_food_facts.py`):

    python scripts/treino/treinar_modelo.py

Passos:

1. Monta os exemplos (Open Food Facts + listas próprias, com variações no formato da NFC-e)
   e tira qualquer exemplo igual a um item do conjunto de avaliação.
2. Separa 15% dos produtos (com todas as suas variações) para medir o acerto em produtos
   que o modelo não viu, treina no resto e mede.
3. Treina de novo com todos os exemplos, escolhe o limite de certeza no conjunto de
   avaliação e grava o modelo (JSON + NPZ, sem depender da versão do scikit-learn).

Variáveis de ambiente: `PASTA_DADOS_TREINO` (recorte do Open Food Facts, padrão
`dados_treino/`) e `MODELO_PROPRIO_PASTA` (destino, padrão `modules/ai_categorizer/modelo/`).
O treino é reproduzível: mesma entrada e mesma semente, mesmo modelo.
"""

from __future__ import annotations

import hashlib
import random
import sys
import time
from collections import Counter
from datetime import date
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parents[2]
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from sklearn.linear_model import LogisticRegression  # noqa: E402
from threadpoolctl import threadpool_limits  # noqa: E402

from modules.ai_categorizer.modelo_proprio import (  # noqa: E402
    ModeloItens,
    criar_vetorizadores,
    normalizar_texto_item,
    pasta_modelo,
    salvar_modelo,
    vetorizar,
)
from modules.ai_categorizer.schemas import CategoriaFinanceira, ClassificacaoNOVA  # noqa: E402
from scripts.treino.avaliar_modelo import (  # noqa: E402
    escolher_limite,
    ler_conjunto_avaliacao,
    medir,
    textos_proibidos_no_treino,
)
from scripts.treino.baixar_open_food_facts import NOME_ARQUIVO, pasta_dados_treino  # noqa: E402
from scripts.treino.dados_treino import Exemplo, ler_open_food_facts, montar_exemplos  # noqa: E402

SEMENTE = 2026
FRACAO_TESTE = 0.15
# n-gramas de caracteres (com borda de palavra) e palavras inteiras, em espaços separados.
ATRIBUTOS = [
    {"analyzer": "char_wb", "ngram_range": [2, 4], "n_features": 2**14},
    {"analyzer": "word", "ngram_range": [1, 1], "n_features": 2**12},
]
C_REGULARIZACAO = 4.0
# Peso de cada exemplo no ajuste, por fonte. As listas próprias descrevem o que mais
# aparece nas notas (granel, açougue, utilidades) e são pequenas perto do Open Food Facts.
# Quanto o ajuste compensa as classes pequenas (ver `pesos_das_classes`).
EQUILIBRIO_CATEGORIA = 1.0
EQUILIBRIO_NOVA = 0.5
PESO_POR_FONTE: dict[str, float] = {"open_food_facts": 1.0, "granel": 2.0, "nao_alimentos": 1.0}


def remover_itens_de_avaliacao(
    exemplos: list[Exemplo], proibidos: set[str]
) -> tuple[list[Exemplo], int]:
    """Tira do treino qualquer exemplo cujo texto normalizado seja um item de avaliação."""
    mantidos = [e for e in exemplos if normalizar_texto_item(e.texto) not in proibidos]
    return mantidos, len(exemplos) - len(mantidos)


def dividir_por_grupo(
    exemplos: list[Exemplo], fracao_teste: float, semente: int = SEMENTE
) -> tuple[list[Exemplo], list[Exemplo]]:
    """Divide por produto: as variações de um mesmo produto ficam do mesmo lado."""
    grupos = sorted({e.grupo for e in exemplos})
    random.Random(semente).shuffle(grupos)
    teste = set(grupos[: int(len(grupos) * fracao_teste)])
    return [e for e in exemplos if e.grupo not in teste], [e for e in exemplos if e.grupo in teste]


def pesos_das_classes(rotulos: list[str], equilibrio: float) -> dict[str, float]:
    """Peso de cada classe: (total / (classes * exemplos da classe)) elevado a `equilibrio`.

    Com 1, todas as classes pesam o mesmo no ajuste (o "balanced" do scikit-learn); com 0,
    cada exemplo pesa o mesmo e as classes grandes dominam. Valores no meio compensam em
    parte as classes pequenas.
    """
    contagem = Counter(rotulos)
    total, classes = len(rotulos), len(contagem)
    return {c: (total / (classes * n)) ** equilibrio for c, n in contagem.items()}


def _ajustar(
    exemplos: list[Exemplo], rotulos: list[str], vetorizadores, equilibrio: float
) -> LogisticRegression:
    """Ajusta uma regressão, com peso por classe e peso de cada exemplo pela fonte."""
    matriz = vetorizar(vetorizadores, [normalizar_texto_item(e.texto) for e in exemplos])
    pesos = np.array([PESO_POR_FONTE.get(e.fonte, 1.0) for e in exemplos])
    modelo = LogisticRegression(
        C=C_REGULARIZACAO, max_iter=2000, class_weight=pesos_das_classes(rotulos, equilibrio)
    )
    # Uma thread só: com matrizes esparsas, várias threads deixam o ajuste mais lento.
    with threadpool_limits(limits=1):
        modelo.fit(matriz, rotulos, sample_weight=pesos)
    return modelo


def treinar(exemplos: list[Exemplo], atributos: list[dict] | None = None) -> tuple[dict, dict]:
    """Treina as duas regressões e devolve (metadados, pesos) no formato de `salvar_modelo`.

    O limite de certeza fica em 0 e a versão é provisória; `main` completa os dois.
    """
    atributos = atributos or ATRIBUTOS
    vetorizadores = criar_vetorizadores(atributos)
    com_categoria = [e for e in exemplos if e.categoria is not None]
    alimentos_com_nova = [
        e for e in exemplos if e.nova is not None and e.nova != ClassificacaoNOVA.NAO_APLICAVEL
    ]
    reg_cat = _ajustar(
        com_categoria,
        [e.categoria.value for e in com_categoria if e.categoria is not None],
        vetorizadores,
        EQUILIBRIO_CATEGORIA,
    )
    reg_nova = _ajustar(
        alimentos_com_nova,
        [e.nova.value for e in alimentos_com_nova if e.nova is not None],
        vetorizadores,
        EQUILIBRIO_NOVA,
    )
    pesos = {
        "coef_categoria": reg_cat.coef_.astype(np.float16),
        "intercepto_categoria": reg_cat.intercept_.astype(np.float32),
        "coef_nova": reg_nova.coef_.astype(np.float16),
        "intercepto_nova": reg_nova.intercept_.astype(np.float32),
    }
    metadados = {
        "versao": "provisoria",
        "limite_certeza": 0.0,
        "atributos": atributos,
        "classes_categoria": [str(c) for c in reg_cat.classes_],
        "classes_nova": [str(c) for c in reg_nova.classes_],
    }
    return metadados, pesos


def versao_dos_pesos(pesos: dict[str, np.ndarray], dia: date) -> str:
    resumo = hashlib.sha256()
    for nome in sorted(pesos):
        resumo.update(pesos[nome].tobytes())
    return f"{dia.isoformat()}-{resumo.hexdigest()[:8]}"


def acerto_em_exemplos(
    modelo: ModeloItens, exemplos: list[Exemplo], limite: float = 0.0
) -> dict[str, float]:
    """Acerto nos exemplos que têm cada rótulo. "Não identificado" conta como erro."""
    previsoes = modelo.prever([e.texto for e in exemplos], limite=limite)
    cat_ok = cat_n = nao_ident = nova_ok = nova_n = 0
    for exemplo, previsao in zip(exemplos, previsoes, strict=True):
        if exemplo.categoria is not None:
            cat_n += 1
            cat_ok += previsao.categoria_financeira == exemplo.categoria
            nao_ident += previsao.categoria_financeira == CategoriaFinanceira.NAO_IDENTIFICADO
        if exemplo.nova is not None:
            nova_n += 1
            nova_ok += previsao.classificacao_nutricional == exemplo.nova
    return {
        "limite": limite,
        "acerto_categoria": round(cat_ok / cat_n, 4) if cat_n else 0.0,
        "taxa_nao_identificado": round(nao_ident / cat_n, 4) if cat_n else 0.0,
        "exemplos_categoria": cat_n,
        "acerto_nova": round(nova_ok / nova_n, 4) if nova_n else 0.0,
        "exemplos_nova": nova_n,
    }


def main() -> int:
    inicio = time.monotonic()
    arquivo_off = pasta_dados_treino() / NOME_ARQUIVO
    if not arquivo_off.is_file():
        print(f"Recorte do Open Food Facts não encontrado em {arquivo_off}.")
        print("Rode antes: python scripts/treino/baixar_open_food_facts.py")
        return 1

    linhas_off = ler_open_food_facts(arquivo_off)
    itens_avaliacao = ler_conjunto_avaliacao()
    exemplos, removidos = remover_itens_de_avaliacao(
        montar_exemplos(linhas_off, SEMENTE), textos_proibidos_no_treino(itens_avaliacao)
    )
    print(f"Open Food Facts: {len(linhas_off)} produtos do Brasil no recorte")
    print(f"Exemplos de treino: {len(exemplos)} ({removidos} removidos por serem de avaliação)")
    print("  por fonte:", dict(Counter(e.fonte for e in exemplos)))
    print("  por categoria:", dict(Counter(e.categoria.value for e in exemplos if e.categoria)))
    print("  por grupo NOVA:", dict(Counter(e.nova.value for e in exemplos if e.nova)))

    treino, teste = dividir_por_grupo(exemplos, FRACAO_TESTE)
    modelo_parcial = ModeloItens(*treinar(treino))

    metadados, pesos = treinar(exemplos)
    modelo = ModeloItens(metadados, pesos)
    limite = escolher_limite(modelo, itens_avaliacao)
    medicao = medir(modelo, itens_avaliacao, limite)
    acerto_teste = [
        acerto_em_exemplos(modelo_parcial, teste, 0.0),
        acerto_em_exemplos(modelo_parcial, teste, limite),
    ]
    print("Produtos separados (nunca vistos no treino), sem limite e com o limite escolhido:")
    for linha in acerto_teste:
        print(f"  {linha}")
    hoje = date.today()
    metadados.update(
        {
            "versao": versao_dos_pesos(pesos, hoje),
            "limite_certeza": limite,
            "treinado_em": hoje.isoformat(),
            "fontes": {
                "open_food_facts": {
                    "licenca": "ODbL 1.0",
                    "url": "https://world.openfoodfacts.org",
                    "produtos_no_recorte": len(linhas_off),
                },
                "listas_proprias": [
                    "scripts/treino/itens_granel.csv",
                    "scripts/treino/nao_alimentos.csv",
                ],
            },
            "exemplos_de_treino": len(exemplos),
            "medicao_produtos_separados": acerto_teste,
            "medicao_conjunto_avaliacao": {
                "itens": medicao.total,
                "acerto_categoria": round(medicao.acerto_categoria, 4),
                "acerto_nova": round(medicao.acerto_nova, 4),
                "taxa_nao_identificado": round(medicao.taxa_nao_identificado, 4),
            },
        }
    )
    destino = pasta_modelo()
    salvar_modelo(destino, metadados, pesos)
    tamanho = sum(arquivo.stat().st_size for arquivo in destino.glob("modelo_itens.*"))
    print(f"Limite de certeza escolhido no conjunto de avaliação: {limite:.2f}")
    print(
        f"Conjunto de avaliação ({medicao.total} itens): categoria {medicao.acerto_categoria:.0%},"
        f" NOVA {medicao.acerto_nova:.0%}, não identificado {medicao.taxa_nao_identificado:.0%}"
    )
    print(f"Modelo {metadados['versao']} gravado em {destino} ({tamanho / 1024:.0f} KB)")
    print(f"Tempo: {(time.monotonic() - inicio) / 60:.1f} min")
    return 0


if __name__ == "__main__":
    sys.exit(main())
