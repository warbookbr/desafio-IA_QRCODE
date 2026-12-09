# BASE_CONTRACT.md - Contrato de Funcionalidades

Este documento registra os requisitos obrigatórios do desafio e os vincula aos testes automatizados.

| ID | Requisito | Módulo | Teste Vinculado | Status |
|---|---|---|---|---|
| `REQ-01` | Leitura de QR Code de NFC-e (foto, câmera ou link colado) | `modules/qr_sefaz/`, `modules/servicos/`, `modules/api_ui/` | `tests/test_qr_sefaz.py`, `tests/test_qr_robustez.py`, `tests/test_api_dashboard.py` | Implementado |
| `REQ-02` | Extração dos itens, quantidades, valores, total e data na SEFAZ | `modules/qr_sefaz/` | `tests/test_qr_sefaz.py`, `tests/test_api_dashboard.py` | Implementado |
| `REQ-03` | Categorização automática dos itens com IA (financeiro e nutricional) | `modules/ai_categorizer/`, `modules/agente_cli/`, `scripts/treino/` | `tests/test_ai_categorizer.py`, `tests/test_modelo_proprio.py`, `tests/test_treino.py`, `tests/test_descmerc.py`, `tests/test_storage.py`, `tests/test_agente_cli.py` | Implementado; 94% de acerto da categoria em 421 itens reais |
| `REQ-04` | Monitoramento de gastos no mercado ao longo do tempo | `modules/storage/`, `modules/indicadores/`, `modules/servicos/`, `modules/api_ui/` | `tests/test_storage.py`, `tests/test_indicadores.py`, `tests/test_api_indicadores.py`, `tests/test_dados_exemplo.py`, `tests/test_api_dashboard.py`, `tests/test_ferramentas_dev.py` | Implementado: indicadores por mês, tendência mensal no painel, perfil da casa com simulação e dados de exemplo em banco separado |
| `REQ-05` | Feedback de saúde financeira e nutricional (textual e/ou gráfico) | `modules/indicadores/`, `modules/ai_categorizer/`, `modules/servicos/`, `modules/api_ui/` | `tests/test_indicadores.py`, `tests/test_feedback.py`, `tests/test_api_indicadores.py`, `tests/test_ai_categorizer.py`, `tests/test_api_dashboard.py`, `tests/test_interface_estilo.py`, `tests/test_ferramentas_dev.py` | Implementado: texto da nota e do período, painel em três áreas (Resumo, Notas, Perfil da casa) com essenciais, faixa de ultraprocessados, categorias, processamento dos alimentos (NOVA) e gasto por mês |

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
| Lê a nota real de GO (anonimizada): a página do QR Code é uma casca, e a nota vem de uma segunda rota, na mesma sessão, em XML com o HTML do leiaute nacional | `test_parse_nota_real_de_goias`, `test_buscar_nota_de_goias_segue_a_casca_com_a_mesma_sessao`, `test_casca_da_sefaz_go_sozinha_nao_vira_nota`, `test_resposta_de_erro_da_sefaz_go_vira_erro_claro` |
| Nota cancelada ou denegada na SEFAZ (aviso de documento inválido, com as frases do manual da ENCAT): erro claro ("Nota cancelada na SEFAZ" ou "Nota denegada na SEFAZ") e nada é salvo; textos genéricos, como o "sem valor fiscal" da homologação, não recusam a nota; as notas reais de RS e GO seguem lidas igual | `test_nota_cancelada_vira_erro_claro`, `test_nota_denegada_vira_erro_claro`, `test_marcadores_de_nota_sem_valor_fiscal`, `test_notas_validas_nao_tem_marcador_de_nota_cancelada`, `test_buscar_nota_cancelada`, `test_scan_nota_cancelada_nao_e_salva`, `test_parse_notas_reais`, `test_parse_nota_real_de_goias` |
| Página de leiaute desconhecido (outro estado): avisa que o formato ainda não é lido, com a UF da chave, sem inventar dados | `test_leiaute_desconhecido_diz_que_o_formato_nao_e_lido` |
| Só em SP (UF 35 ou host da SEFAZ-SP) o `\|` do link vai codificado (`%7C`); RS e os demais recebem o link exatamente como veio; o link guardado é o original | `test_buscar_codifica_a_barra_vertical_so_em_sp` |
| Sem data de emissão: recusa em vez de inventar | `test_nota_sem_data_de_emissao_nao_inventa_data` |
| SEFAZ fora do ar, lenta ou bloqueando: mensagem própria | `test_buscar_sefaz_*`, `test_scan_sefaz_fora_do_ar` |
| Imagem ilegível ou sem QR Code: mensagem própria | `test_decodificar_*`, `test_scan_imagem_sem_qr_code`, `test_imagem_degradada_demais_da_erro_claro` |
| Lê QR Code borrado, inclinado, girado, em baixa resolução, com pouco contraste ou com sombra (23 de 25 imagens sintéticas) | `test_le_imagens_degradadas` |
| Sem o `WeChatQRCode`, o `QRCodeDetector` continua lendo | `test_sem_wechat_usa_o_qrcodedetector` |
| Nota repetida não consulta a SEFAZ de novo | `test_scan_por_link_com_sefaz_simulada` |
| Fixtures (HTML e XML) sem CPF | `test_fixtures_nao_tem_dados_pessoais` |

Rota e painel (`tests/test_api_dashboard.py`, `tests/test_storage.py`, `tests/test_ferramentas_dev.py`):

| Comportamento | Teste |
|---|---|
| `/api/scan-html` só existe com `MODO_DEMONSTRACAO` ligado; sem ele responde 404 e nada é gravado | `test_scan_html_fora_do_modo_demonstracao_responde_404` |
| O app escuta só em `127.0.0.1` por padrão; `APP_HOST` abre na rede | `test_servidor_escuta_so_no_proprio_computador_por_padrao`, `test_app_host_abre_o_servidor_na_rede` |
| O servidor de demonstração liga o modo de demonstração | `test_servidor_demo_usa_banco_temporario_e_carrega_exemplos` |
| Total pago = soma das categorias + descontos e acréscimos | `test_analytics_total_pago_fecha_com_categorias_e_descontos`, `test_analytics_sem_notas_tem_totais_zerados` |
| O painel não depende de CDN: Chart.js e html5-qrcode são servidos de `static/vendor/` | `test_painel_usa_bibliotecas_locais_sem_cdn` |

**Limite conhecido:** a SEFAZ não aceita consulta só pela chave de 44 dígitos (exige o código de segurança que vem no link do QR Code). Por isso a entrada alternativa é colar o link.

**Limite conhecido:** só as páginas do RS e de GO foram verificadas com notas reais. Os outros estados estão na [pesquisa 003](pesquisa/003_2026-12-09_leiautes_nfce_estados.md); quando o formato não é lido, a leitura falha com mensagem clara.

## REQ-03 — categorização pelo modelo próprio

Os itens são classificados por um modelo treinado no projeto (`modules/ai_categorizer/modelo_proprio.py`), sem chave e sem internet. Os testes rápidos usam um modelo pequeno treinado na hora com uma amostra sintética; os testes do modelo real são `lento` (Gate 3). Medição e limites em [`MODELO_IA.md`](MODELO_IA.md#medição-detalhada).

| Comportamento | Teste |
|---|---|
| Ordem cache → modelo próprio → plano B; o cache grava origem e versão do modelo | `test_modelo_proprio_classifica_e_grava_origem_e_versao` |
| Item com certeza abaixo do limite vira "Não identificado", sem cair nas regras, e não vai para o cache | `test_baixa_certeza_vira_nao_identificado_sem_usar_as_regras`, `test_abaixo_do_limite_vira_nao_identificado` |
| Modelo ausente, corrompido ou com erro: o plano B por regras classifica | `test_modelo_com_defeito_cai_no_plano_b`, `test_sem_arquivos_ou_com_arquivo_invalido_nao_ha_modelo`, `test_categorizar_itens_fallback_e_cache` |
| A IA externa não classifica itens, mesmo configurada | `test_com_ia_externa_configurada_os_itens_nao_vao_para_ela` |
| Saída do modelo validada por Pydantic; não alimento recebe "Não aplicável" | `test_modelo_classifica_com_saida_validada` |
| Cache reaproveitado só de origem mais forte ou da mesma origem e versão; classificações antigas do plano B são refeitas | `test_regra_de_reaproveitamento_do_cache`, `test_cache_de_versao_desconhecida_e_refeito`, `test_cache_das_regras_e_refeito_pelo_modelo`, `test_cache_da_mesma_versao_do_modelo_nao_chama_o_modelo`, `test_cache_de_origem_mais_forte_e_reaproveitado` |
| Banco antigo é migrado sem perder dados; o schema é conferido uma vez por processo | `test_migracao_do_cache_antigo_preserva_dados`, `test_schema_e_criado_uma_vez_por_processo` |
| Modelo salvo sem `pickle`, com versão derivada dos pesos | `test_modelo_salvo_e_lido_sem_pickle`, `test_versao_muda_quando_os_pesos_mudam`, `test_modelo_real_e_pequeno_e_tem_versao_dos_pesos` (lento) |
| Treino: só produtos do Brasil, mapa de categorias, variações no formato da NFC-e, listas próprias válidas | `test_filtro_mantem_so_produtos_do_brasil_com_nome`, `test_mapa_de_categorias_prefere_a_mais_especifica`, `test_variacoes_imitam_o_texto_da_nfce`, `test_exemplos_da_amostra_do_open_food_facts`, `test_listas_proprias_sao_validas` |
| Conjunto de avaliação = itens reais das fixtures, e nenhum deles entra no treino | `test_conjunto_de_avaliacao_tem_os_itens_reais_das_fixtures`, `test_itens_de_avaliacao_nunca_entram_no_treino` |
| O limite de certeza tem o maior saldo (acertos menos erros) sem cair abaixo de 80% de acerto; os números documentados batem com o modelo versionado | `test_limite_escolhido_tem_o_maior_saldo_sem_cair_do_piso`, `test_regra_do_limite_em_numeros_conhecidos`, `test_acerto_do_modelo_real_no_conjunto_de_avaliacao` (lento) |
| DESCMERC (experimento do plano 006, fora do modelo versionado): mapa NCM validado, com o prefixo mais longo valendo e as posições ambíguas de fora; exemplos só de categoria, sem grupo NOVA; repetidas e conflitos tratados; amostra limitada por categoria; filtro da avaliação aplicado; configuração escolhida só nos produtos separados; zip tratado como dado | `test_mapa_ncm_versionado_e_valido`, `test_vale_o_prefixo_de_ncm_mais_longo`, `test_mapa_com_erro_e_recusado`, `test_descmerc_vira_exemplos_so_de_categoria`, `test_posicoes_ambiguas_e_ncm_invalido_ficam_de_fora`, `test_descricoes_repetidas_viram_uma_e_conflito_de_categoria_sai`, `test_amostra_limita_por_categoria_e_reparte_entre_as_linhas_do_mapa`, `test_treino_aceita_exemplos_so_de_categoria_sem_mexer_na_nova`, `test_filtro_da_avaliacao_vale_para_a_descmerc`, `test_configuracao_e_escolhida_so_pelos_produtos_separados`, `test_zip_da_descmerc_e_tratado_como_dado` |
| Notas novas entram no conjunto de avaliação em duas etapas: sugestão do modelo marcada para revisão e incorporação só de rótulos válidos e revisados | `tests/test_adicionar_nota_avaliacao.py` |

## REQ-03, REQ-04 e REQ-05 — agente de terminal (`modules/agente_cli/`)

Sem internet (SEFAZ simulada) e com banco temporário (`tests/test_agente_cli.py`).

| Comportamento | Teste |
|---|---|
| `ler-nota` lê e grava a nota como o painel, aponta os itens para revisão e não vai à SEFAZ de novo para uma nota já gravada | `test_ler_nota_grava_como_o_painel_e_aponta_os_itens_para_revisao` |
| `ler-nota --exemplo` lê, sem internet, a mesma nota de exemplo do painel e grava no `DATABASE_PATH`, permitindo `revisar`, `classificar` e `resumo` sem uma nota real; `--link` e `--exemplo` são mutuamente exclusivos | `test_ler_nota_exemplo_funciona_sem_internet_e_grava_no_database_path`, `test_ler_nota_exemplo_le_o_mesmo_arquivo_do_botao_do_painel`, `test_uso_invalido_sai_com_erro_em_json` |
| Link inválido ou SEFAZ fora do ar: erro em JSON com mensagem clara, código de saída diferente de zero e nada gravado | `test_ler_nota_com_link_invalido_sai_com_erro_em_json`, `test_ler_nota_com_sefaz_fora_do_ar_sai_com_erro_em_json` |
| `revisar` lista só os itens "Não identificado" e os de certeza abaixo do limite, um por descrição, sem os já revisados pelo agente, com as categorias e grupos válidos | `test_revisar_lista_so_nao_identificado_e_certeza_baixa`, `test_classificar_grava_origem_agente_no_item_e_no_cache_e_o_painel_mostra` |
| A certeza baixa usa um limite só, o mesmo do selo "baixa" do painel (a API manda `certeza_baixa`; o JS não guarda o número) | `test_certeza_baixa_usa_o_mesmo_limite_do_selo_do_painel`, `test_detalhe_da_nota_tem_destaques_procedencia_e_certeza` |
| `classificar` grava com origem `agente` no item e no cache; o painel mostra "agente" na procedência | `test_classificar_grava_origem_agente_no_item_e_no_cache_e_o_painel_mostra` |
| Uma nova leitura do mesmo item reaproveita a classificação do agente, mesmo com o modelo próprio carregado; a entrada também vale pela entrada padrão | `test_nova_leitura_reaproveita_a_classificacao_do_agente_mesmo_com_modelo` |
| Categoria ou grupo inválido, "Não identificado", JSON inválido, lista vazia, item repetido ou item que não está em nenhuma nota: recusa com mensagem clara e nada é gravado | `test_classificar_recusa_categoria_invalida_e_nao_grava_nada`, `test_classificar_recusa_entrada_invalida_ou_item_que_nao_foi_lido`, `test_classificar_recusa_item_repetido` |
| `resumo` traz os mesmos indicadores do painel, com o texto do código e sem chamar a IA externa | `test_resumo_traz_os_mesmos_indicadores_do_painel_sem_ia_externa` |
| Uso inválido sai em JSON com código 2; o módulo roda com `python -m` e respeita `DATABASE_PATH` | `test_uso_invalido_sai_com_erro_em_json`, `test_executa_com_python_m_e_respeita_database_path` |
| O painel (`api_ui`) e o agente de terminal (`agente_cli`) não importam um ao outro: o que fazem igual fica em `modules/servicos/`, que não importa nenhum dos dois nem o FastAPI | `test_interfaces_nao_importam_uma_a_outra` |

**Limite conhecido:** os 421 rótulos do conjunto de avaliação foram feitos e revisados por agentes de IA; o usuário decidiu os casos ambíguos, mas não revisou item por item.

## REQ-04 e REQ-05 — indicadores, perfil da casa e feedback

Regras e constantes em [`ARCHITECTURE.md`](ARCHITECTURE.md#indicadores-e-feedback-fase-3). Testes em `tests/test_indicadores.py` (cálculos com números conhecidos), `tests/test_feedback.py` (texto) e `tests/test_api_indicadores.py` (SQLite e rotas).

| Comportamento | Teste |
|---|---|
| Para onde vai o dinheiro: por categoria, essenciais (com bebidas in natura), dispensáveis, à parte e "Não identificado" | `test_para_onde_vai_o_dinheiro` |
| Maiores gastos do mês | `test_maiores_gastos` |
| Tendência do gasto: média dos até 3 meses anteriores com notas; veredito (variação, percentual e maiores altas sem "Não identificado") só em mês fechado, pelo gasto real | `test_tendencia_de_mes_fechado_compara_o_gasto_real`, `test_mes_em_andamento_com_rancho_no_comeco_compara_o_mesmo_periodo` |
| Mês em andamento: a tendência compara o mesmo período (dia 1 até hoje contra dia 1 até o mesmo dia dos meses anteriores), no total e por categoria, sem veredito (sem variação nem maiores altas) e sem projeção; aparece desde o primeiro dia; rancho grande no começo dá comparação justa; mês anterior mais curto que o dia de hoje entra inteiro | `test_tendencia_de_mes_em_andamento_compara_o_mesmo_periodo`, `test_categorias_do_mes_em_andamento_sem_veredito`, `test_tendencia_de_mes_em_andamento_ja_aparece_no_primeiro_dia`, `test_mes_em_andamento_com_rancho_no_comeco_compara_o_mesmo_periodo`, `test_dia_de_hoje_maior_que_o_mes_anterior`, `test_indicadores_do_mes_atual_e_de_um_mes_escolhido` |
| Sem meses anteriores ou sem notas no mês, não há tendência | `test_sem_meses_anteriores_nao_ha_tendencia`, `test_sem_notas_no_mes_nao_ha_tendencia` |
| Base NOVA, faixa de ultraprocessados, os que mais pesam, sinal de hortifruti e valor deixado de fora | `test_base_nova_faixa_e_sinal_positivo`, `test_faixas_de_ultraprocessados` |
| Tendência dos ultraprocessados em pontos, sem projeção | `test_tendencia_de_ultraprocessados`, `test_tendencia_de_ultraprocessados_nao_e_projetada` |
| Só itens "Não identificado" e banco vazio | `test_so_nao_identificado`, `test_banco_vazio`, `test_banco_vazio_nao_quebra` |
| Sem perfil, os indicadores do perfil não aparecem | `test_sem_perfil_nao_ha_indicadores_do_perfil` |
| Gasto por pessoa (criança pesa 0,5) | `test_gasto_por_pessoa_com_numero_unico_e_com_criancas` |
| Uso da meta com projeção pelo ritmo do mês; mês fechado e futuro | `test_uso_da_meta_com_projecao_pelo_ritmo_do_mes`, `test_uso_da_meta_de_mes_fechado_e_de_mes_futuro` |
| Parte da renda com a classe da POF pela renda em salários mínimos | `test_parte_da_renda_com_referencia_da_pof`, `test_classe_da_pof_pela_renda_em_salarios_minimos`, `test_alimentacao_em_casa_e_o_produto_das_duas_colunas_da_pof` |
| Perfil validado (renda e meta maiores que zero, pessoas de um jeito só) | `test_perfil_invalido`, `test_perfil_invalido_e_recusado` |
| Perfil salvo em uma linha, lido, usado nos indicadores; simular não salva; banco antigo ganha a tabela | `test_perfil_salvar_ler_e_usar`, `test_salvar_de_novo_substitui_o_perfil`, `test_simular_nao_salva`, `test_banco_antigo_ganha_a_tabela_do_perfil` |
| Agregados no SQLite pela soma dos itens (também por mês e categoria até um dia do mês, inclusive); indicadores do mês atual e de um mês escolhido | `test_agregados_por_mes_e_por_item`, `test_gastos_ate_o_dia_por_mes_e_categoria`, `test_indicadores_do_mes_atual_e_de_um_mes_escolhido`, `test_mes_invalido` |
| Frase da nota: curta, sem repetir os números da faixa de destaques nem a descrição dos itens; cita as categorias que puxaram os ultraprocessados; trata faixa alta, atenção e boa, sem ultraprocessados, sem alimentos, alimentos não identificados, itens "Não identificado" e nota de um item só; nunca passa pela IA externa | `test_frase_da_nota_interpreta_sem_repetir_numeros`, `test_frase_da_nota_nunca_usa_a_ia_externa`, `test_gerar_diagnostico_nota`, `test_diagnostico_informa_valor_sem_classificacao` |
| As listas da área Notas ficam numa caixa; abaixo de 760px de largura da caixa, cada item vira um bloco fixo (nome e valor; quantidade e categoria; NOVA e certeza); no celular, 5 itens e "Ver os N itens"; sem sobreposição nem rolagem lateral em celular, 820px, 1024px e computador | `test_listas_da_area_notas_em_caixa_e_itens_em_bloco_quando_estreitas`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| No Resumo, as listas de categorias, ultraprocessados que mais pesaram, maiores gastos e maiores altas ficam na caixa com contorno das Notas (título, escopo e "?" fora dela; o gráfico sem caixa), e os itens usam o mesmo item em bloco das Notas (nome e valor; categoria) | `test_listas_do_resumo_na_caixa_e_maiores_gastos_com_o_item_em_bloco`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| Faixa dos quatro números (Resumo e nota lida): todos os cartões com rótulo, número e detalhe e o mesmo espaço interno; os números de uma mesma linha na mesma altura (no máximo 2px de diferença, conferido pela auditoria em computador, 1024px, 820px e celular); o selo da faixa na linha do rótulo ou embaixo do detalhe, nunca entre os dois | `test_faixa_de_numeros_com_o_mesmo_desenho_em_todos_os_cartoes`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| A faixa "Com o perfil da casa" do Resumo usa o componente da faixa de números (mesmo espaço interno em todos os cartões, números na mesma altura; uma coluna no celular), conferida pela auditoria com o perfil salvo | `test_faixa_do_perfil_no_resumo_usa_o_componente_da_faixa_de_numeros`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| O texto de ajuda "?" aberto cabe sempre na janela: alinhado à direita do "?" na metade direita da tela, deslocado para dentro se ainda passar da borda, com largura máxima da janela menos as margens; a auditoria abre cada "?" visível em computador, 1024px, 820px e celular | `test_ajuda_aberta_cabe_na_janela`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| Detalhe da nota (leitura, nota de exemplo e `GET /api/receipts/{chave}`): itens do maior para o menor valor, faixa de destaques, frase e procedência recalculadas dos itens guardados, também para notas antigas; o painel mostra a faixa, a frase, a linha de quem classificou e a coluna de certeza (baixa abaixo de 60%), e o histórico abre o mesmo detalhe | `test_detalhe_da_nota_recalcula_destaques_e_frase_tambem_para_nota_antiga`, `test_leitura_devolve_o_detalhe_com_procedencia`, `test_detalhe_da_nota_tem_destaques_procedencia_e_certeza`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| Texto do período (até 2 frases curtas) montado pelo código, sem travessões e sem repetir os limites nem os números dos cartões; cita categorias, nunca a descrição dos itens; diz o que mudou e a categoria de maior variação em reais (não cita se a variação é pequena) e como mudaram os ultraprocessados (estável abaixo de 2 pontos; sem frase sem alimentos identificados); mês fechado com veredito; mês em andamento só descreve o mesmo período (sem "acima"/"abaixo" nem projeção); um mês anterior só; sem comparação, vai direto à categoria que mais pesou, sem frase sobre não dar para comparar; meta e renda sem os percentuais dos cartões | `test_texto_do_periodo_pelo_codigo`, `test_texto_sem_comparacao_nao_repete_a_categoria`, `test_texto_de_mes_fechado_compara_o_gasto_real`, `test_texto_do_mes_em_andamento_so_descreve`, `test_texto_do_mes_em_andamento_com_um_mes_anterior`, `test_texto_com_variacao_pequena_nao_cita_categoria`, `test_texto_com_ultraprocessados_estaveis`, `test_texto_sem_alimentos_identificados_nao_fala_de_ultraprocessados`, `test_texto_so_com_a_renda_cita_a_referencia_do_ibge`, `test_texto_sem_perfil_e_sem_meses_anteriores`, `test_texto_com_banco_vazio_e_so_nao_identificado`, `test_mes_em_andamento_com_rancho_no_comeco_compara_o_mesmo_periodo`, `test_prompt_pede_o_mesmo_tamanho_do_texto` |
| Com a IA externa configurada (`IA_BASE_URL`, `IA_API_KEY`, `IA_MODELO`), ela só reescreve; sem alguma delas, com falha, status de erro, resposta fora do schema ou número inventado, fica o texto do código | `test_com_ia_configurada_o_texto_e_reescrito`, `test_sem_chave_o_texto_e_do_codigo`, `test_configuracao_incompleta_nao_chama_a_ia_externa`, `test_resposta_invalida_da_ia_volta_para_o_texto_do_codigo`, `test_status_de_erro_da_ia_volta_para_o_texto_do_codigo`, `test_falha_da_ia_volta_para_o_texto_do_codigo` |
| O pedido à IA externa segue o padrão compatível com a OpenAI (`POST {IA_BASE_URL}/chat/completions`, `Authorization: Bearer`, `response_format` `json_schema` do `TextoReescritoIA`) | `test_pedido_segue_o_padrao_compativel_com_a_openai` |
| A renda em reais nunca vai no prompt da IA externa | `test_renda_em_reais_nunca_vai_no_prompt`, `test_get_usa_a_ia_externa_uma_vez_por_conjunto_de_numeros` |
| A IA externa só reescreve o texto do período salvo: com os mesmos números usa o cache; números, URL base, modelo ou versão do prompt diferentes refazem; falha não é guardada | `test_texto_reescrito_fica_no_cache`, `test_falha_da_ia_nao_fica_no_cache`, `test_chave_do_cache_e_estavel`, `test_get_usa_a_ia_externa_uma_vez_por_conjunto_de_numeros`, `test_cache_de_texto_reescrito` |
| Simulação e dados de exemplo nunca chamam a IA externa | `test_sem_usar_ia_a_ia_externa_nunca_e_chamada`, `test_simulacao_nunca_chama_a_ia_externa`, `test_dados_de_exemplo_nunca_chamam_a_ia_externa` |
| Série mensal para o gráfico de tendência: total e parte de ultraprocessados por mês com notas, até o mês escolhido | `test_serie_mensal_para_o_grafico_de_tendencia` |
| Dados de exemplo num banco separado, escolhido pelo cabeçalho `X-Dados-Exemplo: 1`, cobrindo 4 meses até hoje; nada é gravado no banco real (nem o perfil) | `test_exemplos_cobrem_tres_meses_e_nao_gravam_no_banco_real`, `test_caminho_do_banco_de_exemplo`, `test_cabecalho_diferente_de_1_usa_o_banco_real`, `test_exemplos_recriados_do_zero_e_datas_relativas_a_hoje`, `test_data_da_nota_nao_passa_de_hoje_nem_do_fim_do_mes` |
| Os exemplos não chamam a IA externa e não têm dados pessoais | `test_exemplos_nao_usam_ia_externa`, `test_arquivo_de_exemplos_nao_tem_dados_pessoais` |
| Resumo em camadas: as quatro seções são `<h2>` com botão (`aria-expanded`, `aria-controls`) e linha de escopo, começam abertas no computador e recolhidas no celular (sem silhueta), o "?" da NOVA fica fora do botão, o foco só com `:focus-visible`, o gráfico é redesenhado ao abrir e ocupa a largura da seção, e a seta respeita `prefers-reduced-motion`; o cartão do gasto diz o caso ("Primeiro mês com notas", "Sem notas nos 3 meses anteriores"), sem marcador, quando a média é zero ou não há comparação; uma linha diz quem redigiu o texto do Resumo | `test_resumo_em_camadas_tem_botoes_acessiveis`, `test_secoes_abertas_no_computador_e_recolhidas_no_celular`, `test_modo_de_exemplo_le_a_nota_de_exemplo_sem_a_leitura_real`, `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| Cada item da nota lida diz quem o classificou (modelo próprio, regras, IA externa ou agente), se veio do cache e a certeza do modelo; a certeza fica também no cache; bancos antigos ganham as colunas; a regra de classificação não muda | `test_procedencia_do_modelo_e_do_cache_com_certeza`, `test_procedencia_abaixo_do_limite_guarda_a_certeza_baixa`, `test_procedencia_das_regras_sem_certeza`, `test_migracao_acrescenta_procedencia_aos_itens_e_ao_cache`, `test_detalhe_da_nota_tem_destaques_procedencia_e_certeza` |
| No modo de exemplo, "Ler uma nota de exemplo" lê a página da SEFAZ simulada (anonimizada) pelo mesmo parser e classificador e grava só no banco de exemplo; sem o cabeçalho de exemplo, a rota não existe e nada vai para o banco real | `test_ler_nota_de_exemplo_grava_so_no_banco_de_exemplo`, `test_ler_nota_de_exemplo_sem_o_cabecalho_nao_existe`, `test_nota_sefaz_de_exemplo_nao_tem_dados_pessoais` |
| Na primeira leitura da nota de exemplo, os itens já vêm do cache do banco de exemplo, porque as notas sintéticas têm as mesmas descrições; a linha de procedência diz "já vistos nas outras notas de exemplo (cache)" | `test_nota_de_exemplo_vem_do_cache_porque_repete_itens_das_notas_sinteticas` |
| O painel (as três áreas, Resumo em camadas aberto no computador e recolhido no celular, com prévia, teclado, "Abrir tudo" e estado guardado ao recarregar, linha de quem redigiu o texto, ajuda "?" com um aberto por vez e Esc, perfil com simulação, leitura por link, "Ler nota" fora do cabeçalho na área Notas, voltar do navegador, dados de exemplo com uma faixa só e a leitura da nota de exemplo com selo NOVA e quem classificou cada item, e volta aos dados reais) funciona sem internet em desktop e celular, sem erros no console (lento) | `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |

## REQ-05 — outros comportamentos garantidos

| Comportamento | Teste |
|---|---|
| Item que as regras não reconhecem vira "Não identificado" e não vai para o cache | `test_item_desconhecido_vira_nao_identificado_e_nao_vai_para_cache` |
| O feedback informa quanto do valor ficou sem classificação e calcula os percentuais só sobre o que foi identificado | `test_diagnostico_informa_valor_sem_classificacao`, `test_gerar_diagnostico_nota` |
| Classificação e diagnóstico não travam o servidor enquanto a IA responde | `test_processamento_da_nota_nao_trava_o_servidor` |
| O painel mostra os dados da nota como texto, nunca como HTML (todos os arquivos JS) | `test_painel_nao_monta_html_com_dados_da_nota` |
| O painel carrega os módulos JS e CSS locais que importa | `test_painel_carrega_os_modulos_js_e_css_locais` |
| Cores só em `static/tokens.css`; fontes, espaços, bordas e raios só por variáveis; o gráfico lê as cores do CSS; fontes locais com licença | `test_nenhuma_cor_fora_de_tokens`, `test_fontes_espacos_e_raios_vem_das_variaveis`, `test_variaveis_usadas_existem_em_tokens`, `test_grafico_le_as_cores_das_variaveis_css`, `test_fontes_sao_locais_e_tem_licenca` |
| Um tema só (papel e tinta), sem alternador nem a fonte do tema antigo; cores NOVA com luminosidades bem separadas; o selo de atenção não usa o âmbar da faixa de exemplo | `test_um_tema_so_sem_alternador_nem_fonte_do_tema_antigo`, `test_cores_nova_tem_luminosidades_bem_separadas`, `test_selo_de_atencao_nao_usa_o_ambar_da_faixa_de_exemplo` |

## Qualidade e ferramentas de desenvolvimento

Não são requisitos do desafio, mas protegem os requisitos acima.

| Comportamento | Teste |
|---|---|
| Cada módulo alterado roda só os seus testes; arquivos globais rodam todos; documentação não roda nenhum | `test_mapa_modulo_para_testes`, `test_arquivos_globais_rodam_todos_os_testes` |
| `.env`, bancos, `data/`, `.venv/`, arquivos acima de 1 MB e acima do limite de linhas são bloqueados | `test_arquivos_proibidos_sao_bloqueados`, `test_limite_de_linhas_python_e_interface`, `test_arquivo_acima_de_1_mb_e_bloqueado` |
| CPF nas fixtures é bloqueado | `test_cpf_em_fixture_e_bloqueado` |
| Gate 1 lembra de atualizar a captura do README quando `static/` muda e a imagem não (sem bloquear) | `test_lembrete_da_captura_do_readme` |
| Gate 2: todo arquivo versionado aparece no `INDEX.md` (caminho, nome na linha da pasta ou pasta listada) | `test_index_aceita_caminho_nome_na_linha_da_pasta_e_pasta_listada`, `test_index_aponta_arquivos_que_faltam`, `test_problemas_do_index_le_o_arquivo_da_raiz` |
| Gate 2: links relativos dos `.md`, testes citados no contrato, variáveis no `.env.example`, `MAPA_TESTES` completo, planos e roadmap coerentes; o repositório atual passa | `test_links_relativos_quebrados_sao_apontados`, `test_contrato_cita_so_testes_que_existem`, `test_variaveis_lidas_pelo_app_estao_no_env_exemplo`, `test_mapa_cobre_todos_os_testes_e_pastas_de_modulos`, `test_aviso_do_mapa_so_para_arquivos_alterados`, `test_planos_e_roadmap_*`, `test_documentacao_do_repositorio_atual_passa` |
| Gate 2: todo plano ativo (raiz de `docs/plans/`) tem a seção "Critérios de aceite" com itens no formato "dado, quando, então"; plano sem a seção, com ela vazia ou com item fora do formato é apontado; `done/` e `drafts/` não são conferidos | `test_plano_ativo_com_criterios_de_aceite_passa`, `test_plano_ativo_sem_criterios_de_aceite_e_apontado`, `test_planos_concluidos_e_readme_nao_precisam_de_criterios`, `test_gate_completo_aponta_plano_sem_criterios` |
| Gate 2 roda o `mypy` (configuração em `mypy.ini`, alvos `modules/`, `scripts/` e `main.py`) e para quando ele falha; um erro de tipo faz o `mypy` falhar; o `mypy` está no `requirements-dev.txt` com faixa de versão | `test_gate_completo_para_quando_o_mypy_falha`, `test_erro_de_tipo_faz_o_mypy_falhar`, `test_mypy_esta_configurado_para_o_app_e_os_scripts`, `test_gate_completo_roda_o_pytest_com_relatorio_de_cobertura` |
| Gate 2 termina com o relatório de cobertura de `modules/` e `scripts/` (menos cobertos primeiro, sem meta mínima); Gate 1 e Gate 3 não medem cobertura | `test_gate_completo_roda_o_pytest_com_relatorio_de_cobertura`, `test_gate_rapido_e_gate_lento_nao_medem_cobertura` |
| Conexão ou arquivo não fechado em teste faz o pytest falhar (`pytest.ini`) | `test_conexao_aberta_em_teste_falha_o_pytest`, `test_conexao_fechada_em_teste_passa` |
| O hook de pre-commit bloqueia `.env`, arquivo grande demais e teste falhando | `test_hook_bloqueia_*`, `test_hook_permite_commit_limpo` |
| O servidor de demonstração usa banco temporário, carrega exemplos (ou sobe vazio), guarda os dados de exemplo na sua pasta e simula a SEFAZ sem internet | `test_servidor_demo_*` |
| A auditoria sem internet gera screenshots de desktop, 1024px, 820px e celular e passa sem erros, com as bibliotecas locais (lento) | `test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots` |
| A captura do README grava o Resumo com dados de exemplo, sem a faixa amarela, na largura de desktop e só até "Para onde vai o dinheiro" (lento) | `test_captura_do_readme_grava_o_resumo_sem_a_faixa`, `test_captura_do_readme_esconde_a_faixa_e_mede_a_secao_de_categorias` |
| O pacote de entrega (`scripts/empacotar.py`) sai do `git archive` do HEAD, numa pasta com o nome do projeto, e é recusado com `.env`, banco, `.venv/`, caches, `dados_treino/`, `auditoria_interface/`, `dist/`, dados de cobertura, arquivo acima de 1 MB ou sem os arquivos essenciais | `test_pacote_limpo_passa_na_conferencia`, `test_conferencia_do_pacote_recusa_o_que_nao_pode_ir`, `test_conferencia_do_pacote_recusa_arquivo_grande_e_falta_de_essencial`, `test_pacote_real_tem_so_os_arquivos_versionados` |
| A instalação limpa (`scripts/dev/instalacao_limpa.py`) instala o pacote num ambiente virtual novo só com o `requirements.txt`, sobe o app com bancos temporários e confere o painel, os dados de exemplo e a nota de exemplo por HTTP (lento) | `test_instalacao_limpa_instala_o_pacote_e_o_app_responde`, `test_instalacao_limpa_acha_o_python_do_venv_e_isola_o_servidor` |
