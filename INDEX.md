# INDEX — Monitor Inteligente de NFC-e

Mapa estrutural completo do monólito modular para leitura de NFC-e (SEFAZ), categorização financeira e nutricional (escala NOVA) e dashboard interativo.

## Arquivos Raiz

| Caminho | Responsabilidade | Status |
|---|---|---|
| `main.py` | Ponto de entrada FastAPI: valida a configuração na partida, configura os logs uma vez (`configurar_logs`, nível por `LOG_NIVEL`), registra erros não tratados só com o tipo e a rota, inicializa o SQLite e sobe o servidor web | Implementado |
| `requirements.txt` | Dependências de execução (inclui `scikit-learn`, usado pelo modelo próprio) | Implementado |
| `requirements-dev.txt` | Dependências de desenvolvimento: `pytest`, `ruff`, `playwright`, `pytest-cov`, `mypy` | Implementado |
| `pyproject.toml` | Configuração única das ferramentas: `ruff` (regras e formatação), `mypy` (Gate 2: tipos de `modules/`, `scripts/` e `main.py`), `pytest` (marcador `lento`, seleção padrão dos rápidos, conexão ou arquivo não fechado como erro) e cobertura (menos cobertos primeiro, sem meta mínima). Sem `[project]`: as dependências ficam nos `requirements` | Implementado |
| `.gitattributes` | Fim de linha LF no hook; modelos do QR Code e pesos do modelo próprio como binários | Implementado |
| `.env.example` | Modelo de variáveis de ambiente (`IA_BASE_URL`, `IA_API_KEY`, `IA_MODELO`, `DATABASE_PATH`, `DATABASE_EXEMPLO_PATH`, `APP_PORT`, `APP_HOST`, `MODO_DEMONSTRACAO`, `MODELO_PROPRIO_PASTA`, `PASTA_DADOS_TREINO`, `LOG_NIVEL`); todas viram campos de `modules/configuracao.py` | Implementado |
| `.editorconfig` | UTF-8, LF, linha final, 4 espaços no Python e 2 em JS, CSS, HTML, YAML e JSON; combina com o `.gitattributes` | Implementado |
| `LICENSE` | Licença MIT do código (2026, warbookbr). O modelo treinado segue a ODbL do Open Food Facts | Implementado |
| `.gitignore` | Exclusões de ambiente virtual, cache, banco local, saída da auditoria, dados brutos do treino (`dados_treino/`: recorte do Open Food Facts), pacote de entrega (`dist/`) e saída da cobertura (`.coverage`, `htmlcov/`) | Implementado |
| `README.md` | Apresentação curta: o que faz, como rodar, como usar, privacidade, IA, onde está cada coisa e gates | Implementado |
| `docs/imagens/painel_resumo.png` | Captura do Resumo com dados de exemplo, gerada por `scripts/dev/capturar_readme.py` (fora do `README.md` desde a M2) | Implementado |
| `AGENTS.md` | Diretrizes operacionais e regras de governança | Implementado |
| `INDEX.md` | Este mapa de arquivos; o Gate 2 confere que todo arquivo versionado aparece nele | Implementado |

## Módulos (`modules/`)

| Módulo | Arquivos | Responsabilidade | Status |
|---|---|---|---|
| `modules/README.md` | — | Visão curta dos módulos, com links para as regras e a arquitetura | Implementado |
| `modules/logs.py` | — | Logs do app: `configurar_logs()` (uma vez, nível por `LOG_NIVEL`, no stderr), usada pelo `main.py` e pelo agente de terminal; filtro do log de acesso do uvicorn que troca o caminho pela rota no formato do código; filtro que impede o uvicorn de repetir a exceção; traceback sem as mensagens das exceções | Implementado |
| `modules/configuracao.py` | — | Objeto de configuração (`Configuracao`, Pydantic) com todas as variáveis do `.env.example`, tipos e valores padrão; valor vazio vale o padrão; `carregar_configuracao()` guarda o objeto em cache enquanto o ambiente não muda (`limpar_cache_configuracao()` nos testes) e trata valor inválido como padrão; `validar_configuracao_partida()` valida só os campos que cada processo usa (`CAMPOS_APP`, `CAMPOS_AGENTE`, `CAMPOS_TREINO`), recusa a IA externa preenchida pela metade no app e dá mensagem em português que diz qual variável está errada | Implementado |
| `modules/qr_sefaz/` | `schemas.py`, `decoder.py`, `imagem.py`, `scraper.py`, `erros.py`, `__init__.py`, `modelos_wechat/` | Decodificação de QR Code (`WeChatQRCode` com modelos, `QRCodeDetector` como segunda tentativa; largura e altura conferidas no cabeçalho antes de abrir a imagem), validação do link (só `.gov.br`), leitura da página da SEFAZ (leiaute nacional; em GO, casca + XML) e erros com mensagem clara, inclusive para leiaute desconhecido | Implementado |
| `modules/storage/` | `database.py`, `repository.py`, `agregados.py`, `perfil.py`, `textos_ia.py`, `revisao.py`, `migracoes.py`, `__init__.py` | Banco SQLite automático (schema conferido uma vez por processo; versão no `PRAGMA user_version` com migrações numeradas em `migracoes.py`: banco sem versão conta como versão 1, banco mais novo que o código dá erro sem mudar nada; banco de exemplo separado, escolhido por `usar_banco_exemplo()`), deduplicação por chave de 44 dígitos, cache de classificações com origem e versão, analytics, agregados por mês/categoria/NOVA/item e por mês/categoria até um dia do mês (`agregados.py`) perfil da casa em uma linha (`perfil.py`), cache dos textos reescritos pela IA externa (`textos_ia.py`) e a lista dos itens gravados e a gravação da revisão do agente no item e no cache, numa transação só (`revisao.py`) | Implementado |
| `modules/indicadores/` | `schemas.py`, `constantes.py`, `comum.py`, `financeiro.py`, `nutricional.py`, `calculo.py`, `__init__.py` | Indicadores financeiros (para onde vai o dinheiro, tendência, maiores gastos, gasto por pessoa, meta, parte da renda) e nutricionais (escala NOVA, faixa e tendência de ultraprocessados, sinal de hortifruti), só com Python puro; constantes nomeadas em `constantes.py` | Implementado |
| `modules/ai_categorizer/` | `schemas.py`, `classifier.py`, `modelo_proprio.py`, `regras.py`, `feedback.py`, `prompts.py`, `revisao.py`, `__init__.py`, `modelo/modelo_itens.json`, `modelo/modelo_itens.npz` | Classificação (categoria de gasto e escala NOVA): cache → modelo próprio → plano B por regras; feedback em texto da nota e do período a partir dos indicadores (`feedback.py`: a frase da nota sempre do código; o texto do período do código ou reescrito pela IA externa, num serviço compatível com a OpenAI chamado por `httpx`); `resumir_procedencia` conta quem classificou os itens de uma nota; `revisao.py` escolhe os itens que o agente de terminal revisa ("Não identificado" ou certeza abaixo de `LIMITE_CERTEZA_BAIXA`, o mesmo limite do selo "baixa" do painel) e grava a classificação dele com origem `agente`. `modelo/` guarda o modelo treinado (cerca de 400 KB) | Implementado |
| `modules/agente_cli/` | `comandos.py`, `schemas.py`, `__main__.py`, `__init__.py` | Agente de terminal: `python -m modules.agente_cli` com os comandos `ler-nota`, `revisar`, `classificar` e `resumo`, saída sempre em JSON validado pelos schemas (erros também, com código de saída diferente de zero). Só orquestra: reaproveita a leitura e os indicadores de `servicos` e a revisão do `ai_categorizer`; não importa o `api_ui`; só o `ler-nota --link` usa a internet (SEFAZ); o `ler-nota --exemplo` lê a nota de exemplo sem internet e grava no `DATABASE_PATH` | Implementado |
| `modules/servicos/` | `leitura.py`, `nota_exemplo.py`, `exemplos/nota_sefaz_exemplo.html`, `periodo.py`, `detalhe_nota.py`, `schemas.py`, `__init__.py` | Orquestração compartilhada pelo painel e pelo agente de terminal, sem regra de negócio nem HTTP: ler a nota pelo link (`ler_nota_pelo_link`, `processar_nota_extraida` em `leitura.py`), ler a nota de exemplo sem internet (`ler_nota_de_exemplo` em `nota_exemplo.py`: a página da SEFAZ simulada, anonimizada, em `exemplos/`, usada pelo botão "Ler uma nota de exemplo" do painel e pelo `ler-nota --exemplo` do agente de terminal), o detalhe da nota lida (itens ordenados, destaques, frase e procedência, em `detalhe_nota.py`), o perfil salvo e os indicadores do mês com o feedback (`perfil_salvo`, `montar_indicadores` em `periodo.py`) e o schema `RespostaIndicadores`. Erros saem como erros de domínio (`ErroLeituraNota`); cada interface traduz | Implementado |
| `modules/api_ui/` | `routes.py`, `rotas_indicadores.py`, `dados_exemplo.py`, `seguranca.py`, `exemplos/notas_exemplo.json`, `__init__.py`, `static/index.html`, `static/fontes.css`, `static/tokens.css`, `static/base.css`, `static/componentes.css`, `static/resumo.css`, `static/camadas.css`, `static/notas.css`, `static/perfil.css`, `static/app.js`, `static/navegacao.js`, `static/ajuda.js`, `static/util.js`, `static/graficos.js`, `static/resumo.js`, `static/resumo_detalhes.js`, `static/camadas.js`, `static/previas.js`, `static/leitura.js`, `static/nota_lida.js`, `static/notas.js`, `static/perfil.js`, `static/perfil_numeros.js`, `static/exemplos.js`, `static/vendor/` | Rotas REST FastAPI (leitura da nota em `routes.py`; perfil da casa e indicadores em `rotas_indicadores.py`; dados de exemplo e o middleware que escolhe o banco de exemplo em `dados_exemplo.py`; conferência do Host e da origem dos POST e PUT em `seguranca.py`; as notas sintéticas em `exemplos/`; a página da SEFAZ simulada da nota de exemplo fica em `modules/servicos/exemplos/`) e painel web numa página só, com três áreas trocadas pelo hash (`#resumo`, `#notas`, `#perfil`), em módulos ES sem framework. Um tema só, "papel e tinta". CSS: `tokens.css` (todas as cores, fontes, espaçamentos, bordas, raios e sombras), `fontes.css` (`@font-face` das fontes locais), `base.css` (reset, cabeçalho, navegação, áreas), `componentes.css` (botões, campos, abas, avisos, ajuda "?", selos, tabela, a caixa das listas e o item em bloco, usados nas Notas e no Resumo) um arquivo por área (`resumo.css`, `notas.css`, `perfil.css`) e `camadas.css` (seções recolhíveis do Resumo). JS: `app.js` liga tudo; `navegacao.js` (troca de área pelo hash), `ajuda.js` (os "?"), `resumo.js` e `resumo_detalhes.js` (Resumo), `camadas.js` (seções recolhíveis, estado no `localStorage`, "Abrir tudo"/"Recolher tudo") e `previas.js` (prévia de cada seção recolhida), `leitura.js` (abas de leitura da nota, câmera e a leitura da nota de exemplo), `nota_lida.js` (texto da nota e tabela dos itens com selo NOVA, quem classificou e certeza) e `notas.js` (histórico), `perfil.js` e `perfil_numeros.js` (Perfil da casa), `exemplos.js` (oferta e faixa dos dados de exemplo), `graficos.js` (Chart.js, com as cores lidas das variáveis CSS) e `util.js` (texto só por `textContent` e chamadas à API). `static/vendor/` guarda `chart.umd.js` (Chart.js 4.4.3, MIT), `html5-qrcode.min.js` (2.3.8, Apache 2.0) e `fontes/` (Source Serif 4 e Source Sans 3 em woff2, SIL OFL 1.1, com `OFL-Source.txt`), com as licenças e um `README.md` de origem; nada vem de CDN | Implementado |

## Gates, CI e ferramentas de desenvolvimento

| Caminho | Responsabilidade | Status |
|---|---|---|
| `scripts/README.md` | O que tem em `scripts/`, todos os comandos, o que cada gate confere e as variáveis do servidor de demonstração | Implementado |
| `scripts/gates.py` | Gates `rapido`, `completo` e `lento`; mapa módulo → testes; verificações de arquivo; `ruff`; `mypy` (Gate 2); lembrete da captura do README e avisos de links e mapa (Gate 1, não bloqueiam); verificações da documentação no Gate 2: `INDEX.md` completo, links relativos dos `.md`, testes citados no contrato, variáveis no `.env.example`, `MAPA_TESTES` completo, planos coerentes com o roadmap e com a seção "Critérios de aceite"; relatório de cobertura no fim do Gate 2 | Implementado |
| `.githooks/pre-commit` | Hook versionado que roda o Gate 1 | Implementado |
| `scripts/empacotar.py` | Pacote de entrega: `dist/<nome-da-pasta>.zip` pelo `git archive` do HEAD (avisa das alterações não commitadas), dentro de uma pasta com o nome do projeto; confere o conteúdo com os limites dos gates e falha com `.env`, banco, `.venv/`, caches, `dados_treino/`, `auditoria_interface/`, `dist/` ou arquivo acima de 1 MB; grava no zip o `.arquivos_do_projeto`, a lista dos arquivos versionados que os gates usam quando não há git; imprime caminho, tamanho e número de arquivos | Implementado |
| `scripts/listagem.py` | Lista os arquivos do projeto para os gates: `git ls-files` com git; sem git (zip descompactado), a lista `.arquivos_do_projeto` gravada pelo `empacotar.py` ou, sem ela, a varredura da pasta respeitando um subconjunto do `.gitignore` e pulando pastas com `pyvenv.cfg` | Implementado |
| `.github/dependabot.yml` | Dependabot semanal para o pip (`requirements*.txt`) e para as ações do CI, com no máximo 5 PRs abertos de cada | Implementado |
| `.github/workflows/testes.yml` | CI: Gate 2 em Windows e Linux a cada push; Gate 3 em PR para `main`, a cada push para `main` ou manual; instalação limpa em Windows e Linux a cada push para `main` ou manual | Implementado |
| `scripts/dev/servidor_demo.py` | Servidor de demonstração: banco temporário, notas de exemplo, SEFAZ simulada; `DEMO_SEM_NOTAS=1` sobe com o banco vazio | Implementado |
| `scripts/dev/auditar_interface.py` | Auditoria da interface com Playwright: painel em desktop, 1024px, 820px e celular, simulação do perfil, leitura por link, banco vazio, dados de exemplo e nota de exemplo; screenshots, erros do console, requisições com falha, sobreposições e conteúdo que transborda | Implementado |
| `scripts/dev/instalacao_limpa.py` | Instalação limpa: gera o zip do HEAD, descompacta numa pasta temporária, cria um venv novo só com o `requirements.txt`, sobe o `main.py` com bancos temporários numa porta livre e confere por HTTP o painel, os dados de exemplo e a nota de exemplo; `--manter-pasta` para depurar; só biblioteca padrão | Implementado |
| `scripts/dev/capturar_readme.py` | Captura do README: sobe o servidor de demonstração com o banco vazio, entra nos dados de exemplo, esconde a faixa amarela e grava o Resumo até "Para onde vai o dinheiro" em `docs/imagens/painel_resumo.png` | Implementado |
| `scripts/dev/qr_sintetico.py` | Imagens sintéticas degradadas de QR Code | Implementado |

## Skills para agentes de IA (`.agents/skills/`)

Receitas no formato usual de skills (`SKILL.md` com `name` e `description` no cabeçalho), carregadas pelo agente só quando precisa.

| Caminho | Responsabilidade | Status |
|---|---|---|
| `.agents/skills/operar-app-terminal/SKILL.md` | Operar o app pelo terminal com `python -m modules.agente_cli`: ler a nota, revisar só os itens listados com categorias e grupos válidos, analisar as compras citando só os números do `resumo`, sem dados pessoais; com exemplo real de saída | Implementado |
| `.agents/skills/ajustar-interface/SKILL.md` | Receita para mudar o painel com o servidor de demonstração, a auditoria da interface antes e depois, a captura do README e os gates | Implementado |

## Treino do modelo próprio (`scripts/treino/`)

Não faz parte do programa que roda para o usuário; o app nunca baixa nada.

| Caminho | Responsabilidade | Status |
|---|---|---|
| `scripts/treino/baixar_open_food_facts.py` | Lê o CSV do Open Food Facts em streaming e grava só os produtos do Brasil em `dados_treino/` (fora do git) | Implementado |
| `scripts/treino/dados_treino.py` | Mapa de categorias do Open Food Facts, rótulo NOVA e variações no formato da NFC-e | Implementado |
| `scripts/treino/itens_granel.csv` | Lista própria de hortifruti, açougue, frios, laticínios, padaria e mercearia básica, com grupo NOVA e complementos | Implementado |
| `scripts/treino/nao_alimentos.csv` | Lista própria de limpeza, higiene e utilidades (cozinha, casa, jardim, pesca, vestuário e outras) | Implementado |
| `scripts/treino/treinar_modelo.py` | Treina, mede em produtos separados, escolhe o limite de certeza e grava o modelo | Implementado |
| `scripts/treino/avaliar_modelo.py` | Acerto de categoria e NOVA e taxa de "Não identificado" no conjunto de avaliação; regra do limite de certeza (maior saldo com piso de 80%) | Implementado |
| `scripts/treino/adicionar_nota_avaliacao.py` | Inclui uma nota real no conjunto de avaliação em duas etapas: sugestões do modelo para revisão e incorporação dos rótulos revisados | Implementado |

## Testes (`tests/`)

| Arquivo | Cobertura | Status |
|---|---|---|
| `tests/README.md` | O que tem em `tests/`, regras (fixtures, marcador `lento`, banco temporário, mapa do `gates.py`) e como rodar, recursos abertos e checklist de código novo | Implementado |
| `tests/conftest.py` | Utilidades comuns: leitura de fixtures, SEFAZ simulada (sem internet), modelo pequeno treinado na hora e testes rápidos sem o modelo real | Implementado |
| `tests/fixtures/nfce_exemplo.html` | Nota sintética no padrão SEFAZ | Implementado |
| `tests/fixtures/nfce_rs_6_itens.html`, `nfce_rs_15_itens.html` | Notas reais da SEFAZ-RS, anonimizadas (sem CPF, chave e protocolo fictícios) | Implementado |
| `tests/fixtures/nfce_go_qr.html`, `nfce_go_render.xml` | Nota real da SEFAZ-GO (casca do QR Code e XML com o DANFE), já anonimizada, copiada do projeto `smartmercado` (MIT) | Implementado |
| `tests/fixtures/LICENCA_nfce_go.txt` | Licença MIT e origem das fixtures de GO | Implementado |
| `tests/fixtures/nfce_rs_6_itens_cancelada.html` | Nota real de 6 itens do RS (anonimizada) com o aviso de nota cancelada da figura 13 do manual da ENCAT inserido à mão (marcação não verificada ao vivo) | Implementado |
| `tests/fixtures/nfce_erro_sefaz.html` | Resposta de erro da SEFAZ (nota não encontrada) | Implementado |
| `tests/fixtures/avaliacao_itens_reais.csv` | Conjunto de avaliação do modelo: 421 descrições de oito notas reais, sem dados pessoais; rotuladas e revisadas por agentes de IA, casos ambíguos decididos pelo usuário | Implementado |
| `tests/fixtures/open_food_facts_amostra.csv` | Amostra sintética no formato do Open Food Facts para testar o treino sem internet | Implementado |
| `tests/test_qr_sefaz.py` | Imagem do QR Code, validação do link, leitura das notas reais e erros (`REQ-01`, `REQ-02`) | Implementado |
| `tests/test_storage.py` | SQLite, deduplicação de notas e cache de IA (`REQ-04`) | Implementado |
| `tests/test_ai_categorizer.py` | Categorização (modelo próprio, plano B, cache com origem e versão) e diagnóstico (`REQ-03`, `REQ-05`) | Implementado |
| `tests/test_modelo_proprio.py` | Modelo próprio: formato, limite de certeza, conjunto de avaliação; modelo real (lento) (`REQ-03`) | Implementado |
| `tests/test_adicionar_nota_avaliacao.py` | Inclusão de notas no conjunto de avaliação: sugestões, validação dos rótulos e incorporação (`REQ-03`) | Implementado |
| `tests/test_treino.py` | Dados de treino: filtro do Brasil, mapa de categorias, variações e listas próprias (`REQ-03`) | Implementado |
| `tests/test_indicadores.py` | Cada indicador com números conhecidos: sem perfil, sem meses anteriores, só "Não identificado", banco vazio, faixas, pesos e referência da POF (`REQ-04`, `REQ-05`) | Implementado |
| `tests/test_feedback.py` | Texto do feedback da nota e do período, IA externa simulada, número inventado descartado e renda fora do prompt (`REQ-05`) | Implementado |
| `tests/test_api_indicadores.py` | Agregados no SQLite, perfil da casa (salvar, ler, simular, validação, migração) e rotas de indicadores (`REQ-04`, `REQ-05`) | Implementado |
| `tests/test_dados_exemplo.py` | Dados de exemplo: banco separado, escolhido pelo cabeçalho, 4 meses, sem IA externa e sem tocar no banco real; a nota de exemplo já encontra no cache os itens das notas sintéticas (`REQ-04`, `REQ-05`) | Implementado |
| `tests/test_api_dashboard.py` | Endpoints FastAPI e dashboard (`REQ-04`, `REQ-05`) | Implementado |
| `tests/test_api_robustez.py` | Limites da foto, link malformado, leituras simultâneas, dados de exemplo ao mesmo tempo, schemas das respostas, hosts e origem aceitos (`REQ-01`) | Implementado |
| `tests/test_interface_estilo.py` | Base visual do painel: nenhuma cor fora de `static/tokens.css`, fontes, espaços e raios só por variáveis, variáveis usadas existem, gráfico lê as cores do CSS, fontes locais com licença, um tema só, cores NOVA com luminosidades separadas e o selo de atenção diferente da faixa de exemplo (`REQ-05`) | Implementado |
| `tests/test_qr_robustez.py` | Leitura de QR Code em imagens sintéticas degradadas (`REQ-01`) | Implementado |
| `tests/test_agente_cli.py` | Agente de terminal com SEFAZ simulada e banco temporário: leitura da nota (pelo link e, sem internet, a nota de exemplo com `--exemplo`, no fluxo `revisar` -> `classificar` -> `resumo`), lista para revisão (mesmo limite do selo "baixa"), gravação com origem `agente` vista no painel e reaproveitada pelo cache, recusa de categoria inválida sem gravar nada, resumo igual ao do painel sem IA externa e erros de uso em JSON (`REQ-03`, `REQ-04`, `REQ-05`) | Implementado |
| `tests/test_logs.py` | Logs da leitura da nota, da classificação, da IA externa (status HTTP e descarte por número inventado), dos erros não tratados (sem a mensagem da exceção) e do agente de terminal; log de acesso do uvicorn de verdade só com a rota; nível por `LOG_NIVEL`; nenhum CPF (nota com CPF falso), chave de acesso, link, renda ou chave de API nos logs nem nos tracebacks | Implementado |
| `tests/test_configuracao.py` | Objeto de configuração: valores padrão (também para valor vazio), conversão, erros em português na partida, validação só do que cada processo usa, cache, cobertura do `.env.example` e `main.py` saindo sem traceback com configuração inválida ou banco mais novo | Implementado |
| `tests/test_migracoes.py` | Versão do banco: banco novo, banco sem versão (schema congelado da versão 1, com linhas) migrado duas vezes sem perder dados, mesmo schema de um banco novo, migração com várias threads e banco de versão maior recusado sem apagar nada | Implementado |
| `tests/test_repositorio.py` | `LICENSE` MIT, Dependabot e `.editorconfig` coerente com o `.gitattributes` | Implementado |
| `tests/test_gates.py` | Mapa de testes, verificações de arquivo, lembrete da captura do README, verificações da documentação (INDEX, links, contrato, `.env.example`, mapa, planos e critérios de aceite), `mypy` no Gate 2, argumentos de cobertura do Gate 2 e hook de pre-commit | Implementado |
| `tests/test_ferramentas_dev.py` | Servidor de demonstração, auditoria da interface e captura do README e instalação limpa (lentos) e conferência do pacote de entrega | Implementado |

## Documentação e Planos (`docs/`)

| Caminho | Responsabilidade | Status |
|---|---|---|
| `docs/README.md` | O que tem em cada pasta de `docs/` | Implementado |
| `docs/projeto/arquitetura.md` | Visão geral da arquitetura e decisões com o motivo | Implementado |
| `docs/projeto/uso_da_ia.md` | Como a IA foi usada na criação do projeto: Claude Code, agentes em paralelo e worktrees, o que o autor decidiu e o que a IA fez, gates e revisões, experimentos que não entraram | Implementado |
| `docs/guias/modelo_ia.md` | Guia do modelo próprio: como foi criado e medido, e como melhorá-lo | Implementado |
| `docs/guias/agente_terminal.md` | Como operar o app por um agente de terminal (`modules.agente_cli`): banco de teste, comandos, formato do `itens.json` e a skill | Implementado |
| `docs/guias/configuracao.md` | O que o resumo leva em conta (faixas e fontes) e as variáveis opcionais do `.env` | Implementado |
| `docs/projeto/contrato.md` | Requisitos do desafio (`REQ-01` a `REQ-05`) | Implementado |
| `docs/projeto/roadmap.md` | Visão macro: fases, status e decisões fechadas | Implementado |
| `docs/planos/README.md` | Regras de ciclo de vida dos planos | Implementado |
| `docs/pesquisa/README.md` | Regras e modelo das pesquisas (fontes, achados, decisão) | Implementado |
| `docs/pesquisa/001_2026-12-08_dados_para_treinar_a_ia.md` | Fontes de dados para treinar a IA e escala NOVA (Fase 2) | Concluída |
| `docs/pesquisa/002_2026-12-08_referencias_feedback.md` | Guia Alimentar e POF 2017-2018 como referências do feedback (Fase 3) | Concluída |
| `docs/pesquisa/003_2026-12-09_leiautes_nfce_estados.md` | Leiaute da página da NFC-e em cada estado e o que o leitor cobre (Fase 5d) | Concluída |
| `docs/planos/concluidos/001_2026-12-07_mvp_qrcode_sefaz.md` | Plano do MVP inicial (Fase 0) | Concluído |
| `docs/planos/concluidos/002_2026-12-07_leitura_real_nfce.md` | Plano da leitura real da NFC-e (Fase 1) | Concluído |
| `docs/planos/concluidos/003_2026-12-08_qualidade_gates.md` | Plano de gates, pre-commit, CI, ferramentas de desenvolvimento e leitura robusta do QR Code (Fase 1.5) | Concluído |
| `docs/planos/concluidos/004_2026-12-08_modelo_ia_proprio.md` | Plano do modelo de IA próprio, com as correções da revisão de 2026-12-08 (Fase 2) | Concluído |
| `docs/planos/concluidos/005_2026-12-08_feedback_monitoramento.md` | Plano do feedback financeiro e nutricional, perfil da casa e monitoramento (Fase 3) | Concluído |
| `docs/planos/concluidos/006_2026-12-08_descmerc_no_treino.md` | Plano do experimento com a DESCMERC no treino do modelo (Fase 3.5); a DESCMERC não entrou | Concluído |
| `docs/planos/concluidos/007_2026-12-08_interface.md` | Plano da interface limpa, intuitiva e profissional (Fase 3.6) | Concluído |
| `docs/planos/concluidos/008_2026-12-08_automacoes.md` | Plano das automações para quem trabalha no projeto (Fase 3.6.1) | Concluído |
| `docs/planos/concluidos/009_2026-12-08_vies_de_marca_nova.md` | Plano da correção do viés de marca no grupo NOVA (Fase 3.7) | Concluído |
| `docs/planos/concluidos/010_2026-12-08_ia_externa.md` | Plano da IA externa opcional no padrão compatível com a OpenAI (Fase 4) | Concluído |
| `docs/planos/concluidos/011_2026-12-08_agente_terminal.md` | Plano do agente de terminal, das skills e do documento de uso da IA (Fase 5a) | Concluído |
| `docs/planos/concluidos/012_2026-12-09_revisao_final_entrega.md` | Plano da revisão final e do pacote de entrega (Fase 5b) | Concluído |
| `docs/planos/concluidos/013_2026-12-09_ajustes_testes.md` | Plano dos ajustes nos testes (Fase 5c) | Concluído |
| `docs/planos/concluidos/014_2026-12-09_uso_real.md` | Plano do uso real: painel local, notas de outros estados e dependências (Fase 5d) | Concluído |
| `docs/planos/concluidos/015_2026-12-09_processo.md` | Plano do processo: fluxo ideal comparado com o do projeto e verificações (Fase 5e) | Concluído |
| `docs/planos/concluidos/016_2026-12-09_prioridade_alta.md` | Plano das pendências de prioridade alta: nota cancelada, critérios de aceite e checagem de tipos (Fase 5f) | Concluído |
| `docs/planos/concluidos/017_2026-12-09_ajustes_revisao.md` | Plano dos ajustes da revisão independente (Fase 5g) | Concluído |
| `docs/planos/concluidos/018_2026-12-11_manutencao_m5.md` | Plano da manutenção M5: logs, licença, configuração validada, versão do banco, Dependabot e `.editorconfig` | Concluído |
| `docs/planos/concluidos/019_2026-12-14_manutencao_m6.md` | Plano da manutenção M6: correções das revisões independentes (privacidade da IA externa, limites da foto, concorrência, schemas das respostas, Host e origem) | Concluído |
