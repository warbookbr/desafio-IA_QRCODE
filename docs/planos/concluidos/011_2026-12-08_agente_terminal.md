# Plano 011: Agente de Terminal, Skills e Uso da IA

**Status:** Concluído em 2026-12-08
**Data:** 2026-12-08
**Fase do roadmap:** 5a · [ROADMAP](../../projeto/roadmap.md)
**Requisitos:** `REQ-03`, `REQ-04`, `REQ-05`

---

## Objetivo

Permitir que um agente de IA de terminal (ex.: Claude Code, Antigravity) opere o programa pela linha de comando, revise os itens que o modelo próprio não classificou com segurança e analise as compras no chat. Registrar como a IA foi usada na criação do projeto.

## Decisões (aprovadas pelo usuário em 2026-12-08)

- **Agente revisa:** o modelo próprio classifica sempre, como hoje. O agente lista só os itens "Não identificado" e os de certeza baixa e grava a classificação dele, com origem `agente` (prioridade maior no cache). Não existe `MODO_IA`.
- **Feedback no chat:** o agente consulta os números já calculados (JSON) e conversa com a pessoa. Não grava texto no painel.
- **Documento de uso da IA cita ferramentas por nome.**

## Como fazer

1. **`modules/agente_cli/`** (novo módulo, só orquestra), executável com `python -m modules.agente_cli <comando>`, saída sempre em JSON validado por schemas Pydantic:
   - `ler-nota --link "..."`: lê a nota pela SEFAZ e grava, como o painel.
   - `revisar`: lista os itens para revisão (descrição, categoria e grupo NOVA atuais, certezas).
   - `classificar --arquivo itens.json` (ou pela entrada padrão): grava as classificações do agente, validadas pelos enums existentes; categoria inválida é recusada com mensagem clara.
   - `resumo --mes AAAA-MM`: indicadores do mês, os mesmos do painel, para o agente analisar no chat.
   - Respeita `DATABASE_PATH`; nunca chama internet além da SEFAZ no `ler-nota`.
2. **Gravação:** pelo `storage`, com origem `agente` no item e no cache. O texto do resumo continua do app ou da IA externa.
3. **Skills em `.agents/skills/`:** uma para operar o app pelo terminal (comandos acima, como revisar itens com critério, como analisar as compras sem inventar números) e as receitas de manutenção já previstas no roadmap que fizerem sentido agora.
4. **`docs/projeto/uso_da_ia.md`:** como a IA foi usada na criação: ferramentas (Claude Code, agentes em paralelo, worktrees), divisão do trabalho, gates, revisão independente, o que foi decidido pelo usuário e o que foi feito pela IA, experimentos que não entraram. Sem dados pessoais e sem nome de empresa.
5. **Testes sem internet** em `tests/test_agente_cli.py` (SEFAZ simulada, banco temporário), no mapa de `scripts/gates.py`.
6. **Documentação:** `AGENTS.md` (mapa de módulos e regras de IA), `README.md` (seção curta para quem usa um agente de terminal), `docs/projeto/arquitetura.md`, `docs/projeto/contrato.md`, `INDEX.md` e `modules/README.md`.

## Notas da implementação (2026-12-08)

- O limite da certeza baixa (`LIMITE_CERTEZA_BAIXA`, 0,6) saiu do `nota_lida.js` para `modules/ai_categorizer/schemas.py`. A API manda `certeza_baixa` em cada item, e o painel e o `revisar` usam o mesmo critério.
- `ler_nota_pelo_link` (`routes.py`) e `montar_indicadores` (`rotas_indicadores.py`) ficaram públicas para o `agente_cli` reaproveitar a orquestração do painel.
- O `classificar` grava tudo ou nada e recusa "Não identificado", item repetido e item que não está em nenhuma nota. `eh_alimento` sai do grupo NOVA ("Não aplicável" = não alimento). A certeza do modelo é apagada nos itens revisados.
- O `resumo` usa o texto do código, sem IA externa, para o agente de terminal não depender de rede além da SEFAZ.
- Além da skill principal, entrou a receita `ajustar-interface`, com os comandos já cobertos pelo Gate 3.

## Pronto quando

- [x] Um agente consegue, só com a skill, ler uma nota, revisar os itens incertos e consultar o resumo.
- [x] Classificações do agente aparecem no painel com a origem "agente" e são reaproveitadas pelo cache.
- [x] `docs/projeto/uso_da_ia.md` escrito.
- [x] Documentação atualizada e Gates 2 e 3 passando.
