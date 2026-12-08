# BASE_CONTRACT.md - Contrato de Funcionalidades

Este documento registra os requisitos obrigatórios do desafio e os vincula aos testes automatizados.

| ID | Requisito | Módulo | Teste Vinculado | Status |
|---|---|---|---|---|
| `REQ-01` | Leitura de QR Code de NFC-e (foto, câmera ou link colado) | `modules/qr_sefaz/`, `modules/api_ui/` | `tests/test_qr_sefaz.py`, `tests/test_qr_robustez.py`, `tests/test_api_dashboard.py` | Implementado |
| `REQ-02` | Extração dos itens, quantidades, valores, total e data na SEFAZ | `modules/qr_sefaz/` | `tests/test_qr_sefaz.py`, `tests/test_api_dashboard.py` | Implementado |
| `REQ-03` | Categorização automática dos itens com IA (financeiro e nutricional) | `modules/ai_categorizer/`, `scripts/treino/` | `tests/test_ai_categorizer.py`, `tests/test_modelo_proprio.py`, `tests/test_treino.py`, `tests/test_storage.py` | Implementado; 94% de acerto da categoria em 421 itens reais |
| `REQ-04` | Monitoramento de gastos no mercado ao longo do tempo | `modules/storage/`, `modules/api_ui/` | `tests/test_storage.py`, `tests/test_api_dashboard.py` | Planejado |
| `REQ-05` | Feedback de saúde financeira e nutricional (textual e/ou gráfico) | `modules/ai_categorizer/` | `tests/test_ai_categorizer.py` | Planejado |

## REQ-01 e REQ-02 — o que os testes garantem

Nenhum teste usa internet: a SEFAZ é simulada (`sefaz_simulada` em `tests/conftest.py`).

| Comportamento | Teste |
|---|---|
| Lê o QR Code de uma imagem | `test_decodificar_qr_de_imagem_real`, `test_scan_por_foto_do_qr_code` |
| Lê as duas notas reais (anonimizadas) com itens, total, data e chave corretos | `test_parse_notas_reais` |
| Total é o valor pago, não a quantidade de itens | `test_parse_notas_reais` |
| Aceita só links oficiais da SEFAZ (`.gov.br`); cada salto do redirecionamento é validado, não só o destino final | `test_validar_url_sefaz_rejeita_*`, `test_buscar_nao_segue_redirecionamento_para_fora_da_sefaz`, `test_buscar_valida_salto_intermediario_mesmo_voltando_para_a_sefaz`, `test_buscar_segue_redirecionamento_entre_portais_oficiais` |
| Só a chave de 44 dígitos: explica que a SEFAZ exige o link completo | `test_validar_url_sefaz_explica_que_so_a_chave_nao_basta` |
| Página da SEFAZ sem nota: erro claro e nada é salvo | `test_pagina_de_erro_da_sefaz_vira_erro_claro`, `test_scan_nota_inexistente_nao_e_salva` |
| Sem data de emissão: recusa em vez de inventar | `test_nota_sem_data_de_emissao_nao_inventa_data` |
| SEFAZ fora do ar, lenta ou bloqueando: mensagem própria | `test_buscar_sefaz_*`, `test_scan_sefaz_fora_do_ar` |
| Imagem ilegível ou sem QR Code: mensagem própria | `test_decodificar_*`, `test_scan_imagem_sem_qr_code`, `test_imagem_degradada_demais_da_erro_claro` |
| Lê QR Code borrado, inclinado, girado, em baixa resolução, com pouco contraste ou com sombra (23 de 25 imagens sintéticas) | `test_le_imagens_degradadas` |
| Sem o `WeChatQRCode`, o `QRCodeDetector` continua lendo | `test_sem_wechat_usa_o_qrcodedetector` |
| Nota repetida não consulta a SEFAZ de novo | `test_scan_por_link_com_sefaz_simulada` |
| Fixtures sem CPF | `test_fixtures_nao_tem_dados_pessoais` |

Rota e painel (`tests/test_api_dashboard.py`, `tests/test_storage.py`, `tests/test_ferramentas_dev.py`):

| Comportamento | Teste |
|---|---|
| `/api/scan-html` só existe com `MODO_DEMONSTRACAO` ligado; sem ele responde 404 e nada é gravado | `test_scan_html_fora_do_modo_demonstracao_responde_404` |
| O servidor de demonstração liga o modo de demonstração | `test_servidor_demo_usa_banco_temporario_e_carrega_exemplos` |
| Total pago = soma das categorias + descontos e acréscimos | `test_analytics_total_pago_fecha_com_categorias_e_descontos`, `test_analytics_sem_notas_tem_totais_zerados` |
| O painel não depende de CDN: Chart.js e html5-qrcode são servidos de `static/vendor/` | `test_painel_usa_bibliotecas_locais_sem_cdn` |

**Limite conhecido:** a SEFAZ não aceita consulta só pela chave de 44 dígitos (exige o código de segurança que vem no link do QR Code). Por isso a entrada alternativa é colar o link.

## REQ-03 — categorização pelo modelo próprio

Os itens são classificados por um modelo treinado no projeto (`modules/ai_categorizer/modelo_proprio.py`), sem chave e sem internet. Os testes rápidos usam um modelo pequeno treinado na hora com uma amostra sintética; os testes do modelo real são `lento` (Gate 3). Medição e limites em [`ARCHITECTURE.md`](ARCHITECTURE.md#medição-do-modelo).

| Comportamento | Teste |
|---|---|
| Ordem cache → modelo próprio → plano B; o cache grava origem e versão do modelo | `test_modelo_proprio_classifica_e_grava_origem_e_versao` |
| Item com certeza abaixo do limite vira "Não identificado", sem cair nas regras, e não vai para o cache | `test_baixa_certeza_vira_nao_identificado_sem_usar_as_regras`, `test_abaixo_do_limite_vira_nao_identificado` |
| Modelo ausente, corrompido ou com erro: o plano B por regras classifica | `test_modelo_com_defeito_cai_no_plano_b`, `test_sem_arquivos_ou_com_arquivo_invalido_nao_ha_modelo`, `test_categorizar_itens_fallback_e_cache` |
| O Gemini não classifica itens, mesmo com chave | `test_com_chave_do_gemini_os_itens_nao_vao_para_o_gemini` |
| Saída do modelo validada por Pydantic; não alimento recebe "Não aplicável" | `test_modelo_classifica_com_saida_validada` |
| Cache reaproveitado só de origem mais forte ou da mesma origem e versão; classificações antigas do plano B são refeitas | `test_regra_de_reaproveitamento_do_cache`, `test_cache_de_versao_desconhecida_e_refeito`, `test_cache_das_regras_e_refeito_pelo_modelo`, `test_cache_da_mesma_versao_do_modelo_nao_chama_o_modelo`, `test_cache_de_origem_mais_forte_e_reaproveitado` |
| Banco antigo é migrado sem perder dados; o schema é conferido uma vez por processo | `test_migracao_do_cache_antigo_preserva_dados`, `test_schema_e_criado_uma_vez_por_processo` |
| Modelo salvo sem `pickle`, com versão derivada dos pesos | `test_modelo_salvo_e_lido_sem_pickle`, `test_versao_muda_quando_os_pesos_mudam`, `test_modelo_real_e_pequeno_e_tem_versao_dos_pesos` (lento) |
| Treino: só produtos do Brasil, mapa de categorias, variações no formato da NFC-e, listas próprias válidas | `test_filtro_mantem_so_produtos_do_brasil_com_nome`, `test_mapa_de_categorias_prefere_a_mais_especifica`, `test_variacoes_imitam_o_texto_da_nfce`, `test_exemplos_da_amostra_do_open_food_facts`, `test_listas_proprias_sao_validas` |
| Conjunto de avaliação = itens reais das fixtures, e nenhum deles entra no treino | `test_conjunto_de_avaliacao_tem_os_itens_reais_das_fixtures`, `test_itens_de_avaliacao_nunca_entram_no_treino` |
| O limite de certeza tem o maior saldo (acertos menos erros) sem cair abaixo de 80% de acerto; os números documentados batem com o modelo versionado | `test_limite_escolhido_tem_o_maior_saldo_sem_cair_do_piso`, `test_regra_do_limite_em_numeros_conhecidos`, `test_acerto_do_modelo_real_no_conjunto_de_avaliacao` (lento) |
| Notas novas entram no conjunto de avaliação em duas etapas: sugestão do modelo marcada para revisão e incorporação só de rótulos válidos e revisados | `tests/test_adicionar_nota_avaliacao.py` |

**Limite conhecido:** os 421 rótulos do conjunto de avaliação foram feitos e revisados por agentes de IA; o usuário decidiu os casos ambíguos, mas não revisou item por item.

## REQ-05 — comportamentos já garantidos

O feedback ainda está em construção (Fase 3). Estes comportamentos já têm teste:

| Comportamento | Teste |
|---|---|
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
| A auditoria sem internet gera screenshots de desktop e celular e passa sem erros, com as bibliotecas locais (lento) | `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
