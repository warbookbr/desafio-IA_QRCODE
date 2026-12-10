# Som

Os sons do jogo: o runtime e as receitas do [nos-sonorizar](https://github.com/warbookbr/nos-sonorizar) (MIT), tocados na hora. Andamento em [`docs/frentes/sons.md`](../../../docs/frentes/sons.md). Fica dentro de `src/compartilhado/` porque mais de um módulo toca som, mas é um módulo próprio: a frente de sons mexe só nesta pasta e neste subíndice.

## Responsabilidade

| Faz | Não faz |
|---|---|
| Toca as receitas de som com o runtime do nos-sonorizar | Não decide regra de jogo; o que é puro vai em `regras/` |
| Respeita o som desligado | Não toca nada com o som desligado |

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `motor.js` | Motor de som: preferência no navegador, `AudioContext` criado só ao tocar com o som ligado, barramento mestre e `tocar(receita)` com o runtime do nos-sonorizar; desligado, não cria nem toca nada |
| `receitas.js` | Receitas do jogo (por enquanto a bolha de exemplo, tocada ao ligar o som) |
| `regras/preferencia.js` | Chave e valores da preferência de som; começa desligado, valor estranho é desligado |
| `regras/botao.js` | Estado do botão: `aria-pressed` e o texto na tela |
| `interface/botao_som.js` | Botão de som: `<button>` nativo, nome acessível "Som", estado em `aria-pressed`; ao ligar, toca a bolha |
| `interface/botao_som.css` | Estilo do botão (canto superior direito, foco visível) |
| `nos-sonorizar/` | Código copiado do [nos-sonorizar](https://github.com/warbookbr/nos-sonorizar) (MIT): o runtime (`somnucleo.js`, `somweb.js`), a receita `bolha.json`, a `LICENSE` e o manifesto `terceiros.json` (origem, commit, sha256 de cada arquivo), lido por `tools/licencas.mjs` para o `THIRD-PARTY-NOTICES.md`. `somnucleo.js` só troca `x == null` por `(x ?? null) === null`, pelo ESLint |
| `testes/` | Testes do módulo: `motor.test.js`, `preferencia.test.js`, `botao_som.test.js` (DOM falso), `copia.test.js` (cópia fiel e convenção do código de terceiros) e o `AudioContext` falso em `audio_falso.js` |

## Código de terceiros

Código de terceiros fica só em pastas com `terceiros.json` (nome, versao, licenca, origem e arquivos, com o sha256 de cada um) e o `LICENSE` ao lado. A pasta tem exatamente os arquivos listados em `arquivos`, mais `terceiros.json` e `LICENSE` (`copia.test.js`); `tools/licencas.mjs` falha se um módulo do bundle numa pasta copiada não estiver no manifesto ou se faltar campo, e toda pasta deste módulo com arquivo de licença precisa de `terceiros.json`. Código copiado fora de uma pasta assim entraria no jogo como código próprio, sem aviso de licença.

## Como atualizar o runtime

Copie de novo `motor/somnucleo.js` e `motor/somweb.js` do nos-sonorizar, refaça a troca do `== null` e a linha de aviso em `somnucleo.js`, atualize `versao`, `arquivos` e `original` (o `docs/runtime.json` de lá) em `terceiros.json` e rode `npm run licencas:gerar`. O teste `copia.test.js` confere que a cópia volta à assinatura do nos-sonorizar.
