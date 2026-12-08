# Planos de Implementação

Escopo: planos de implementação do projeto. Cada plano detalha **uma fase** do [`ROADMAP`](../ROADMAP.md).

- **Roadmap:** visão macro — quais fases existem e em que estado estão.
- **Plano:** visão micro — como implementar uma fase, passo a passo.

Plano ativo: [`005_2026-12-08_feedback_monitoramento.md`](005_2026-12-08_feedback_monitoramento.md) (Fase 3). Último concluído: [`done/004_2026-12-08_modelo_ia_proprio.md`](done/004_2026-12-08_modelo_ia_proprio.md)

## Regras de Ciclo de Vida

1. **Apenas um plano ativo por vez** na raiz de `docs/plans/`.
2. **Nomenclatura:** `NNN_YYYY-MM-DD_nome.md` para o plano e `NNN_YYYY-MM-DD_nome_REPORT.md` para o relatório de conclusão.
3. **Todo plano aponta para a fase do roadmap** que ele implementa e termina com uma lista "Pronto quando".
4. **Pastas de estado:**
   - `drafts/`: rascunhos de planos candidatos a serem ativados.
   - `frozen/`: planos pausados no meio do desenvolvimento (devem conter o campo **Motivo da Pausa / Bloqueio** no topo).
   - `done/`: planos concluídos e verificados, junto com seus relatórios (`_REPORT.md`).
5. **Ao concluir um plano:** mova-o para `done/` e atualize o status e o link da fase no `ROADMAP`.
