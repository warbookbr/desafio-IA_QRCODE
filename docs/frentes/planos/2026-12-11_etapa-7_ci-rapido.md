# Plano: Evals, etapa 7: CI mais rápido

**Status:** Em andamento
**Frente:** Evals · **Etapa:** 7

## Objetivo

O CI roda duas vezes por commit de PR (no push do ramo e no `pull_request`) e o gate completo leva cerca de 13 minutos, dos quais 7 a 11 são do `teste:navegador`. Esta etapa faz o `gates.yml` rodar só no `pull_request` para a `jogo` e divide o CI em jobs paralelos: um com os passos rápidos e três partes do teste de navegador (`vitest --shard`), todos chamados pelo mesmo `tools/gates.mjs completo`. Um job final `gates` depende dos outros, para a verificação do PR manter o nome.

## Critérios de aceite

1. **Um disparo por commit.** Dado o `gates.yml`, quando o workflow é lido, então ele roda só em `pull_request` para a `jogo` (sem `push` de ramos de frente ou de fase) e mantém o `concurrency` com cancelamento.
2. **Pages intacto.** Dado o `pages.yml`, quando o workflow é lido, então ele continua rodando o `npm run gates` completo no push da `jogo`, antes de publicar, com as mesmas permissões.
3. **Jobs paralelos.** Dado o `gates.yml`, quando o workflow é lido, então há um job `rapidos` com `node tools/gates.mjs completo --sem-navegador`, um job `navegador` com matriz de 3 partes rodando `node tools/gates.mjs completo --so-navegador --parte ${{ matrix.parte }}/3`, e um job `gates` com `needs` nos dois, `if: always()` e um passo que falha se algum deles não terminou com sucesso; nenhum passo ignora falha.
4. **Opções do executor.** Dado `node tools/gates.mjs completo --sem-navegador`, quando roda, então executa os 13 passos menos o `teste:navegador`, na mesma ordem; dado `--so-navegador --parte i/n`, então executa só o `teste:navegador` com `--shard=i/n`; parte inválida (0, maior que n, formato errado) ou as duas opções juntas saem com código 2; sem opção, roda os 13 passos, como o `npm run gates` local.
5. **Nenhum passo perdido.** Dada a união dos passos de `--sem-navegador` e de `--so-navegador`, quando comparada com os 13 passos do completo, então é igual, na mesma ordem.
6. **Partes cobrem tudo.** Dada a lista dos arquivos de teste do projeto `navegador`, quando o `vitest list --project navegador --shard=i/3 --filesOnly` roda para i = 1, 2 e 3, então cada arquivo aparece em exatamente uma parte e a união é a lista inteira.

## Decisões

- O job de navegador roda também `npm run build` antes do teste? Não: o `teste:navegador` hoje roda depois do build no completo; se algum teste de navegador depender de `dist/`, o `--so-navegador` inclui o `build` antes. Conferido ao implementar.
- O job `gates` não instala nada: só lê `needs.*.result`.

## Como fazer

1. Testes que falham primeiro em `tests/unidade/ci.test.js` e `tests/unidade/gates_rotas.test.js`.
2. Opções no `tools/gates.mjs` e a seleção pura em `tools/gates_rotas.mjs`.
3. `gates.yml` com os três jobs.
4. README (Gates e CI), `docs/frentes/evals.md`, `AGENTS.md`, roadmap e `docs/USO_DA_IA.md`.
5. Medir o tempo de parede do CI do PR contra os ~13 minutos de antes.

## Pronto quando

- [ ] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.

## Corrida de tempo achada no CI

Na primeira rodada, a parte 2 falhou em `tests/navegador/botao_som.test.js` (teste estourou os 5 s): na parte, ele é o primeiro arquivo, numa máquina fria, e o build de produção não tinha como esperar os GLB, que entram depois de a página ficar "pronta"; o teclado disputava a página com os modelos e o reenquadramento do começo da partida. Correção por condição, como no `servidor.js` do mundo: build em modo "teste", espera `window.__mundo.modelosProntos()` e, depois de começar a partida, espera a tela inicial sair e a câmera parar. Localmente o teste caiu de 2,4 s para 0,1 s. Nenhum tempo limite foi aumentado.
