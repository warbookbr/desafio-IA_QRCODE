# Núcleo: o mês e a casa

O jogo principal. Cada rodada é um mês: o jogador recebe a renda, paga as contas, joga os minijogos e, no fim do mês, vê o balanço. As consequências passam para o mês seguinte.

| Etapa | Entrega | Depende de | Status | Plano |
|---|---|---|---|---|
| 1 | Contrato dos minijogos (entrada: estado do mês; saída: resultado validado com dinheiro, saúde e itens) e reorganização das pastas por módulo; a verificação de arquitetura passa a valer para todo `regras/` e proíbe um minijogo importar outro | Base técnica | A fazer | — |
| 2 | O mês em regras puras: renda, contas fixas, saldo, saúde e balanço; robôs do mês como eval | Etapa 1 | A fazer | — |
| 3 | Consequências: juros do cartão quando fecha negativo, energia pela saúde, reserva de emergência | Etapa 2 | A fazer | — |
| 4 | A casa: melhorias compradas com o que sobra (geladeira, horta, fogão) e as vantagens de cada uma | Etapa 3 | A fazer | — |
| 5 | Interface do mês: tela da casa, calendário, balanço, escolha do minijogo e progresso salvo só no navegador | Etapas 2 a 4 | A fazer | — |
| 6 | Tutorial e acessibilidade do jogo todo | Etapa 5 | A fazer | — |

**Pronta quando:** um mês completo é jogável com um minijogo, as consequências aparecem no mês seguinte e os robôs do mês mostram que gastar sem planejar leva ao negativo.
