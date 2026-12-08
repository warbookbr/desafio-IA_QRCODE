# Módulos

Cada módulo tem uma única responsabilidade. O `api_ui` e o `agente_cli` só orquestram os outros e não guardam regra de negócio.

- `qr_sefaz/`: lê o QR Code e busca os itens da nota no site da SEFAZ.
- `ai_categorizer/`: classifica cada item (categoria de gasto e grupo NOVA), escolhe os itens que o agente revisa e monta os textos do feedback.
- `indicadores/`: calcula os números do resumo financeiro e nutricional, só com Python.
- `storage/`: grava e consulta o banco SQLite (notas, itens, cache das classificações e perfil da casa).
- `api_ui/`: rotas da API e o painel web.
- `agente_cli/`: comandos de terminal para um agente de IA (`python -m modules.agente_cli`), com saída em JSON. Só orquestra, como o `api_ui`.

As regras de cada módulo (o que faz e o que não faz) estão no [`AGENTS.md`](../AGENTS.md), e as decisões de arquitetura em [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md).
