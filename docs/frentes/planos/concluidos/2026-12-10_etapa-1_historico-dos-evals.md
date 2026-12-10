# Plano: Evals, etapa 1: histórico dos evals

**Status:** Concluído (PR #12)
**Frente:** Evals · **Etapa:** 1

## Objetivo

Um comando, `npm run evals`, roda os evals de cada módulo (hoje só os robôs do mês; depois os robôs de cada minijogo) e guarda o resultado de cada rodada em `evals/historico.jsonl`, uma linha por rodada. O relatório `evals/RELATORIO.md` mostra a evolução de cada métrica e aponta o que piorou em relação à rodada anterior. Os gates conferem, sem gravar nada, que toda métrica está dentro do limite que o próprio módulo declara. Determinístico (semente fixa), sem internet e rápido.

## Critérios de aceite

1. **Formato do histórico.** Dado o arquivo `evals/historico.jsonl`, quando o executor o lê, então cada linha é um objeto JSON com `versao` (1), `data` (ISO 8601), `commit` (40 caracteres hexadecimais), `alterado` (booleano: havia mudança fora de `evals/` sem commit), `semente` (inteiro), `ok` (booleano) e `modulos`, com cada métrica `{ valor, minimo, maximo, melhor, descricao }` (limites e direção `null` quando o módulo não declarou); e uma linha que não é JSON, que tem campo faltando, a mais ou de tipo errado é recusada com o número da linha e o campo.
2. **Rodada reproduzível.** Dados a mesma semente e o mesmo commit, quando a rodada é feita duas vezes, então os módulos e as métricas são idênticos (só a data muda); e com outra semente, então as métricas dos robôs do mês mudam.
3. **Regressão apontada.** Dadas duas rodadas seguidas, quando uma métrica com direção (`melhor`: `"maior"` ou `"menor"`) piora, então o relatório e a saída do comando marcam a regressão com o valor anterior e o novo; e quando uma métrica aparece, some ou tem o limite afrouxado (mínimo menor ou máximo maior), então isso também é apontado.
4. **Módulo novo sem mudar o executor.** Dado um arquivo novo `src/<módulo>/robos/eval.js` que exporta `avaliar({ semente })`, quando o executor roda, então o módulo entra na rodada com o nome da pasta, sem nenhuma mudança no executor; e quando o `avaliar` devolve algo fora do formato (valor que não é número finito, limite trocado, nome de métrica inválido) ou lança erro, então a rodada reprova citando o módulo e o problema.
5. **Métrica fora do limite reprova.** Dada uma métrica com valor abaixo do `minimo` ou acima do `maximo` declarado pelo módulo, quando a conferência roda (`node tools/evals.mjs --conferir`, dentro de `npm run gates`), então ela sai com código 1 e cita o módulo, a métrica, o valor e o limite; e dentro do limite, então sai com código 0.
6. **O CI só confere.** Dada a conferência dos gates, quando ela roda (no CI ou local), então nada é gravado em `evals/`; ela recusa um histórico fora do formato e um relatório que não bate com o histórico; só `npm run evals`, rodado de propósito na branch `jogo`, acrescenta uma linha e regenera o relatório; e em outra branch (ou com o `HEAD` destacado), então `npm run evals` recusa gravar e não mexe em `evals/`.
7. **Eval do núcleo pelos robôs que já existem.** Dados os robôs do mês (`src/nucleo/robos/robos_do_mes.js`), quando o eval do núcleo (`src/nucleo/robos/eval.js`) roda com a semente padrão, então ele só chama o que os robôs já exportam (e `sementeDoMes`, para ler os sorteios), sem regra nova, devolve as métricas do equilíbrio do mês (os invariantes do teste dos robôs: o comportamento de cada robô mês a mês, gastador negativo, equilibrado nunca negativo, poupador com patrimônio positivo e reserva, margens de patrimônio e saúde em fração da renda e em pontos, variação entre sementes) com limites declarados por ele, e todas ficam dentro dos limites; e quando um robô é quebrado de um jeito que o teste dos robôs barra, então a conferência também reprova.

## Decisões

- **Interface por convenção.** Todo `src/**/robos/eval.js` é um eval. O módulo é o caminho entre `src/` e `/robos` (`nucleo`, `minijogos/corrida-do-carrinho`). O arquivo exporta `avaliar({ semente })`, que devolve (ou promete) `{ metricas }`: um objeto `nome → { valor, minimo?, maximo?, melhor?, descricao }`. Nome em minúsculas com `_`; `valor` número finito; `minimo` e `maximo` opcionais (limites inclusivos, `minimo <= maximo`); `melhor` diz para que lado a métrica melhora e é o que define regressão. Sem `melhor`, a métrica só é acompanhada. O executor roda no Node puro, fora do Vite: `robos/` segue as regras das pastas puras (gate de arquitetura) e JSON é importado com `with { type: "json" }`; cada eval tem 30 s (`--tempo-limite-ms`).
- **Limites vêm do módulo e provam algo.** Os números do mês podem mudar, então os limites não usam valores de renda e contas: contagens de meses em que um robô saiu do próprio comportamento (máximo 0), frações de partidas (mínimo 1) e margens em fração da renda ou em pontos de saúde, com o mínimo na metade do valor de hoje (o déficit do gastador usa a margem de 10% da renda do núcleo 2). As oito mutações dos robôs que o teste dos robôs barra (gastador sem passeio ou com um lanche só, equilibrado com lanche, reserva de 1 centavo, poupador com meia cesta ou sem cesta, 1 a 2 tentações e sorteio constante) também reprovam a conferência, num teste que aplica cada uma numa cópia de `src/`. Patrimônio e saúde médios entram sem limite, só para acompanhar.
- **O CI só confere; só o orquestrador grava, na `jogo`.** Gravar no CI faria o histórico crescer a cada push, sem commit que o guarde. Gravar nas branches de frente faria duas frentes em paralelo conflitarem sempre em `evals/` (as duas acrescentam depois da mesma linha) e a ordem do merge decidiria qual é a "rodada anterior". Por isso `evals/` é ponto quente: depois de cada merge na `jogo`, o orquestrador roda `npm run evals` lá e faz o commit da rodada. As frentes só rodam a conferência (dentro de `npm run gates`), que compara com a última rodada guardada só para mostrar na saída. O executor recusa gravar fora da `jogo`; `--fora-da-jogo` existe só para os testes.
- **Regressão aponta, limite barra.** Uma métrica que piora sem sair do limite pode ser uma troca consciente (o núcleo mudou um valor); ela aparece no relatório e na saída, e quem decide é a revisão. O que barra é sair do limite declarado. Afrouxar um limite aparece no relatório, para a revisão ver (regra 11 do `AGENTS.md`).
- **Semente padrão 1**, a mesma do teste dos robôs (sementes 1 a 50); `--semente N` troca. O commit é o `HEAD`; `alterado` marca a rodada feita com mudanças fora de `evals/` sem commit, que não é reproduzível pelo commit.
- **Commit da rodada.** A rodada guarda o `HEAD` da `jogo` de quando rodou, que sobrevive ao merge por squash das frentes. O histórico nunca é reescrito: rodada nova é linha nova. A primeira rodada é a do orquestrador depois do merge desta etapa (a rodada que esta branch tinha gravado saiu, pela decisão acima).
- **Relatório sem hora de geração:** ele é função só do histórico, para a conferência poder exigir que bata com ele. Mostra as últimas 10 rodadas de cada módulo.

## Como fazer

1. Teste que falha primeiro em `tests/unidade/evals.test.js`, com raízes temporárias que têm módulos de eval falsos.
2. `tools/evals.mjs`: descobre os evals, roda cada um com a semente, valida a saída, monta a rodada, valida o histórico, compara com a rodada anterior, gera o relatório e tem três modos: `npm run evals` (roda e grava), `npm run evals:relatorio` (só regenera o relatório) e `--conferir` (roda e confere, sem gravar; entra em `npm run gates`).
3. `src/nucleo/robos/eval.js`: adaptador fino sobre `ROBOS_DO_MES` e `jogarMeses`; linha no `README.md` do núcleo.
4. `evals/historico.jsonl` vazio e `evals/RELATORIO.md` gerado dele (a primeira rodada é do orquestrador, na `jogo`); linhas de `tools/evals.mjs` e `evals/` no `INDEX.md`; etapa em andamento em `docs/frentes/evals.md`.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Formato do histórico | `tests/unidade/evals.test.js` |
| 2. Rodada reproduzível | `tests/unidade/evals.test.js` |
| 3. Regressão apontada | `tests/unidade/evals.test.js` |
| 4. Módulo novo sem mudar o executor | `tests/unidade/evals.test.js` |
| 5. Métrica fora do limite reprova | `tests/unidade/evals.test.js` |
| 6. O CI só confere | `tests/unidade/evals.test.js` |
| 7. Eval do núcleo pelos robôs que já existem | `tests/unidade/evals.test.js` |

## Revisão do PR #12

| Achado | Correção | Teste |
|---|---|---|
| 1. CRLF no Windows | `evals/* text eol=lf` no `.gitattributes` e CRLF normalizado antes de comparar | `tests/unidade/evals.test.js` (histórico e relatório em CRLF; atributo do git) |
| 2. Frentes conflitam em `evals/` | Só a `jogo` grava (`--fora-da-jogo` só para testes); a rodada desta branch saiu do histórico | `tests/unidade/evals.test.js` (outra branch, `HEAD` destacado, `jogo`; histórico da branch igual ao da base) |
| 3. Promessa que nunca resolve | Limite de tempo por eval e código de saída 1 até o fim bem-sucedido | `tests/unidade/evals.test.js` (promessa pendente, `process.exit()` no eval) |
| 4. Rodada gravada que não se lê | Nome de pasta conferido antes de rodar; `validarRodada` antes de gravar e na conferência | `tests/unidade/evals.test.js` |
| 5. Limites frouxos no núcleo | Comportamento mês a mês, reserva, déficit e margens com folga real | `tests/unidade/evals.test.js` (8 mutações dos robôs reprovam a conferência) |
| 6. JSON e `robos/` fora do gate | `robos/` como pasta pura e atributo de JSON exigido | `tests/unidade/verificar_arquitetura.test.js` |
| 7. Sementes diferentes comparadas | Regressão só contra a rodada anterior da mesma semente; semente na coluna | `tests/unidade/evals.test.js` |
| 8. Mutações sobreviventes | Testes para cada uma (a de limite removido virando `null` é equivalente: `null < n` é verdadeiro) | `tests/unidade/evals.test.js` |
| 9. Conferência exige git | Só a gravação consulta o git | `tests/unidade/evals.test.js` |
| 10. Link simbólico | `realpathSync` nos dois lados, em todos os `tools/*.mjs` | `tests/unidade/evals.test.js` |
| 11. Custo dos testes | Executor testado com módulos falsos; os evals do repositório rodam uma vez | `tests/unidade/evals.test.js` |
