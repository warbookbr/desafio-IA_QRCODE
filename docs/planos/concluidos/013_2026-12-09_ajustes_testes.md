# Plano 013: Ajustes nos Testes

**Status:** Concluído em 2026-12-09
**Data:** 2026-12-09
**Fase do roadmap:** 5c · [ROADMAP](../../projeto/roadmap.md)
**Requisitos:** apoio a todos (`REQ-01` a `REQ-05`)

---

## Objetivo

Fechar uma falha do CI e acrescentar duas verificações que pegam erros que os testes normais não pegam.

## Como fazer

1. **Gate 3 no CI a cada envio para a main.** Hoje o job dos testes lentos só roda em pull request e quando disparado à mão, e o trabalho vai direto para a main. Passa a rodar também em `push` para `main`.
2. **Teste de instalação limpa no CI** (Windows e Linux, a cada envio para a main e quando disparado à mão): gerar o zip com `scripts/empacotar.py`, descompactar numa pasta nova, criar um ambiente virtual só com o `requirements.txt` (sem as dependências de desenvolvimento), subir o app com um banco temporário e conferir por HTTP que o painel responde, que os dados de exemplo carregam e que a leitura da nota de exemplo funciona. A lógica fica num script de `scripts/dev/` que também roda localmente, com teste `lento`.
3. **Relatório de cobertura no Gate 2**, só informativo, sem meta mínima: `pytest-cov` em `requirements-dev.txt`, resumo por arquivo no fim do Gate 2 (os arquivos com menos cobertura primeiro). O Gate 1 não muda.

## Pronto quando

- [x] O Gate 3 e a instalação limpa rodam no GitHub Actions e passam (conferido por uma execução disparada à mão na branch de trabalho: run 48366410707).
- [x] O script de instalação limpa roda localmente e tem teste.
- [x] O Gate 2 mostra o relatório de cobertura.
- [x] `AGENTS.md`, `INDEX.md`, `docs/projeto/arquitetura.md` e `docs/projeto/contrato.md` atualizados; Gates 2 e 3 passando.
