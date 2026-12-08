# Planos de Implementação

Escopo: planos de implementação do projeto. Cada plano detalha **uma fase** do [`ROADMAP`](../ROADMAP.md).

- **Roadmap:** visão macro — quais fases existem e em que estado estão.
- **Plano:** visão micro — como implementar uma fase, passo a passo.

Os planos ativos e o estado de cada fase estão na tabela do [`ROADMAP`](../ROADMAP.md).

## Regras de Ciclo de Vida

1. **No máximo dois planos ativos ao mesmo tempo** na raiz de `docs/plans/`, de fases que não dependem uma da outra. Cada um é feito numa worktree e branch próprias.
2. **Nomenclatura:** `NNN_YYYY-MM-DD_nome.md` para o plano e `NNN_YYYY-MM-DD_nome_REPORT.md` para o relatório de conclusão.
3. **Todo plano aponta para a fase do roadmap** que ele implementa e termina com uma lista "Pronto quando".
4. **Pastas de estado:**
   - `drafts/`: rascunhos de planos candidatos a serem ativados.
   - `frozen/`: planos pausados no meio do desenvolvimento (devem conter o campo **Motivo da Pausa / Bloqueio** no topo).
   - `done/`: planos concluídos e verificados, junto com seus relatórios (`_REPORT.md`).
5. **Ao concluir um plano:** mova-o para `done/` e atualize o status e o link da fase no `ROADMAP`.
