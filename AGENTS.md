# AGENTS.md: guia para agentes de IA

Leia antes de alterar qualquer coisa. Vale para agentes de IA e para pessoas.

## O projeto

Jogo 3D no navegador (Three.js e Vite), publicado no GitHub Pages a partir desta branch. Detalhes do jogo em `docs/JOGO.md`; fases em `docs/ROADMAP.md`.

## Pastas

| Pasta | Faz | Não faz |
|---|---|---|
| `src/regras/` | Regras da partida: lista, orçamento, saúde, tempo, pontuação e nota final. JavaScript puro | Não importa Three.js, DOM nem áudio |
| `src/cena/` | Cena 3D, carrinho, câmera e colisões | Não decide pontuação nem preço |
| `src/interface/` | Placar, menus, nota final e controles por toque | Não contém regra de jogo |
| `src/som/` | Runtime do nos-sonorizar e as receitas de som | Não decide quando um evento acontece |
| `src/dados/` | Produtos, preços, grupos NOVA e o mapa do mercado, em JSON validado | Nada de dado pessoal |
| `public/modelos/` | Modelos 3D exportados do nos-modelar (GLB) | Não guarda a receita do modelo |
| `tests/` | Testes de unidade e de navegador | |
| `evals/` | Robôs jogadores, tarefas de manutenção e conferências visuais | |
| `tools/` | Harness: jogar uma partida sem tela, screenshots, erros do console | Não faz parte do jogo publicado |

## Regras

1. **Especificação antes do código:** toda fase tem plano em `docs/plans/` com critérios de aceite "dado, quando, então", e cada critério tem teste ou eval.
2. **Regras separadas da cena:** tudo que decide o resultado da partida fica em `src/regras/` e é testado sem navegador.
3. **Nomes em português**, como no projeto principal.
4. **Sem dado pessoal e sem marca real:** só descrições genéricas de produtos.
5. **Peso limitado:** a página publicada tem limite de tamanho, conferido no gate.
6. **Semente fixa** para tudo que é sorteado.
7. **Fluxo de cada fase** em `docs/FLUXO.md`: teste que falha primeiro, PR, revisão independente e registro em `docs/USO_DA_IA.md`.
8. **Nunca** pule o gate com `--no-verify` nem afrouxe um eval para ele passar.

## Comandos

Node 22.12 ou mais novo. Execute na raiz do repositório.

| Ação | Comando |
|---|---|
| Instalar as dependências | `npm ci` |
| Ativar o hook de pre-commit (uma vez por clone) | `git config core.hooksPath .githooks` |
| Rodar o jogo em desenvolvimento | `npm run dev` |
| Gate rápido: lint e testes de unidade (o mesmo do pre-commit) | `npm run gates:rapido` |
| Todos os gates: lint, testes, arquitetura, licenças, build, peso, teste do harness e inspeção | `npm run gates` |
| Gerar o build em `dist/` | `npm run build` |
| Inspecionar o build no Chromium sem tela (screenshots em `inspecao/`) | `npm run inspecionar` |
| Regenerar `THIRD-PARTY-NOTICES.md` depois de mudar dependências | `npm run licencas:gerar` |

Verificações avulsas: `npm run verificar:arquitetura`, `npm run verificar:licencas`, `npm run verificar:peso` (limite em `peso.config.json`). Sem `/opt/pw-browsers/chromium`, a inspeção usa o Chromium do Playwright (`npx playwright install chromium`); o caminho também pode vir de `CHROMIUM_CAMINHO`.

Hook do Claude Code: `.claude/settings.json` roda o ESLint no arquivo `.js`/`.mjs` editado depois de cada Edit/Write (`tools/hook_lint.mjs`).
