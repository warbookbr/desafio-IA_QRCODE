# Plano: Núcleo, etapa 4: a casa

**Status:** Em andamento
**Frente:** Núcleo · **Etapa:** 4

## Objetivo

A casa em regras puras, sem tela: o jogador compra melhorias com o que sobra (horta, fogão, mesa, colchão e geladeira), à vista com o saldo, à vista com a reserva (retirando antes) ou parcelado no cartão, pelas regras da etapa 3. Cada melhoria dá uma vantagem pequena, mensurável e com teto, que vale do mês seguinte à compra em diante: menos gasto, mais saúde ou mais energia, sem nunca passar dos limites de saúde do contrato. Os robôs da casa mostram que juntar antes e comprar à vista termina melhor, em patrimônio e em saúde, do que comprar cedo demais no cartão.

O id de cada melhoria é o nome da âncora da peça 3D do nos-modelar (`ancora-horta`, `ancora-fogao`, `ancora-mesa`, `ancora-cama`, `ancora-geladeira`): a etapa 5 liga a melhoria à peça pelo id, sem tabela de tradução.

## Critérios de aceite

1. **Catálogo da casa.** Dado o catálogo, quando é conferido, então ele tem cinco melhorias com id igual a uma âncora do nos-modelar (`ancora-horta`, `ancora-fogao`, `ancora-mesa`, `ancora-cama`, `ancora-geladeira`), cada uma com nome, preço inteiro positivo em centavos e origem do preço, e uma vantagem (economia em centavos, saúde ou energia) com origem; a soma das vantagens do catálogo cabe nos tetos da casa (economia de até R$ 65,00, saúde de até +2 e energia de até +20 por mês) e o bônus de saúde da casa fica abaixo do limite de uma partida do contrato (10).
2. **Vantagens no começo do mês.** Dada uma casa com melhorias, quando o mês começa, então a economia entra como um lançamento do tipo `casa` (positivo, um por melhoria, com o nome da vantagem), a saúde sobe pelo bônus da casa sem passar de 100 e o bônus conta no teto de ±20 de saúde do mês, e a energia sobe pelo bônus sem passar de 100; e dado um catálogo cujos bônus passam dos tetos, quando o mês começa, então cada vantagem é cortada no teto; e dada uma melhoria comprada no mês, quando esse mês segue, então ela ainda não dá vantagem (só do mês seguinte em diante).
3. **Comprar à vista.** Dado um mês com saldo maior ou igual ao preço, quando o jogador compra uma melhoria à vista, então o saldo cai pelo preço, com um lançamento do tipo `melhoria`, e a melhoria entra na casa; e quando o saldo não cobre o preço, o id é desconhecido, a melhoria já está na casa ou a forma de pagamento é inválida, então a compra é recusada com mensagem em português e o mês não muda (não se compra melhoria à vista no vermelho).
4. **Comprar parcelado no cartão.** Dado um mês, quando o jogador compra uma melhoria parcelada, então o saldo do mês não muda, o parcelado do cartão sobe pelo preço, a dívida original sobe pelo preço (para o teto da Lei 14.690/2023), a parcela é refeita em 12 parcelas fixas a 9,5% ao mês sobre todo o parcelado, e no mês seguinte o cartão cobra os juros e a parcela pelas regras da etapa 3; e dado um preço, quando o custo do parcelamento é calculado, então ele traz a parcela, o total pago em 12 parcelas e os juros (total menos preço), em centavos inteiros.
5. **Retirada voluntária da reserva.** Dada uma reserva, quando o jogador retira dela, então a reserva cai e o saldo sobe no mesmo valor, sem custo, com um lançamento do tipo `reserva`; e quando o valor é fração de centavo, zero, negativo ou maior que a reserva, então é recusado e o mês não muda.
6. **Guardar com parcelas pendentes e no vermelho.** Dado um mês com parcelado no cartão, quando o jogador guarda na reserva, então é aceito; e dado um jogador que guarda todo o saldo e depois gasta no vermelho, quando o mês fecha, então a reserva cobre o negativo antes do cartão, como na etapa 3, e o patrimônio é o mesmo de quem não guardou.
7. **Balanço e mês seguinte.** Dado um mês com compras, vantagens e retirada, quando o mês fecha, então o balanço traz as melhorias da casa, as compradas no mês (id, nome, forma e preço), as vantagens aplicadas, o retirado da reserva e o valor das melhorias, a conta fecha (saldo inicial mais lançamentos é o saldo final) e o corte do teto de saúde conta o bônus da casa; e quando o mês seguinte começa, então ele herda as melhorias.
8. **O que as etapas 2 e 3 garantiram continua.** Dado um mês fechado ou uma versão antiga do mês, quando chega uma compra ou uma retirada, então é recusada como os resultados; e dado o mesmo início e as mesmas ações, quando o mês é jogado duas vezes, então o balanço é idêntico e congelado; e os testes das etapas 2 e 3 continuam passando.
9. **Robôs da casa.** Dados dois robôs com a mesma regra de comida e a mesma lista de desejos (horta, fogão, mesa, colchão, geladeira), o apressado (compra uma melhoria por mês no cartão, desde o mês 1, sem reserva) e o paciente (guarda 10% da renda e compra à vista com a reserva quando sobra nela pelo menos a reserva mínima de R$ 600,00), jogando 12 meses com as 50 sementes da etapa 2, quando os meses fecham, então o apressado paga juros do cartão em todas as sementes e o paciente nunca usa o cartão; o paciente termina com patrimônio maior em todas as sementes e com saúde média dos 12 meses maior na média das sementes e em pelo menos 45 delas; e com um imprevisto de R$ 600,00 no mês 6, o paciente o cobre com a reserva em todas as sementes e o apressado vai para o rotativo.

## Catálogo proposto

Preços de dezembro de 2026 em centavos. **Todos são estimativas** de preço de varejo de modelos de entrada (lojas grandes de departamento e de construção, sem promoção), não estatística oficial; o autor aprova na revisão do PR. Vantagens por mês, a partir do mês seguinte à compra.

| Id (âncora) | Melhoria | Preço | Vantagem por mês | Origem da vantagem |
|---|---|---|---|---|
| `ancora-horta` | Horta em vasos (vasos, terra, adubo, mudas de cheiro-verde, alface e couve) | `18000` (R$ 180,00) | Economia de `2000` (R$ 20,00) em verduras e temperos | Estimativa: uns 4 maços de cheiro-verde e 2 pés de folhas por mês que a família deixa de comprar. Guia Alimentar para a População Brasileira (Ministério da Saúde, 2014): fazer de alimentos in natura a base da alimentação |
| `ancora-fogao` | Fogão de 4 bocas com forno (no lugar do fogareiro de 2 bocas) | `89900` (R$ 899,00) | Saúde `+1` | Guia Alimentar, cap. 5 e "Dez passos": desenvolver as habilidades culinárias e preferir preparações culinárias a ultraprocessados; com forno e 4 bocas, a família cozinha mais em casa |
| `ancora-mesa` | Mesa com 4 cadeiras | `65000` (R$ 650,00) | Saúde `+1` | Guia Alimentar, cap. 4: comer com regularidade e atenção, em ambiente apropriado e, sempre que possível, em companhia |
| `ancora-cama` | Colchão de casal novo | `85000` (R$ 850,00) | Energia `+20`, sem passar de 100 | Decisão de jogo: dormir melhor dá uma partida a mais quando a saúde não está boa (com saúde boa a energia já é 100) |
| `ancora-geladeira` | Geladeira frost-free nova, selo Procel A (no lugar de uma geladeira antiga) | `279900` (R$ 2.799,00) | Economia de `4500` (R$ 45,00) | Estimativa: R$ 20,00 de energia (uns 20 kWh a menos por mês que uma geladeira de 15 anos, a R$ 0,95 por kWh, a tarifa da etapa 2) e R$ 25,00 de perecíveis que deixam de estragar (a família brasileira desperdiça uns 128,8 kg de comida por ano, pesquisa Embrapa/FGV de 2018 sobre desperdício de alimentos nos domicílios; a geladeira evita parte disso) |

`ancora-porta` fica fora do catálogo: é a entrada da casa, não uma melhoria. Filtro de água ficou de fora por não ter âncora.

**Tetos da casa** (`TETOS_DA_CASA`), conferidos por regra, não só pelo catálogo: economia de até `6500` (R$ 65,00) por mês, saúde de até `+2` por mês e energia de até `+20` por mês. A soma do catálogo chega aos tetos, e qualquer melhoria nova precisa caber neles. O bônus de saúde entra no começo do mês e conta no teto de ±20 do mês (o que os minijogos podem somar no mês diminui na mesma medida) e fica abaixo do limite de uma partida (10). Com +2 por mês, a casa sozinha leva 15 meses para tirar a saúde de "ruim" (39) para "boa" (70): é um empurrão, não um atalho. A economia toda é menos de 5% da sobra do mês (R$ 1.405,00).

## Regras decididas

- **Quando vale a vantagem:** do começo do mês seguinte à compra em diante, enquanto a melhoria estiver na casa (melhorias não quebram nem se vendem nesta etapa). Comprar e usar no mesmo mês daria vantagem pela metade de um mês; começar no mês seguinte é mais simples de explicar.
- **Formas de pagamento:** `"a_vista"` sai do saldo e só vale se o saldo cobre o preço; `"parcelado"` vai para o cartão. Para pagar à vista com a reserva, o jogador retira dela antes (`retirarDaReserva`) e depois compra: duas ações, para o jogador ver que está tirando da reserva de emergência.
- **Parcelar é aceito, com juros, pelas regras da etapa 3.** O preço entra no parcelado do cartão (9,5% ao mês) e todo o parcelado é refeito em 12 parcelas fixas (a mesma regra de quando a fatura vira parcelamento); o preço entra na dívida original, para o teto de encargos de 100%. Os juros começam no mês seguinte. `custoDoParcelamento(preco)` mostra a parcela e os juros antes da compra; os robôs mostram o custo total. O "parcelado sem juros" das lojas não existe no jogo nesta etapa: o objetivo é mostrar o custo do crédito. Não há limite do cartão (simplificação).
- **Retirada voluntária da reserva: permitida a qualquer momento do mês, até o valor da reserva, sem custo.** A poupança tem liquidez diária; o jogo já paga o rendimento no começo do mês sobre a reserva do mês anterior, então não há rendimento a perder. Com ela, a reserva é dinheiro da família, e a decisão de usá-la é do jogador (o balanço mostra o retirado).
- **Guardar na reserva com parcelas pendentes: permitido.** As parcelas são fixas e vencem no começo do mês, antes de qualquer escolha; a reserva é o que evita o rotativo (15%) num imprevisto. O balanço mostra lado a lado os juros do parcelado (9,5%) e o rendimento da reserva (0,7%), e é aí que o jogador vê a diferença. Antecipar parcelas fica fora desta etapa.
- **Guardar tudo e comprar no vermelho: continua permitido e sem custo** (dúvida deixada pela etapa 3). O resultado é o mesmo de não guardar: a reserva cobre o negativo no fechamento, antes do cartão, e a situação é `"coberto_pela_reserva"`. Não é atalho (o patrimônio é o mesmo) e punir isso puniria quem guarda. A compra de melhoria à vista, porém, não entra no vermelho: só com saldo que cubra o preço.

## Formato (campos novos)

Início do mês: `melhorias` (lista de ids, opcional; sem ela, a casa está vazia). Id desconhecido ou repetido é recusado.

Mês e balanço:

| Campo | O que é |
|---|---|
| `melhorias` | Ids das melhorias da casa, na ordem em que foram compradas |
| `melhoriasCompradas` | Compras do mês: `{ id, nome, forma, precoCentavos }` |
| `vantagensDaCasa` | `{ economiaCentavos, saude, energia }` aplicados no começo do mês, já com os tetos |
| `retiradoDaReservaCentavos` | Quanto o jogador tirou da reserva no mês |
| `valorDasMelhoriasCentavos` | Soma dos preços das melhorias da casa (sem depreciação) |

Lançamentos novos: `casa` (economia, positivo, no começo do mês, antes do cartão), `melhoria` (compra à vista, negativo) e `reserva` positivo (retirada). O `patrimonioCentavos` continua financeiro (saldo mais reserva menos dívida do cartão); a melhoria parcelada entra na dívida.

## Como fazer

1. `regras/valores_da_casa.js`: catálogo e tetos, com nome e origem.
2. `regras/casa.js`: vantagens da casa (com tetos), validação das melhorias, compra (à vista e parcelada) e custo do parcelamento.
3. `regras/mes.js`: `melhorias` no início, vantagens no começo do mês, `comprarMelhoria` e `retirarDaReserva` na linha do mês, melhorias no mês seguinte.
4. `regras/balanco.js`: campos novos e o corte do teto contando o bônus da casa.
5. `robos/robos_do_mes.js`: o robô pode devolver ações da casa (retirar e comprar), feitas antes das compras; `robos/robos_da_casa.js`: o apressado e o paciente; eval em `testes/robos_da_casa.test.js`.
6. Cada critério com teste que falha primeiro; mutações (vantagem sem teto, vantagem no mês da compra, parcelado sem juros, compra à vista no vermelho) derrubam testes. Atualizar o `README.md` do núcleo e o `ROADMAP.md`.

## Números dos robôs

A preencher com a saída do eval.

## Pronto quando

- [ ] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Catálogo da casa | `src/nucleo/testes/casa.test.js` |
| 2. Vantagens no começo do mês | `src/nucleo/testes/casa.test.js` |
| 3. Comprar à vista | `src/nucleo/testes/casa.test.js` |
| 4. Comprar parcelado no cartão | `src/nucleo/testes/casa.test.js` |
| 5. Retirada voluntária da reserva | `src/nucleo/testes/casa.test.js` |
| 6. Guardar com parcelas pendentes e no vermelho | `src/nucleo/testes/casa.test.js` |
| 7. Balanço e mês seguinte | `src/nucleo/testes/casa.test.js` |
| 8. O que as etapas 2 e 3 garantiram continua | `src/nucleo/testes/casa.test.js`, `src/nucleo/testes/mes.test.js` e `src/nucleo/testes/consequencias.test.js` |
| 9. Robôs da casa | `src/nucleo/testes/robos_da_casa.test.js` |
