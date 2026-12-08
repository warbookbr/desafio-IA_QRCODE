"""Schemas Pydantic do módulo de indicadores: o que entra (agregados e perfil) e o que sai."""

from enum import Enum
from typing import Any

from pydantic import BaseModel, Field, field_validator, model_validator

from modules.ai_categorizer.schemas import CategoriaFinanceira, ClassificacaoNOVA

PADRAO_MES = r"^\d{4}-(0[1-9]|1[0-2])$"


def _categoria_ou_nao_identificado(valor: Any) -> Any:
    """Valor gravado por uma versão antiga e fora do enum atual conta como "Não identificado"."""
    if isinstance(valor, str) and valor not in {c.value for c in CategoriaFinanceira}:
        return CategoriaFinanceira.NAO_IDENTIFICADO
    return valor


def _nova_ou_nao_identificado(valor: Any) -> Any:
    if isinstance(valor, str) and valor not in {c.value for c in ClassificacaoNOVA}:
        return ClassificacaoNOVA.NAO_IDENTIFICADO
    return valor


class ValorClassificado(BaseModel):
    """Valor somado de itens com a mesma classificação (base de todos os cálculos)."""

    categoria_financeira: CategoriaFinanceira
    classificacao_nutricional: ClassificacaoNOVA
    eh_alimento: bool
    valor: float = Field(..., ge=0)

    _categoria = field_validator("categoria_financeira", mode="before")(
        _categoria_ou_nao_identificado
    )
    _nova = field_validator("classificacao_nutricional", mode="before")(_nova_ou_nao_identificado)


# --- Entrada ------------------------------------------------------------------


class LinhaAgregada(ValorClassificado):
    """Soma do valor dos itens de um mês com a mesma categoria, grupo NOVA e tipo."""

    mes: str = Field(..., pattern=PADRAO_MES)


class ItemAgregado(ValorClassificado):
    """Soma do valor de um mesmo item (nome padronizado) no período."""

    nome: str


class PerfilCasa(BaseModel):
    """Perfil opcional da casa. Pessoas: um número só OU adultos e crianças."""

    renda_mensal: float | None = Field(default=None, gt=0, le=10_000_000)
    pessoas: int | None = Field(default=None, ge=1, le=50)
    adultos: int | None = Field(default=None, ge=0, le=50)
    criancas: int | None = Field(default=None, ge=0, le=50)
    meta_mensal: float | None = Field(default=None, gt=0, le=10_000_000)

    @model_validator(mode="after")
    def _pessoas_de_um_jeito_so(self) -> "PerfilCasa":
        detalhado = self.adultos is not None or self.criancas is not None
        if detalhado and self.pessoas is not None:
            raise ValueError("Informe o número de pessoas OU adultos e crianças, não os dois.")
        if detalhado and (self.adultos or 0) + (self.criancas or 0) == 0:
            raise ValueError("Informe pelo menos uma pessoa na casa.")
        return self


# --- Saída: financeiro ----------------------------------------------------------


class ValorCategoria(BaseModel):
    categoria: CategoriaFinanceira
    valor: float
    percentual: float


class FatiaGasto(BaseModel):
    valor: float
    percentual: float


class DivisaoGasto(BaseModel):
    """Para onde vai o dinheiro: essenciais, dispensáveis, à parte e sem classificação."""

    essenciais: FatiaGasto
    dispensaveis: FatiaGasto
    outros: FatiaGasto
    nao_identificado: FatiaGasto


class VariacaoCategoria(BaseModel):
    """Categoria no mês contra a média dos anteriores.

    `atual` é o gasto real até agora. Com o mês em andamento, `projecao` é o valor do mês
    inteiro no ritmo atual, e a variação compara a projeção (não o gasto parcial).
    """

    categoria: CategoriaFinanceira
    atual: float
    projecao: float | None = None
    media_anterior: float
    variacao_valor: float
    variacao_percentual: float | None


class TendenciaGasto(BaseModel):
    """Gasto do mês contra a média de até 3 meses anteriores com notas.

    Mês fechado: compara o gasto real (`projetado` falso). Mês em andamento: compara a
    projeção do mês (`projetado` verdadeiro, valor em `projecao_mes`). Com poucos dias
    passados (`poucos_dias`), a projeção é instável: sem variação e sem categorias.
    """

    meses_anteriores: list[str]
    atual: float
    projetado: bool = False
    projecao_mes: float | None = None
    dias_passados: int | None = None
    dias_no_mes: int
    poucos_dias: bool = False
    media_anterior: float
    variacao_valor: float | None
    variacao_percentual: float | None
    por_categoria: list[VariacaoCategoria]
    maiores_altas: list[VariacaoCategoria]


class ItemValor(BaseModel):
    nome: str
    categoria: CategoriaFinanceira
    valor: float


class GastoPorPessoa(BaseModel):
    pessoas_equivalentes: float
    detalhado: bool
    valor: float


class UsoMeta(BaseModel):
    meta: float
    gasto: float
    percentual_usado: float
    mes_em_andamento: bool
    dias_passados: int
    dias_no_mes: int
    projecao_mes: float | None
    percentual_projetado: float | None


class ParteRenda(BaseModel):
    """Parte da renda (só o percentual; a renda em reais nunca sai do perfil)."""

    percentual: float
    referencia_percentual: float
    referencia_classe: str
    referencia_fonte: str
    aviso: str


class IndicadoresFinanceiros(BaseModel):
    total_itens: float
    por_categoria: list[ValorCategoria]
    divisao: DivisaoGasto
    maiores_itens: list[ItemValor]
    tendencia: TendenciaGasto | None = None
    gasto_por_pessoa: GastoPorPessoa | None = None
    uso_meta: UsoMeta | None = None
    parte_renda: ParteRenda | None = None


# --- Saída: nutricional ---------------------------------------------------------


class FaixaUltraprocessados(str, Enum):
    BOM = "bom"
    ATENCAO = "atencao"
    ALTO = "alto"


class ValorGrupoNova(BaseModel):
    grupo: ClassificacaoNOVA
    valor: float
    percentual: float


class TendenciaUltraprocessados(BaseModel):
    meses_anteriores: list[str]
    percentual_atual: float
    media_anterior: float
    variacao_pontos: float


class IndicadoresNutricionais(BaseModel):
    """Base: valor gasto em alimentos, sem os itens "Não identificado"."""

    base_valor: float
    por_grupo: list[ValorGrupoNova]
    percentual_ultraprocessados: float | None
    faixa_ultraprocessados: FaixaUltraprocessados | None
    tendencia: TendenciaUltraprocessados | None = None
    ultraprocessados_que_mais_pesam: list[ItemValor]
    hortifruti_in_natura: FatiaGasto | None
    nao_identificado: FatiaGasto


# --- Saída: conjunto ------------------------------------------------------------


class PontoMensal(BaseModel):
    """Um mês da série do gráfico de tendência (base: soma dos itens)."""

    mes: str
    total_itens: float
    percentual_ultraprocessados: float | None


class IndicadoresPeriodo(BaseModel):
    mes: str
    mes_em_andamento: bool
    meses_disponiveis: list[str]
    financeiro: IndicadoresFinanceiros
    nutricional: IndicadoresNutricionais
    limites: list[str]
    # Meses com notas até o mês escolhido (no máximo 12), do mais antigo ao mais recente.
    serie_mensal: list[PontoMensal] = Field(default_factory=list)


class IndicadoresNota(BaseModel):
    financeiro: IndicadoresFinanceiros
    nutricional: IndicadoresNutricionais
