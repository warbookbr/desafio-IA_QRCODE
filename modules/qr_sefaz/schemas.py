"""Modelos de dados estruturados para notas fiscais (NFC-e) e itens."""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class ItemNota(BaseModel):
    """Representa um item extraído de uma NFC-e da SEFAZ."""

    descricao_original: str = Field(..., min_length=1)
    codigo_produto: Optional[str] = None
    quantidade: float = Field(..., gt=0)
    unidade: str = Field(default="UN")
    valor_unitario: float = Field(..., ge=0)
    valor_total: float = Field(..., ge=0)


class NotaFiscalExtraida(BaseModel):
    """Representa uma NFC-e completa extraída da SEFAZ."""

    chave_acesso: str = Field(..., min_length=44, max_length=44)
    url_origem: str
    estabelecimento: str = Field(default="Estabelecimento não identificado")
    cnpj: Optional[str] = None
    data_emissao: datetime
    valor_total: float = Field(..., ge=0)
    itens: list[ItemNota] = Field(default_factory=list)
