# BASE_CONTRACT.md - Contrato de Funcionalidades

Este documento registra os requisitos obrigatórios do desafio e os vincula aos testes automatizados.

| ID | Requisito | Módulo | Teste Vinculado | Status |
|---|---|---|---|---|
| `REQ-01` | Leitura de QR Code de NFC-e (foto, câmera ou link colado) | `modules/qr_sefaz/`, `modules/api_ui/` | `tests/test_qr_sefaz.py`, `tests/test_api_dashboard.py` | Implementado |
| `REQ-02` | Extração dos itens, quantidades, valores, total e data na SEFAZ | `modules/qr_sefaz/` | `tests/test_qr_sefaz.py`, `tests/test_api_dashboard.py` | Implementado |
| `REQ-03` | Categorização automática dos itens com IA (financeiro e nutricional) | `modules/ai_categorizer/` | `tests/test_ai_categorizer.py` | Planejado |
| `REQ-04` | Monitoramento de gastos no mercado ao longo do tempo | `modules/storage/`, `modules/api_ui/` | `tests/test_storage.py`, `tests/test_api_dashboard.py` | Planejado |
| `REQ-05` | Feedback de saúde financeira e nutricional (textual e/ou gráfico) | `modules/ai_categorizer/` | `tests/test_ai_categorizer.py` | Planejado |

## REQ-01 e REQ-02 — o que os testes garantem

Nenhum teste usa internet: a SEFAZ é simulada (`sefaz_simulada` em `tests/conftest.py`).

| Comportamento | Teste |
|---|---|
| Lê o QR Code de uma imagem | `test_decodificar_qr_de_imagem_real`, `test_scan_por_foto_do_qr_code` |
| Lê as duas notas reais (anonimizadas) com itens, total, data e chave corretos | `test_parse_notas_reais` |
| Total é o valor pago, não a quantidade de itens | `test_parse_notas_reais` |
| Aceita só links oficiais da SEFAZ (`.gov.br`), inclusive após redirecionamento | `test_validar_url_sefaz_rejeita_*`, `test_buscar_nao_segue_redirecionamento_para_fora_da_sefaz` |
| Só a chave de 44 dígitos: explica que a SEFAZ exige o link completo | `test_validar_url_sefaz_explica_que_so_a_chave_nao_basta` |
| Página da SEFAZ sem nota: erro claro e nada é salvo | `test_pagina_de_erro_da_sefaz_vira_erro_claro`, `test_scan_nota_inexistente_nao_e_salva` |
| Sem data de emissão: recusa em vez de inventar | `test_nota_sem_data_de_emissao_nao_inventa_data` |
| SEFAZ fora do ar, lenta ou bloqueando: mensagem própria | `test_buscar_sefaz_*`, `test_scan_sefaz_fora_do_ar` |
| Imagem ilegível ou sem QR Code: mensagem própria | `test_decodificar_*`, `test_scan_imagem_sem_qr_code` |
| Nota repetida não consulta a SEFAZ de novo | `test_scan_por_link_com_sefaz_simulada` |
| Fixtures sem CPF | `test_fixtures_nao_tem_dados_pessoais` |

**Limite conhecido:** a SEFAZ não aceita consulta só pela chave de 44 dígitos (exige o código de segurança que vem no link do QR Code). Por isso a entrada alternativa é colar o link.
