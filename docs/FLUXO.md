# Fluxo de trabalho

Este jogo segue desde o início o fluxo que a retrospectiva do Monitor de NFC-e apontou como ideal. Cada etapa deixa um registro neste repositório.

| Etapa | O que sai | Onde fica |
|---|---|---|
| 1. Descoberta | A ideia e as decisões, com motivo | `docs/JOGO.md` |
| 2. Requisitos | Critérios de aceite "dado, quando, então" | Plano de cada fase em `docs/plans/` |
| 3. Desenho | Pastas, responsabilidades e regras | `AGENTS.md` |
| 4. Padrões de qualidade antes do código | Gates, limite de peso e harness | Fase 0b |
| 5. Protótipo | Regras jogáveis sem 3D, depois cena com formas simples | Fases 1 e 2 |
| 6. Implementação | Modelos, sons, caixa e nota | Fases 3 a 5 |
| 7. Validação | Testes, robôs jogadores, crítico visual e desempenho | `tests/` e `evals/` |
| 8. Entrega e iteração | Publicação no Pages e manutenção por agentes, medida pelos evals | Fase 6 |

## Como a IA trabalha aqui

- **Agentes** implementam uma fase por vez, a partir do plano.
- **Gates** rodam a cada commit e no CI; nada é publicado com gate falhando.
- **Harness** em `tools/` deixa o agente jogar, ver e medir o jogo sem tela.
- **Evals** em `evals/` medem o que teste comum não pega: se o jogo ensina a lição certa (robôs jogadores), se a cena ficou como a referência (crítico visual) e se um agente novo consegue fazer tarefas típicas de manutenção sem quebrar nada.
- **Skills** só quando uma tarefa se repete, escritas depois da primeira vez que ela é feita.
