# BASE_CONTRACT.md - Contrato de Funcionalidades

Este documento registra os requisitos obrigatórios do desafio e os vincula aos testes automatizados.

| ID | Requisito | Módulo | Teste Vinculado | Status |
|---|---|---|---|---|
| `REQ-01` | Leitura de QR Code de NFC-e (imagem ou URL) | `modules/qr_sefaz/` | `tests/test_qr_sefaz.py` | Planejado |
| `REQ-02` | Extração e parsing dos itens, quantidades e valores da SEFAZ | `modules/qr_sefaz/` | `tests/test_qr_sefaz.py` | Planejado |
| `REQ-03` | Categorização automática dos itens com IA (financeiro e nutricional) | `modules/ai_categorizer/` | `tests/test_ai_categorizer.py` | Planejado |
| `REQ-04` | Monitoramento de gastos no mercado ao longo do tempo | `modules/dashboard/` | `tests/test_dashboard.py` | Planejado |
| `REQ-05` | Feedback de saúde financeira e nutricional (textual e/ou gráfico) | `modules/ai_categorizer/` | `tests/test_ai_categorizer.py` | Planejado |
