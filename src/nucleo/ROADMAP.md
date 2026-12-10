# Núcleo: o mês e a casa

O jogo principal. Cada rodada é um mês: o jogador recebe a renda, paga as contas, joga os minijogos e, no fim do mês, vê o balanço. As consequências passam para o mês seguinte.

| Etapa | Entrega | Depende de | Status | Plano |
|---|---|---|---|---|
| 1 | Fundação: contrato dos minijogos (entrada: estado do mês; saída: resultado validado com dinheiro, saúde e itens) e registro dos minijogos; reorganização das pastas por módulo (`src/compartilhado/`, base técnica nos módulos); gates por módulo (todo `regras/` puro, minijogo não importa minijogo, testes de cada módulo descobertos sozinhos) e gate do índice (todo arquivo versionado listado no README do seu módulo ou no `INDEX.md`). Roda sozinha, antes das outras frentes ([orquestração](../../docs/ORQUESTRACAO.md)) | Base técnica | Concluída | [plano](planos/concluidos/2026-12-10_etapa-1_fundacao.md) |
| 2 | O mês em regras puras: renda, contas fixas, saldo, saúde e balanço; robôs do mês como eval | Etapa 1 | Concluída | [plano](planos/concluidos/2026-12-10_etapa-2_o-mes.md) |
| 3 | Consequências: juros do cartão quando fecha negativo, energia pela saúde, reserva de emergência | Etapa 2 | Concluída | [plano](planos/concluidos/2026-12-10_etapa-3_consequencias.md) |
| 4 | A casa: melhorias compradas com o que sobra (geladeira, horta, fogão) e as vantagens de cada uma | Etapa 3 | Concluída | [plano](planos/concluidos/2026-12-10_etapa-4_a-casa.md) |
| 5 | O mês em semanas: energia por semana, bem-estar, dificuldade (salário, dinheiro e casa iniciais, limite do cartão), equilíbrio da saúde (a recuperação só devolve o que o mês tirou; cesta abaixo de 70% tira saúde) e progresso salvo, em regras puras; aproveita as regras do PR #17, fechado pela [decisão 002](../../docs/decisoes/002_2026-12-10_fazendinha_2_5d.md) | Etapa 4 | Em andamento | [plano](planos/2026-12-10_etapa-5_semanas-bem-estar-e-dificuldade.md) |
| 6 | Eventos e desgaste: eventos leves e urgentes com escolhas, frequência e intensidade pela dificuldade (o aperto maior da apertada); vida útil, conserto e troca de eletrodomésticos e do carro. O evento de cada semana sai da semente do mês mais a semana, e `fecharMes` sorteia os das semanas que faltam (recarregar e fechar cedo não são atalho); pendências da etapa 5: a saúde ainda satura perto do mês 24 (bônus da casa) e a consequência do bem-estar não pode punir a dívida duas vezes | Etapa 5, Conteúdo 4 | A fazer | — |
| 7 | Patrimônio e renda: expansão de cômodos, melhorias novas (máquina de lavar, cortador), carro, renda extra, melhora de emprego e metas | Etapa 6 | A fazer | — |
| 8 | Acessibilidade do jogo todo e equilíbrio final com os robôs em cada dificuldade | Etapa 7, Mundo e interface 3 | A fazer | — |

**Pronta quando:** um mês completo é jogável com um minijogo, as consequências aparecem no mês seguinte, os robôs do mês mostram que gastar sem planejar leva ao negativo e, em cada dificuldade, quem guarda e planeja termina melhor que quem parcela tudo.
