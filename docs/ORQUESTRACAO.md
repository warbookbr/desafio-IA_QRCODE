# Orquestração de agentes em paralelo

Como várias frentes andam ao mesmo tempo sem uma quebrar a outra. Vale para o orquestrador (a sessão que coordena) e para cada agente de etapa.

## Papéis

| Papel | Faz | Não faz |
|---|---|---|
| Autor | Aprova planos, decide o que corrigir depois da revisão e autoriza merges | |
| Orquestrador | Escreve o plano, cria a worktree e a branch, dá o briefing, confere o relatório, abre o PR, chama o revisor e faz o merge | Não implementa a etapa |
| Agente de etapa | Implementa uma etapa de uma frente, com teste que falha primeiro, e envia a branch | Não faz merge, não abre PR, não mexe fora do que o briefing permite |
| Revisor | Lê o diff e os critérios de aceite sem o contexto de quem implementou e comenta no PR | Não altera código |

## O que cada agente pode tocar

Cada agente mexe só na pasta do seu módulo (código, testes, robôs, planos e o `README.md`, que é o subíndice) e no roadmap micro da sua frente.

Os **pontos quentes** são arquivos que várias frentes precisariam mudar. Neles, só o orquestrador mexe, no merge:

| Ponto quente | Por quê | Como o agente pede |
|---|---|---|
| `docs/ROADMAP.md` (progresso das frentes) | Todas as frentes mudariam a mesma tabela | Diz no relatório qual etapa terminou |
| `INDEX.md` | Índice da raiz | Só muda quando nasce um módulo novo ou um arquivo fora de módulo |
| `package.json` e `package-lock.json` | Conflito certo entre duas branches | Pede a dependência no relatório, com o motivo e o peso |
| `tools/` e configuração de gates | Afeta todas as frentes | Pede o gate novo no relatório; as etapas de fundação podem criar |
| `docs/USO_DA_IA.md`, `AGENTS.md`, `docs/JOGO.md` | Registro e regras do projeto todo | Diz no relatório o que decidiu e o que precisa registrar |
| `evals/` (histórico e relatório dos evals) | Duas frentes que gravam rodada conflitam sempre, e a ordem do merge decidiria qual é a "rodada anterior" | O agente não grava rodada: roda só a conferência (`node tools/evals.mjs --conferir`, dentro de `npm run gates`). Depois de cada merge na `jogo`, o orquestrador roda `npm run evals` lá e faz o commit da rodada |
| Registro de minijogos no núcleo | Toda frente de minijogo se registraria | Diz no relatório; o orquestrador registra no merge |

Uma etapa que cria um tipo novo de coisa (um formato de dado, um tipo de arquivo, uma regra de "Nunca") traz o gate que a confere. Se o gate for compartilhado, ela é uma etapa de fundação e roda sozinha.

## Ordem e paralelismo

1. **Fundação, sozinha:** etapa 1 do núcleo. Ela reorganiza as pastas, define o contrato, generaliza os gates por módulo e cria o gate do índice. Sem isso, as frentes em paralelo brigariam pelos mesmos arquivos.
2. **Primeira leva, em paralelo:** núcleo 2, conteúdo 1 e sons 1. Não dependem uma da outra e tocam pastas diferentes.
3. **Leva seguinte:** compras em cartões 1 (depois de conteúdo 2), núcleo 3 e modelos 3D 1, e assim por diante, sempre até três frentes ativas e respeitando as dependências do roadmap macro.

Depois de cada merge na `jogo`, as branches ativas trazem a `jogo` atualizada antes de continuar.

## Nomes

- Branch e worktree: `frente/<frente>-etapa-<n>`, por exemplo `frente/nucleo-etapa-1`.
- Plano: `AAAA-MM-DD_etapa-<n>_<nome>.md` na pasta `planos/` da frente.

## Briefing de um agente de etapa

O briefing traz sempre:
- a worktree e a branch;
- o que ler antes: `AGENTS.md`, esta página, o README e o ROADMAP do módulo e o plano da etapa;
- o que pode tocar e os pontos quentes que não pode;
- as regras de commit e que nunca usa `--no-verify`;
- o pedido de relatório curto: o que mudou, critério por critério, resultado dos gates local e no CI, dependências ou gates que precisa e o que deve ir para o `USO_DA_IA.md`.

## O que cada frente precisa

| Frente | Toca | Precisa de fora | Gates que traz | Atenção |
|---|---|---|---|---|
| Núcleo 1 (fundação) | `src/`, `tools/`, configuração de testes e lint, `INDEX.md` | — | Arquitetura por módulo (todo `regras/` puro, minijogo não importa minijogo), gate do índice, testes descobertos por módulo, validação do contrato | Roda sozinha; decide se a validação usa biblioteca (peso) ou código próprio |
| Núcleo 2 a 4 | `src/nucleo/` | Valores de renda e contas: proposta no plano, aprovada pelo autor | Robôs do mês | Juros e reserva com fonte do Banco Central |
| Núcleo 5 e 6 | `src/nucleo/`, `index.html`, `src/main.js` | — | Inspeção cobre a tela da casa; acessibilidade | Toca a entrada da página: não roda junto com outra frente que mexa nela |
| Conteúdo 1 e 2 | `src/conteudo/` | Arquivos da branch `main` (conjunto de avaliação e notas anonimizadas), lidos com `git show origin/main:<caminho>` | Schema do conteúdo; barra marca e dado pessoal | O conjunto de avaliação traz marcas: o nome genérico é revisado à mão por amostra |
| Conteúdo 3 e 4 | `src/conteudo/` | Guia Alimentar e materiais do Banco Central (internet) | Todo texto tem fonte | Sem tom de sermão |
| Minijogos (cada um) | `src/minijogos/<nome>/` | Contrato (núcleo 1) e conteúdo | Robôs jogadores do minijogo | O registro no núcleo é feito pelo orquestrador |
| Modelos 3D | `public/modelos/`, `docs/frentes/` | Peças criadas no repositório nos-modelar | Peso por modelo, crítico visual | Esta sessão só lê o nos-modelar: criar peças lá exige acesso de escrita dado pelo autor |
| Sons | `src/compartilhado/som/`, `docs/frentes/` | Runtime e receitas do nos-sonorizar (MIT) | Som desligado não toca; licença dos arquivos copiados | O aviso de licenças hoje lê só pacotes do npm: arquivos copiados precisam entrar nele |
| Evals | `evals/`, `tools/` | — | Histórico, desempenho, tarefas de manutenção | Mexe em `tools/`: alinhar com o orquestrador. `robos/` roda no Node puro: segue as regras das pastas puras e importa JSON com `with { type: "json" }` |
| Vitrine | `README.md` daqui e o da `main` | Permissão do autor para mudar a `main` | — | Só depois do marco 1 |
