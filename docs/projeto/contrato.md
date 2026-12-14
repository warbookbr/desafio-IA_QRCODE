# Contrato de funcionalidades

Requisitos do desafio e os testes que os garantem.

| ID | Requisito | Módulo | Teste Vinculado | Status |
|---|---|---|---|---|
| `REQ-01` | Leitura de QR Code de NFC-e (foto, câmera ou link colado) | `modules/qr_sefaz/`, `modules/servicos/`, `modules/api_ui/` | `tests/test_qr_sefaz.py`, `tests/test_qr_robustez.py`, `tests/test_api_dashboard.py` | Implementado |
| `REQ-02` | Extração dos itens, quantidades, valores, total e data na SEFAZ | `modules/qr_sefaz/` | `tests/test_qr_sefaz.py`, `tests/test_api_dashboard.py` | Implementado |
| `REQ-03` | Categorização automática dos itens com IA (financeiro e nutricional) | `modules/ai_categorizer/`, `modules/agente_cli/`, `scripts/treino/` | `tests/test_ai_categorizer.py`, `tests/test_modelo_proprio.py`, `tests/test_treino.py`, `tests/test_storage.py`, `tests/test_agente_cli.py` | Implementado; 94% de acerto da categoria em 421 itens reais |
| `REQ-04` | Monitoramento de gastos no mercado ao longo do tempo | `modules/storage/`, `modules/indicadores/`, `modules/servicos/`, `modules/api_ui/` | `tests/test_storage.py`, `tests/test_indicadores.py`, `tests/test_api_indicadores.py`, `tests/test_dados_exemplo.py`, `tests/test_api_dashboard.py`, `tests/test_ferramentas_dev.py` | Implementado |
| `REQ-05` | Feedback de saúde financeira e nutricional (textual e/ou gráfico) | `modules/indicadores/`, `modules/ai_categorizer/`, `modules/servicos/`, `modules/api_ui/` | `tests/test_indicadores.py`, `tests/test_feedback.py`, `tests/test_api_indicadores.py`, `tests/test_ai_categorizer.py`, `tests/test_api_dashboard.py`, `tests/test_interface_estilo.py`, `tests/test_ferramentas_dev.py` | Implementado |

## REQ-01 e REQ-02 — leitura da nota

Nenhum teste usa internet: a SEFAZ é simulada (`sefaz_simulada` em `tests/conftest.py`).

| Comportamento | Teste |
|---|---|
| Lê o QR Code de uma imagem | `test_decodificar_qr_de_imagem_real`, `test_scan_por_foto_do_qr_code` |
| Lê as notas reais do RS (anonimizadas): itens, total pago, data e chave | `test_parse_notas_reais` |
| Só links oficiais da SEFAZ (`.gov.br`), validando cada redirecionamento | `test_validar_url_sefaz_rejeita_*`, `test_buscar_nao_segue_redirecionamento_para_fora_da_sefaz`, `test_buscar_valida_salto_intermediario_mesmo_voltando_para_a_sefaz`, `test_buscar_segue_redirecionamento_entre_portais_oficiais` |
| Só a chave de 44 dígitos: explica que é preciso o link completo | `test_validar_url_sefaz_explica_que_so_a_chave_nao_basta` |
| Página da SEFAZ sem nota: erro claro e nada salvo | `test_pagina_de_erro_da_sefaz_vira_erro_claro`, `test_scan_nota_inexistente_nao_e_salva` |
| Lê a nota real de GO (casca + segunda rota na mesma sessão, em XML) | `test_parse_nota_real_de_goias`, `test_buscar_nota_de_goias_segue_a_casca_com_a_mesma_sessao`, `test_casca_da_sefaz_go_sozinha_nao_vira_nota`, `test_resposta_de_erro_da_sefaz_go_vira_erro_claro` |
| Nota cancelada ou denegada: erro claro e nada salvo; textos genéricos não recusam a nota | `test_nota_cancelada_vira_erro_claro`, `test_nota_denegada_vira_erro_claro`, `test_marcadores_de_nota_sem_valor_fiscal`, `test_notas_validas_nao_tem_marcador_de_nota_cancelada`, `test_buscar_nota_cancelada`, `test_scan_nota_cancelada_nao_e_salva`, `test_parse_notas_reais`, `test_parse_nota_real_de_goias` |
| Leiaute desconhecido (outro estado): avisa, com a UF, sem inventar dados | `test_leiaute_desconhecido_diz_que_o_formato_nao_e_lido` |
| O `\|` do link só é codificado para SP; o link guardado é o original | `test_buscar_codifica_a_barra_vertical_so_em_sp` |
| Sem data de emissão: recusa em vez de inventar | `test_nota_sem_data_de_emissao_nao_inventa_data` |
| SEFAZ fora do ar, lenta ou bloqueando: mensagem própria | `test_buscar_sefaz_*`, `test_scan_sefaz_fora_do_ar` |
| Imagem ilegível ou sem QR Code: mensagem própria | `test_decodificar_*`, `test_scan_imagem_sem_qr_code`, `test_imagem_degradada_demais_da_erro_claro` |
| Lê 23 de 25 imagens sintéticas degradadas | `test_le_imagens_degradadas` |
| Sem o `WeChatQRCode`, o `QRCodeDetector` continua lendo | `test_sem_wechat_usa_o_qrcodedetector` |
| Nota repetida não consulta a SEFAZ de novo | `test_scan_por_link_com_sefaz_simulada` |
| Fixtures sem CPF | `test_fixtures_nao_tem_dados_pessoais` |
| `/api/scan-html` só existe com `MODO_DEMONSTRACAO` | `test_scan_html_fora_do_modo_demonstracao_responde_404` |
| O app escuta só em `127.0.0.1` por padrão; `APP_HOST` abre na rede | `test_servidor_escuta_so_no_proprio_computador_por_padrao`, `test_app_host_abre_o_servidor_na_rede` |
| O servidor de demonstração liga o modo de demonstração | `test_servidor_demo_usa_banco_temporario_e_carrega_exemplos` |
| Total pago = categorias + descontos e acréscimos | `test_analytics_total_pago_fecha_com_categorias_e_descontos`, `test_analytics_sem_notas_tem_totais_zerados` |
| O painel não depende de CDN | `test_painel_usa_bibliotecas_locais_sem_cdn` |
| Foto acima de 20 MB: 413 com mensagem clara, cedo pelo `Content-Length` | `test_scan_recusa_imagem_acima_de_20_mb_com_413`, `test_imagem_de_15_mb_nao_e_recusada_pelo_tamanho`, `test_content_length_grande_responde_413_sem_ler_o_corpo`, `test_leitura_em_blocos_para_ao_passar_do_limite` |
| A mensagem da imagem grande diz qual limite estourou (lado ou total de pixels) | `test_scan_recusa_imagem_de_dimensoes_absurdas_antes_de_decodificar`, `test_mensagem_cita_o_total_de_pixels_quando_e_ele_que_estoura` |
| Item de valor R$ 0,00 (brinde) é aceito | `test_item_de_valor_zero_brinde_e_aceito` |
| Host e origem com porta; lista padrão de hosts; WAL e SHM apagados ao recriar o banco de exemplo | `test_origem_e_host_com_porta`, `test_hosts_permitidos_padrao`, `test_recriar_banco_exemplo_apaga_wal_e_shm` |
| Imagem de dimensões absurdas recusada antes de decodificar; decodificação fora do laço de eventos | `test_scan_recusa_imagem_de_dimensoes_absurdas_antes_de_decodificar`, `test_dimensoes_lidas_do_cabecalho`, `test_dimensoes_de_gif_e_formato_desconhecido`, `test_scan_decodifica_a_foto_fora_do_laco_de_eventos` |
| Link malformado (urlparse, `\x00`, URL que o `httpx` não aceita) e texto colado que não é link: erro claro | `test_link_malformado_vira_erro_claro`, `test_texto_colado_que_nao_e_link` |
| Resposta da SEFAZ acima de 5 MB: erro claro | `test_resposta_grande_demais_da_sefaz_vira_erro_claro` |
| Item sem valor ou com quantidade zero: a nota é recusada, sem inventar | `test_item_sem_valor_ou_quantidade_nao_e_inventado` |
| Duas leituras simultâneas da mesma nota gravam uma só | `test_duas_leituras_simultaneas_da_mesma_nota_gravam_uma_so` |
| Respostas com `response_model`, sem id, `criado_em` nem `url_origem` | `test_respostas_nao_expoem_id_data_de_gravacao_nem_o_link_do_qr`, `test_rotas_principais_tem_response_model` |
| Só os hosts de `APP_HOSTS_PERMITIDOS`; POST e PUT de outro site recusados | `test_host_fora_da_lista_e_recusado`, `test_post_e_put_de_outro_site_sao_recusados` |

**Limites conhecidos:** a SEFAZ não aceita consulta só pela chave (exige o código do link do QR Code). Só RS e GO foram verificados com notas reais; os outros estados estão na [pesquisa 003](../pesquisa/003_2026-12-09_leiautes_nfce_estados.md) e, se o formato não for lido, a leitura falha com mensagem clara.

## REQ-03 — categorização pelo modelo próprio

Os testes rápidos usam um modelo pequeno treinado na hora; os do modelo real são `lento` (Gate 3). Medição em [`modelo_ia.md`](../guias/modelo_ia.md#medição-detalhada).

| Comportamento | Teste |
|---|---|
| Ordem cache → modelo próprio → plano B; o cache grava origem e versão | `test_modelo_proprio_classifica_e_grava_origem_e_versao` |
| Abaixo do limite de certeza: "Não identificado", sem regras e sem cache | `test_baixa_certeza_vira_nao_identificado_sem_usar_as_regras`, `test_abaixo_do_limite_vira_nao_identificado` |
| Modelo ausente ou com defeito: o plano B classifica | `test_modelo_com_defeito_cai_no_plano_b`, `test_sem_arquivos_ou_com_arquivo_invalido_nao_ha_modelo`, `test_categorizar_itens_fallback_e_cache` |
| A IA externa não classifica itens | `test_com_ia_externa_configurada_os_itens_nao_vao_para_ela` |
| Saída validada por Pydantic; não alimento recebe "Não aplicável" | `test_modelo_classifica_com_saida_validada` |
| Reaproveitamento do cache por origem e versão | `test_regra_de_reaproveitamento_do_cache`, `test_cache_de_versao_desconhecida_e_refeito`, `test_cache_das_regras_e_refeito_pelo_modelo`, `test_cache_da_mesma_versao_do_modelo_nao_chama_o_modelo`, `test_cache_de_origem_mais_forte_e_reaproveitado` |
| Banco antigo migrado sem perder dados; schema conferido uma vez | `test_migracao_do_cache_antigo_preserva_dados`, `test_schema_e_criado_uma_vez_por_processo` |
| Modelo salvo sem `pickle`, com versão derivada dos pesos | `test_modelo_salvo_e_lido_sem_pickle`, `test_versao_muda_quando_os_pesos_mudam`, `test_modelo_real_e_pequeno_e_tem_versao_dos_pesos` (lento) |
| Treino: produtos do Brasil, mapa de categorias, texto no formato da NFC-e, listas próprias | `test_filtro_mantem_so_produtos_do_brasil_com_nome`, `test_mapa_de_categorias_prefere_a_mais_especifica`, `test_variacoes_imitam_o_texto_da_nfce`, `test_exemplos_da_amostra_do_open_food_facts`, `test_listas_proprias_sao_validas` |
| Itens do conjunto de avaliação nunca entram no treino | `test_conjunto_de_avaliacao_tem_os_itens_reais_das_fixtures`, `test_itens_de_avaliacao_nunca_entram_no_treino` |
| Limite de certeza de maior saldo com piso de 80%; números documentados batem | `test_limite_escolhido_tem_o_maior_saldo_sem_cair_do_piso`, `test_regra_do_limite_em_numeros_conhecidos`, `test_acerto_do_modelo_real_no_conjunto_de_avaliacao` (lento) |
| Notas novas entram no conjunto de avaliação só depois de revisadas | `tests/test_adicionar_nota_avaliacao.py` |

**Limite conhecido:** os 421 rótulos do conjunto de avaliação foram feitos e revisados por agentes de IA; o usuário decidiu os casos ambíguos, mas não revisou item por item.

## REQ-03, REQ-04 e REQ-05 — agente de terminal

Sem internet e com banco temporário (`tests/test_agente_cli.py`).

| Comportamento | Teste |
|---|---|
| `ler-nota` grava como o painel, aponta os itens para revisão e não repete a consulta | `test_ler_nota_grava_como_o_painel_e_aponta_os_itens_para_revisao` |
| `ler-nota --exemplo` lê a nota de exemplo do painel sem internet | `test_ler_nota_exemplo_funciona_sem_internet_e_grava_no_database_path`, `test_ler_nota_exemplo_le_o_mesmo_arquivo_do_botao_do_painel`, `test_uso_invalido_sai_com_erro_em_json` |
| Link inválido ou SEFAZ fora do ar: erro em JSON e nada gravado | `test_ler_nota_com_link_invalido_sai_com_erro_em_json`, `test_ler_nota_com_sefaz_fora_do_ar_sai_com_erro_em_json` |
| `revisar` lista só "Não identificado" e certeza baixa | `test_revisar_lista_so_nao_identificado_e_certeza_baixa`, `test_classificar_grava_origem_agente_no_item_e_no_cache_e_o_painel_mostra` |
| Certeza baixa usa o mesmo limite do selo do painel | `test_certeza_baixa_usa_o_mesmo_limite_do_selo_do_painel`, `test_detalhe_da_nota_tem_destaques_procedencia_e_certeza` |
| `classificar` grava com origem `agente` e o painel mostra | `test_classificar_grava_origem_agente_no_item_e_no_cache_e_o_painel_mostra` |
| A classificação do agente vale nas próximas leituras | `test_nova_leitura_reaproveita_a_classificacao_do_agente_mesmo_com_modelo` |
| Entrada inválida é recusada e nada é gravado | `test_classificar_recusa_categoria_invalida_e_nao_grava_nada`, `test_classificar_recusa_entrada_invalida_ou_item_que_nao_foi_lido`, `test_classificar_recusa_item_repetido` |
| Item classificado com certeza (nem "Não identificado" nem certeza baixa) é recusado | `test_classificar_recusa_item_que_nao_precisa_de_revisao` |
| `resumo` traz os indicadores do painel sem IA externa | `test_resumo_traz_os_mesmos_indicadores_do_painel_sem_ia_externa` |
| Roda com `python -m` e respeita `DATABASE_PATH` | `test_uso_invalido_sai_com_erro_em_json`, `test_executa_com_python_m_e_respeita_database_path` |
| Painel e agente não importam um ao outro; o comum fica em `modules/servicos/` | `test_interfaces_nao_importam_uma_a_outra` |

## REQ-04 e REQ-05 — indicadores, perfil e feedback

Regras em [`arquitetura.md`](arquitetura.md#indicadores-e-feedback).

| Comportamento | Teste |
|---|---|
| Gasto por categoria, essenciais, dispensáveis e "Não identificado" | `test_para_onde_vai_o_dinheiro` |
| Maiores gastos do mês | `test_maiores_gastos` |
| Tendência de mês fechado: média dos até 3 meses anteriores, com veredito | `test_tendencia_de_mes_fechado_compara_o_gasto_real`, `test_mes_em_andamento_com_rancho_no_comeco_compara_o_mesmo_periodo` |
| Mês em andamento compara o mesmo período, sem veredito nem projeção | `test_tendencia_de_mes_em_andamento_compara_o_mesmo_periodo`, `test_categorias_do_mes_em_andamento_sem_veredito`, `test_tendencia_de_mes_em_andamento_ja_aparece_no_primeiro_dia`, `test_mes_em_andamento_com_rancho_no_comeco_compara_o_mesmo_periodo`, `test_dia_de_hoje_maior_que_o_mes_anterior`, `test_indicadores_do_mes_atual_e_de_um_mes_escolhido` |
| Sem meses anteriores ou sem notas, não há tendência | `test_sem_meses_anteriores_nao_ha_tendencia`, `test_sem_notas_no_mes_nao_ha_tendencia` |
| Base NOVA, faixa de ultraprocessados e hortifruti | `test_base_nova_faixa_e_sinal_positivo`, `test_faixas_de_ultraprocessados` |
| Tendência dos ultraprocessados em pontos, sem projeção | `test_tendencia_de_ultraprocessados`, `test_tendencia_de_ultraprocessados_nao_e_projetada` |
| Só "Não identificado" e banco vazio | `test_so_nao_identificado`, `test_banco_vazio`, `test_banco_vazio_nao_quebra` |
| Sem perfil, sem indicadores do perfil | `test_sem_perfil_nao_ha_indicadores_do_perfil` |
| Gasto por pessoa (criança pesa 0,5) | `test_gasto_por_pessoa_com_numero_unico_e_com_criancas` |
| Uso da meta com projeção pelo ritmo do mês | `test_uso_da_meta_com_projecao_pelo_ritmo_do_mes`, `test_uso_da_meta_de_mes_fechado_e_de_mes_futuro` |
| Parte da renda com a referência da POF | `test_parte_da_renda_com_referencia_da_pof`, `test_classe_da_pof_pela_renda_em_salarios_minimos`, `test_alimentacao_em_casa_e_o_produto_das_duas_colunas_da_pof` |
| Perfil validado | `test_perfil_invalido`, `test_perfil_invalido_e_recusado` |
| Perfil salvo, lido e usado; simular não salva | `test_perfil_salvar_ler_e_usar`, `test_salvar_de_novo_substitui_o_perfil`, `test_simular_nao_salva`, `test_banco_antigo_ganha_a_tabela_do_perfil` |
| Agregados no SQLite pela soma dos itens | `test_agregados_por_mes_e_por_item`, `test_gastos_ate_o_dia_por_mes_e_categoria`, `test_indicadores_do_mes_atual_e_de_um_mes_escolhido`, `test_mes_invalido` |
| Frase da nota curta, sem repetir números, nunca pela IA externa | `test_frase_da_nota_interpreta_sem_repetir_numeros`, `test_frase_da_nota_nunca_usa_a_ia_externa`, `test_gerar_diagnostico_nota`, `test_diagnostico_informa_valor_sem_classificacao` |
| Listas da área Notas em caixa e itens em bloco quando estreitas | `test_listas_da_area_notas_em_caixa_e_itens_em_bloco_quando_estreitas`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| Listas do Resumo na mesma caixa e item em bloco | `test_listas_do_resumo_na_caixa_e_maiores_gastos_com_o_item_em_bloco`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| Faixa dos quatro números com o mesmo desenho e alinhada | `test_faixa_de_numeros_com_o_mesmo_desenho_em_todos_os_cartoes`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| Faixa do perfil usa o mesmo componente | `test_faixa_do_perfil_no_resumo_usa_o_componente_da_faixa_de_numeros`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| Ajuda "?" aberta cabe na janela | `test_ajuda_aberta_cabe_na_janela`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| Ajuda "?" aberta não cobre o "?" do cartão vizinho; abrir um fecha o outro | `test_ajuda_aberta_nao_cobre_o_botao_do_cartao_vizinho`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| Detalhe da nota: itens ordenados, destaques, frase, procedência e certeza, também para notas antigas | `test_detalhe_da_nota_recalcula_destaques_e_frase_tambem_para_nota_antiga`, `test_leitura_devolve_o_detalhe_com_procedencia`, `test_detalhe_da_nota_tem_destaques_procedencia_e_certeza`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| Texto do período montado pelo código, curto, sem repetir os cartões | `test_texto_do_periodo_pelo_codigo`, `test_texto_sem_comparacao_nao_repete_a_categoria`, `test_texto_de_mes_fechado_compara_o_gasto_real`, `test_texto_do_mes_em_andamento_so_descreve`, `test_texto_do_mes_em_andamento_com_um_mes_anterior`, `test_texto_com_variacao_pequena_nao_cita_categoria`, `test_texto_com_ultraprocessados_estaveis`, `test_texto_sem_alimentos_identificados_nao_fala_de_ultraprocessados`, `test_texto_so_com_a_renda_cita_a_referencia_do_ibge`, `test_texto_sem_perfil_e_sem_meses_anteriores`, `test_texto_com_banco_vazio_e_so_nao_identificado`, `test_mes_em_andamento_com_rancho_no_comeco_compara_o_mesmo_periodo`, `test_prompt_pede_o_mesmo_tamanho_do_texto` |
| IA externa só reescreve; sem configuração ou com falha fica o texto do código | `test_com_ia_configurada_o_texto_e_reescrito`, `test_sem_chave_o_texto_e_do_codigo`, `test_configuracao_incompleta_nao_chama_a_ia_externa`, `test_resposta_invalida_da_ia_volta_para_o_texto_do_codigo`, `test_status_de_erro_da_ia_volta_para_o_texto_do_codigo`, `test_falha_da_ia_volta_para_o_texto_do_codigo` |
| Pedido no padrão compatível com a OpenAI | `test_pedido_segue_o_padrao_compativel_com_a_openai` |
| A renda em reais nunca vai para a IA externa | `test_renda_em_reais_nunca_vai_no_prompt`, `test_get_usa_a_ia_externa_uma_vez_por_conjunto_de_numeros` |
| O prompt leva só o contexto enxuto: sem nomes de itens, meta, pessoas, percentual da renda nem gasto total | `test_prompt_nao_tem_itens_nem_valores_que_permitam_estimar_a_renda` |
| Reescrita longa demais, sem os números do original, com número por extenso ou veredito novo: fica o texto do código | `test_conferencia_recusa_reescrita_que_muda_o_sentido`, `test_conferencia_aceita_comparacoes_neutras`, `test_conferencia_recusa_flexoes_de_julgamento`, `test_conferencia_recusa_numero_por_extenso_a_mais_com_todos_os_numeros` |
| Reescrita recusada fica no cache e não chama a IA de novo | `test_reescrita_recusada_fica_no_cache_e_nao_chama_a_ia_de_novo` |
| Cache do texto reescrito | `test_texto_reescrito_fica_no_cache`, `test_falha_da_ia_nao_fica_no_cache`, `test_chave_do_cache_e_estavel`, `test_get_usa_a_ia_externa_uma_vez_por_conjunto_de_numeros`, `test_cache_de_texto_reescrito` |
| Simulação e dados de exemplo nunca chamam a IA externa | `test_sem_usar_ia_a_ia_externa_nunca_e_chamada`, `test_simulacao_nunca_chama_a_ia_externa`, `test_dados_de_exemplo_nunca_chamam_a_ia_externa` |
| Série mensal do gráfico de tendência | `test_serie_mensal_para_o_grafico_de_tendencia` |
| Dados de exemplo pedidos duas vezes ao mesmo tempo não se atropelam | `test_dados_de_exemplo_pedidos_ao_mesmo_tempo_nao_se_atropelam` |
| Dados de exemplo em banco separado, 4 meses até hoje | `test_exemplos_cobrem_tres_meses_e_nao_gravam_no_banco_real`, `test_caminho_do_banco_de_exemplo`, `test_cabecalho_diferente_de_1_usa_o_banco_real`, `test_exemplos_recriados_do_zero_e_datas_relativas_a_hoje`, `test_data_da_nota_nao_passa_de_hoje_nem_do_fim_do_mes` |
| Exemplos sem IA externa e sem dados pessoais | `test_exemplos_nao_usam_ia_externa`, `test_arquivo_de_exemplos_nao_tem_dados_pessoais` |
| A leitura de nota real sempre tem caminho visível: "Ler nota" no cabeçalho em todas as áreas e, no modo de exemplo, botão para sair direto para a leitura | `test_leitura_real_sempre_tem_caminho_visivel` |
| Mensagens da tela acompanham o estado: dica do histórico some com a nota aberta, trocar a forma de leitura limpa o erro, erro no link marca o campo para leitores de tela e voltar ao perfil salvo limpa os erros | `test_ajustes_da_revisao_exploratoria_da_interface` |
| Resumo em camadas acessível, aberto no computador e recolhido no celular | `test_resumo_em_camadas_tem_botoes_acessiveis`, `test_secoes_abertas_no_computador_e_recolhidas_no_celular`, `test_modo_de_exemplo_le_a_nota_de_exemplo_sem_a_leitura_real`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| Cada item diz quem o classificou, se veio do cache e a certeza | `test_procedencia_do_modelo_e_do_cache_com_certeza`, `test_procedencia_abaixo_do_limite_guarda_a_certeza_baixa`, `test_procedencia_das_regras_sem_certeza`, `test_migracao_acrescenta_procedencia_aos_itens_e_ao_cache`, `test_detalhe_da_nota_tem_destaques_procedencia_e_certeza` |
| Nota de exemplo lida pelo mesmo parser e gravada só no banco de exemplo | `test_ler_nota_de_exemplo_grava_so_no_banco_de_exemplo`, `test_ler_nota_de_exemplo_sem_o_cabecalho_nao_existe`, `test_nota_sefaz_de_exemplo_nao_tem_dados_pessoais` |
| Itens da nota de exemplo já vêm do cache das notas sintéticas | `test_nota_de_exemplo_vem_do_cache_porque_repete_itens_das_notas_sinteticas` |
| Nos dados de exemplo, nenhum item com certeza alta contradiz o conjunto de avaliação (lento) | `test_nota_de_exemplo_sem_erro_conhecido_do_modelo_real` |
| O painel funciona sem internet em desktop e celular, sem erros no console (lento) | `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |

## REQ-05 — outros comportamentos

| Comportamento | Teste |
|---|---|
| Item que as regras não reconhecem vira "Não identificado" e não vai para o cache | `test_item_desconhecido_vira_nao_identificado_e_nao_vai_para_cache` |
| O feedback informa o valor sem classificação e calcula sobre o identificado | `test_diagnostico_informa_valor_sem_classificacao`, `test_gerar_diagnostico_nota` |
| Classificação e diagnóstico não travam o servidor | `test_processamento_da_nota_nao_trava_o_servidor` |
| O painel mostra os dados da nota como texto, nunca como HTML | `test_painel_nao_monta_html_com_dados_da_nota` |
| O painel carrega os módulos JS e CSS locais | `test_painel_carrega_os_modulos_js_e_css_locais` |
| Cores, fontes, espaços e raios só por variáveis; fontes locais com licença | `test_nenhuma_cor_fora_de_tokens`, `test_fontes_espacos_e_raios_vem_das_variaveis`, `test_variaveis_usadas_existem_em_tokens`, `test_grafico_le_as_cores_das_variaveis_css`, `test_fontes_sao_locais_e_tem_licenca` |
| Um tema só; cores NOVA bem separadas | `test_um_tema_so_sem_alternador_nem_fonte_do_tema_antigo`, `test_cores_nova_tem_luminosidades_bem_separadas`, `test_selo_de_atencao_nao_usa_o_ambar_da_faixa_de_exemplo` |

## Qualidade e ferramentas de desenvolvimento

Não são requisitos do desafio, mas protegem os requisitos acima.

| Comportamento | Teste |
|---|---|
| Cada módulo alterado roda só os seus testes | `test_mapa_modulo_para_testes`, `test_arquivos_globais_rodam_todos_os_testes` |
| Arquivos proibidos, grandes ou longos demais são bloqueados | `test_arquivos_proibidos_sao_bloqueados`, `test_limite_de_linhas_python_e_interface`, `test_arquivo_acima_de_1_mb_e_bloqueado` |
| CPF nas fixtures é bloqueado | `test_cpf_em_fixture_e_bloqueado` |
| Gate 1 lembra de atualizar a captura do README | `test_lembrete_da_captura_do_readme` |
| Todo arquivo versionado aparece no `INDEX.md` | `test_index_aceita_caminho_nome_na_linha_da_pasta_e_pasta_listada`, `test_index_aponta_arquivos_que_faltam`, `test_problemas_do_index_le_o_arquivo_da_raiz` |
| Links, contrato, `.env.example`, mapa de testes, planos e roadmap coerentes | `test_links_relativos_quebrados_sao_apontados`, `test_contrato_cita_so_testes_que_existem`, `test_variaveis_lidas_pelo_app_estao_no_env_exemplo`, `test_mapa_cobre_todos_os_testes_e_pastas_de_modulos`, `test_aviso_do_mapa_so_para_arquivos_alterados`, `test_planos_e_roadmap_*`, `test_documentacao_do_repositorio_atual_passa` |
| Plano ativo tem critérios de aceite no formato "dado, quando, então" | `test_plano_ativo_com_criterios_de_aceite_passa`, `test_plano_ativo_sem_criterios_de_aceite_e_apontado`, `test_planos_concluidos_e_readme_nao_precisam_de_criterios`, `test_gate_completo_aponta_plano_sem_criterios` |
| Gate 2 roda o `mypy` e para quando ele falha | `test_gate_completo_para_quando_o_mypy_falha`, `test_erro_de_tipo_faz_o_mypy_falhar`, `test_mypy_esta_configurado_para_o_app_e_os_scripts`, `test_gate_completo_roda_o_pytest_com_relatorio_de_cobertura` |
| Só o Gate 2 mede cobertura | `test_gate_completo_roda_o_pytest_com_relatorio_de_cobertura`, `test_gate_rapido_e_gate_lento_nao_medem_cobertura` |
| Sem repositório git (zip descompactado): o Gate 2 confere os arquivos da lista gravada no zip ou, sem ela, os da pasta fora o `.gitignore` e as pastas de venv e o Gate 1 avisa e roda o Gate 2 | `test_sem_git_lista_os_arquivos_da_pasta_fora_o_gitignore`, `test_sem_git_o_gate_rapido_avisa_e_roda_o_completo`, `test_sem_git_usa_a_lista_gravada_no_pacote`, `test_sem_git_a_varredura_pula_pastas_de_venv_com_qualquer_nome`, `test_sem_git_a_varredura_trata_negacao_e_barra_inicial`, `test_sem_git_a_mensagem_diz_de_onde_vem_a_lista` |
| Conexão ou arquivo não fechado faz o teste falhar | `test_arquivo_aberto_em_teste_falha_o_pytest`, `test_arquivo_fechado_em_teste_passa`, `test_conexao_aberta_em_teste_falha_o_pytest` (Python 3.13 ou mais novo), `test_conexao_fechada_em_teste_passa` |
| O pre-commit bloqueia `.env`, arquivo grande e teste falhando | `test_hook_bloqueia_*`, `test_hook_permite_commit_limpo` |
| Servidor de demonstração com banco temporário e SEFAZ simulada | `test_servidor_demo_*` |
| Auditoria da interface sem internet (lento) | `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| Captura do README (lento) | `test_captura_do_readme_grava_o_resumo_sem_a_faixa`, `test_captura_do_readme_esconde_a_faixa_e_mede_a_secao_de_categorias` |
| Pacote de entrega só com o que está commitado, recusando o que não pode ir | `test_pacote_limpo_passa_na_conferencia`, `test_conferencia_do_pacote_recusa_o_que_nao_pode_ir`, `test_conferencia_do_pacote_recusa_arquivo_grande_e_falta_de_essencial`, `test_pacote_real_tem_so_os_arquivos_versionados` |
| Instalação limpa só com o `requirements.txt` (lento) | `test_instalacao_limpa_instala_o_pacote_e_o_app_responde`, `test_instalacao_limpa_acha_o_python_do_venv_e_isola_o_servidor` |

## Operação: logs, configuração e versão do banco

| Comportamento | Teste |
|---|---|
| A leitura da nota registra início, UF, quantidade de itens, tempo da SEFAZ e itens por origem da classificação | `test_leitura_de_nota_registra_os_passos` |
| A falha na leitura registra o motivo (tipo do erro) e a UF | `test_falha_da_sefaz_registra_o_motivo` |
| A chamada à IA externa registra sucesso ou falha, status HTTP e tempo, sem o conteúdo | `test_chamada_da_ia_externa_registra_resultado_status_e_tempo` |
| Texto da IA com número inventado é descartado e o descarte vai para o log | `test_texto_da_ia_com_numero_inventado_e_descartado_no_log` |
| Erro não tratado vai para o log com tipo, rota e linhas do código, sem a mensagem da exceção; o uvicorn não a repete | `test_erro_nao_tratado_da_api_vai_para_o_log_sem_a_mensagem` |
| O log de acesso do uvicorn mostra a rota no formato do código, sem a chave nem a query | `test_log_de_acesso_do_uvicorn_mostra_a_rota_sem_a_chave` |
| Nenhum CPF, chave de acesso, link do QR Code, renda ou chave de API nos logs, nos tracebacks e nos loggers do uvicorn | `test_logs_nao_tem_dados_pessoais` |
| Nível do log por `LOG_NIVEL`, sem linhas duplicadas; o agente de terminal registra no stderr | `test_configurar_logs_usa_o_nivel_e_nao_duplica`, `test_agente_de_terminal_registra_logs_no_stderr` |
| Configuração com valores padrão (também para valor vazio) e conversão dos valores lidos | `test_configuracao_padrao`, `test_configuracao_le_e_converte_os_valores`, `test_valor_vazio_vale_o_padrao_em_todas_as_variaveis` |
| Valor inválido para a partida com mensagem em português que cita a variável e os valores aceitos | `test_configuracao_invalida_para_a_partida`, `test_mensagens_em_portugues_com_os_valores_aceitos`, `test_app_nao_sobe_com_configuracao_invalida`, `test_ia_pela_metade_durante_o_uso_so_desliga_a_ia` |
| Cada processo valida só o que usa; a configuração fica em cache até o ambiente mudar | `test_cada_processo_valida_so_o_que_usa`, `test_configuracao_fica_em_cache_ate_o_ambiente_mudar` |
| O `main.py` sai sem traceback quando a configuração é inválida ou o banco é mais novo | `test_main_com_configuracao_invalida_sai_com_mensagem_limpa`, `test_main_com_banco_mais_novo_sai_com_mensagem_limpa` |
| Toda variável do `.env.example` é campo do objeto de configuração | `test_configuracao_cobre_o_env_exemplo` |
| Banco novo é criado com a versão atual | `test_banco_novo_ganha_a_versao_atual`, `test_migracoes_numeradas_em_sequencia` |
| Banco sem versão conta como versão 1, é migrado sem perder dados e fica igual a um banco novo | `test_banco_sem_versao_e_migrado_sem_perder_dados`, `test_banco_migrado_tem_o_mesmo_schema_de_um_banco_novo` |
| Várias threads abrindo o mesmo banco antigo migram uma vez só, sem erro | `test_migracao_de_banco_antigo_com_varias_threads` |
| Banco de versão maior que a do código dá erro claro sem apagar nada | `test_banco_de_versao_maior_da_erro_sem_apagar` |
| Chave do cache translitera acentos e mantém o separador decimal; a migração 3 não perde classificações | `test_chave_do_cache_translitera_acentos_e_mantem_o_separador_decimal`, `test_banco_da_versao_2_tem_o_cache_rechaveado_sem_perder_a_classificacao` |
| SQLite em WAL e com espera pela trava, mesmo com outra conexão numa transação | `test_banco_usa_wal_e_espera_a_trava`, `test_wal_e_ligado_mesmo_com_outra_conexao_na_transacao`, `test_migracao_de_banco_antigo_com_varias_threads` |
| Modelo próprio com defeito: aviso no log, sem a mensagem nem os itens | `test_modelo_com_defeito_cai_no_plano_b` |
| Licença MIT, Dependabot semanal e `.editorconfig` coerente com o `.gitattributes` | `test_licenca_mit_e_readme`, `test_dependabot_pip_e_actions_semanal`, `test_editorconfig_combina_com_gitattributes` |
