# Planos de Implementação

Escopo: planos de implementação do projeto. Cada plano detalha **uma fase** do [roadmap](../projeto/roadmap.md).

- **Roadmap:** visão macro — quais fases existem e em que estado estão.
- **Plano:** visão micro — como implementar uma fase, passo a passo.

Os planos ativos e o estado de cada fase estão na tabela do [roadmap](../projeto/roadmap.md).

## Regras de Ciclo de Vida

1. **No máximo dois planos ativos ao mesmo tempo** na raiz de `docs/planos/`, de fases que não dependem uma da outra. Cada um é feito numa worktree e branch próprias.
2. **Nomenclatura:** `NNN_YYYY-MM-DD_nome.md` para o plano e `NNN_YYYY-MM-DD_nome_REPORT.md` para o relatório de conclusão.
3. **Todo plano aponta para a fase do roadmap** que ele implementa, tem a seção "Critérios de aceite" e termina com uma lista "Pronto quando".
4. **Critérios de aceite antes do código:** cada critério é um item da seção `## Critérios de aceite`, no formato "dado ..., quando ..., então ...", e cada um ganha um teste. O Gate 2 (`scripts/gates.py completo`) aponta plano ativo (na raiz desta pasta) sem a seção, com a seção vazia ou com item fora do formato. Os planos de `concluidos/` não são conferidos.
5. **Pastas de estado:**
   - `drafts/`: rascunhos de planos candidatos a serem ativados.
   - `frozen/`: planos pausados no meio do desenvolvimento (devem conter o campo **Motivo da Pausa / Bloqueio** no topo).
   - `concluidos/`: planos concluídos e verificados, junto com seus relatórios (`_REPORT.md`).
6. **Ao concluir um plano:** mova-o para `concluidos/` e atualize o status e o link da fase no roadmap.

## Modelo de plano

```markdown
# Plano NNN: Título

**Status:** Em andamento
**Data:** AAAA-MM-DD
**Fase do roadmap:** N · [roadmap](../projeto/roadmap.md)
**Requisitos:** REQ-NN

---

## Objetivo

O que a fase entrega, em poucas linhas.

## Critérios de aceite

1. **Nome curto.** Dado <situação>, quando <ação>, então <resultado verificável>.
2. **Outro.** Dado ..., quando ..., então ....

## Como fazer

1. Passos de implementação.

## Pronto quando

- [ ] Cada critério de aceite tem teste.
- [ ] Gates 2 e 3 passando.
```
