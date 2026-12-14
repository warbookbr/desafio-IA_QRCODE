# Índice

Mapa macro do repositório. Cada módulo tem o seu subíndice no próprio `README.md`, com os arquivos dele; aqui fica uma linha por módulo e os arquivos que não pertencem a nenhum módulo.

## Como o índice funciona

O gate `npm run verificar:indice` (`tools/verificar_indice.mjs`) confere que nenhum arquivo fica sem dono:

- **Módulo** é toda pasta dentro de `src/` com `README.md` que não esteja dentro de uma pasta de apoio (`planos/`, `concluidos/`, `testes/`, `dados/`, `robos/`, `regras/`, `cena/`, `interface/`, `contrato/`); nessas, o `README.md` é só um documento, coberto pela linha da pasta no módulo. O dono de um arquivo é o `README.md` do módulo mais fundo que o contém; fora de módulo, este `INDEX.md`. Arquivo de módulo listado só aqui não conta.
- Um arquivo está listado quando a **primeira coluna** de uma tabela do índice dono traz, entre crases, o caminho dele ou de uma **pasta que o contém** (terminada em `/`). Uma linha de pasta cobre tudo dentro dela, inclusive subpastas: use para pastas de arquivos do mesmo tipo (testes, planos, documentos de uma área) e liste um a um os arquivos de código que alguém precisa achar.
- No `README.md` de um módulo, o caminho é relativo à pasta do módulo e só contam as tabelas da seção `## Arquivos`. Aqui, o caminho parte da raiz e contam todas as tabelas.
- Todo módulo tem uma linha na tabela de módulos abaixo, e toda entrada da primeira coluna precisa existir.
- Arquivos conferidos: os do git e os novos que o `.gitignore` não tira.

## Módulos

| Módulo | O que é | Subíndice |
|---|---|---|
| `src/nucleo/` | O mês e a casa, e o contrato e o registro dos minijogos | [`README.md`](src/nucleo/README.md) |
| `src/compartilhado/` | O que mais de um módulo usa: sorteio com semente, conferência do WebGL 2 e peças da página | [`README.md`](src/compartilhado/README.md) |
| `src/compartilhado/visual/` | Estilo dos modelos 3D: paleta v2, orçamento e carregamento dos GLB (frente de modelos 3D) | [`README.md`](src/compartilhado/visual/README.md) |
| `src/compartilhado/som/` | Sons: runtime e receitas do nos-sonorizar (frente de sons) | [`README.md`](src/compartilhado/som/README.md) |
| `src/mundo/` | A tela do jogo: mundo 2.5D, câmera, toque nos objetos e interface por cima | [`README.md`](src/mundo/README.md) |
| `src/conteudo/` | Produtos, preços, textos educativos e imprevistos | [`README.md`](src/conteudo/README.md) |
| `src/minijogos/compras-em-cartoes/` | Compras do mês em cartões, 2D | [`README.md`](src/minijogos/compras-em-cartoes/README.md) |
| `src/minijogos/corrida-do-carrinho/` | Compras do mês pilotando o carrinho, 3D | [`README.md`](src/minijogos/corrida-do-carrinho/README.md) |
| `src/minijogos/corredor-da-feira/` | Corrida sem fim pela feira | [`README.md`](src/minijogos/corredor-da-feira/README.md) |
| `src/minijogos/jogo-da-memoria/` | Pares de produto e grupo NOVA ou preço | [`README.md`](src/minijogos/jogo-da-memoria/README.md) |
| `src/minijogos/tabuleiro-de-financas/` | Tabuleiro com contas, imprevistos e investimentos | [`README.md`](src/minijogos/tabuleiro-de-financas/README.md) |
| `src/minijogos/cortar-grama/` | Cortar a grama de casa e dos vizinhos | [`README.md`](src/minijogos/cortar-grama/README.md) |
| `src/minijogos/ferias/` | Férias da família, conforme o dinheiro juntado | [`README.md`](src/minijogos/ferias/README.md) |

## Entrada da página

| Arquivo | O que é |
|---|---|
| `index.html` | Entrada do Vite |
| `src/main.js` | Inicia a página: confere o WebGL 2, baixa o 3D só quando dá e abre o mundo ou a planta |
| `public/modelos/` | GLB do nos-modelar (commit `18aa62c`), o manifesto da entrega, o `terceiros.json` (origem, licença e sha256) e o `LICENSE` (gates `verificar:modelos` e `verificar:licencas`) |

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
| `docs/decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md` | Decisão 003: o loop da semana, os bens em níveis, a casa inicial por dificuldade e a nova ordem das etapas (nome provisório Casa em Dia) |
| `docs/decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md` | Decisão 004: compras do mês (Mercadão ou Mercadinho da esquina), roteiro fixo do ano 1 na dificuldade normal, melhorias por peça ou conjunto, casa nível 2, terreno 2 por acordo e saídas da dívida |
| `docs/decisoes/005_2026-12-12_parede_translucida_do_banheiro.md` | Decisão 005: a parede translúcida das divisórias do banheiro da casa, a terceira exceção de transparência |
| `docs/referencias/` | Referências visuais aprovadas pelo autor (PNG reduzido), com o README de o que foi aprovado e quando; fora do build |
| `docs/frentes/` | Roadmaps micro das frentes que não são módulo de código: mundo e interface, modelos 3D, sons, evals e vitrine |
| `docs/planos/` | Modelo de plano e o plano concluído da base técnica |

## Gates, testes e ferramentas

| Arquivo | O que é |
|---|---|
| `package.json`, `package-lock.json` | Dependências e comandos (`npm run gates`) |
| `vite.config.js` | Build e os dois projetos de teste do Vitest (`unidade` e `navegador`) |
| `eslint.config.js` | Lint; regras e contrato sem globais de navegador |
| `jsconfig.json` | Checagem estática de tipos via JSDoc (`npm run verificar:tipos`) |
| `stryker.config.json` | Teste de mutação nas pastas `regras/` e `contrato/` (`npm run teste:mutacao`) |
| `peso.config.json` | Limite de peso do build, com o motivo |
| `THIRD-PARTY-NOTICES.md` | Licenças das dependências que vão no build (gerado) |
| `tools/verificar_arquitetura.mjs` | Todo `regras/`, todo `robos/` e o contrato puros (JSON com `with { type: "json" }`); minijogo não importa outro minijogo nem o núcleo fora do contrato; o gate de conteúdo só nos testes |
| `tools/verificar_indice.mjs` | Todo arquivo versionado no índice do seu módulo ou neste |
| `tools/verificar_planos.mjs` | Todo plano ativo em `planos/` com critérios de aceite "dado, quando, então" |
| `tools/verificar_documentos.mjs` | Todo link relativo dos `.md` aponta para algo que existe, e o progresso "X de Y etapas" do roadmap macro bate com os roadmaps micro |
| `tools/verificar_modelos.mjs` | Gate dos modelos 3D no guia v2: manifesto, orçamento por tipo, a casa por nível, nome do material igual à cor da paleta, transparência, níveis com a mesma pegada, sem textura, o pior caso da cena e o total guardado |
| `tools/glb.mjs` | Leitura de GLB sem navegador: JSON, triângulos e caixa pelos nós |
| `tools/verificar_peso.mjs` | Peso do código do build (sem `modelos/`) contra o limite |
| `tools/licencas.mjs` | Gera e confere os avisos de licença, inclusive dos ativos copiados (`public/modelos/terceiros.json`) |
| `tools/inspecionar.mjs` | Harness: abre o jogo sem tela, screenshots, erros |
| `tools/foto.mjs` | Foto do jogo numa vista, tamanho e estado (`npm run foto`): sobe o Vite, salva o PNG em `fotos/`, lista erros e elementos cortados; guia na seção [Fotografar o jogo](docs/frentes/evals.md#fotografar-o-jogo) |
| `tools/foto_regras.mjs` | Regras puras da foto: leitura dos argumentos e elementos cortados pela borda |
| `tools/gates.mjs` | Gates roteados: `rapido` roda só o que os arquivos em stage afetam (pre-commit), `completo` roda os 13 passos com a tabela de tempos (`npm run gates`; no CI, `--sem-navegador` e `--so-navegador --parte i/3` em jobs paralelos); guia em [Gates roteados](docs/frentes/evals.md#gates-roteados) |
| `tools/gates_rotas.mjs` | Mapa de rotas puro dos gates: arquivo alterado → lint, `vitest related` e verificadores |
| `tools/hook_lint.mjs` | Hook do Claude Code: lint do arquivo editado |
| `tools/nova_etapa.mjs` | Gerador de plano de nova etapa no formato exigido pelo `verificar:planos` (`npm run nova:etapa`) |
| `tests/unidade/` | Testes das ferramentas, dos gates e da estrutura (os dos módulos ficam em `src/<módulo>/testes/`) |
| `tests/navegador/` | Testes lentos, com Chromium (o harness de inspeção e a foto) |
| `tools/evals.mjs` | Executor dos evals: roda todo `src/**/robos/eval.js`, grava a rodada no histórico, gera o relatório e confere os limites (`npm run evals`, `npm run evals:relatorio`; `--conferir` nos gates) |
| `evals/` | Histórico dos evals (`historico.jsonl`, uma rodada por linha) e o relatório gerado (`RELATORIO.md`) |
| `.githooks/pre-commit` | Gate rápido antes de cada commit |
| `.claude/settings.json` | Hook do Claude Code |
| `.claude/skills/fotografar-jogo/SKILL.md` | Skill de projeto: `fotografar-jogo` (quando e como usar `npm run foto`) |
| `.claude/skills/avaliar-nomes/SKILL.md` | Skill de projeto: avalia nomes de itens, opções, botões e eventos com um checklist e um leitor sem contexto; devolve a tabela "nome, o que um leigo entende, problema, sugestão" |
| `.github/workflows/gates.yml`, `.github/workflows/pages.yml` | CI: gates em PR (jobs paralelos, navegador em 3 partes) e publicação no Pages com os gates inteiros |
| `.github/PULL_REQUEST_TEMPLATE.md` | Modelo de PR com checklist de critérios, gates e pontos quentes |
| `.github/dependabot.yml` | Atualização controlada de dependências npm e GitHub Actions na branch `jogo` |
| `.gitattributes`, `.gitignore`, `.editorconfig` | Fim de linha (LF), arquivos fora do git (inclusive `fotos/`) e formatação padrão |
| `LICENSE` | Licença MIT |
