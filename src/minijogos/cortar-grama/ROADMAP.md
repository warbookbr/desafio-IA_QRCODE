# Minijogo: Cortar a grama

Cortar a grama do pátio de casa, e a dos vizinhos depois de comprar um cortador. Na própria casa, custa energia e saúde e dá bem-estar (casa arrumada); nos vizinhos, dá dinheiro e custa também bem-estar.

| Etapa | Entrega | Depende de | Status | Plano |
|---|---|---|---|---|
| 1 | Regras: terreno com grama sorteada por semente, tempo, cobertura e cansaço; com e sem cortador; robôs jogadores | Núcleo 5 | A fazer | — |
| 2 | Cena e controles (teclado, toque e arrastar) | Etapa 1, Mundo e interface 1 | A fazer | — |
| 3a | Grama de casa ligada ao núcleo: custo em energia e saúde, ganho em bem-estar; substitui a tarefa provisória "Cortar a grama" do mundo. Funciona com o contrato da etapa 5 do núcleo (sem `areaDeGrama`, usa a área do terreno nível 1); o tipo `lazer` e o `custoDeEntrada` entram no registro quando a etapa 6 do núcleo chegar | Etapa 2, Núcleo 5 | A fazer | — |
| 3b | Vizinhos com cortador: renda extra (tipo `renda`), liberada pelo cortador; o evento da grama de um vizinho é o convite e o minijogo é a execução; paga pouco, custa bem-estar e saúde, até 2 ou 3 vizinhos, cada um uma vez por mês | Etapa 3a, Núcleo 7 | A fazer | — |

**Pronta quando:** o trabalho nos vizinhos dá dinheiro, mas quem só trabalha perde bem-estar: os robôs mostram que renda extra tem custo.

Divisão da etapa 3: [decisão 003](../../../docs/decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md).
