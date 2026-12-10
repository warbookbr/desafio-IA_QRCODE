# AGENTS.md: guia para agentes de IA

Leia antes de alterar qualquer coisa. Vale para agentes de IA e para pessoas.

## O projeto

Jogo 3D no navegador (Three.js e Vite), publicado no GitHub Pages a partir desta branch. Detalhes do jogo em `docs/JOGO.md`; fases em `docs/ROADMAP.md`.

## Pastas

O jogo é organizado em **frentes** (ver `docs/ROADMAP.md`). Cada módulo de código tem o seu `README.md`, que é o subíndice com os arquivos dele, o seu `ROADMAP.md` e a sua pasta `planos/`. O `INDEX.md` da raiz é o índice macro. Quem pode mexer em quê, em paralelo: [`docs/ORQUESTRACAO.md`](docs/ORQUESTRACAO.md).

| Pasta | Faz | Não faz |
|---|---|---|
| `src/nucleo/` | O mês e a casa: renda, contas, balanço, consequências, melhorias e o contrato dos minijogos | Não sabe como um minijogo funciona por dentro |
| `src/minijogos/<nome>/` | Um minijogo completo: `regras/` (JavaScript puro), cena ou interface, testes e robôs jogadores | Não importa outro minijogo; fala com o núcleo só pelo contrato |
| `src/conteudo/` | Produtos, preços, textos educativos e imprevistos, em JSON validado | Nada de dado pessoal nem marca real |
| `src/compartilhado/` | O que mais de um módulo usa (sorteio com semente, carregador de modelos, runtime de som) | Não contém regra de um minijogo |
| `public/modelos/` | Modelos 3D exportados do nos-modelar (GLB) | Não guarda a receita do modelo |
| `docs/frentes/` | Roadmaps micro das frentes que não são um módulo de código (modelos, sons, evals, vitrine) | |
| `tools/` | Gates e harness: jogar sem tela, screenshots, erros do console | Não faz parte do jogo publicado |

**Estado atual:** a base técnica ainda usa `src/regras/`, `src/cena/` e `src/interface/`. A troca para a estrutura acima é a etapa 1 do núcleo; até lá, as pastas novas têm só o `ROADMAP.md`.

## Regras

1. **Especificação antes do código:** toda fase tem plano em `docs/plans/` com critérios de aceite "dado, quando, então", e cada critério tem teste ou eval.
2. **Regras separadas da cena:** tudo que decide um resultado fica numa pasta `regras/`, em JavaScript puro, testado sem navegador.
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
