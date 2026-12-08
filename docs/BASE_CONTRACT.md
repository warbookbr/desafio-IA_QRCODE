# BASE_CONTRACT.md - Contrato de Funcionalidades

Este documento registra os requisitos obrigatórios do desafio e os vincula aos testes automatizados.

| ID | Requisito | Módulo | Teste Vinculado | Status |
|---|---|---|---|---|
| `REQ-01` | Leitura de QR Code de NFC-e (foto, câmera ou link colado) | `modules/qr_sefaz/`, `modules/api_ui/` | `tests/test_qr_sefaz.py`, `tests/test_qr_robustez.py`, `tests/test_api_dashboard.py` | Implementado |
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
| Imagem ilegível ou sem QR Code: mensagem própria | `test_decodificar_*`, `test_scan_imagem_sem_qr_code`, `test_imagem_degradada_demais_da_erro_claro` |
| Lê QR Code borrado, inclinado, girado, em baixa resolução, com pouco contraste ou com sombra (23 de 25 imagens sintéticas) | `test_le_imagens_degradadas` |
| Sem o `WeChatQRCode`, o `QRCodeDetector` continua lendo | `test_sem_wechat_usa_o_qrcodedetector` |
| Nota repetida não consulta a SEFAZ de novo | `test_scan_por_link_com_sefaz_simulada` |
| Fixtures sem CPF | `test_fixtures_nao_tem_dados_pessoais` |

**Limite conhecido:** a SEFAZ não aceita consulta só pela chave de 44 dígitos (exige o código de segurança que vem no link do QR Code). Por isso a entrada alternativa é colar o link.

## REQ-03 e REQ-05 — comportamentos já garantidos

A categorização e o feedback ainda estão em construção (Fase 2). Estes comportamentos já têm teste:

| Comportamento | Teste |
|---|---|
| Sem chave de IA, o plano B por regras classifica os itens reconhecidos e grava no cache | `test_categorizar_itens_fallback_e_cache` |
| Item que as regras não reconhecem vira "Não identificado" e não vai para o cache | `test_item_desconhecido_vira_nao_identificado_e_nao_vai_para_cache` |
| O feedback informa quanto do valor ficou sem classificação e calcula os percentuais só sobre o que foi identificado | `test_diagnostico_informa_valor_sem_classificacao`, `test_gerar_diagnostico_nota` |
| Classificação e diagnóstico não travam o servidor enquanto a IA responde | `test_processamento_da_nota_nao_trava_o_servidor` |
| O painel mostra os dados da nota como texto, nunca como HTML | `test_painel_nao_monta_html_com_dados_da_nota` |

## Qualidade e ferramentas de desenvolvimento

Não são requisitos do desafio, mas protegem os requisitos acima.

| Comportamento | Teste |
|---|---|
| Cada módulo alterado roda só os seus testes; arquivos globais rodam todos; documentação não roda nenhum | `test_mapa_modulo_para_testes`, `test_arquivos_globais_rodam_todos_os_testes` |
| `.env`, bancos, `data/`, `.venv/`, arquivos acima de 1 MB e acima do limite de linhas são bloqueados | `test_arquivos_proibidos_sao_bloqueados`, `test_limite_de_linhas_python_e_interface`, `test_arquivo_acima_de_1_mb_e_bloqueado` |
| CPF nas fixtures é bloqueado | `test_cpf_em_fixture_e_bloqueado` |
| O hook de pre-commit bloqueia `.env`, arquivo grande demais e teste falhando | `test_hook_bloqueia_*`, `test_hook_permite_commit_limpo` |
| O servidor de demonstração usa banco temporário, carrega exemplos e simula a SEFAZ sem internet | `test_servidor_demo_*` |
| A auditoria gera screenshots de desktop e celular e aponta bibliotecas de CDN que não carregaram (lento) | `test_auditoria_gera_screenshots_e_lista_falhas` |
