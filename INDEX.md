# Índice

Mapa macro do repositório. Cada módulo tem o seu subíndice no próprio `README.md`, com os arquivos dele; aqui fica uma linha por módulo e os arquivos que não pertencem a nenhum módulo.

## Módulos

| Módulo | O que é | Subíndice |
|---|---|---|
| `src/nucleo/` | O mês e a casa, e o contrato dos minijogos | [`README.md`](src/nucleo/README.md) |
| `src/conteudo/` | Produtos, preços, textos educativos e imprevistos | [`README.md`](src/conteudo/README.md) |
| `src/minijogos/compras-em-cartoes/` | Compras do mês em cartões, 2D | [`README.md`](src/minijogos/compras-em-cartoes/README.md) |
| `src/minijogos/corrida-do-carrinho/` | Compras do mês pilotando o carrinho, 3D | [`README.md`](src/minijogos/corrida-do-carrinho/README.md) |
| `src/minijogos/corredor-da-feira/` | Corrida sem fim pela feira | [`README.md`](src/minijogos/corredor-da-feira/README.md) |
| `src/minijogos/jogo-da-memoria/` | Pares de produto e grupo NOVA ou preço | [`README.md`](src/minijogos/jogo-da-memoria/README.md) |
| `src/minijogos/tabuleiro-de-financas/` | Tabuleiro com contas, imprevistos e investimentos | [`README.md`](src/minijogos/tabuleiro-de-financas/README.md) |

## Código da base técnica (muda de lugar na etapa 1 do núcleo)

| Arquivo | O que é |
|---|---|
| `index.html` | Entrada do Vite |
| `src/main.js` | Inicia a página: carregamento, WebGL e a cena |
| `src/regras/aleatorio.js` | Sorteio com semente (mulberry32) |
| `src/cena/cena_minima.js` | Cena mínima: chão, grade e luz |
| `src/cena/suporte_webgl.js` | Detecta se o navegador tem WebGL |
| `src/interface/aviso.js` | Mensagem no lugar da cena (sem WebGL ou erro) |
| `src/interface/carregando.js` | Tela de carregamento |
| `src/interface/estado.js` | Marca `data-estado` na página (`pronta`, `sem-webgl`, `erro`) |
| `src/interface/estilos.css` | Estilos da página |
| `src/dados/`, `src/som/`, `evals/`, `public/modelos/` | Pastas reservadas, ainda vazias |

## Documentação

| Arquivo | O que é |
|---|---|
| `README.md` | O que é o jogo, como rodar, privacidade, créditos e licença |
| `AGENTS.md` | Regras para agentes e pessoas, pastas e comandos |
| `INDEX.md` | Este índice |
| `docs/JOGO.md` | O jogo: o mês, as consequências, os minijogos e as decisões |
| `docs/ROADMAP.md` | Roadmap macro: frentes, dependências, progresso e marcos |
| `docs/ORQUESTRACAO.md` | Como várias frentes andam em paralelo com agentes |
| `docs/FLUXO.md` | Fluxo de cada etapa: plano, PR, revisão e práticas |
| `docs/USO_DA_IA.md` | O que o autor decidiu e o que a IA fez, etapa a etapa |
| `docs/decisoes/` | Mudanças de escopo com motivo |
| `docs/frentes/` | Roadmaps micro das frentes que não são módulo de código: modelos 3D, sons, evals e vitrine |
| `docs/plans/` | Modelo de plano e o plano concluído da base técnica |

## Gates, testes e ferramentas

| Arquivo | O que é |
|---|---|
| `package.json`, `package-lock.json` | Dependências e comandos (`npm run gates`) |
| `vite.config.js`, `eslint.config.js` | Build e lint |
| `peso.config.json` | Limite de peso do build, com o motivo |
| `THIRD-PARTY-NOTICES.md` | Licenças das dependências que vão no build (gerado) |
| `tools/verificar_arquitetura.mjs` | Regras sem Three.js, DOM ou outro módulo |
| `tools/verificar_peso.mjs` | Peso do build contra o limite |
| `tools/licencas.mjs` | Gera e confere os avisos de licença |
| `tools/inspecionar.mjs` | Harness: abre o jogo sem tela, screenshots, erros |
| `tools/hook_lint.mjs` | Hook do Claude Code: lint do arquivo editado |
| `tests/unidade/`, `tests/navegador/` | Testes da base técnica e das ferramentas |
| `.githooks/pre-commit` | Gate rápido antes de cada commit |
| `.claude/settings.json` | Hook do Claude Code |
| `.github/workflows/gates.yml`, `pages.yml` | CI: gates e publicação no Pages |
| `.gitattributes`, `.gitignore` | Fim de linha e arquivos fora do git |
| `LICENSE` | Licença MIT |
