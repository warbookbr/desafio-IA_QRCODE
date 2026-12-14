# Roadmap: visão macro do projeto

Este documento é a visão geral: **quais fases existem, em que ordem e em que estado estão**.
O detalhe de cada fase fica em um plano próprio em [`docs/planos/`](../planos/README.md).

- **Roadmap (macro):** o que entregar e quando.
- **Plano (micro):** como implementar uma fase, passo a passo.

---

## Fases

| Fase | Entrega | Status | Plano |
|---|---|---|---|
| 0 | Base do projeto | Concluída | [001](../planos/concluidos/001_2026-12-07_mvp_qrcode_sefaz.md) |
| 1 | Leitura real da nota (QR Code → SEFAZ) | Concluída | [002](../planos/concluidos/002_2026-12-07_leitura_real_nfce.md) |
| 1.5 | Qualidade: gates, pre-commit, CI, ferramentas de desenvolvimento e leitura robusta do QR Code | Concluída | [003](../planos/concluidos/003_2026-12-08_qualidade_gates.md) |
| 2 | Modelo de IA próprio para categorizar itens | Concluída | [004](../planos/concluidos/004_2026-12-08_modelo_ia_proprio.md) |
| 3 | Feedback financeiro e nutricional + monitoramento | Concluída | [005](../planos/concluidos/005_2026-12-08_feedback_monitoramento.md) |
| 3.5 | Ampliar o treino do modelo com a DESCMERC (experimento medido) | Concluída (não entrou no modelo) | [006](../planos/concluidos/006_2026-12-08_descmerc_no_treino.md) |
| 3.6 | Interface limpa, intuitiva e profissional | Concluída | [007](../planos/concluidos/007_2026-12-08_interface.md) |
| 3.6.1 | Automações para quem trabalha no projeto (agentes de IA e pessoas) | Concluída | [008](../planos/concluidos/008_2026-12-08_automacoes.md) |
| 3.7 | Corrigir o viés de marca no grupo NOVA do modelo | Concluída (não entrou no modelo) | [009](../planos/concluidos/009_2026-12-08_vies_de_marca_nova.md) |
| 4 | IA externa opcional e plugável | Concluída | [010](../planos/concluidos/010_2026-12-08_ia_externa.md) |
| 5a | Agente de terminal (`agente_cli`), skills e documento de como a IA foi usada | Concluída | [011](../planos/concluidos/011_2026-12-08_agente_terminal.md) |
| 5b | Revisão final da documentação e pacote de entrega | Concluída | [012](../planos/concluidos/012_2026-12-09_revisao_final_entrega.md) |
| **Marco** | **Entrega inicial concluída em 2026-12-09 (pacote `.zip`). Daqui em diante: iteração e revisão** | — | — |
| 5c | Ajustes nos testes: testes lentos e instalação limpa no CI, relatório de cobertura | Concluída | [013](../planos/concluidos/013_2026-12-09_ajustes_testes.md) |
| 5d | Uso real: painel só no próprio computador, notas de outros estados e dependências com faixa testada | Concluída | [014](../planos/concluidos/014_2026-12-09_uso_real.md) |
| 5e | Processo: fluxo ideal comparado com o fluxo do projeto, e verificações que antecipam problemas | Concluída | [015](../planos/concluidos/015_2026-12-09_processo.md) |
| 5f | Pendências de prioridade alta: nota cancelada recusada, critérios de aceite nos planos e checagem de tipos | Concluída | [016](../planos/concluidos/016_2026-12-09_prioridade_alta.md) |
| 5g | Ajustes da revisão independente: README mais claro para o avaliador, nota de exemplo sem o erro conhecido, documentação enxuta e remoção do que sobrou | Concluída | [017](../planos/concluidos/017_2026-12-09_ajustes_revisao.md) |
| M1 | Manutenção: configuração das ferramentas unificada no `pyproject.toml` | Concluída | — |
| M2 | Manutenção: README curto, com seções movidas para `docs/` | Concluída | — |
| M3 | Manutenção: `docs/` dividida em guias, projeto, pesquisa e planos; READMEs em `scripts/` e `tests/` | Concluída | — |
| M4 | Manutenção: `AGENTS.md` enxuto, com comandos e detalhes movidos para os READMEs de `scripts/` e `tests/` | Concluída | — |
| M5 | Manutenção: logs sem dados pessoais, licença MIT, configuração validada na partida, versão do banco, Dependabot e `.editorconfig` | Concluída | [018](../planos/concluidos/018_2026-12-11_manutencao_m5.md) |
| M6 | Manutenção: correções de duas revisões independentes (privacidade da IA externa, limites da foto, concorrência, schemas das respostas, Host e origem) | Concluída | [019](../planos/concluidos/019_2026-12-14_manutencao_m6.md) |

---

## O que cada fase entrega

### Fase 0 — Base do projeto
Estrutura em módulos, API, painel web, banco SQLite, repositório git e testes passando.
**Pronta quando:** o projeto sobe com um comando e todos os testes passam. ✔

### Fase 1 — Leitura real da nota
Ler o QR Code (foto, câmera ou link), buscar a nota no site da SEFAZ e extrair itens, quantidades e valores.
**Pronta quando:** duas notas reais são lidas com itens e total corretos, e os erros (QR ilegível, SEFAZ fora do ar) aparecem com mensagem clara e alternativa de entrada. ✔

### Fase 1.5 — Qualidade e gates
Gates em níveis (pre-commit rápido, CI completo, testes lentos separados), CI no GitHub Actions em Windows e Linux, ferramentas de desenvolvimento em `scripts/dev/` (servidor de demonstração sem internet e auditoria da interface com screenshots) e medição da leitura de fotos reais do QR Code comparando o detector atual com o `WeChatQRCode`.
**Pronta quando:** o pre-commit roda em menos de 10 s só com os testes dos módulos alterados, o CI fica verde nos dois sistemas a auditoria da interface roda sobre o servidor de demonstração e a decisão sobre o detector de QR Code está documentada. ✔

### Fase 2 — Modelo de IA próprio
Um modelo pequeno, treinado por nós, que categoriza os itens (categoria de gasto + escala NOVA) e roda dentro do projeto: sem chave, sem internet.
**Pronta quando:** a taxa de acerto é medida com produtos que o modelo nunca viu, o número está documentado, e itens com baixa certeza aparecem como "não identificado". ✔ Em 421 itens reais: 94% de acerto da categoria, 82% do grupo NOVA e 1% de "Não identificado" (guia em [`modelo_ia.md`](../guias/modelo_ia.md)).

### Fase 3 — Feedback e monitoramento
Indicadores calculados pelo código, evolução dos gastos ao longo do tempo, texto de feedback e gráficos. Inclui dados de exemplo para demonstração.
- **Financeiro:** para onde vai o dinheiro (essenciais e dispensáveis), tendência mensal e maiores gastos.
- **Nutricional:** parte do valor em cada grupo NOVA, com faixas para os ultraprocessados baseadas no Guia Alimentar para a População Brasileira, tendência e os itens que mais pesam.
- **Perfil da casa (opcional):** renda, pessoas e meta mensal, com simulação sem salvar; libera gasto por pessoa, uso da meta e parte da renda (referência: POF 2017-2018 do IBGE).
- Pendências herdadas da Fase 2: totais do `/api/analytics`, `/api/scan-html` só em demonstração e validação de cada salto do redirecionamento da SEFAZ.

**Pronta quando:** cada indicador tem teste com números conhecidos, o painel mostra o feedback de uma nota e do período, funciona com o banco vazio (dados de exemplo, sem misturar com as notas reais) e os gráficos e a câmera não dependem de internet (bibliotecas dentro do projeto). ✔

### Fase 3.5 — Ampliar o treino com a DESCMERC
Testar a DESCMERC (descrições reais de notas fiscais, domínio público) no treino da categoria de gasto, como apontado na [pesquisa 001](../pesquisa/001_2026-12-08_dados_para_treinar_a_ia.md). Só os itens de supermercado, mapeados pelo NCM apenas nos capítulos sem ambiguidade, com amostra ou peso para não dominar as outras fontes. A DESCMERC não traz a escala NOVA e não é usada para ela. Antes, ampliar o conjunto de avaliação com mais notas reais, para que ganhos pequenos sejam mensuráveis.
**Pronta quando:** o acerto com e sem a DESCMERC está medido e documentado, e ela só entra no modelo se a categoria melhorar sem piorar a NOVA. ✔
**Resultado:** não entrou. Com o limite escolhido pela regra, a categoria ganhou 3 itens (0,7 ponto, abaixo do mínimo de 1 ponto) e a NOVA perdeu 2. O experimento fica no repositório para repetir quando o conjunto de avaliação crescer ([modelo_ia.md](../guias/modelo_ia.md)).

### Fase 3.6 — Interface limpa, intuitiva e profissional
Nova organização do painel em três áreas (Resumo, Notas e Perfil da casa), sem informação repetida, e uma base visual única (cores, fontes e espaçamentos num só arquivo, CSS organizado por função). Começa por um protótipo aprovado pelo usuário. Sem framework e sem build.
**Pronta quando:** o protótipo foi aprovado, o painel novo passa na auditoria sem internet no computador e no celular, e nenhuma cor ou tamanho fica fora da base visual. ✔
**Resultado:** tema único "papel e tinta", resumo em camadas (abertas no computador, recolhidas no celular), texto do mês que explica a mudança em vez de repetir os números, nota lida com destaques, procedência e certeza de cada item, e auditoria sem internet no computador, no celular e em duas larguras intermediárias.

### Fase 3.6.1 — Automações para quem trabalha no projeto
Ferramentas e verificações que poupam trabalho manual e pegam esquecimentos antes do commit, pensadas principalmente para os agentes de IA que trabalham no repositório: script que refaz a captura do README, aviso quando a tela muda e a captura não, e verificação de que todo arquivo versionado aparece no `INDEX.md`.
**Pronta quando:** as ferramentas existem, têm teste, estão no `AGENTS.md` e os gates passam. ✔
**Resultado:** além dos três itens, o Gate 2 passou a conferir links da documentação, testes citados no contrato, variáveis do `.env.example`, mapa de testes e coerência entre planos e roadmap. As verificações acharam dois links quebrados e o `INDEX.md` fora do próprio índice, já corrigidos.

### Fase 3.7 — Corrigir o viés de marca no grupo NOVA
O modelo classifica cortes frescos como ultraprocessados quando a descrição traz uma marca que também vende ultraprocessados (ex.: "Frango Sadia Kg" sai ultraprocessado; no Open Food Facts, a maioria dos produtos dessas marcas é empanado, salsicha ou presunto). Correção pelo treino, sem copiar itens do conjunto de avaliação: ampliar `itens_granel.csv` com cortes frescos de frango, carne e porco combinados com essas marcas (Sadia, Seara, Perdigão, Aurora e outras), retreinar e medir.
**Pronta quando:** a medição foi refeita e a mudança só entrou se o grupo NOVA melhorou sem piorar a categoria (mesma regra das fases anteriores). ✔
**Resultado:** não entrou. O grupo NOVA ganhou 3 acertos (81,9% para 82,8%), mas a categoria perdeu 2 (93,8% para 93,3%), por itens fora das carnes que caíram abaixo do limite. "Frango Sadia Supreme" continuou ultraprocessado. O experimento fica documentado para repetir ([modelo_ia.md](../guias/modelo_ia.md)).

### Fase 4 — IA externa opcional
Conexão com qualquer serviço de IA que siga o padrão compatível com OpenAI, configurada apenas pelo `.env`. Usada só para enriquecer o texto do feedback. Decisão de 2026-12-08: um cliente só, no padrão OpenAI; o Gemini vira uma configuração e a `google-genai` sai das dependências.
**Pronta quando:** com o `.env` preenchido o texto vem da IA externa; com o `.env` vazio tudo funciona igual, pelo modelo próprio. ✔
**Resultado:** um cliente só, com `httpx`, configurado por `IA_BASE_URL`, `IA_API_KEY` e `IA_MODELO`; a `google-genai` saiu das dependências e o Gemini virou um exemplo no `.env.example`. O `docs/guias/modelo_ia.md` traz o guia para estender a IA externa aos itens incertos.

### Fase 5a — Agente de terminal, skills e uso da IA
Pode correr em paralelo com a Fase 4. Skills em `.agents/skills/`, incluindo uma que permite a um agente de IA de terminal (ex.: Antigravity, Claude Code) operar o programa e analisar as compras pelo chat, e um documento explicando como a IA foi usada na criação do projeto.

Para a camada 3, um módulo próprio, `modules/agente_cli/`, com uma interface de linha de comando de saída em JSON: ler nota, listar os itens para revisão ("Não identificado" e certeza baixa), gravar as classificações feitas pelo agente e consultar os agregados. O módulo só orquestra, como o `api_ui`. Decisões de 2026-12-08: o modelo próprio classifica sempre e o agente só revisa (sem `MODO_IA`); o agente analisa o feedback no chat, a partir dos números do app, e não grava texto. As classificações do agente passam pelos mesmos schemas Pydantic de qualquer outra IA.
**Pronta quando:** um agente de terminal consegue, só com a skill, ler uma nota, classificar os itens pendentes e consultar os agregados, com testes sem internet. ✔
**Resultado:** `python -m modules.agente_cli` com os comandos `ler-nota`, `revisar`, `classificar` e `resumo`, em JSON; classificações do agente com origem `agente` no painel e no cache; skills `operar-app-terminal` e `ajustar-interface`; `docs/projeto/uso_da_ia.md`. Para a 5b: o `agente_cli` reaproveita funções do `api_ui`, que devem ir para um lugar comum.

### Fase 5b — Revisão final e entrega
Depende de todas as outras fases. README, arquitetura e contrato alinhados com o código real e pacote `.zip` limpo.
**Pronta quando:** uma pessoa que nunca viu o projeto consegue rodá-lo seguindo apenas o README, e o zip não contém arquivos temporários. ✔
**Resultado:** `modules/servicos/` separa a orquestração do painel e do agente de terminal; documentação conferida contra o código; `scripts/empacotar.py` gera o zip só com os arquivos versionados. Um agente sem contexto rodou o projeto a partir do zip seguindo só o README, e os pontos que ele apontou foram corrigidos (inclusive o `ler-nota --exemplo`, para usar o agente de terminal sem internet).

## Marco: entrega inicial (2026-12-09)

Com a Fase 5b, o projeto chegou à primeira versão entregável: todas as fases planejadas no início estavam concluídas e o pacote `.zip` passou no teste de quem nunca viu o projeto. As fases seguintes vieram de **iteração e revisão**: perguntas sobre boas práticas, revisão de quem tem experiência e ajustes de processo.

### Fase 5c — Ajustes nos testes
Os testes lentos passam a rodar no GitHub a cada envio para a main; um teste de instalação limpa, a partir do zip, roda no Windows e no Linux; o Gate 2 mostra um relatório de cobertura, só informativo.
**Pronta quando:** as duas verificações novas passam no GitHub Actions e o relatório aparece no Gate 2. ✔
**Resultado:** Gate 3 e instalação limpa (Windows e Linux) passaram no GitHub Actions; cobertura de 74% no relatório do Gate 2. A cobertura revelou testes que não fechavam conexões com o banco, já corrigidos.

### Fase 5d — Uso real
Perguntas de uma revisão experiente que afetam o uso pelo avaliador: (1) o painel escuta em todas as interfaces de rede e não tem login, então quem está na mesma rede vê as notas e a renda; passa a escutar só no próprio computador por padrão, com variável para mudar; (2) todas as notas reais de teste são do RS; pesquisar o formato da página da SEFAZ dos principais estados e testar com páginas anonimizadas; (3) dependências só com versão mínima; fixar uma faixa testada.
**Pronta quando:** os três pontos estão resolvidos ou, no caso dos estados, documentados com o que foi verificado, e os gates passam. ✔
**Resultado:** Painel em `127.0.0.1` por padrão (`APP_HOST` para abrir na rede); leitor de GO (página em duas etapas) e mensagem clara para leiaute desconhecido; `%7C` só para SP; pesquisa 003 com os estados verificados (RS e GO) e os não verificados; dependências com limite de versão.

### Fase 5e — Processo
Uma seção do `docs/projeto/uso_da_ia.md`, pedida pelo autor, compara o fluxo ideal de desenvolvimento (descoberta, requisitos, desenho, protótipo, padrões de qualidade definidos antes, implementação, validação, entrega e iteração) com o fluxo que o projeto seguiu, e aponta o que teria sido antecipado. Junto, as verificações que transformam essas lições em regra automática (por exemplo, recurso aberto em teste passa a falhar o gate).
**Pronta quando:** o documento existe, as verificações novas estão nos gates e no `AGENTS.md`, e os gates passam. ✔
**Resultado:** Retrospectiva no `docs/projeto/uso_da_ia.md`, recurso não fechado falha os testes e checklist para código novo no `AGENTS.md`.

### Fase 5f — Pendências de prioridade alta
Três pendências que mais pesam no uso e na avaliação: o leitor recusa nota cancelada ou denegada em vez de somar no gasto; todo plano novo traz critérios de aceite no formato "dado, quando, então" antes do código (a parte do desenvolvimento guiado por especificação que faltou), com verificação no Gate 2; e a checagem de tipos (`mypy`) entra no Gate 2.
A verificação de SP, PR e MG com notas reais não entra nesta fase: depende de notas reais do autor e fica nos extras.
**Pronta quando:** os critérios de aceite do plano 016 têm teste, a checagem de tipos passa no Gate 2 e os gates 2 e 3 passam. ✔
**Resultado:** nota cancelada ou denegada recusada com erro claro (marcadores do manual da ENCAT, ainda não conferidos numa página real), critérios de aceite obrigatórios nos planos ativos e `mypy` no Gate 2.

### Fase 5g — Ajustes da revisão independente
Uma revisão independente comparou o sistema com o desafio (os cinco requisitos estão atendidos) e apontou exageros e sobras. Entram: o README diz logo no começo quais estados foram verificados e que gates, planos e `INDEX.md` servem a quem mantém o projeto; a nota de exemplo deixa de mostrar o erro conhecido do grupo NOVA; o `modelo_ia.md` assume que o limite de certeza foi escolhido no próprio conjunto de avaliação; o `arquitetura.md` fica só com visão geral e decisões; o código do experimento DESCMERC e o comparador de detectores de QR Code saem (o resultado continua documentado). Ao final, a `main` e o zip são atualizados.
**Pronta quando:** os critérios de aceite do plano 017 têm teste ou verificação, os gates 2 e 3 passam e o zip novo é gerado. ✔
**Resultado:** README com os estados verificados e o aviso sobre o andaime; "Manga Kg" no lugar do frango na nota de exemplo; `arquitetura.md` de 45 KB para 15 KB e `contrato.md` de 33 KB para 22 KB; código da DESCMERC e comparador de detectores removidos (resultados seguem documentados).

### Manutenção M1 — Configuração unificada no `pyproject.toml`
`ruff.toml`, `mypy.ini`, `pytest.ini` e `.coveragerc` viram um único `pyproject.toml` (seções `[tool.ruff]`, `[tool.mypy]`, `[tool.pytest.ini_options]` e `[tool.coverage.report]`), com o mesmo comportamento. Sem `[project]`: as dependências continuam nos `requirements`. Item pequeno, sem plano próprio.
**Pronta quando:** os gates 2 e 3 dão o mesmo resultado de antes (mesma contagem de testes, mesma cobertura, mesmas regras do `ruff` e do `mypy`). ✔
**Resultado:** 443 testes rápidos e 6 lentos, cobertura de 78%, `ruff` e `mypy` sem avisos, antes e depois.

### Manutenção M2 — README curto
O `README.md` passa a ter cerca de 80 linhas, sem a captura do topo. "Usar com um agente de terminal" vai para `docs/guias/agente_terminal.md`; "O que o resumo leva em conta" e a configuração opcional vão para `docs/guias/configuracao.md`, sem perder conteúdo. Item pequeno, sem plano próprio.
**Pronta quando:** o README segue a ordem combinada, não promete nada que o código não faça e o Gate 2 passa. ✔

### Manutenção M3 — Documentação organizada por pasta
Os arquivos de `docs/` passam para pastas com nomes em português: `guias/` (configuração, agente de terminal e modelo de IA), `projeto/` (arquitetura, contrato, roadmap e uso da IA), `pesquisa/` (com a data no nome de todos os arquivos) e `planos/` (com `concluidos/`). A mudança é feita com `git mv` para manter o histórico. Todas as referências aos nomes antigos são corrigidas; nos planos concluídos, só os links mudam, o texto fica como foi escrito. `docs/`, `scripts/` e `tests/` ganham um README curto. A verificação de links quebrados nos `.md` já existia no Gate 2 e passa a valer para os novos caminhos. Item pequeno, sem plano próprio.
**Pronta quando:** `git grep` não encontra os nomes antigos fora dos planos concluídos, os links dos `.md` estão certos e os gates 2 e 3 passam. ✔

### Manutenção M4: `AGENTS.md` enxuto
O `AGENTS.md` cai de 119 para 70 linhas sem perder nenhuma regra. Na raiz ficam o que é o projeto, os comandos essenciais, a tabela dos módulos só com o que cada um não faz e as regras de arquitetura, IA, testes, interface, roadmap e documentação. A tabela completa de comandos, a faixa das dependências, o que cada gate confere, o CI e as variáveis do servidor de demonstração vão para `scripts/README.md`; o detalhe de recursos abertos e o checklist de código novo vão para `tests/README.md`; o que cada módulo faz fica em `modules/README.md`. Item pequeno, sem plano próprio.
**Pronta quando:** cada regra do arquivo antigo tem lugar no novo conjunto, os links estão certos e o Gate 2 passa. ✔

### Manutenção M5: logs, licença, configuração, versão do banco e automações do repositório
O app passa a registrar logs com o `logging` da biblioteca padrão, configurado uma vez no `main.py`, com o nível em `LOG_NIVEL`: a leitura da nota (início, UF, quantidade de itens, tempo da SEFAZ e falha com o motivo), a classificação (itens por origem), a chamada à IA externa (resultado e tempo) e os erros não tratados da API. Os logs nunca trazem CPF, chave de acesso, link do QR Code, renda nem chave de API. O código ganha a licença MIT e o modelo continua sob a ODbL. As variáveis do `.env.example` viram um objeto de configuração com Pydantic, validado na partida. O banco ganha versão no `PRAGMA user_version`, com migrações numeradas. O repositório ganha o Dependabot e o `.editorconfig`. Plano próprio, com critérios de aceite.
**Pronta quando:** cada critério de aceite do plano tem teste e os gates 2 e 3 passam. ✔

### Manutenção M6: correções das revisões independentes
Duas revisões independentes e um avaliador simulado apontaram problemas. A IA externa passa a receber só um contexto enxuto (`ContextoReescritaIA`), sem itens nem nada que permita estimar a renda, e a conferência do texto reescrito fica mais rígida. A foto do QR Code ganha teto de 10 MB e conferência das dimensões antes de abrir; link malformado e texto que não é link viram erro claro; leituras simultâneas da mesma nota e pedidos simultâneos dos dados de exemplo não se atropelam; as rotas principais respondem por `response_model`, sem id, data de gravação nem o link do QR Code. Também: Host e origem conferidos, chave do cache com acentos transliterados (migração 3), SQLite em WAL, aviso no log quando o modelo falha, item sem valor recusa a nota, ajuda "?" que não cobre o vizinho e instruções completas para quem desenvolve. Plano próprio, com critérios de aceite.
**Pronta quando:** cada critério de aceite do plano tem teste e os gates 2 e 3 passam. ✔

**Pendências registradas na M6 (não implementadas):**
- Paginação do histórico: o painel mostra só as 20 notas mais recentes (`notas_recentes` em `/api/analytics`); as mais antigas continuam nos indicadores, mas não aparecem na lista.
- Restringir o link da SEFAZ a `https` ou a uma lista de UFs: os portais de outros estados não foram conferidos com notas reais (só RS e GO), e a pesquisa 003 não confirma que todos usam `https`. Restringir sem conferir poderia recusar notas válidas; hoje vale a regra `.gov.br` em cada salto.

---

## Onde a IA aparece

| Camada | O que é | Obrigatória? | Fase |
|---|---|---|---|
| 1. IA própria | Modelo treinado por nós, dentro do projeto | Sim — sempre ligada | 2 |
| 2. Porta para IA externa | Qualquer serviço no padrão compatível com OpenAI, via `.env` | Não — enriquece o texto | 4 |
| 3. Agente de terminal | Um agente de IA (ex.: Antigravity, Claude Code) usa o programa pela linha de comando, revisa os itens incertos e analisa as compras no chat | Não — complementa as camadas 1 e 2 | 5a |

As camadas 1 e 2 rodam **dentro** do programa. A camada 3 fica **fora**: é o agente que opera o programa. O programa classifica sempre com o modelo próprio; o agente revisa só os itens "Não identificado" e os de certeza baixa, e a classificação dele tem prioridade no cache. Os cálculos continuam no código.

---

## Decisões fechadas

Decisões de escopo e de ordem (o que fazer e quando). As decisões técnicas (como fazer) ficam em [`arquitetura.md`](arquitetura.md#decisões).

| Decisão | Motivo |
|---|---|
| A IA principal roda dentro do projeto | O avaliador não pode precisar de chave ou cadastro |
| IA externa é opcional | Enriquece o texto, mas nada depende dela |
| Sem Docker, login ou deploy | Fora do escopo; aumentam o risco de não rodar |
| Fase 1.5 de qualidade antes da Fase 2 | A Fase 2 traz testes lentos; os gates precisam existir antes para não rodar tudo a cada mudança |
| CI no GitHub Actions, não no GitLab | O repositório está no GitHub |
| Ferramentas de desenvolvimento em `scripts/dev/`, fora de `modules/` | Ajudam agentes e pessoas a manter o projeto, mas não fazem parte do programa que roda para o usuário |
| Receitas de manutenção em `.agents/skills/`, escritas quando cada tipo de mudança é feito pela primeira vez | O passo a passo já chega testado e o agente só carrega a receita quando precisa; evita documentar o que ainda não existe |
| DESCMERC só como experimento medido, depois da Fase 3 | Pode melhorar a categoria com texto real de nota, mas um mapa NCM errado ensina erros em massa; não mistura mudança no modelo com o trabalho do painel |
| Interface refeita antes da Fase 4, começando por protótipo | É a primeira coisa que o avaliador vê; aprovar o desenho antes evita refazer código |
| Perfil da casa opcional (renda, pessoas e meta), salvo só no banco local, sem login | Dá contexto ao gasto sem exigir cadastro; a renda é dado sensível e nunca vai para a IA externa |
| Agente de terminal revisa os itens incertos, por um módulo próprio (`agente_cli`), sem `MODO_IA` | O painel nunca fica com itens pendentes e o app funciona igual sem agente; o módulo separado segue a regra de uma responsabilidade por módulo |

## Extras (só se sobrar tempo)

- Correção manual de categorias na tela.
- Servidor MCP para consultar as compras por um assistente de IA.
- Revisar à mão uma amostra do conjunto de avaliação (cerca de 50 itens), que foi rotulado e revisado por agentes.
- Verificação automática de acessibilidade (contraste, teclado, leitor de tela) na auditoria da interface.
- Exportar as notas e apagar todos os dados pela interface.
- CI também no Python 3.13.
- Verificar a leitura de SP, PR e MG com notas reais (depende de notas do autor; o código já trata o link de SP).
- Jogo educativo 3D sobre saúde financeira e alimentar, na branch `jogo`, publicado no GitHub Pages e fora do pacote de entrega; planejamento e fases no `docs/projeto/roadmap.md` daquela branch. Ao final, um botão no fim deste README.

---

## Como manter este roadmap

1. Ao **iniciar** uma fase: crie o plano em `docs/planos/`, coloque o link na tabela e mude o status para "Em andamento".
2. Ao **concluir** uma fase: mova o plano para `docs/planos/concluidos/`, atualize o link e mude o status para "Concluída".
3. Mudou o escopo ou a ordem? Altere aqui primeiro e registre o motivo em "Decisões fechadas".
