"""Schemas Pydantic do que os serviços devolvem às interfaces.

As respostas da API passam por estes schemas (`response_model`): só sai o que está aqui.
O detalhe da nota não expõe o id interno, a data de gravação nem o link completo do QR
Code (`url_origem`), que traz o código de consulta da nota.
"""

from pydantic import BaseModel

from modules.ai_categorizer.schemas import ContagemProcedencia, FeedbackTexto
from modules.indicadores import DestaquesNota, IndicadoresPeriodo


class RespostaIndicadores(BaseModel):
    indicadores: IndicadoresPeriodo
    feedback: FeedbackTexto
    perfil_usado: bool


class ItemDetalhe(BaseModel):
    """Item da nota como o painel mostra (sem os ids internos)."""

    descricao_original: str
    nome_padronizado: str
    quantidade: float
    unidade: str
    valor_unitario: float
    valor_total: float
    eh_alimento: bool
    categoria_financeira: str
    classificacao_nutricional: str
    origem_classificacao: str | None = None
    classificacao_do_cache: bool = False
    certeza_categoria: float | None = None
    certeza_nova: float | None = None
    certeza_baixa: bool = False


class NotaDetalhe(BaseModel):
    chave_acesso: str
    estabelecimento: str
    cnpj: str | None = None
    data_emissao: str
    valor_total: float
    diagnostico_ia: str | None = None
    itens: list[ItemDetalhe]
    destaques: DestaquesNota
    frase: str
    procedencia: list[ContagemProcedencia]


class RespostaLeitura(BaseModel):
    """Resposta da leitura de uma nota (`/api/scan`)."""

    duplicada: bool
    nota: NotaDetalhe


class TotalPorRotulo(BaseModel):
    label: str
    total: float


class TotalPorDia(BaseModel):
    data: str
    total: float


class NotaRecente(BaseModel):
    chave_acesso: str
    estabelecimento: str
    data_emissao: str
    valor_total: float
    diagnostico_ia: str | None = None


class RespostaAnalytics(BaseModel):
    """Agregados do histórico (`/api/analytics`)."""

    total_notas: int
    gasto_total: float
    soma_itens: float
    descontos_acrescimos: float
    por_categoria_financeira: list[TotalPorRotulo]
    por_classificacao_nova: list[TotalPorRotulo]
    serie_temporal: list[TotalPorDia]
    notas_recentes: list[NotaRecente]
