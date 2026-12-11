# Plano: Evals, etapa 6: gates roteados

**Status:** Concluído
**Frente:** Evals · **Etapa:** 6

## Objetivo

O pre-commit roda hoje o lint e todos os testes de unidade, qualquer que seja o arquivo; o `npm run gates` roda 13 passos sempre, sem dizer quanto cada um custa. Esta etapa cria `tools/gates.mjs`: o modo `rapido` olha os arquivos em stage e roda só o que eles podem quebrar; o modo `completo` roda os 13 passos de hoje, na mesma ordem, e mede o tempo de cada um. O CI continua rodando o completo.

## Critérios de aceite

1. **Código roteado.** Dado um arquivo `.js` ou `.mjs` alterado (ou um `.json` de `src/`), quando o roteamento roda, então o lint recebe só os arquivos JS que existem, o `vitest related --run --project unidade` recebe os arquivos de código, e um JS de `src/` liga também o `verificar:arquitetura`; um `tools/verificar_<x>.mjs` liga o seu verificador.
2. **Documentos e pastas roteados.** Dado um arquivo de `docs/` ou um `.md`, quando o roteamento roda, então liga `verificar:documentos`, `verificar:indice` e `verificar:planos`; dado `public/modelos/` ou `src/compartilhado/visual/`, então liga `verificar:modelos`; dado `package.json` ou `package-lock.json`, então liga `verificar:licencas`; dado `evals/`, então liga a conferência dos evals; e um arquivo que não é código mas é citado pelo nome num teste de unidade faz esse teste rodar.
3. **Sem rota roda tudo.** Dado um arquivo que não casa com nenhuma regra, quando o roteamento roda, então o resultado é "tudo" (o `gates:rapido:tudo`: lint e todos os testes de unidade), com o arquivo como motivo.
4. **Configuração roda tudo.** Dado um arquivo de configuração (`vite.config`, `vitest.config`, `eslint.config`, `tools/gates*`, `.githooks/`, o setup dos testes, `peso.config.json`), quando o roteamento roda, então o resultado é "tudo".
5. **Lista vazia.** Dada uma lista vazia de arquivos, quando o roteamento roda, então nada roda e o comando sai com 0.
6. **Arquivo removido.** Dado um arquivo de código removido (ou o lado antigo de uma renomeação), quando o roteamento roda, então o resultado é "tudo", porque o `vitest related` não acha quem importava um arquivo que não existe; qualquer arquivo novo ou removido liga o `verificar:indice`.
7. **Todo arquivo tem rota.** Dado cada arquivo de `git ls-files`, quando o roteamento roda, então ele casa com uma regra com nome (inclusive as que levam a "tudo" de propósito); nenhum cai em "sem rota" por esquecimento.
8. **Explicar e falhar.** Dado `--explicar`, quando o comando roda, então imprime o que rodaria e por quê e não roda nada; dado um passo que falha, então o comando para nele e sai com código diferente de zero.
9. **Completo medido.** Dado `node tools/gates.mjs completo`, quando roda, então executa os 13 passos do `npm run gates` antigo, na mesma ordem, imprime uma tabela com o tempo de cada um e, com `--json caminho`, grava os tempos nesse arquivo.

## Decisões

- O roteamento é puro (`tools/gates_rotas.mjs`): recebe a lista de arquivos com o estado (alterado, novo, removido), o que existe e o texto dos testes de unidade; o executor (`tools/gates.mjs`) lê o git e roda os comandos.
- Os arquivos vêm de `git diff --cached --name-status --no-renames`; com `--arquivos a b`, um arquivo que não existe conta como removido e todo arquivo liga o `verificar:indice` (não dá para saber se é novo).
- `gates:rapido:tudo` guarda o comportamento antigo (`npm run lint && npm run teste`). O `npm run gates` chama o modo completo; o CI não muda.

## Como fazer

1. Teste que falha primeiro em `tests/unidade/gates_rotas.test.js`.
2. `tools/gates_rotas.mjs` e `tools/gates.mjs`; scripts no `package.json`.
3. Seção "Gates roteados" em `docs/frentes/evals.md`, tabela de comandos no `AGENTS.md`, linhas no `INDEX.md`.
4. Medir o pre-commit antes e depois (um `.md`, um arquivo de `src/nucleo`, o `package.json`) e o completo.

## Revisão

A revisão independente do PR #28 achou nove pontos, todos corrigidos com teste de rota que os reproduz: código lido pelo disco por um teste (mapa `VARREDURAS`, com teste que exige a declaração), evals por import calculado (`regras/` e `robos/` ligam a conferência), GLB e pastas com `terceiros.json` sem licenças, arquivo de `docs/` que não é `.md`, gate rápido sem stage, `package*.json` como configuração, verificadores no modo "tudo", `git -z` e comandos sem shell, e o teste do completo conferindo os comandos.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [x] Gates passando localmente e no CI.
