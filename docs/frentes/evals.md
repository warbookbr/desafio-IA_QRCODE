# Frente: Evals e manutenção

Os robôs jogadores de cada minijogo e do mês ficam nos próprios módulos. Esta frente cuida do que mede o jogo como um todo e a manutenção por agentes.

| Etapa | Entrega | Depende de | Status | Plano |
|---|---|---|---|---|
| 1 | Histórico dos evals: cada rodada guarda o resultado para ver a evolução | Núcleo 2 | Concluído | [Histórico dos evals](planos/concluidos/2026-12-10_etapa-1_historico-dos-evals.md) |
| 2 | Desempenho: quadros por segundo num celular simulado | Corrida do carrinho 2 | A fazer | — |
| 3 | Crítico visual: agente sem contexto compara screenshots com a referência | Modelos 3D 2 | A fazer | — |
| 4 | Tarefas de manutenção para agentes (acrescentar produto, mudar uma regra, trocar um modelo) com resultado conferido por teste | Marco 1 | A fazer | — |

**Histórico dos evals:** `npm run evals` grava uma rodada em `evals/historico.jsonl` e regenera `evals/RELATORIO.md`. Só o orquestrador roda, na branch `jogo`, depois de cada merge (`evals/` é ponto quente); as branches de frente só conferem, com `node tools/evals.mjs --conferir`, dentro de `npm run gates`. Um módulo entra com um `src/<módulo>/robos/eval.js` que exporta `avaliar({ semente })` (formato no plano da etapa 1).

**Pronta quando:** um agente novo, sem esta conversa, faz as tarefas de manutenção e os evals confirmam que nada quebrou.

**Pendências da arrumação** (registradas na Arrumação 1):

- **Métricas de eval da decisão 003:** semanas sem decisão, meses até a primeira melhoria, meses entre melhorias, urgentes por mês e fração de escolhas não triviais. Entram com o robô "jogador típico" na etapa 7 do núcleo; esta frente confere que aparecem no relatório.
- **O histórico dos evals cresce** uma linha por merge, sem limite: decidir se o relatório e a conferência leem só as últimas rodadas e se o histórico antigo é arquivado, sem reescrever linhas (etapa 4).
