# Frente: Evals e manutenção

Os robôs jogadores de cada minijogo e do mês ficam nos próprios módulos. Esta frente cuida do que mede o jogo como um todo e a manutenção por agentes.

| Etapa | Entrega | Depende de | Status | Plano |
|---|---|---|---|---|
| 1 | Histórico dos evals: cada rodada guarda o resultado para ver a evolução | Núcleo 2 | Concluído | [Histórico dos evals](planos/concluidos/2026-12-10_etapa-1_historico-dos-evals.md) |
| 2 | Desempenho: quadros por segundo num celular simulado | Corrida do carrinho 2 | A fazer | — |
| 3 | Crítico visual: agente sem contexto compara screenshots com a referência | Modelos 3D 2 | A fazer | — |
| 4 | Tarefas de manutenção para agentes (acrescentar produto, mudar uma regra, trocar um modelo) com resultado conferido por teste | Marco 1 | A fazer | — |
| 5 | Foto do jogo: `npm run foto` numa vista, tamanho e estado, com erros e elementos fora da tela, e a skill `fotografar-jogo` | Mundo e interface 1 | Concluído | [Ferramenta de foto](planos/concluidos/2026-12-11_etapa-5_ferramenta-de-foto.md) |
| 6 | Gates roteados: o pre-commit roda só o que os arquivos em stage afetam; o completo mede o tempo de cada passo | Evals 5 | Concluído | [Gates roteados](planos/concluidos/2026-12-11_etapa-6_gates-roteados.md) |
| 7 | CI mais rápido: um disparo por commit de PR e o teste de navegador em 3 partes paralelas | Evals 6 | Concluído | [CI mais rápido](planos/concluidos/2026-12-11_etapa-7_ci-rapido.md) |

**Histórico dos evals:** `npm run evals` grava uma rodada em `evals/historico.jsonl` e regenera `evals/RELATORIO.md`. Só o orquestrador roda, na branch `jogo`, depois de cada merge (`evals/` é ponto quente); as branches de frente só conferem, com `node tools/evals.mjs --conferir`, dentro de `npm run gates`. Um módulo entra com um `src/<módulo>/robos/eval.js` que exporta `avaliar({ semente })` (formato no plano da etapa 1).

**Pronta quando:** um agente novo, sem esta conversa, faz as tarefas de manutenção e os evals confirmam que nada quebrou.

**Pendências da arrumação** (registradas na Arrumação 1):

- **Métricas de eval da decisão 003:** semanas sem decisão, meses até a primeira melhoria, meses entre melhorias, urgentes por mês e fração de escolhas não triviais. Entram com o robô "jogador típico" na etapa 7 do núcleo; esta frente confere que aparecem no relatório.
- **O histórico dos evals cresce** uma linha por merge, sem limite: decidir se o relatório e a conferência leem só as últimas rodadas e se o histórico antigo é arquivado, sem reescrever linhas (etapa 4).

## Fotografar o jogo

Para ver o jogo sem escrever script avulso (plano: [ferramenta de foto](planos/concluidos/2026-12-11_etapa-5_ferramenta-de-foto.md); skill: `.claude/skills/fotografar-jogo/SKILL.md`):

```
npm run foto -- <vista> <tamanho> [estado] [--terreno n1] [--saida pasta]
```

| Argumento | Valores |
|---|---|
| vista | `rua` (enquadramento inicial), `casa` (a casa inteira, de perto e sem telhado) ou `movel:<id>` (balão do móvel aberto: `geladeira`, `fogao`, `mesa`, `sofa`, `cama`) |
| tamanho | `celular` (390x844, perfil de celular do `inspecionar`: densidade 3 e toque, PNG de 1170x2532) ou `computador` (1280x800) |
| estado | `tela-inicial` (a escolha da dificuldade), `abertura` (padrão: a partida normal recém-começada, semana 1 do mês 1), `oferta` e `rancho` (o rancho no Mercadão: o cartão da oferta e a pergunta da semana), `resumo` ("O que mudou nesta semana"), `semana-3`, `balanco` (o cartão do fim do mês) ou `inicio-do-mes` (semana 1 do mês 2); a ferramenta joga pela interface: começa na normal, deixa a oferta, escolhe o primeiro prato, segue o resumo e avança |
| `--terreno` | `n1`; `n2` e `n3` ainda não existem no jogo e falham dizendo isso |
| `--saida` | Pasta do PNG; padrão `fotos/`, fora do git |

O comando sobe o Vite em modo de desenvolvimento, joga pela interface até o estado (avança a semana, escolhe a primeira saída do urgente, fecha o balanço), espera as animações, a câmera e o aviso temporário sumirem, salva o PNG (`<vista>_<tamanho>_<estado>_n<terreno>.png`), imprime o caminho, os erros de console e de página e os elementos da interface cortados ou fora da tela (`nome x,y larguraxaltura`, o mesmo critério do `foraDaJanela`), e encerra o servidor. Se uma etapa falha ou passa do limite total (150 s; cada espera tem 60 s), diz qual, lista os erros já coletados e salva `<nome>_falha.png` do estado em que parou. Código de saída: 0 sem erro de página; 1 com erro de página, falha ou limite estourado; 2 para argumento inválido ou o que o jogo ainda não tem. Precisa do Chromium (`/opt/pw-browsers/chromium`, `CHROMIUM_CAMINHO` ou o do Playwright).

## Gates roteados

Plano: [gates roteados](planos/concluidos/2026-12-11_etapa-6_gates-roteados.md). O executor é `tools/gates.mjs`; o mapa de rotas, puro e testado, é `tools/gates_rotas.mjs`.

| Comando | Faz |
|---|---|
| `npm run gates:rapido` (`node tools/gates.mjs rapido`) | O do pre-commit. Lê os arquivos em stage (`git diff --cached --name-status --no-renames -z`) e roda só o que eles afetam. Sem nada em stage (rodado à mão), usa as mudanças da árvore de trabalho (`git diff HEAD` e os arquivos novos) e avisa |
| `node tools/gates.mjs rapido --arquivos a b` | O mesmo, para a lista dada; arquivo que não existe conta como removido |
| `npm run gates:rapido:tudo` | O gate rápido antigo: lint e todos os testes de unidade |
| `npm run gates` (`node tools/gates.mjs completo`) | Os 13 passos de sempre, na mesma ordem, com a tabela de tempos no fim; `--json caminho` grava os tempos |
| `node tools/gates.mjs completo --sem-navegador` | Os 13 passos menos o `teste:navegador`, na mesma ordem (job `rapidos` do CI) |
| `node tools/gates.mjs completo --so-navegador --parte i/n` | Só o `teste:navegador`, na parte i de n (`vitest --shard=i/n`; jobs `navegador` do CI). Parte inválida ou as duas opções juntas saem com 2 |
| `--explicar` (nos dois modos) | Mostra o que rodaria e por quê, sem rodar nada |

Rotas do modo rápido:

| Arquivo | Roda |
|---|---|
| `.js` e `.mjs` | ESLint nesses arquivos e `vitest related --run --project unidade` neles |
| Arquivo lido pelo disco por um teste de unidade (`readFileSync`, `readdirSync`, git, processo filho) | Esse teste: cada um declara o que lê em `VARREDURAS` (`tools/gates_rotas.mjs`), e um teste falha se um teste de unidade ler o disco sem declaração |
| `.json` de `src/` | `vitest related` nele |
| JS de `src/` | Também `verificar:arquitetura` |
| `src/**/regras/` e `src/**/robos/` | Também `node tools/evals.mjs --conferir` e `tests/unidade/evals.test.js` (os evals são carregados por import de caminho calculado, que o `vitest related` não segue) |
| `tools/verificar_<x>.mjs` | Também o `verificar:<x>` |
| `docs/` ou `*.md` | `verificar:documentos`, `verificar:indice` e `verificar:planos`; qualquer arquivo de `docs/` roda também `tests/unidade/arrumacao.test.js` |
| `public/modelos/` ou `src/compartilhado/visual/` | `verificar:modelos` |
| Pasta com `terceiros.json` (`PASTAS_COPIADAS`: `public/modelos/`, a cópia do nos-sonorizar e a fonte Nunito), `LICENSE`, `THIRD-PARTY-NOTICES.md` | `verificar:licencas` e `tests/unidade/licencas.test.js` |
| `evals/` ou `tools/evals.mjs` | `node tools/evals.mjs --conferir` |
| Arquivo citado pelo nome num teste de unidade (código ou não) | Esse teste |
| Arquivo novo ou removido | Também `verificar:indice` |
| Configuração (`vite.config`, `vitest.config`, `eslint.config`, `tools/gates*`, `.githooks/`, `tests/unidade/limpar_ambiente_git.js`, `peso.config.json`, `package.json`, `package-lock.json`) | Tudo (`gates:rapido:tudo`); `package*.json` liga também `verificar:licencas` |
| Código removido | Tudo, porque o `vitest related` não acha quem importava o arquivo |
| `index.html`, `.gitignore`, `.gitattributes`, `.claude/settings.json`, ativos de `src/` que não são código (CSS, fontes) | Tudo, de propósito: nenhum gate rápido os confere |
| Qualquer outro | Tudo; um teste confere que todo arquivo de `git ls-files` tem uma regra com nome |

Quando o resultado é "tudo", os verificadores ligados pelos arquivos rodam depois do `gates:rapido:tudo`. Os comandos rodam sem shell (o npm pelo `npm-cli.js`, o ESLint e o Vitest pelo node), para caminhos com espaço no Windows. Sai com código diferente de zero na primeira falha (2 para argumento inválido). 

### CI

Plano: [CI mais rápido](planos/concluidos/2026-12-11_etapa-7_ci-rapido.md). O `gates.yml` roda só em `pull_request` para a `jogo` (o push do ramo não dispara mais, então é um CI por commit), com `concurrency` que cancela a rodada anterior do mesmo PR. Os 13 passos saem em jobs paralelos, todos pelo `tools/gates.mjs`:

| Job | Roda |
|---|---|
| `rapidos` | `node tools/gates.mjs completo --sem-navegador`: lint, testes de unidade, verificações, evals, licenças, modelos, build, peso e inspeção, na ordem do completo |
| `navegador` (matriz, partes 1 a 3) | `node tools/gates.mjs completo --so-navegador --parte i/3`: o `teste:navegador` com `--shard=i/3`, que divide os arquivos de teste entre as partes |
| `gates` | Depende dos dois, roda sempre e só passa se todos passaram; mantém o nome da verificação do PR |

Um teste (`tests/unidade/ci.test.js`) lista os arquivos de navegador com `vitest list` e confere que as 3 partes cobrem todos, cada um numa parte só; outro (`tests/unidade/gates_rotas.test.js`) confere que as duas metades somam os 13 passos, na ordem. Cada job tem limite de tempo (15 minutos no `rapidos`, 20 no navegador) e guarda o Chromium em cache (`~/.cache/ms-playwright`, chave pela versão do Playwright no lockfile); o job `gates` roda sem permissão nenhuma. O `workflow_dispatch` roda o workflow à mão (ramo sem PR, PR empilhado ou com conflito). O push na `jogo` continua rodando o `npm run gates` inteiro no `pages.yml`, antes de publicar; o `npm run gates` local também roda tudo.
