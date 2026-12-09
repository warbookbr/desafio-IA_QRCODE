"""Modelo próprio de classificação de itens: n-gramas de caracteres + regressão logística.

O modelo é treinado por `scripts/treino/treinar_modelo.py` e fica em
`modules/ai_categorizer/modelo/` em dois arquivos que não dependem da versão do
scikit-learn:

- `modelo_itens.json`: versão, configuração dos n-gramas, classes e limite de certeza;
- `modelo_itens.npz`: pesos da regressão logística (matrizes do NumPy).

Na execução só se usa o `HashingVectorizer` do scikit-learn, que não guarda estado
(o mesmo texto vira sempre os mesmos índices), e uma multiplicação de matrizes.
Nada é baixado: sem os arquivos, `carregar_modelo` devolve None e o classificador
usa o plano B por regras.
"""

from __future__ import annotations

import json
import os
import re
import threading
import unicodedata
from pathlib import Path

import numpy as np
from scipy import sparse
from sklearn.feature_extraction.text import HashingVectorizer

from modules.ai_categorizer.schemas import (
    CategoriaFinanceira,
    ClassificacaoNOVA,
    PrevisaoModelo,
)

PASTA_MODELO_PADRAO = Path(__file__).resolve().parent / "modelo"
NOME_METADADOS = "modelo_itens.json"
NOME_PESOS = "modelo_itens.npz"

CATEGORIAS_NAO_ALIMENTO = {
    CategoriaFinanceira.LIMPEZA_HIGIENE,
    CategoriaFinanceira.UTILIDADES_OUTROS,
}

_CODIGO = re.compile(r"^\d{4,}$")
_DIGITOS = re.compile(r"\d+")
_NAO_ALFANUMERICO = re.compile(r"[^A-Z0-9]+")


def normalizar_texto_item(descricao: str) -> str:
    """Põe a descrição no formato que o modelo vê, no treino e na execução.

    Maiúsculas, sem acento, só letras e números; códigos do produto (4 dígitos ou
    mais, sozinhos) saem; os demais números viram "0", para "2L" e "500G" contarem
    como embalagem e não como valores diferentes.
    """
    sem_acento = unicodedata.normalize("NFKD", descricao)
    sem_acento = "".join(c for c in sem_acento if not unicodedata.combining(c))
    texto = _NAO_ALFANUMERICO.sub(" ", sem_acento.upper())
    palavras = [p for p in texto.split() if not _CODIGO.match(p)]
    return " ".join(_DIGITOS.sub("0", p) for p in palavras)


def criar_vetorizadores(config: list[dict]) -> list[HashingVectorizer]:
    """Cria os vetorizadores descritos nos metadados do modelo."""
    return [
        HashingVectorizer(
            analyzer=item["analyzer"],
            ngram_range=tuple(item["ngram_range"]),
            n_features=int(item["n_features"]),
            alternate_sign=False,
            lowercase=False,
            norm="l2",
        )
        for item in config
    ]


def vetorizar(vetorizadores: list[HashingVectorizer], textos: list[str]) -> sparse.csr_matrix:
    """Transforma textos já normalizados na matriz de atributos do modelo."""
    return sparse.hstack([v.transform(textos) for v in vetorizadores], format="csr")


def _softmax(valores: np.ndarray) -> np.ndarray:
    deslocado = valores - valores.max(axis=1, keepdims=True)
    exp = np.exp(deslocado)
    return exp / exp.sum(axis=1, keepdims=True)


class ModeloItens:
    """Modelo carregado: duas regressões logísticas (categoria de gasto e grupo NOVA)."""

    def __init__(self, metadados: dict, pesos: dict[str, np.ndarray]):
        self.versao: str = metadados["versao"]
        self.limite_certeza: float = float(metadados["limite_certeza"])
        self.vetorizadores = criar_vetorizadores(metadados["atributos"])
        self.classes_categoria = [CategoriaFinanceira(c) for c in metadados["classes_categoria"]]
        self.classes_nova = [ClassificacaoNOVA(c) for c in metadados["classes_nova"]]
        self.coef_categoria = pesos["coef_categoria"].astype(np.float32)
        self.intercepto_categoria = pesos["intercepto_categoria"].astype(np.float32)
        self.coef_nova = pesos["coef_nova"].astype(np.float32)
        self.intercepto_nova = pesos["intercepto_nova"].astype(np.float32)

    def probabilidades(self, descricoes: list[str]) -> tuple[np.ndarray, np.ndarray]:
        """Probabilidades de cada categoria e de cada grupo NOVA, por descrição."""
        textos = [normalizar_texto_item(d) for d in descricoes]
        matriz = vetorizar(self.vetorizadores, textos)
        prob_cat = _softmax(matriz @ self.coef_categoria.T + self.intercepto_categoria)
        prob_nova = _softmax(matriz @ self.coef_nova.T + self.intercepto_nova)
        return prob_cat, prob_nova

    def prever(self, descricoes: list[str], limite: float | None = None) -> list[PrevisaoModelo]:
        """Classifica as descrições. Abaixo do limite de certeza, "Não identificado"."""
        if not descricoes:
            return []
        limite = self.limite_certeza if limite is None else limite
        prob_cat, prob_nova = self.probabilidades(descricoes)
        previsoes = []
        for linha_cat, linha_nova in zip(prob_cat, prob_nova, strict=True):
            i_cat, i_nova = int(linha_cat.argmax()), int(linha_nova.argmax())
            certeza_cat, certeza_nova = float(linha_cat[i_cat]), float(linha_nova[i_nova])
            categoria = self.classes_categoria[i_cat]
            if certeza_cat < limite:
                categoria = CategoriaFinanceira.NAO_IDENTIFICADO
                nova = ClassificacaoNOVA.NAO_IDENTIFICADO
            elif categoria in CATEGORIAS_NAO_ALIMENTO:
                nova = ClassificacaoNOVA.NAO_APLICAVEL
            elif certeza_nova < limite:
                nova = ClassificacaoNOVA.NAO_IDENTIFICADO
            else:
                nova = self.classes_nova[i_nova]
            previsoes.append(
                PrevisaoModelo(
                    categoria_financeira=categoria,
                    classificacao_nutricional=nova,
                    eh_alimento=categoria not in CATEGORIAS_NAO_ALIMENTO,
                    certeza_categoria=round(certeza_cat, 4),
                    certeza_nova=round(certeza_nova, 4),
                )
            )
        return previsoes


def pasta_modelo() -> Path:
    """Pasta do modelo: `MODELO_PROPRIO_PASTA` ou a pasta `modelo/` do módulo."""
    configurada = os.getenv("MODELO_PROPRIO_PASTA", "").strip()
    return Path(configurada) if configurada else PASTA_MODELO_PADRAO


def salvar_modelo(pasta: Path, metadados: dict, pesos: dict[str, np.ndarray]) -> None:
    """Grava os dois arquivos do modelo (usado pelo script de treino)."""
    pasta.mkdir(parents=True, exist_ok=True)
    # Os stubs do numpy casam **pesos com o parâmetro allow_pickle (bool) e acusam erro.
    np.savez_compressed(pasta / NOME_PESOS, **pesos)  # type: ignore[arg-type]
    texto = json.dumps(metadados, ensure_ascii=False, indent=2) + "\n"
    (pasta / NOME_METADADOS).write_text(texto, encoding="utf-8")


def ler_modelo(pasta: Path) -> ModeloItens | None:
    """Lê o modelo de uma pasta. Devolve None se faltar arquivo ou se estiver inválido."""
    arquivo_meta, arquivo_pesos = pasta / NOME_METADADOS, pasta / NOME_PESOS
    if not (arquivo_meta.is_file() and arquivo_pesos.is_file()):
        return None
    try:
        metadados = json.loads(arquivo_meta.read_text(encoding="utf-8"))
        with np.load(arquivo_pesos, allow_pickle=False) as dados:
            pesos = {nome: dados[nome] for nome in dados.files}
        return ModeloItens(metadados, pesos)
    except (OSError, ValueError, KeyError):
        return None


_cache_modelos: dict[Path, ModeloItens | None] = {}
_trava = threading.Lock()


def carregar_modelo() -> ModeloItens | None:
    """Modelo da pasta configurada, lido uma vez por processo."""
    pasta = pasta_modelo().resolve()
    with _trava:
        if pasta not in _cache_modelos:
            _cache_modelos[pasta] = ler_modelo(pasta)
        return _cache_modelos[pasta]
