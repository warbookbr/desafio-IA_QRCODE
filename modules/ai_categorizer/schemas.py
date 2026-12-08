"""Esquemas Pydantic para classificação financeira e nutricional (escala NOVA)."""

from enum import Enum

from pydantic import BaseModel, Field


class CategoriaFinanceira(str, Enum):
    ALIMENTACAO_BASICA = "Alimentação Básica"
    CARNES_PROTEINAS = "Carnes e Proteínas"
    HORTIFRUTI = "Hortifruti"
    LATICINIOS_PADARIA = "Laticínios e Padaria"
    BEBIDAS = "Bebidas"
    LANCHES_DOCES = "Lanches e Doces"
    LIMPEZA_HIGIENE = "Limpeza e Higiene"
    UTILIDADES_OUTROS = "Utilidades e Outros"
    NAO_IDENTIFICADO = "Não identificado"


class ClassificacaoNOVA(str, Enum):
    IN_NATURA_MINIMO = "In natura / Minimamente processado"
    INGREDIENTE_CULINARIO = "Ingrediente culinário processado"
    PROCESSADO = "Alimento processado"
    ULTRAPROCESSADO = "Alimento ultraprocessado"
    NAO_APLICAVEL = "Não aplicável (Não alimento)"
    NAO_IDENTIFICADO = "Não identificado"


class ItemCategorizadoIA(BaseModel):
    """Saída estruturada por item retornada pelo modelo de IA."""

    descricao_original: str
    nome_padronizado: str = Field(..., description="Nome legível e limpo do produto")
    eh_alimento: bool = Field(..., description="True se for alimento ou bebida ingerível")
    categoria_financeira: CategoriaFinanceira
    classificacao_nutricional: ClassificacaoNOVA


class LoteCategorizadoIA(BaseModel):
    """Lote de itens classificados em uma única chamada ao LLM."""

    itens: list[ItemCategorizadoIA]
