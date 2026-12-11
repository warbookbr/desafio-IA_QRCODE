# Plano 016: Pendências de prioridade alta

**Status:** Concluído em 2026-12-09
**Data:** 2026-12-09
**Fase do roadmap:** 5f · [ROADMAP](../../projeto/roadmap.md)
**Requisitos:** REQ-02 e apoio a todos

---

## Objetivo

Fechar as três pendências de maior peso: recusar nota cancelada ou denegada, exigir critérios de aceite antes do código e checar os tipos do Python no Gate 2.

## Critérios de aceite

1. **Nota cancelada.** Dado o HTML de uma nota com o aviso de nota cancelada ou denegada, quando o leitor processa a página, então devolve erro claro ("nota cancelada na SEFAZ") e nada é salvo.
2. **Nota válida segue igual.** Dadas as notas reais de RS e GO já nas fixtures, quando lidas, então o resultado é o mesmo de antes.
3. **Critérios de aceite nos planos.** Dado um plano ativo em `docs/planos/` sem a seção "Critérios de aceite", quando o Gate 2 roda, então ele aponta o plano.
4. **Tipos.** Dado o código de `modules/`, `scripts/` e `main.py`, quando o Gate 2 roda, então o `mypy` passa sem erros; um erro de tipo introduzido de propósito faz o gate falhar.

## Como fazer

1. **Nota cancelada.** Pesquisar no manual da ENCAT e nas páginas públicas das SEFAZ como a consulta mostra nota cancelada ou denegada (o manual cita o aviso de "documento inválido" e a mensagem "240 NFC-e CANCELADA"). Detectar só por marcadores específicos, para não recusar nota válida. Sem página real de nota cancelada, a fixture é derivada de uma nota real já anonimizada com o aviso inserido, e a pesquisa 003 registra que o marcador veio do manual e não foi verificado ao vivo.
2. **Critérios de aceite.** Seção obrigatória "Critérios de aceite" (formato "dado, quando, então") no modelo de plano de `docs/planos/README.md`, verificação em `scripts/gates.py` para os planos ativos, e uma linha sobre isso no `AGENTS.md`. Os planos em `done/` não mudam.
3. **Tipos.** `mypy` em `requirements-dev.txt` com faixa de versão, configuração no repositório e etapa no Gate 2. Corrigir os erros encontrados sem mudar comportamento; quando um `ignore` for inevitável, deixá-lo pontual e com o motivo.
4. Atualizar `BASE_CONTRACT.md`, `INDEX.md`, `ARCHITECTURE.md` e `README.md` no que mudar.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [x] Pesquisa 003 atualizada sobre nota cancelada.
- [x] `mypy` no Gate 2 e passando.
- [x] Gates 2 e 3 passando.
