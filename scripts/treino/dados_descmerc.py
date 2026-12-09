"""Transforma a DESCMERC em exemplos de treino só de categoria (experimento do plano 006).

A DESCMERC (https://github.com/vinidiol/descmerc, CC0 1.0) tem descrições de mercadorias
tiradas de NF-e, com o código NCM e um rótulo de especialistas (`Item`). Ela não traz a
escala NOVA: os exemplos gerados aqui têm `nova=None` e só entram no ajuste da categoria.

- `mapa_ncm.csv` diz qual categoria de gasto cada rótulo e prefixo de NCM recebe, ou
  "fora" quando a posição é ambígua. Vale a linha com o prefixo mais longo.
- `exemplos_descmerc` aplica o mapa e junta as descrições repetidas.
- `amostrar_por_categoria` limita quantos exemplos entram por categoria, com a mesma
  cota para cada linha do mapa, para a DESCMERC não dominar as outras fontes.

O arquivo bruto é baixado por `baixar_descmerc.py` e nunca é lido pelo app.
"""

from __future__ import annotations

import csv
import random
import sys
from collections import Counter, defaultdict
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from modules.ai_categorizer.modelo_proprio import normalizar_texto_item  # noqa: E402
from modules.ai_categorizer.schemas import CategoriaFinanceira  # noqa: E402
from scripts.treino.dados_treino import Exemplo, _linhas_csv  # noqa: E402

ARQUIVO_MAPA_NCM = Path(__file__).resolve().parent / "mapa_ncm.csv"
FONTE = "descmerc"
FORA = "fora"
# Rótulos dos especialistas (coluna `Item`).
ITENS_DESCMERC = {
    "30": "cachaças e destilados",
    "31": "vinhos e fermentados",
    "38": "perfumaria, higiene pessoal e cosméticos",
    "39": "limpeza",
    "40": "alimentos",
    "41": "material de construção",
    "42": "material elétrico",
}
COLUNAS = ["XPROD", "NCM", "rotulo", "Item"]


@dataclass(frozen=True)
class RegraNcm:
    """Uma linha do mapa: rótulo, prefixo de NCM e a categoria (None = fica de fora)."""

    item: str
    ncm: str
    categoria: CategoriaFinanceira | None
    motivo: str

    @property
    def chave(self) -> str:
        return f"{self.item}:{self.ncm or '*'}"


def ler_mapa_ncm(arquivo: Path = ARQUIVO_MAPA_NCM) -> list[RegraNcm]:
    """Lê e valida o mapa. Erro no arquivo interrompe o treino com mensagem clara."""
    regras: list[RegraNcm] = []
    vistos: set[tuple[str, str]] = set()
    for linha in _linhas_csv(arquivo):
        item = (linha.get("item") or "").strip()
        ncm = (linha.get("ncm") or "").strip()
        categoria = (linha.get("categoria") or "").strip()
        motivo = (linha.get("motivo") or "").strip()
        onde = f"{arquivo.name}, linha {item};{ncm}"
        if item not in ITENS_DESCMERC:
            raise ValueError(f"{onde}: rótulo desconhecido da DESCMERC.")
        if ncm and (not ncm.isdigit() or len(ncm) > 8):
            raise ValueError(f"{onde}: o NCM é um prefixo de até 8 dígitos.")
        if not motivo:
            raise ValueError(f"{onde}: toda linha do mapa precisa de um motivo.")
        if (item, ncm) in vistos:
            raise ValueError(f"{onde}: linha repetida.")
        vistos.add((item, ncm))
        if categoria == FORA:
            destino = None
        else:
            destino = CategoriaFinanceira(categoria)
            if destino == CategoriaFinanceira.NAO_IDENTIFICADO:
                raise ValueError(f'{onde}: use "{FORA}" para deixar a posição de fora.')
        regras.append(RegraNcm(item, ncm, destino, motivo))
    sem_regra_geral = set(ITENS_DESCMERC) - {r.item for r in regras if not r.ncm}
    if sem_regra_geral:
        raise ValueError(f"{arquivo.name}: falta a linha geral (NCM vazio) de {sem_regra_geral}.")
    return regras


def normalizar_ncm(ncm: str) -> str:
    """NCM com 8 dígitos. A base perde o zero à esquerda ("4069010" é "04069010")."""
    ncm = (ncm or "").strip()
    if not ncm.isdigit() or len(ncm) not in (7, 8):
        return ""
    return ncm.zfill(8)


def regra_para(regras: list[RegraNcm], item: str, ncm: str) -> RegraNcm | None:
    """A linha do mapa que vale: mesmo rótulo e o prefixo de NCM mais longo."""
    codigo = normalizar_ncm(ncm)
    candidatas = [r for r in regras if r.item == item and codigo.startswith(r.ncm)]
    return max(candidatas, key=lambda r: len(r.ncm)) if candidatas else None


def ler_descmerc(arquivo: Path) -> Iterator[dict[str, str]]:
    """Linhas da base (texto separado por tabulação, UTF-8 com BOM)."""
    with arquivo.open(encoding="utf-8-sig", newline="") as entrada:
        yield from csv.DictReader(entrada, delimiter="\t")


def _grupo(texto_normalizado: str) -> str:
    """Produtos parecidos (mesmas duas primeiras palavras) ficam juntos na divisão."""
    return f"{FONTE}:{' '.join(texto_normalizado.split()[:2])}"


def exemplos_descmerc(
    linhas: Iterable[dict[str, str]], regras: list[RegraNcm]
) -> tuple[list[Exemplo], Counter]:
    """Aplica o mapa e devolve (exemplos só de categoria, contagem do que aconteceu).

    Descrições iguais depois da normalização viram um exemplo só; se a mesma descrição
    cair em categorias diferentes, ela é descartada. O `estrato` de cada exemplo é a
    linha do mapa que o aceitou.
    """
    contagem: Counter = Counter()
    por_texto: dict[str, Exemplo | None] = {}
    regra_em_cache: dict[tuple[str, str], RegraNcm | None] = {}
    for linha in linhas:
        contagem["linhas"] += 1
        descricao = (linha.get("XPROD") or "").strip()
        chave = ((linha.get("Item") or "").strip(), (linha.get("NCM") or "").strip())
        if chave not in regra_em_cache:
            regra_em_cache[chave] = regra_para(regras, *chave)
        regra = regra_em_cache[chave]
        if regra is None or regra.categoria is None:
            contagem["fora_do_mapa"] += 1
            continue
        texto = normalizar_texto_item(descricao)
        if len(texto) < 3:
            contagem["sem_descricao"] += 1
            continue
        if texto not in por_texto:
            por_texto[texto] = Exemplo(
                descricao, regra.categoria, None, _grupo(texto), FONTE, regra.chave
            )
            continue
        contagem["repetidas"] += 1
        anterior = por_texto[texto]
        if anterior is not None and anterior.categoria != regra.categoria:
            por_texto[texto] = None
    exemplos = [e for e in por_texto.values() if e is not None]
    contagem["categorias_em_conflito"] = len(por_texto) - len(exemplos)
    contagem["exemplos"] = len(exemplos)
    return exemplos, contagem


def amostrar_por_categoria(
    exemplos: list[Exemplo], por_categoria: int, semente: int
) -> list[Exemplo]:
    """Até `por_categoria` exemplos de cada categoria, repartidos entre as linhas do mapa.

    Dentro da categoria, a cota de cada linha do mapa (`estrato`) é proporcional à raiz
    quadrada do seu tamanho: um meio-termo entre cota igual (que daria ao pão de forma o
    mesmo espaço dos queijos) e proporcional (em que os 50 mil vinhos tomariam o lugar dos
    sucos e refrigerantes em Bebidas). Mesma semente, mesma amostra.
    """
    rng = random.Random(semente)
    por_estrato: dict[CategoriaFinanceira, dict[str, list[Exemplo]]] = defaultdict(dict)
    for exemplo in exemplos:
        if exemplo.categoria is None:
            raise ValueError(f"Exemplo sem categoria na amostra: {exemplo.texto!r}.")
        por_estrato[exemplo.categoria].setdefault(exemplo.estrato, []).append(exemplo)
    amostra: list[Exemplo] = []
    for categoria in sorted(por_estrato, key=lambda c: c.value):
        estratos = por_estrato[categoria]
        restante = por_categoria
        # Dos menores para os maiores: o que um estrato pequeno não preenche fica para os outros.
        ordem = sorted(estratos, key=lambda nome: (len(estratos[nome]), nome))
        pesos = [len(estratos[nome]) ** 0.5 for nome in ordem]
        for posicao, nome in enumerate(ordem):
            cota = round(restante * pesos[posicao] / sum(pesos[posicao:]))
            escolhidos = estratos[nome]
            if len(escolhidos) > cota:
                escolhidos = rng.sample(escolhidos, cota)
            amostra.extend(escolhidos)
            restante -= len(escolhidos)
    return amostra
