# Planos

Cada etapa de uma frente tem um plano. O plano fica na pasta `planos/` ao lado do roadmap micro da frente (por exemplo `src/nucleo/planos/`; nas frentes de `docs/frentes/`, em `docs/frentes/planos/`). Concluído, vai para `planos/concluidos/`.

Nome: `AAAA-MM-DD_etapa-N_nome.md`. Esta pasta guarda só o plano da base técnica, já concluído, e este modelo.

## Regras

- Um plano ativo por frente e até três frentes ativas ao mesmo tempo, cada uma numa worktree e branch próprias.
- Todo plano tem critérios de aceite "dado, quando, então" antes do código.

## Modelo

```markdown
# Plano: Frente, etapa N: título

**Status:** Em andamento
**Frente:** nome · **Etapa:** N

## Objetivo

## Critérios de aceite

1. **Nome curto.** Dado ..., quando ..., então ....

## Como fazer

## Pronto quando

- [ ] Cada critério de aceite tem teste ou eval.
- [ ] Gates passando.
```
