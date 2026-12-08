# Módulos

Cada módulo tem uma única responsabilidade. O `api_ui` só orquestra os outros e não guarda regra de negócio.

- `qr_sefaz/`: lê o QR Code e busca os itens da nota no site da SEFAZ.
- `ai_categorizer/`: classifica cada item (categoria de gasto e grupo NOVA) e monta os textos do feedback.
- `indicadores/`: calcula os números do resumo financeiro e nutricional, só com Python.
- `storage/`: grava e consulta o banco SQLite (notas, itens, cache das classificações e perfil da casa).
- `api_ui/`: rotas da API e o painel web.

As regras de cada módulo (o que faz e o que não faz) estão no [`AGENTS.md`](../AGENTS.md), e as decisões de arquitetura em [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md).
