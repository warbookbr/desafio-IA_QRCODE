# Plano 012: Revisão Final e Entrega

**Status:** Concluído em 2026-12-09
**Data:** 2026-12-09
**Fase do roadmap:** 5b · [ROADMAP](../../projeto/roadmap.md)
**Requisitos:** todos (`REQ-01` a `REQ-05`)

---

## Objetivo

Fechar o projeto: código sem acoplamento entre as duas interfaces, documentação que descreve exatamente o que existe e um pacote `.zip` limpo, que uma pessoa que nunca viu o projeto consegue rodar seguindo só o README.

## Como fazer

1. **Desacoplar o `agente_cli` do `api_ui`.** As funções que os dois usam (`ler_nota_pelo_link`, `montar_indicadores`, `perfil_salvo`) saem do `api_ui` e vão para um módulo novo de orquestração, `modules/servicos/`, que junta `qr_sefaz`, `ai_categorizer`, `indicadores` e `storage`. O `api_ui` e o `agente_cli` passam a chamar o `servicos` e nenhum dos dois importa o outro. Um teste garante isso (nenhum arquivo de `modules/agente_cli/` importa `modules.api_ui`, e vice-versa).
2. **Revisão da documentação contra o código.** `README.md`, `AGENTS.md`, `INDEX.md`, `modules/README.md`, `docs/projeto/arquitetura.md`, `docs/projeto/contrato.md`, `docs/guias/modelo_ia.md` e `docs/projeto/uso_da_ia.md`: cada afirmação confere com o código atual (números do modelo, comandos, variáveis, nomes de arquivo, rotas). Nada documentado como pronto que não exista.
3. **Pacote de entrega.** `scripts/empacotar.py` gera `dist/<nome>.zip` a partir de `git archive` (só o que está versionado), e confere o conteúdo: sem `.env`, banco, `.venv`, caches, `dados_treino/`, `auditoria_interface/` nem `dist/`. `dist/` entra no `.gitignore`. Teste em `tests/test_ferramentas_dev.py`.
4. **Teste de quem nunca viu o projeto.** Um agente sem contexto descompacta o `.zip` numa pasta nova, segue só o README (ambiente virtual, dependências, `main.py`, dados de exemplo, leitura da nota de exemplo) e relata cada passo que falhou ou ficou confuso. O que ele apontar é corrigido.

## Pronto quando

- [x] `agente_cli` e `api_ui` não importam um ao outro, com teste.
- [x] Documentação conferida contra o código.
- [x] `scripts/empacotar.py` gera o zip limpo, com teste.
- [x] O teste de quem nunca viu o projeto passou, e o que ele apontou foi corrigido.
- [x] Gates 2 e 3 passando.
