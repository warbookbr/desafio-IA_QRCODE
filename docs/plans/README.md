# Planos de Implementação

Escopo: planos de implementação do projeto. Cada plano detalha **uma fase** do [`ROADMAP`](../ROADMAP.md).

- **Roadmap:** visão macro — quais fases existem e em que estado estão.
- **Plano:** visão micro — como implementar uma fase, passo a passo.

Plano ativo: [`003_2026-12-08_qualidade_gates.md`](003_2026-12-08_qualidade_gates.md) (Fase 1.5). Próximo: Fase 2 (modelo de IA próprio). Último concluído: [`done/002_2026-12-07_leitura_real_nfce.md`](done/002_2026-12-07_leitura_real_nfce.md)

## Regras de Ciclo de Vida

1. **Apenas um plano ativo por vez** na raiz de `docs/plans/`.
2. **Nomenclatura:** `NNN_YYYY-MM-DD_nome.md` para o plano e `NNN_YYYY-MM-DD_nome_REPORT.md` para o relatório de conclusão.
3. **Todo plano aponta para a fase do roadmap** que ele implementa e termina com uma lista "Pronto quando".
4. **Pastas de estado:**
   - `drafts/`: rascunhos de planos candidatos a serem ativados.
   - `frozen/`: planos pausados no meio do desenvolvimento (devem conter o campo **Motivo da Pausa / Bloqueio** no topo).
   - `done/`: planos concluídos e verificados, junto com seus relatórios (`_REPORT.md`).
5. **Ao concluir um plano:** mova-o para `done/` e atualize o status e o link da fase no `ROADMAP`.
