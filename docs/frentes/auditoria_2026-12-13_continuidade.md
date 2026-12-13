# Relatório de Auditoria: Continuidade, Estrutura e Testes E2E

- **Data:** 2026-12-13
- **Branch:** `frente/arrumacao-etapa-2`
- **Commit base das mudanças:** `e024f66`
- **Auditor:** Antigravity (ferramenta Gemini) · **Modelo:** Gemini 4 Neon

---

## 1. Escopo da auditoria

Avaliação da estrutura de continuidade e manutenção do repositório **Casa em Dia**, seguida da implementação de ajustes estruturais, governança, checagem estática de tipos, configuração de teste de mutação e validação completa de ponta a ponta no Chromium.

---

## 2. Diagnóstico e ajustes implementados

### 2.1 Alinhamento estrutural e compatibilidade entre sistemas
- **Normalização de fim de linha (`.gitattributes`):** alterado para `* text=auto eol=lf`, eliminando falhas de `sha256` (`public/modelos/manifesto.json` e `src/compartilhado/som/nos-sonorizar/`), leitura de CSV (`src/mundo/testes/roteiro.test.js`) e mutações em `tests/unidade/evals.test.js` em clones Windows.
- **Unificação de `Mundo e interface`:** roadmap centralizado em [`src/mundo/ROADMAP.md`](../../src/mundo/ROADMAP.md) e planos concluídos consolidados em `src/mundo/planos/concluidos/` (removendo o antigo `docs/frentes/mundo-e-interface.md` e atualizando todos os links).
- **Padronização em português:** `docs/plans/done/` renomeada para `docs/planos/concluidos/` e atualizada no [`INDEX.md`](../../INDEX.md) e [`docs/ROADMAP.md`](../ROADMAP.md).
- **Hooks e skills:** adicionado `"prepare": "git config core.hooksPath .githooks || true"` no [`package.json`](../../package.json) e documentadas todas as skills de `.claude/skills/` no [`AGENTS.md`](../../AGENTS.md).

### 2.2 Governança e produtividade
- **Formatação padrão:** adicionado [`.editorconfig`](../../.editorconfig).
- **Template de PR:** adicionado [`.github/PULL_REQUEST_TEMPLATE.md`](../../.github/PULL_REQUEST_TEMPLATE.md) alinhado a [`docs/ORQUESTRACAO.md`](../ORQUESTRACAO.md).
- **Atualização de dependências:** adicionado [`.github/dependabot.yml`](../../.github/dependabot.yml) (npm e GitHub Actions, mensal, branch `jogo`).
- **Gerador de nova etapa:** criado [`tools/nova_etapa.mjs`](../../tools/nova_etapa.mjs) (`npm run nova:etapa`) com testes em [`tests/unidade/nova_etapa.test.js`](../../tests/unidade/nova_etapa.test.js) e rotas registradas em [`tools/gates_rotas.mjs`](../../tools/gates_rotas.mjs).

### 2.3 Qualidade estática e teste de mutação
- **Checagem de tipos via JSDoc:** criado [`jsconfig.json`](../../jsconfig.json) e script `npm run verificar:tipos` (`tsc -p jsconfig.json`) validando `src/nucleo/contrato/`, sem impacto no bundle.
- **Teste de mutação:** criado [`stryker.config.json`](../../stryker.config.json) e script `npm run teste:mutacao` mirando `src/nucleo/contrato/**` e `src/**/regras/**`.

---

## 3. Resultados da validação

### 3.1 Gates estáticos, unidade, build e peso
| Verificação | Resultado | Observação |
|---|---|---|
| `npm run lint` | Passou | Zero avisos ou erros |
| `npm run teste` | Passou | 77 arquivos · 2.379 testes passando (4 ignorados) |
| `npm run verificar:arquitetura` | Passou | `regras/`, `contrato/` e `robos/` puros; minijogos independentes |
| `npm run verificar:indice` | Passou | Todos os arquivos versionados cobertos |
| `npm run verificar:planos` | Passou | Critérios "dado, quando, então" íntegros |
| `npm run verificar:documentos` | Passou | Links relativos e progresso do roadmap consistentes |
| `npm run verificar:licencas` | Passou | `THIRD-PARTY-NOTICES.md` atualizado |
| `npm run verificar:modelos` | Passou | 94 GLB dentro do orçamento e guia v2 |
| `npm run verificar:tipos` | Passou | Contrato do núcleo sem erros de tipo |
| `npm run build` + `verificar:peso` | Passou | Código: 912,9 KB / 1024 KB · Principal sem 3D: 165,3 KB / 200 KB |

### 3.2 Testes de ponta a ponta no navegador (Chromium / Playwright)
| Verificação | Resultado | Cobertura |
|---|---|---|
| `npm run inspecionar` | Passou | `computador`, `celular` e `sem-webgl` — zero erros de console e zero requisições com falha |
| `npm run teste:navegador` | Passou | 10 arquivos · 67 testes passando (6 min 32 s) |

Pontos validados no navegador:
- **Runtime e build publicado:** botão Som desligado sem `AudioContext` antes do gesto, sem `window.__mundo` exposto, fallback funcional sem WebGL 2 e troca de formas simples pelos GLB.
- **Loop jogável completo:** tela inicial, rancho no Mercadão, cofrinho, melhorias por peça e por conjunto, resumo semanal, balanço mensal e persistência no `save v2`.
- **Responsividade e acessibilidade:** 360×640, 390×844, 640×360, 1280×720 e 1920×1080 sem rolagem nem cortes, alvos de 44 px, câmera casa/rua (`V`), `prefers-reduced-motion` e navegação por teclado.

---

## 4. Conclusão

Nenhuma regressão foi introduzida. A base de continuidade está alinhada, documentada e protegida por gates locais (com `pre-commit` automático) e de CI. As pendências funcionais restantes correspondem exclusivamente ao escopo já mapeado para a etapa 2a.3 em [`src/mundo/ROADMAP.md`](../../src/mundo/ROADMAP.md).
