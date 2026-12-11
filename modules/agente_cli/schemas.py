"""Schemas Pydantic da saída do agente de terminal. Toda saída é um destes, em JSON."""

from pydantic import BaseModel, Field

from modules.ai_categorizer.schemas import (
    CategoriaFinanceira,
    ClassificacaoAgente,
    ClassificacaoNOVA,
    ContagemProcedencia,
    FeedbackTexto,
    MotivoRevisao,
    OrigemClassificacao,
)
from modules.indicadores import IndicadoresPeriodo


class Erro(BaseModel):
    """Erro de qualquer comando. O processo sai com código diferente de zero."""

    erro: str = Field(..., description="Mensagem clara, para mostrar à pessoa")
    tipo: str = Field(
        ...,
        description="uso, entrada_invalida, leitura_nota, item_desconhecido, configuracao ou interno",
    )
    detalhes: list[str] = Field(default_factory=list)


class ItemLido(BaseModel):
    """Item de uma nota lida, como o painel mostra."""

    descricao_original: str
    nome_padronizado: str
    quantidade: float
    unidade: str
    valor_total: float
    categoria_financeira: str
    classificacao_nutricional: str
    origem: OrigemClassificacao | None
    certeza_categoria: float | None
    certeza_baixa: bool
    motivo_revisao: MotivoRevisao | None


class RespostaLerNota(BaseModel):
    duplicada: bool = Field(..., description="True se a nota já estava gravada")
    chave_acesso: str
    estabelecimento: str
    data_emissao: str
    valor_total: float
    frase: str = Field(..., description="Frase da nota, montada pelo código")
    procedencia: list[ContagemProcedencia]
    itens_para_revisao: int = Field(..., description="Itens distintos (por descrição) a revisar")
    itens: list[ItemLido]


class ItemParaRevisao(BaseModel):
    """Item que o agente deve revisar, um por descrição (somando todas as notas)."""

    descricao_original: str = Field(..., description="Use exatamente esta no `classificar`")
    nome_padronizado: str
    categoria_financeira: str
    classificacao_nutricional: str
    origem: OrigemClassificacao | None
    certeza_categoria: float | None
    certeza_nova: float | None
    motivo: MotivoRevisao
    ocorrencias: int = Field(..., ge=1)
    valor_total: float


class RespostaRevisar(BaseModel):
    total: int
    limite_certeza_baixa: float
    categorias_validas: list[CategoriaFinanceira]
    grupos_nova_validos: list[ClassificacaoNOVA]
    itens: list[ItemParaRevisao]


class EntradaClassificar(BaseModel):
    """O que o `classificar` lê (arquivo ou entrada padrão)."""

    itens: list[ClassificacaoAgente] = Field(..., min_length=1)


class ItemGravado(BaseModel):
    descricao_original: str
    categoria_financeira: CategoriaFinanceira
    classificacao_nutricional: ClassificacaoNOVA
    itens_atualizados: int = Field(..., ge=0)


class RespostaClassificar(BaseModel):
    origem: OrigemClassificacao = OrigemClassificacao.AGENTE
    gravados: list[ItemGravado]
    itens_atualizados: int
    restantes_para_revisao: int


class RespostaResumo(BaseModel):
    """Indicadores do mês, os mesmos do painel. O texto vem do código, sem IA externa."""

    mes: str
    itens_para_revisao: int
    perfil_usado: bool
    indicadores: IndicadoresPeriodo
    feedback: FeedbackTexto
