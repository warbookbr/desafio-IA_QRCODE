"""Esquemas Pydantic para classificação financeira e nutricional (escala NOVA)."""

from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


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
    """Classificação de um item, qualquer que seja o classificador."""

    descricao_original: str
    nome_padronizado: str = Field(..., description="Nome legível e limpo do produto")
    eh_alimento: bool = Field(..., description="True se for alimento ou bebida ingerível")
    categoria_financeira: CategoriaFinanceira
    classificacao_nutricional: ClassificacaoNOVA


class OrigemClassificacao(str, Enum):
    """Quem classificou o item. Define a prioridade no cache (maior vence)."""

    REGRAS = "regras"
    MODELO_PROPRIO = "modelo_proprio"
    IA_EXTERNA = "ia_externa"
    AGENTE = "agente"


PRIORIDADE_ORIGEM: dict[OrigemClassificacao, int] = {
    OrigemClassificacao.REGRAS: 0,
    OrigemClassificacao.MODELO_PROPRIO: 1,
    OrigemClassificacao.IA_EXTERNA: 2,
    OrigemClassificacao.AGENTE: 3,
}


class ClassificacaoEmCache(BaseModel):
    """Entrada do cache de classificações, com a origem e a versão de quem classificou."""

    nome_padronizado: str
    eh_alimento: bool
    categoria_financeira: CategoriaFinanceira
    classificacao_nutricional: ClassificacaoNOVA
    origem: OrigemClassificacao
    versao: str | None = None
    certeza_categoria: float | None = Field(default=None, ge=0.0, le=1.0)
    certeza_nova: float | None = Field(default=None, ge=0.0, le=1.0)


class ProcedenciaItem(BaseModel):
    """De onde veio a classificação de um item, para mostrar na tela.

    `origem`: quem classificou (modelo próprio, regras, IA externa ou agente).
    `do_cache`: se a classificação foi reaproveitada do cache (com a origem de quem a fez).
    `certeza_*`: certeza do modelo próprio (0 a 1); None para regras e bancos antigos.
    """

    origem: OrigemClassificacao
    do_cache: bool = False
    certeza_categoria: float | None = Field(default=None, ge=0.0, le=1.0)
    certeza_nova: float | None = Field(default=None, ge=0.0, le=1.0)

    def como_campos(self) -> dict:
        """Campos com os nomes das colunas de `itens_nota`."""
        return {
            "origem_classificacao": self.origem.value,
            "classificacao_do_cache": self.do_cache,
            "certeza_categoria": self.certeza_categoria,
            "certeza_nova": self.certeza_nova,
        }


class PrevisaoModelo(BaseModel):
    """Saída do modelo próprio para um item, com a certeza de cada previsão (0 a 1)."""

    categoria_financeira: CategoriaFinanceira
    classificacao_nutricional: ClassificacaoNOVA
    eh_alimento: bool
    certeza_categoria: float = Field(..., ge=0.0, le=1.0)
    certeza_nova: float = Field(..., ge=0.0, le=1.0)


class OrigemTexto(str, Enum):
    """Quem redigiu o texto de feedback."""

    CODIGO = "codigo"
    IA_EXTERNA = "ia_externa"


class TextoReescritoIA(BaseModel):
    """Saída estruturada da IA externa ao reescrever o feedback."""

    texto: str = Field(..., min_length=1, max_length=2000)


class ContextoReescritaIA(BaseModel):
    """O que vai para a IA externa junto com o texto do código, e nada mais.

    Só o que o texto usa: o mês, se ele está em andamento, se há comparação, a direção das
    mudanças, percentuais de ultraprocessados e se o perfil informa meta e renda. Nunca vão
    nomes de itens, valores em reais, a meta, as pessoas da casa nem o percentual da renda
    (com ele e o gasto, daria para estimar a renda).
    """

    model_config = ConfigDict(extra="forbid")

    mes: str = Field(..., pattern=r"^\d{4}-\d{2}$")
    mes_em_andamento: bool
    tem_comparacao: bool
    meses_comparados: int = Field(..., ge=0, le=12)
    direcao_gasto: Literal["subiu", "caiu", "estavel"] | None
    percentual_ultraprocessados: float | None = Field(..., ge=0, le=100)
    direcao_ultraprocessados: Literal["subiu", "caiu", "estavel"] | None
    perfil_tem_meta: bool
    perfil_tem_renda: bool


class MensagemChatIA(BaseModel):
    """Mensagem da resposta de um serviço compatível com a OpenAI (`/chat/completions`)."""

    content: str | None = None


class EscolhaChatIA(BaseModel):
    message: MensagemChatIA


class RespostaChatIA(BaseModel):
    """Envelope da resposta de `/chat/completions`; só o que o app lê."""

    choices: list[EscolhaChatIA] = Field(..., min_length=1)


class FeedbackTexto(BaseModel):
    """Texto de feedback e quem o redigiu."""

    texto: str
    origem: OrigemTexto


class ContagemProcedencia(BaseModel):
    """Quantos itens de uma nota cada origem classificou, e quantos deles vieram do cache.

    `origem` vazia: itens gravados antes de a procedência ser guardada.
    """

    origem: OrigemClassificacao | None
    quantidade: int = Field(..., ge=1)
    do_cache: int = Field(..., ge=0)


# Abaixo deste valor, a certeza do modelo na categoria é "baixa": o painel mostra o selo
# "baixa" e o agente de terminal recebe o item para revisar. Fonte única do número.
LIMITE_CERTEZA_BAIXA = 0.6


class MotivoRevisao(str, Enum):
    """Por que um item foi listado para o agente revisar."""

    NAO_IDENTIFICADO = "nao_identificado"
    CERTEZA_BAIXA = "certeza_baixa"


class ClassificacaoAgente(BaseModel):
    """Classificação de um item gravada por um agente de terminal.

    Só aceita categorias e grupos NOVA válidos: "Não identificado" é recusado (o agente
    deixa o item de fora se não souber). `eh_alimento` sai do grupo NOVA.
    """

    descricao_original: str = Field(..., min_length=1)
    categoria_financeira: CategoriaFinanceira
    classificacao_nutricional: ClassificacaoNOVA
    nome_padronizado: str | None = Field(default=None, min_length=1)

    @field_validator("categoria_financeira")
    @classmethod
    def _categoria_identificada(cls, valor: CategoriaFinanceira) -> CategoriaFinanceira:
        if valor == CategoriaFinanceira.NAO_IDENTIFICADO:
            raise ValueError("use uma categoria; deixe o item de fora se não souber")
        return valor

    @field_validator("classificacao_nutricional")
    @classmethod
    def _grupo_identificado(cls, valor: ClassificacaoNOVA) -> ClassificacaoNOVA:
        if valor == ClassificacaoNOVA.NAO_IDENTIFICADO:
            raise ValueError("use um grupo NOVA; deixe o item de fora se não souber")
        return valor

    @property
    def eh_alimento(self) -> bool:
        return self.classificacao_nutricional != ClassificacaoNOVA.NAO_APLICAVEL
