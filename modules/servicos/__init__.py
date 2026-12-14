"""Orquestração compartilhada pelas duas interfaces (`api_ui` e `agente_cli`).

Junta `qr_sefaz`, `ai_categorizer`, `indicadores` e `storage` nos fluxos que o painel e o
agente de terminal usam igual: ler a nota pelo link ou a nota de exemplo (sem internet),
detalhar a nota lida, o perfil salvo e os indicadores do mês. Não guarda regra de negócio nem fala HTTP: levanta erros de domínio
(`ErroLeituraNota`) e cada interface traduz para a sua saída.
"""

from modules.servicos.detalhe_nota import detalhar_nota, resposta_de_leitura
from modules.servicos.leitura import ler_nota_pelo_link, processar_nota_extraida
from modules.servicos.nota_exemplo import ARQUIVO_NOTA_SEFAZ_EXEMPLO, ler_nota_de_exemplo
from modules.servicos.periodo import montar_indicadores, perfil_salvo
from modules.servicos.schemas import (
    NotaDetalhe,
    RespostaAnalytics,
    RespostaIndicadores,
    RespostaLeitura,
)

__all__ = [
    "ARQUIVO_NOTA_SEFAZ_EXEMPLO",
    "NotaDetalhe",
    "RespostaAnalytics",
    "RespostaIndicadores",
    "RespostaLeitura",
    "detalhar_nota",
    "ler_nota_de_exemplo",
    "ler_nota_pelo_link",
    "montar_indicadores",
    "perfil_salvo",
    "processar_nota_extraida",
    "resposta_de_leitura",
]
