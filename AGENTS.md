# AGENTS.md: guia para agentes de IA

Leia antes de alterar qualquer coisa. Vale para agentes de IA e para pessoas.

## O projeto

Jogo 3D no navegador (Three.js e Vite), publicado no GitHub Pages a partir desta branch. Detalhes do jogo em `docs/JOGO.md`; fases em `docs/ROADMAP.md`.

## Pastas

O jogo é organizado em **frentes** (ver `docs/ROADMAP.md`). Cada módulo de código tem o seu `README.md`, que é o subíndice com os arquivos dele, o seu `ROADMAP.md` e a sua pasta `planos/`. O `INDEX.md` da raiz é o índice macro. Quem pode mexer em quê, em paralelo: [`docs/ORQUESTRACAO.md`](docs/ORQUESTRACAO.md).

| Pasta | Faz | Não faz |
|---|---|---|
| `src/nucleo/` | O mês e a casa: renda, contas, balanço, consequências, bens e o contrato dos minijogos | Não sabe como um minijogo funciona por dentro |
| `src/mundo/` | A tela do jogo: o mundo em 2.5D, a câmera, o toque nos objetos e a interface por cima (barra, balões e diálogos) | Não decide resultado: as regras do mês ficam no núcleo |
| `src/minijogos/<nome>/` | Um minijogo completo: `regras/` (JavaScript puro), cena ou interface, testes e robôs jogadores | Não importa outro minijogo; fala com o núcleo só pelo contrato |
| `src/conteudo/` | Produtos, preços, textos educativos e imprevistos, em JSON validado | Nada de dado pessoal nem marca real |
| `src/compartilhado/` | O que mais de um módulo usa (sorteio com semente, cena mínima, detecção de WebGL, peças da página, carregador de modelos e runtime de som) | Não contém regra de um minijogo |
| `public/modelos/` | Modelos 3D exportados do nos-modelar (GLB) | Não guarda a receita do modelo |
| `docs/frentes/` | Roadmaps micro das frentes que não são um módulo de código (mundo e interface, modelos, sons, evals, vitrine e arrumação) | |
| `tools/` | Gates e harness: jogar sem tela, screenshots, erros do console | Não faz parte do jogo publicado |
| `tests/` | Testes das ferramentas, dos gates e da estrutura (`unidade/`) e os lentos, com Chromium (`navegador/`); os dos módulos ficam em `src/<módulo>/testes/` | Não testa regra de um módulo |
| `evals/` | Histórico dos evals (`historico.jsonl`) e o relatório gerado (`RELATORIO.md`); só o orquestrador grava, na `jogo` | Não é editado à mão |

Dentro de um módulo, as pastas seguem o mesmo padrão: `regras/` (JavaScript puro), `cena/` (Three.js), `interface/` (DOM e CSS), `testes/` (descobertos sozinhos pelo `npm run teste`), `robos/` e `planos/`. A entrada da página é `src/main.js`. O contrato dos minijogos (estado do mês e resultado, dinheiro em centavos inteiros) e o registro estão descritos em [`src/nucleo/README.md`](src/nucleo/README.md).

## Regras

1. **Especificação antes do código:** toda etapa tem plano na pasta `planos/` da frente com critérios de aceite "dado, quando, então" (gate `verificar:planos`), e cada critério tem teste ou eval.
2. **Regras separadas da cena:** tudo que decide um resultado fica numa pasta `regras/`, em JavaScript puro, testado sem navegador. Vale para toda pasta `regras/` de `src/` e para `src/nucleo/contrato/`: elas só importam outra pasta `regras/`, o contrato ou JSON (gate de arquitetura e ESLint sem globais de navegador). As pastas `robos/` seguem as mesmas regras (rodam no Node puro) e podem importar também `regras/` e outra `robos/`; `regras/` não importa `robos/`. Nessas pastas, todo JSON é importado com `with { type: "json" }`.
3. **Minijogos independentes:** um minijogo não importa outro minijogo e, do núcleo, só importa `src/nucleo/contrato/`; `import.meta.glob` e `new URL(..., import.meta.url)` são proibidos em minijogos e pastas puras, porque o destino não dá para conferir (gate de arquitetura). O resultado dele passa pela validação do contrato; **dinheiro sempre em centavos inteiros**.
4. **Todo arquivo tem dono no índice:** cada arquivo versionado aparece no `README.md` do seu módulo (seção "Arquivos") ou no `INDEX.md` (gate `verificar:indice`; regras no próprio `INDEX.md`). Ao criar, mover ou apagar um arquivo, atualize o índice dono.
5. **Nomes em português**, como no projeto principal.
6. **Sem dado pessoal e sem marca real:** só descrições genéricas de produtos.
7. **Peso limitado:** a página publicada tem limite de tamanho, conferido no gate.
8. **Semente fixa** para tudo que é sorteado.
9. **Fluxo de cada etapa** em `docs/FLUXO.md`: teste que falha primeiro, PR, revisão independente e registro em `docs/USO_DA_IA.md`.
10. **Código de terceiros copiado** fica só numa pasta com `terceiros.json` (`nome`, `versao`, `licenca`, `origem` e `arquivos`, com o sha256 de cada arquivo) e o `LICENSE` ao lado. A pasta tem exatamente os arquivos listados, mais esses dois. O `tools/licencas.mjs` leva essas pastas ao `THIRD-PARTY-NOTICES.md` e falha se faltar um campo ou se um módulo do bundle na pasta não estiver no manifesto.
11. **Nunca** pule o gate com `--no-verify` nem afrouxe um eval para ele passar.

## Comandos

Node 22.12 ou mais novo. Execute na raiz do repositório.

| Ação | Comando |
|---|---|
| Instalar as dependências | `npm ci` |
| Ativar o hook de pre-commit (uma vez por clone) | `git config core.hooksPath .githooks` |
| Rodar o jogo em desenvolvimento | `npm run dev` |
| Gate rápido roteado: só o que os arquivos em stage afetam (o mesmo do pre-commit); sem nada em stage, usa as mudanças da árvore de trabalho e avisa | `npm run gates:rapido` |
| Ver o que o gate rápido rodaria e por quê, sem rodar | `node tools/gates.mjs rapido --explicar` (ou `--arquivos a b`) |
| Gate rápido inteiro: lint e todos os testes de unidade, os de `tests/unidade/` e os de `src/**/testes/` | `npm run gates:rapido:tudo` |
| Todos os gates: lint, testes, arquitetura, índice, planos, documentos, evals, licenças, modelos, build, peso, teste do harness e inspeção, com o tempo de cada passo | `npm run gates` |
| Gerar o build em `dist/` | `npm run build` |
| Inspecionar o build no Chromium sem tela (screenshots em `inspecao/`) | `npm run inspecionar` |
| Fotografar o jogo numa vista, tamanho e estado (PNG em `fotos/`; guia em `docs/frentes/evals.md`) | `npm run foto -- casa celular` |
| Regenerar `THIRD-PARTY-NOTICES.md` depois de mudar dependências | `npm run licencas:gerar` |
| Gravar uma rodada dos evals (só o orquestrador, na branch `jogo`, depois de cada merge) | `npm run evals` |
| Regenerar `evals/RELATORIO.md` a partir do histórico | `npm run evals:relatorio` |

Quando rodar cada gate: o pre-commit roda o `gates:rapido` roteado a cada commit (rotas em [Gates roteados](docs/frentes/evals.md#gates-roteados)); rode o `gates:rapido:tudo` depois de mudar configuração ou quando o roteado parecer pouco; rode o `npm run gates` antes de enviar a branch, que são os mesmos 13 passos que o CI roda em todo PR (dividido em jobs paralelos: `node tools/gates.mjs completo --sem-navegador` e o teste de navegador em 3 partes com `--so-navegador --parte i/3`) e, inteiro, antes de publicar.

Verificações avulsas: `npm run verificar:arquitetura`, `npm run verificar:indice`, `npm run verificar:planos`, `npm run verificar:documentos` (links relativos e progresso do roadmap macro), `npm run verificar:licencas`, `npm run verificar:modelos` (paleta e orçamento em `src/compartilhado/visual/`), `npm run verificar:peso` (limite em `peso.config.json`). Sem `/opt/pw-browsers/chromium`, a inspeção usa o Chromium do Playwright (`npx playwright install chromium`); o caminho também pode vir de `CHROMIUM_CAMINHO`.

Hook do Claude Code: `.claude/settings.json` roda o ESLint no arquivo `.js`/`.mjs` editado depois de cada Edit/Write (`tools/hook_lint.mjs`).

Skills do projeto em `.claude/skills/` (úteis para qualquer agente, mesmo fora do Claude Code):
- `.claude/skills/avaliar-nomes/SKILL.md`: avalia nomes de itens, opções, botões e eventos (checklist e leitor sem contexto) antes de fixá-los numa tela ou numa decisão.
- `.claude/skills/fotografar-jogo/SKILL.md`: quando e como usar `npm run foto` para inspecionar vistas, tamanhos de tela e estados do jogo.
