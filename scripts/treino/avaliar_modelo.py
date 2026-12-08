"""Mede o modelo próprio no conjunto de avaliação (itens reais de NFC-e, rotulados à mão).

Uso (a partir da raiz do repositório):

    python scripts/treino/avaliar_modelo.py

Mostra, para o modelo salvo em `modules/ai_categorizer/modelo/` (ou em
`MODELO_PROPRIO_PASTA`): acerto da categoria de gasto, acerto do grupo NOVA e taxa de
"Não identificado", no limite de certeza do modelo e em uma tabela de limites.
Não usa internet.
"""

from __future__ import annotations

import csv
import sys
from dataclasses import dataclass
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from modules.ai_categorizer.modelo_proprio import (  # noqa: E402
    ModeloItens,
    carregar_modelo,
    normalizar_texto_item,
)
from modules.ai_categorizer.schemas import CategoriaFinanceira, ClassificacaoNOVA  # noqa: E402

ARQUIVO_AVALIACAO = RAIZ / "tests" / "fixtures" / "avaliacao_itens_reais.csv"
LIMITES_CANDIDATOS = [round(0.05 * i, 2) for i in range(0, 19)]
# Acerto mínimo da categoria no conjunto de avaliação: o modelo não pode ficar pior
# que isso só para deixar mais itens como "Não identificado".
PISO_ACERTO_CATEGORIA = 0.80


@dataclass
class ItemAvaliacao:
    descricao: str
    categoria: CategoriaFinanceira
    nova: ClassificacaoNOVA


@dataclass
class Medicao:
    limite: float
    total: int
    acertos_categoria: int
    erros_categoria: int  # respondeu uma categoria errada (não conta "Não identificado")
    nao_identificados: int
    total_nova: int  # itens com grupo NOVA (alimentos)
    acertos_nova: int

    @property
    def acerto_categoria(self) -> float:
        return self.acertos_categoria / self.total if self.total else 0.0

    @property
    def acerto_nova(self) -> float:
        return self.acertos_nova / self.total_nova if self.total_nova else 0.0

    @property
    def taxa_nao_identificado(self) -> float:
        return self.nao_identificados / self.total if self.total else 0.0

    @property
    def saldo(self) -> int:
        """Acertos menos erros: uma resposta errada custa tanto quanto uma certa vale."""
        return self.acertos_categoria - self.erros_categoria


def ler_conjunto_avaliacao(arquivo: Path = ARQUIVO_AVALIACAO) -> list[ItemAvaliacao]:
    with arquivo.open(encoding="utf-8", newline="") as entrada:
        linhas = (linha for linha in entrada if linha.strip() and not linha.startswith("#"))
        return [
            ItemAvaliacao(
                descricao=linha["descricao"],
                categoria=CategoriaFinanceira(linha["categoria"]),
                nova=ClassificacaoNOVA(linha["nova"]),
            )
            for linha in csv.DictReader(linhas, delimiter=";")
        ]


def textos_proibidos_no_treino(itens: list[ItemAvaliacao]) -> set[str]:
    """Textos normalizados do conjunto de avaliação, que não podem aparecer no treino."""
    return {normalizar_texto_item(item.descricao) for item in itens}


def medir(modelo: ModeloItens, itens: list[ItemAvaliacao], limite: float) -> Medicao:
    previsoes = modelo.prever([item.descricao for item in itens], limite=limite)
    acertos = erros = nao_ident = total_nova = acertos_nova = 0
    for item, prev in zip(itens, previsoes, strict=True):
        if prev.categoria_financeira == CategoriaFinanceira.NAO_IDENTIFICADO:
            nao_ident += 1
        elif prev.categoria_financeira == item.categoria:
            acertos += 1
        else:
            erros += 1
        if item.nova != ClassificacaoNOVA.NAO_APLICAVEL:
            total_nova += 1
            acertos_nova += prev.classificacao_nutricional == item.nova
    return Medicao(limite, len(itens), acertos, erros, nao_ident, total_nova, acertos_nova)


def escolher_limite(modelo: ModeloItens, itens: list[ItemAvaliacao]) -> float:
    """Limite com o maior saldo (acertos menos erros de categoria), sem cair abaixo do piso.

    Subir o limite troca palpites por "Não identificado". Isso só compensa quando elimina
    mais erros do que acertos, e por isso a regra busca o maior saldo. Entre limites
    empatados, fica o maior (o mais cauteloso). Limites com acerto abaixo do piso
    (`PISO_ACERTO_CATEGORIA`) não entram; se nenhum chega ao piso, fica o de maior acerto.
    """
    medicoes = [medir(modelo, itens, limite) for limite in LIMITES_CANDIDATOS]
    no_piso = [m for m in medicoes if m.acerto_categoria >= PISO_ACERTO_CATEGORIA]
    if not no_piso:
        melhor = max(m.acerto_categoria for m in medicoes)
        return min(m.limite for m in medicoes if m.acerto_categoria == melhor)
    melhor_saldo = max(m.saldo for m in no_piso)
    return max(m.limite for m in no_piso if m.saldo == melhor_saldo)


def tabela_markdown(modelo: ModeloItens, itens: list[ItemAvaliacao]) -> str:
    linhas = [
        "| Limite | Acerto categoria | Acerto NOVA | Não identificado | Erros de categoria |",
        "|---|---|---|---|---|",
    ]
    for limite in LIMITES_CANDIDATOS:
        m = medir(modelo, itens, limite)
        linhas.append(
            f"| {limite:.2f} | {m.acertos_categoria}/{m.total} ({m.acerto_categoria:.0%}) "
            f"| {m.acertos_nova}/{m.total_nova} ({m.acerto_nova:.0%}) "
            f"| {m.nao_identificados}/{m.total} ({m.taxa_nao_identificado:.0%}) "
            f"| {m.erros_categoria} |"
        )
    return "\n".join(linhas)


def detalhar(modelo: ModeloItens, itens: list[ItemAvaliacao]) -> str:
    previsoes = modelo.prever([item.descricao for item in itens])
    linhas = []
    for item, prev in zip(itens, previsoes, strict=True):
        marca = "ok" if prev.categoria_financeira == item.categoria else "--"
        linhas.append(
            f"{marca} {item.descricao[:42]:42} {prev.categoria_financeira.value:22} "
            f"({prev.certeza_categoria:.2f}) esperado {item.categoria.value}; "
            f"NOVA {prev.classificacao_nutricional.value} ({prev.certeza_nova:.2f}), "
            f"esperado {item.nova.value}"
        )
    return "\n".join(linhas)


def main() -> int:
    modelo = carregar_modelo()
    if modelo is None:
        print("Modelo não encontrado. Rode scripts/treino/treinar_modelo.py.")
        return 1
    itens = ler_conjunto_avaliacao()
    m = medir(modelo, itens, modelo.limite_certeza)
    print(f"Modelo {modelo.versao}, limite de certeza {modelo.limite_certeza:.2f}")
    print(f"Conjunto de avaliação: {len(itens)} itens ({ARQUIVO_AVALIACAO.name})")
    print(f"Acerto da categoria: {m.acertos_categoria}/{m.total} ({m.acerto_categoria:.0%})")
    print(f"Acerto do grupo NOVA: {m.acertos_nova}/{m.total_nova} ({m.acerto_nova:.0%})")
    print(f"Não identificado: {m.nao_identificados}/{m.total} ({m.taxa_nao_identificado:.0%})")
    print()
    print(tabela_markdown(modelo, itens))
    print()
    print(detalhar(modelo, itens))
    return 0


if __name__ == "__main__":
    sys.exit(main())
