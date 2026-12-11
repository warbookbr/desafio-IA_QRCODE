# Plano: Núcleo, etapa 4: a casa

**Status:** Concluído (PR #14)
**Frente:** Núcleo · **Etapa:** 4

## Objetivo

A casa em regras puras, sem tela. O jogador compra melhorias com o que sobra (horta, fogão, mesa, colchão e geladeira), de três formas: à vista com o saldo, à vista com a reserva (retirando antes) ou parcelado no cartão, cada compra num plano próprio de 12 parcelas. Cada melhoria dá uma vantagem pequena, mensurável e com teto, que vale do mês seguinte à compra em diante: menos gasto, mais saúde ou mais energia, sem nunca passar dos limites de saúde do contrato.

Os robôs da casa ensinam uma lição de dinheiro, medida numa grade de cenários:
- quem parcela paga em juros mais de 60% do preço;
- a parcela come a cesta;
- sem reserva, o imprevisto vai para o rotativo;
- no mês 24, quem juntou e comprou à vista tem mais patrimônio somado ao valor da casa.

A saúde não é critério de vitória: com as partidas de recuperação ela satura em 100, e a decisão sobre esse equilíbrio fica para a etapa 5.

O id de cada melhoria é o nome da âncora da peça 3D do nos-modelar (`ancora-horta`, `ancora-fogao`, `ancora-mesa`, `ancora-cama`, `ancora-geladeira`). A etapa 5 liga a melhoria à peça pelo id, sem tabela de tradução.

## Critérios de aceite

1. **Catálogo da casa.** Dado o catálogo, quando é conferido, então ele tem cinco melhorias com id igual a uma âncora do nos-modelar, cada uma com nome, preço inteiro positivo em centavos e origem do preço, e uma vantagem (economia em centavos, saúde ou energia) com origem; a soma das vantagens cabe nos tetos da casa (economia de até R$ 50,00, saúde de até +2 e energia de até +20 por mês) e o bônus de saúde fica abaixo do limite de uma partida do contrato (10).
2. **Vantagens no começo do mês.** Dada uma casa com melhorias, quando o mês começa, então a economia entra como lançamento do tipo `casa` (positivo, um por melhoria), a saúde e a energia sobem pelo bônus sem passar de 100, e só o bônus aplicado de fato aparece em `vantagensDaCasa` e conta no teto de ±20 de saúde do mês (com saúde 100 e três resultados de -10, a saúde final é 80, como sem a casa); e dado um catálogo cujos bônus passam dos tetos, quando o mês começa, então cada vantagem é cortada no teto; e dada uma melhoria comprada no mês (à vista ou parcelada), quando esse mês segue, então ela não dá saúde nem energia (só do mês seguinte em diante).
3. **Comprar à vista.** Dado um mês com saldo maior ou igual ao preço no momento da compra, quando o jogador compra uma melhoria à vista, então o saldo cai pelo preço, com um lançamento do tipo `melhoria`, e a melhoria entra na casa; e quando o saldo não cobre o preço (mesmo com reserva maior, que só paga depois de retirada), o id é desconhecido, a melhoria já está na casa ou a forma de pagamento é inválida, então a compra é recusada com mensagem em português e o mês não muda; e dado um gasto depois da compra, quando o mês fecha no vermelho, então ele vai para a reserva e o cartão como qualquer gasto (a regra vale no momento da ação).
4. **Comprar parcelado no cartão.** Dado um mês, quando o jogador compra uma melhoria parcelada, então o saldo do mês não muda e nasce um plano próprio de 12 parcelas a 9,5% ao mês, separado dos planos que já existem e do parcelamento da fatura, sem mudar a parcela nem o prazo dos outros; e quando os meses seguintes começam, então cada plano cobra os juros sobre o próprio saldo, limitados a 100% do preço (Lei 14.690/2023, por dívida), e a parcela, e a 12ª parcela quita o que resta, de modo que são sempre 12 parcelas e o total pago é o de `custoDoParcelamento`; e dada uma parcela que o saldo não cobre, quando o mês começa, então o que falta vai para o parcelamento da fatura da etapa 3, como dívida nova, e o plano segue no prazo.
5. **Retirada voluntária da reserva.** Dada uma reserva, quando o jogador retira dela, então a reserva cai e o saldo sobe no mesmo valor, sem custo, com um lançamento do tipo `reserva`; duas retiradas no mês se somam; e quando o valor é fração de centavo, zero, negativo ou maior que a reserva, então é recusado e o mês não muda.
6. **Guardar com parcelas pendentes e no vermelho.** Dado um mês com parcelado no cartão, quando o jogador guarda na reserva, então é aceito; e dado um jogador que guarda todo o saldo e depois gasta no vermelho, quando o mês fecha, então a reserva cobre o negativo antes do cartão, como na etapa 3, e o patrimônio é o mesmo de quem não guardou.
7. **Balanço e mês seguinte.** Dado um mês com compras, vantagens, parcelas e retirada, quando o mês fecha, então o balanço traz as melhorias, as compradas no mês, as vantagens aplicadas, os planos de parcelamento, os juros e as parcelas da casa, o retirado da reserva e o valor das melhorias; a conta fecha (saldo inicial mais lançamentos é o saldo final) e o patrimônio desconta o parcelado da casa; e quando o mês seguinte começa, então ele herda as melhorias e os planos.
8. **O que as etapas 2 e 3 garantiram continua.** Dado um mês fechado ou uma versão antiga do mês (também depois de uma retirada), quando chega uma compra ou uma retirada, então é recusada como os resultados; e dado o mesmo início e as mesmas ações, quando o mês é jogado duas vezes, então o balanço é idêntico e congelado; e os testes das etapas 2 e 3 continuam passando.
9. **Robôs da casa.** Dados os robôs da grade, todos com a mesma regra de comida (a cesta até onde o dinheiro do mês cobre, sem lanches nem passeio) e a mesma lista de desejos (horta, fogão, mesa, colchão, geladeira), e dados os cenários de 24 meses com as 50 sementes da etapa 2, sem imprevisto e com um imprevisto de R$ 600,00 nos meses 2, 6 ou 10, quando os meses fecham, então:
   - quem parcela paga em juros mais de 60% do preço parcelado, em todas as sementes e cenários;
   - o paciente nunca usa o cartão e tem ao menos três melhorias no mês 12;
   - no primeiro ano, quem parcela compra menos da cesta que o paciente e que quem não compra, em todas as sementes;
   - no mês 24, o paciente tem mais patrimônio somado ao valor da casa que todos os outros: em todas as sementes sem imprevisto, e com imprevisto na média e em pelo menos 45 sementes contra cada um;
   - no imprevisto, a reserva do paciente cobre tudo, e quem parcelou vai para o rotativo e paga juros no mês seguinte;
   - a geladeira comprada há menos de 12 meses não quebra: no lugar, cai outro imprevisto de mesmo valor, escolhido pela semente.

   Os robôs da grade são:
   - **apressado:** no mês 1, compra no cartão todas as melhorias;
   - **paciente:** guarda 10% da renda e compra à vista, com a reserva, quando sobra nela a reserva mínima de R$ 600,00;
   - **cartão sem a geladeira:** no mês 1, compra no cartão as outras quatro;
   - **uma por mês:** compra no cartão uma melhoria por mês;
   - **à vista sem reserva:** compra à vista com o saldo do mês quando ele cobre;
   - **não guarda e não compra.**

## Catálogo

Preços de dezembro de 2026 em centavos. **Todos são estimativas** de preço de varejo de modelos de entrada (lojas grandes de departamento e de construção, sem promoção), não estatística oficial. O autor aprova na revisão do PR. As vantagens valem por mês, a partir do mês seguinte à compra.

| Id (âncora) | Melhoria | Preço | Vantagem por mês | Origem da vantagem |
|---|---|---|---|---|
| `ancora-horta` | Horta em vasos (vasos, terra, adubo, mudas de cheiro-verde, alface e couve) | `18000` (R$ 180,00) | Economia de `2000` (R$ 20,00) em verduras e temperos | Estimativa: uns 4 maços de cheiro-verde e 2 pés de folhas por mês que a família deixa de comprar. Guia Alimentar para a População Brasileira (Ministério da Saúde, 2014): fazer de alimentos in natura a base da alimentação |
| `ancora-fogao` | Fogão de 4 bocas com forno (no lugar do fogareiro de 2 bocas) | `89900` (R$ 899,00) | Saúde `+1` | Guia Alimentar, cap. 5 e "Dez passos": desenvolver as habilidades culinárias e preferir preparações culinárias a ultraprocessados |
| `ancora-mesa` | Mesa com 4 cadeiras | `65000` (R$ 650,00) | Saúde `+1` | Guia Alimentar, cap. 4: comer com regularidade e atenção, em ambiente apropriado e, sempre que possível, em companhia |
| `ancora-cama` | Colchão de casal novo | `85000` (R$ 850,00) | Energia `+20`, sem passar de 100 | Decisão de jogo: dormir melhor dá uma partida a mais quando a saúde não está boa |
| `ancora-geladeira` | Geladeira frost-free duplex de 320 a 380 litros, classe A na etiqueta do Inmetro | `249900` (R$ 2.499,00; anúncios de 2026 entre R$ 2.250 e R$ 2.500) | Economia de `3000` (R$ 30,00) | Veja a derivação abaixo da tabela |

**Derivação da economia da geladeira:**
- **R$ 20,00 de energia:** estimativa conservadora de uns 20 kWh a menos por mês que uma geladeira de 10 a 15 anos, a R$ 0,95 por kWh (tarifa da etapa 2). Comparações publicadas em 2026 dão de 35 a 37 kWh.
- **R$ 10,00 de comida (estimativa):**
  - a família brasileira desperdiça 128,8 kg de comida por ano (pesquisa Embrapa/FGV de 2018 sobre desperdício nos domicílios), ou 10,7 kg por mês;
  - os itens que dependem da geladeira, pelo ranking da mesma pesquisa, somam 43%: carne bovina (20%), frango (15%), hortaliças (4%) e frutas (4%). São 4,6 kg por mês;
  - pelos preços do conteúdo do jogo (média simples dos cortes e hortifrútis de `src/conteudo/dados/precos.json`, ponderada pelo ranking), sai a uns R$ 28,92 o kg: R$ 133 por mês de perecíveis no lixo;
  - a pesquisa liga o desperdício a sobras de preparo, não a geladeira ruim. Por isso a conta não fecha só com ela: o jogo supõe que a geladeira nova evita uns 10% disso (R$ 13) e arredonda para baixo, para R$ 10,00.

`ancora-porta` fica fora do catálogo: é a entrada da casa, não uma melhoria. O filtro de água ficou de fora por não ter âncora.

**Tetos da casa** (`TETOS_DA_CASA`), conferidos por regra e não só pelo catálogo, por mês:
- economia de até `5000` (R$ 50,00), menos de 4% da sobra do mês (R$ 1.405,00);
- saúde de até `+2`, abaixo do limite de uma partida (10);
- energia de até `+20`.

A soma do catálogo chega aos tetos, e qualquer melhoria nova precisa caber neles. O bônus de saúde entra no começo do mês, e só o que foi aplicado de fato conta no teto de ±20 do mês: com saúde 100, nada. Com +2 por mês, a casa sozinha leva 15 meses para tirar a saúde de "ruim" (39) para "boa" (70): é um empurrão, não um atalho.

## Regras decididas

- **Quando vale a vantagem:** do começo do mês seguinte à compra em diante, à vista ou parcelada, enquanto a melhoria estiver na casa. Nesta etapa, melhorias não quebram nem se vendem.
- **Formas de pagamento:**
  - `"a_vista"` sai do saldo e só vale se o saldo cobre o preço **no momento da compra**. A reserva não conta: o jogador retira dela antes (`retirarDaReserva`) e depois compra. São duas ações, para o jogador ver que está tirando da reserva de emergência.
  - "Não se compra no vermelho" vale só no momento da ação. O que o jogador gastar depois pode levar o mês ao vermelho, como qualquer gasto, e então a reserva e o cartão entram no fechamento. Na etapa 5, a tela deve mostrar quanto sobra para a comida antes da compra.
  - `"parcelado"` vai para o cartão.
- **Parcelar é aceito, com juros, num plano por compra.** Corrige os achados 4, 5 e 7 da revisão do PR #14:
  - Cada compra parcelada abre um plano próprio (`parcelamentosDaCasa`) de 12 parcelas fixas a 9,5% ao mês (tabela Price, parcela para cima). A compra nova não refaz nem estica os planos antigos, nem o parcelamento da fatura.
  - Os juros de cada plano são cobrados sobre o saldo dele, para cima, e param em 100% do preço daquela compra: o teto da Lei 14.690/2023 vale por dívida. Uma dívida antiga no teto não ganha teto novo com a compra.
  - A 12ª parcela quita o que resta (absorve o arredondamento). São sempre 12 parcelas, e `custoDoParcelamento(preco)` joga o mesmo plano para mostrar a parcela, a última parcela, o total e os juros exatamente como o cartão cobra.
  - Os juros começam no mês seguinte. As parcelas das melhorias saem depois da fatura (rotativo e parcelamento da fatura), na ordem das compras.
  - A parcela que o saldo não cobre faz parte da fatura. Vai para o parcelamento da fatura da etapa 3, como dívida nova (soma na dívida original dele), e o plano segue no prazo. É a mesma regra da etapa 3 para "o que da fatura não coube", e as regras da etapa 3 não mudaram.
  - O "parcelado sem juros" das lojas não existe no jogo nesta etapa: o objetivo é mostrar o custo do crédito. Não há limite do cartão (simplificação).
- **Retirada voluntária da reserva:** permitida a qualquer momento do mês, até o valor da reserva, sem custo. A poupança tem liquidez diária, e o jogo já paga o rendimento no começo do mês sobre a reserva do mês anterior.
- **Guardar na reserva com parcelas pendentes:** permitido. As parcelas são fixas e vencem no começo do mês, e a reserva é o que evita o rotativo (15%) num imprevisto. Antecipar parcelas fica fora desta etapa.
- **Guardar tudo e comprar no vermelho:** continua permitido e sem custo (dúvida deixada pela etapa 3). O resultado é o mesmo de não guardar, e punir isso puniria quem guarda.
- **Imprevisto da geladeira com geladeira nova:** "a geladeira quebrou" não cai em quem comprou a geladeira há menos de 12 meses, a garantia comum de fábrica. No lugar, cai um de três imprevistos de mesmo valor (telhado, remédio, celular de trabalho), escolhido pela semente do mês. Fica nos robôs (`imprevistoDoMes`, em `robos/robos_do_mes.js`), porque o sorteio dos imprevistos é da etapa 5.

## Formato (campos novos)

Início do mês, os dois campos opcionais (sem eles, a casa está vazia e sem planos):
- `melhorias`: lista de ids;
- `parcelamentosDaCasa`: lista de `{ id, precoCentavos, saldoCentavos, parcelaCentavos, parcelasRestantes, encargosCentavos }`.

São recusados: id desconhecido ou repetido, plano de melhoria que não está na casa, dois planos da mesma melhoria, encargos acima do preço e prazo fora de 1 a 12.

Mês e balanço:

| Campo | O que é |
|---|---|
| `melhorias` | Ids das melhorias da casa, na ordem em que foram compradas |
| `melhoriasCompradas` | Compras do mês: `{ id, nome, forma, precoCentavos }` |
| `vantagensDaCasa` | `{ economiaCentavos, saude, energia }` aplicados de fato no começo do mês, já com os tetos e sem passar de 100 |
| `parcelamentosDaCasa` | Os planos que seguem para o mês seguinte |
| `parceladoDaCasaCentavos` | Soma dos saldos dos planos (só no balanço) |
| `jurosDaCasaCentavos`, `parcelasDaCasaPagasCentavos`, `parcelasDaCasaNaoPagasCentavos` | Juros dos planos no mês, parcelas pagas e o que não coube (foi para o parcelamento da fatura) |
| `retiradoDaReservaCentavos` | Quanto o jogador tirou da reserva no mês |
| `valorDasMelhoriasCentavos` | Soma dos preços das melhorias da casa (sem depreciação) |

Lançamentos novos:
- `casa`: economia, positivo, no começo do mês, antes do cartão;
- `cartao` "Parcela n de 12: ...": uma por plano;
- `melhoria`: compra à vista, negativo;
- `reserva` positivo: retirada.

`pagoAoCartaoCentavos` inclui as parcelas das melhorias. O `patrimonioCentavos` continua financeiro: saldo mais reserva menos dívida do cartão (rotativo, parcelamento da fatura e planos da casa).

## Como fazer

1. `regras/valores_da_casa.js`: catálogo e tetos, com nome e origem.
2. `regras/casa.js`: vantagens da casa (com tetos), validação das melhorias e dos planos, compra (à vista e parcelada), plano de parcelamento por compra (`novoPlano`, `cobrarPlano`, `cobrarParcelasDaCasa`) e custo do parcelamento.
3. `regras/mes.js`: `melhorias` e `parcelamentosDaCasa` no início, vantagens e parcelas no começo do mês, `comprarMelhoria` e `retirarDaReserva` na linha do mês, e a herança para o mês seguinte.
4. `regras/balanco.js`: os campos novos e o patrimônio com o parcelado da casa.
5. Robôs:
   - `robos/robos_do_mes.js`: o robô recebe a casa (reserva e melhorias) e pode devolver ações da casa (retirar e comprar), feitas depois de guardar e antes das compras; `jogarMeses` ganha a opção `comRecuperacao` (padrão `true`) e o imprevisto que respeita a garantia;
   - `robos/robos_da_casa.js`: o apressado, o paciente e os quatro de controle;
   - eval em `testes/robos_da_casa.test.js` e métricas da casa em `robos/eval.js`.
6. Cada critério com teste que falha primeiro, e as mutações da revisão derrubam testes. Atualizar o `README.md` do núcleo e o `ROADMAP.md`.

## Custo de parcelar cada melhoria

`custoDoParcelamento`: 12 parcelas a 9,5% ao mês, a última quitando o que resta. É o que o cartão cobra.

| Melhoria | Preço | Parcela (1 a 11) | 12ª parcela | Total pago | Juros |
|---|---|---|---|---|---|
| Horta | R$ 180,00 | R$ 25,78 | R$ 25,76 | R$ 309,34 | R$ 129,34 |
| Fogão | R$ 899,00 | R$ 128,73 | R$ 128,72 | R$ 1.544,75 | R$ 645,75 |
| Mesa | R$ 650,00 | R$ 93,08 | R$ 92,99 | R$ 1.116,87 | R$ 466,87 |
| Colchão | R$ 850,00 | R$ 121,71 | R$ 121,78 | R$ 1.460,59 | R$ 610,59 |
| Geladeira | R$ 2.499,00 | R$ 357,83 | R$ 357,85 | R$ 4.293,98 | R$ 1.794,98 |

A casa toda (R$ 5.078,00, cinco planos) custa R$ 8.725,35 em 12 meses, com R$ 3.647,35 de juros, 71,8% do preço.

## Números dos robôs

50 sementes, 24 meses, partindo de saldo zero (médias, pelo `jogarMeses`, com as partidas de recuperação).

| Robô | Melhorias no mês 12 | Meses de uso em 24 | Juros em 24 meses (sobre o preço) | Cesta no 1º ano (pior mês) | Patrimônio + casa no mês 12 | Patrimônio + casa no mês 24 | Saúde no mês 12 (com recuperação / sem) |
|---|---|---|---|---|---|---|---|
| Apressado | 5 | 120 | R$ 3.647,53 (0,718) | 57,0% (47%) | R$ 4.414,00 | R$ 6.018,92 | 100 / 87,1 |
| Paciente | 4 | 78 | zero | 81,5% (71%) | R$ 3.667,41 | **R$ 7.415,57** | 100 / 92,5 |
| Cartão sem a geladeira | 4 | 96 | R$ 1.852,55 (0,718) | 78,9% (67%) | R$ 2.241,80 | R$ 3.245,45 | 100 / 99,9 |
| Uma por mês | 5 | 110 | R$ 3.647,53 (0,718) | 69,0% (47%) | R$ 2.832,11 | R$ 5.737,82 | 100 / 92,7 |
| À vista sem reserva | 4 | 92 | zero | 84,9% (24%) | R$ 2.991,72 | R$ 4.220,40 | 100 / 100 |
| Não guarda e não compra | 0 | 0 | zero | 98,9% (93%) | R$ 423,12 | R$ 823,98 | 100 / 95,3 |

Com o imprevisto de R$ 600,00:
- **No mês 6:** o paciente cobre com a reserva em todas as sementes, compra 3 melhorias até o mês 12 e tem R$ 6.794,12 no mês 24. Os três robôs que parcelam vão para o rotativo em todas as sementes, e os juros do apressado sobem para R$ 3.737,53. A cesta do primeiro ano do apressado cai para 52,9%, com pior mês médio de 3%: o mês seguinte ao imprevisto paga a fatura antes da comida.
- **Nos meses 2 e 10:** o padrão é o mesmo (paciente com R$ 6.791,85 e R$ 6.802,75 no mês 24).
- **Contra o apressado no mês 24:** com imprevisto, o paciente fica à frente em 47 das 50 sementes, nos três meses de imprevisto. Contra os outros robôs, fica à frente em todas.

**O que vale em toda a grade (é o critério 9):**
- os juros de quem parcela ficam em 0,718 do preço parcelado em todas as sementes;
- a parcela come a cesta: os três que parcelam compram menos da cesta no primeiro ano que o paciente e que quem não compra, em todas as sementes e cenários;
- o paciente nunca usa o cartão, e a reserva dele cobre o imprevisto;
- no mês 24, o paciente tem o maior patrimônio somado ao valor da casa.

**O que não vale, ou depende do cenário:**
- **No mês 12, o apressado está à frente** com a casa somada (R$ 4.414,00 contra R$ 3.667,41). Ele tem a casa toda há 11 meses: 120 meses de uso de melhorias em 24 meses, contra 78 do paciente. Esse é o benefício real do crédito, e o preço da paciência. O paciente só passa entre os meses 12 e 24.
- **Com imprevisto, o paciente não vence o apressado em todas as sementes** no mês 24: vence em 47 de 50. Por isso o critério pede a média e pelo menos 45.
- **Quem não compra come melhor que o paciente** (98,9% da cesta contra 81,5%), e o "à vista sem reserva" também (84,9%). Guardar 10% da renda custa comida, porque a cesta sorteada sempre custa mais do que sobra para ela. Por isso a comparação da cesta é de quem parcela contra quem não parcela, não do paciente contra todos.
- **O patrimônio financeiro sozinho** (sem a casa) não compara bem robôs que compram coisas diferentes. O critério usa patrimônio mais o valor da casa, sem depreciação, uma simplificação que favorece quem compra mais.
- **A saúde não decide** (achados 1 e 2 da revisão do PR #14):
  - com as partidas de recuperação, todos chegam a 100 entre os meses 5 e 7 e ficam lá;
  - sem as partidas, a ordem depende do tamanho da parcela, não de ter usado o cartão: no mês 12, o paciente (92,5) passa o apressado (87,1), empata com o uma por mês (92,7) e perde para o cartão sem a geladeira (99,9), o à vista sem reserva (100) e quem não compra (95,3);
  - a tabela acima registra a saúde só para acompanhar, e o eval do núcleo (`robos/eval.js`) também, sem limite.

## Equilíbrio da saúde: decisão para a etapa 5

Com as partidas de recuperação dos robôs da etapa 3 (até 5 por mês, +1 cada, sem custo em dinheiro), todo robô que não compra lanche chega a 100 em poucos meses, mesmo comendo 55% da cesta. Isso contraria o `docs/JOGO.md` ("o minijogo não pode compensar uma alimentação ou um gasto ruins sem esforço"). Também anula a casa: o paciente compra fogão, mesa e colchão quando a saúde já é 100.

**Decisão:** o equilíbrio fica para a etapa 5, com a interface e os minijogos de verdade. Esta etapa não muda a regra de saúde da etapa 3, e o teste que fixava "os dois chegam ao teto de 100" saiu. As alternativas que a revisão levantou, a escolher na etapa 5 (não são um pacote):
- a cesta abaixo de uns 70% tira saúde, para a parcela que come a comida ter consequência;
- a recuperação só devolve o que o mês tirou, sem passar da saúde do começo do mês, ou a saúde tem um custo de manutenção mensal;
- a partida do robô nem sempre ganha (taxa de acerto por semente);
- a energia ganha outro uso (o tabuleiro de finanças), para existir escolha;
- as vantagens da casa deixam de saturar: fogão e mesa aumentam o ganho de saúde da cesta ou baixam o preço dela, e o colchão baixa o custo de energia da partida.

## Pronto quando

- [x] Cada critério de aceite tem teste.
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
| 9. Robôs da casa | `src/nucleo/testes/robos_da_casa.test.js`; métricas no eval do núcleo (`src/nucleo/robos/eval.js`), barradas por mutação em `tests/unidade/evals.test.js` |
