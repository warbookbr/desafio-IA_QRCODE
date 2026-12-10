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

Ainda sem código: a etapa 1 da frente de sons traz o runtime e os primeiros sons.
