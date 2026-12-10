# Núcleo: o mês e a casa

O jogo principal: a rodada mensal, o balanço, as consequências, as melhorias da casa e o contrato que liga o mês aos minijogos. Andamento em [`ROADMAP.md`](ROADMAP.md).

## Responsabilidade

| Faz | Não faz |
|---|---|
| Renda, contas, saldo, saúde, energia, reserva, juros e balanço do mês | Não sabe como um minijogo funciona por dentro |
| Define o contrato dos minijogos e valida o resultado de cada um | Não guarda dados de produto ou preço (vêm de `src/conteudo/`) |
| Salva o progresso só no navegador | Não envia nada para fora do navegador |

## Contrato dos minijogos

Definido na etapa 1. Até lá, a proposta é: o minijogo recebe o estado do mês (saldo, saúde, energia e a semente) e devolve um resultado validado com a variação de dinheiro, a variação de saúde, os itens comprados e um resumo para o balanço.

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Etapas do núcleo |

Ainda sem código: a etapa 1 cria `regras/`, `testes/` e `planos/`.
