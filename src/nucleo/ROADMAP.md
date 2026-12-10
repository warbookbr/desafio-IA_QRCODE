# Núcleo: o mês e a casa

O jogo principal. Cada rodada é um mês: o jogador recebe a renda, paga as contas, joga os minijogos e, no fim do mês, vê o balanço. As consequências passam para o mês seguinte.

| Etapa | Entrega | Depende de | Status | Plano |
|---|---|---|---|---|
| 1 | Fundação: contrato dos minijogos (entrada: estado do mês; saída: resultado validado com dinheiro, saúde e itens) e registro dos minijogos; reorganização das pastas por módulo (`src/compartilhado/`, base técnica nos módulos); gates por módulo (todo `regras/` puro, minijogo não importa minijogo, testes de cada módulo descobertos sozinhos) e gate do índice (todo arquivo versionado listado no README do seu módulo ou no `INDEX.md`). Roda sozinha, antes das outras frentes ([orquestração](../../docs/ORQUESTRACAO.md)) | Base técnica | Concluída | [plano](planos/concluidos/2026-12-10_etapa-1_fundacao.md) |
| 2 | O mês em regras puras: renda, contas fixas, saldo, saúde e balanço; robôs do mês como eval | Etapa 1 | Concluída | [plano](planos/concluidos/2026-12-10_etapa-2_o-mes.md) |
| 3 | Consequências: juros do cartão quando fecha negativo, energia pela saúde, reserva de emergência | Etapa 2 | Concluída | [plano](planos/concluidos/2026-12-10_etapa-3_consequencias.md) |
| 4 | A casa: melhorias compradas com o que sobra (geladeira, horta, fogão) e as vantagens de cada uma | Etapa 3 | Concluída | [plano](planos/concluidos/2026-12-10_etapa-4_a-casa.md) |
| 5 | Interface do mês: tela da casa, calendário, balanço, escolha do minijogo e progresso salvo só no navegador (salvo no começo de cada mês, decisão da etapa 2). Pendência da etapa 4: com as partidas de recuperação, a saúde satura em 100 e anula as vantagens de saúde da casa; decidir aqui o equilíbrio, entre as alternativas da revisão do PR #14 registradas no [plano da etapa 4](planos/concluidos/2026-12-10_etapa-4_a-casa.md#equilíbrio-da-saúde-decisão-para-a-etapa-5) (cesta abaixo de ~70% tira saúde, recuperação só devolve o que o mês tirou ou manutenção mensal, partida que nem sempre ganha, outro uso para a energia, vantagens da casa que não saturam). Decidido: a recuperação só devolve o que o mês tirou e a cesta abaixo de 70% tira saúde | Etapas 2 a 4 | Em andamento | [plano](planos/2026-12-10_etapa-5_interface-do-mes.md) |
| 6 | Tutorial e acessibilidade do jogo todo | Etapa 5 | A fazer | — |

**Pronta quando:** um mês completo é jogável com um minijogo, as consequências aparecem no mês seguinte e os robôs do mês mostram que gastar sem planejar leva ao negativo.
