# Plano: Núcleo, etapa 3: consequências

**Status:** Concluído (PR #11)
**Frente:** Núcleo · **Etapa:** 3

## Objetivo

O que acontece no fim de um mês pesa no mês seguinte, em regras puras e sem tela: o saldo negativo vira dívida do cartão no rotativo, com juros, e o que da fatura não couber no mês seguinte vira parcelamento, com o teto de juros da lei; a faixa de saúde define a energia do mês seguinte, e a energia limita as partidas; e o jogador pode separar dinheiro numa reserva de emergência, que rende e cobre imprevistos e saldo negativo antes do cartão. Os robôs do mês mostram as três coisas: o gastador acumula dívida com juros, o poupador forma reserva e, num imprevisto, a reserva evita o cartão.

## Critérios de aceite

1. **Valores das consequências.** Dados os valores da etapa, quando são conferidos, então a taxa do rotativo é de 15% ao mês, a do parcelamento da fatura é de 9,5% ao mês em 12 parcelas fixas, o teto de juros e encargos é de 100% da dívida original, o rendimento da reserva é de 0,7% ao mês, a energia por faixa é 60 (ruim), 80 (regular) e 100 (boa), uma partida custa 20 de energia, e cada valor tem nome e origem.
2. **Saldo negativo vira dívida do cartão.** Dado um mês que fecha com saldo negativo e sem reserva, quando o mês fecha, então o balanço mostra que o mês fechou negativo, o valor inteiro vai para o cartão e o mês seguinte começa sem saldo negativo e com essa dívida.
3. **Juros do cartão.** Dada uma dívida do cartão no começo do mês, quando o mês começa, então ela recebe 15% de juros, arredondados para cima ao centavo inteiro, e a fatura (dívida mais juros) é paga com a renda do mês, com um lançamento "Juros do cartão" (o percentual no texto vem dos valores) e outro "Pagamento da dívida do cartão" (o principal), e `faturaCartaoCentavos` é a soma dos dois; e dado um saldo que fica negativo de novo, quando o mês fecha, então a nova dívida já inclui os juros pagos, e os juros do mês seguinte incidem sobre ela (juros sobre juros).
4. **Reserva de emergência.** Dado um mês em andamento, quando o jogador guarda dinheiro na reserva, então o saldo cai e a reserva sobe no mesmo valor, com um lançamento; e quando o valor é fração de centavo, zero, negativo ou maior que o saldo, então é recusado com mensagem em português e o mês não muda.
5. **Rendimento da reserva.** Dada uma reserva no começo do mês, quando o mês começa, então ela rende 0,7%, arredondados para baixo ao centavo inteiro, e o balanço mostra o rendimento.
6. **Reserva antes do cartão.** Dado um mês que fecha negativo com reserva, quando o mês fecha, então a reserva cobre o negativo primeiro e só o que faltar vai para o cartão; com reserva suficiente, então nada vai para o cartão e a situação é `"coberto_pela_reserva"` (não `"negativo"`), com uma mensagem que diz que a reserva foi usada.
7. **Imprevisto.** Dado um mês em andamento, quando acontece um imprevisto (uma despesa com descrição e valor), então o saldo cai pelo valor, com um lançamento do tipo imprevisto, e no fechamento a reserva cobre o que o saldo não cobriu, antes do cartão.
8. **Energia pela saúde.** Dada a saúde do fim do mês, quando o mês seguinte começa, então a energia é a da faixa (ruim 60, regular 80, boa 100), não o que sobrou da energia do mês anterior; e dado um resultado com custo de energia, quando a energia do mês não cobre o custo, então ele é recusado e o mês não muda, de modo que cabem 3, 4 e 5 partidas de 20 nas faixas ruim, regular e boa.
9. **O que a etapa 2 garantiu continua.** Dado um mês fechado, um resultado repetido, uma versão antiga do mês ou o mesmo início e os mesmos resultados, quando as regras da etapa 2 são conferidas, então o mês fechado recusa resultado, imprevisto e reserva, o teto de saúde por mês vale, tudo o que as regras devolvem é congelado, a mesma semente repete a partida e a conta do balanço fecha: saldo inicial mais a soma dos lançamentos é igual ao saldo final.
10. **Robôs do mês.** Dados os três robôs e as 50 sementes da etapa 2, jogando seis meses, quando os meses fecham, então o gastador tem dívida no cartão e paga juros em todas as sementes, e a dívida dele no mês 6 passa da soma dos déficits sem juros mais os juros simples a 9,5% sobre os déficits acumulados (a diferença são os juros sobre juros); o poupador forma reserva todo mês e nunca usa o cartão; os robôs jogam, depois das compras, as partidas de recuperação (+1 de saúde, custo de 20 de energia) que a energia do mês permite, e o gastador joga menos partidas que o poupador em todas as sementes; e a energia média do gastador no fim fica abaixo da dos outros dois.
11. **Imprevisto nos robôs.** Dado um imprevisto de R$ 600,00 no mês 4, igual para todos, quando o poupador e o equilibrado jogam as 50 sementes, então o poupador o cobre com a reserva e nunca vai para o cartão, e o equilibrado, sem reserva, vai para o cartão e paga juros no mês 5 em todas as sementes; e dado o mesmo imprevisto no mês 1, quando o poupador só tem R$ 300,00 guardados, então a reserva cobre R$ 300,00, os outros R$ 300,00 vão para o cartão e os juros do mês 2 incidem só sobre eles.
12. **Parcelamento e teto da lei.** Dada uma fatura do rotativo maior que o saldo do mês, quando o mês começa, então o saldo paga os juros e o que puder do principal, o resto vira parcelamento a 9,5% ao mês em 12 parcelas fixas (tabela Price, em inteiros) e o saldo fica em zero, sem nunca ficar negativo pelo cartão; dado um parcelamento, quando o mês começa, então a parcela sai do saldo e a parcela que o saldo não cobre fica no parcelado; e dada uma dívida cujos juros e encargos somados chegam a 100% do valor original, quando o mês começa, então ela não paga mais juros, de modo que quem para de gastar quita a dívida, e 240 meses do gastador não lançam `RangeError`.

## Valores propostos

Tudo em centavos inteiros e em taxas inteiras em pontos-base (centésimos de ponto percentual: 1500 é 15%). São valores para o jogo, arredondados de estatística oficial; o orquestrador aprova na revisão do PR.

| Valor | No código | Origem | Por quê, em uma linha |
|---|---|---|---|
| Juros do rotativo do cartão | `1500` pontos-base ao mês (15%) | Banco Central, série SGS 25477, "Taxa média mensal de juros das operações de crédito com recursos livres - Pessoas físicas - Cartão de crédito rotativo": **15,19% a.m. em outubro de 2026**, o dado mais recente publicado, conferido em 10/12/2026 ([dados abertos](https://dadosabertos.bcb.gov.br/dataset/25477-taxa-media-mensal-de-juros-das-operacoes-de-credito-com-recursos-livres---pessoas-fisicas---c), [API](https://api.bcb.gov.br/dados/serie/bcdata.sgs.25477/dados/ultimos/6?formato=json)). De maio a outubro de 2026 ficou entre 15,02% e 15,29%. Em taxa anual, a série SGS 22022 dá 445,99% a.a. em outubro de 2026 | 15% é a taxa média arredondada e é fácil de explicar: R$ 100 viram R$ 115 em um mês |
| Juros do parcelamento da fatura | `950` pontos-base ao mês (9,5%) | Banco Central, série SGS 25478, "Taxa média mensal de juros das operações de crédito com recursos livres - Pessoas físicas - Cartão de crédito parcelado": **9,42% a.m. em outubro de 2026**, o dado mais recente, conferido em 10/12/2026 ([API](https://api.bcb.gov.br/dados/serie/bcdata.sgs.25478/dados/ultimos/6?formato=json)); de maio a outubro de 2026, entre 9,26% e 9,42% | Arredondado para 9,5%, como pede a decisão do orquestrador; mais barato que o rotativo, como na vida real |
| Parcelas do parcelamento | `12` parcelas fixas (tabela Price) | Decisão de jogo | Um ano é um prazo comum nas ofertas de parcelamento de fatura e cabe na sobra para dívidas de até uns R$ 9.800,00 |
| Teto de juros e encargos | `10000` pontos-base (100%) da dívida original | Lei 14.690/2023 (Desenrola), art. 28, regulamentada pela Resolução CMN 5.112/2023: juros e encargos do rotativo e do parcelamento da fatura não passam de 100% do valor original da dívida | É a regra que dá saída: a dívida não cresce para sempre |
| Rendimento da reserva | `70` pontos-base ao mês (0,7%) | Banco Central, série SGS 195, "Depósitos de poupança (a partir de 04/05/2012) - Rentabilidade no período": **0,6698% para o período de 08/12/2026 a 08/01/2027**, conferido em 10/12/2026 ([API](https://api.bcb.gov.br/dados/serie/bcdata.sgs.195/dados/ultimos/3?formato=json)). Com a meta da Selic em 13,75% a.a. (série SGS 432), acima de 8,5%, a poupança paga 0,5% ao mês mais a TR | A poupança é a aplicação que a família do jogo conhece, tem liquidez diária e baixo risco, como pede o Caderno do Banco Central; 0,67% arredondado a uma casa dá 0,7% |
| Energia pela faixa de saúde | ruim `60`, regular `80`, boa `100` | Decisão de jogo (o `docs/JOGO.md` diz "saúde ruim: menos energia, ou seja, menos tempo ou tentativas nos minijogos") | Cada faixa abaixo de "boa" tira uma partida: a consequência se sente sem punir demais um jogo calmo |
| Custo de energia de uma partida | `20` | Decisão de jogo | Um quinto da escala: 5 partidas com energia cheia, 4 com regular e 3 com ruim |
| Energia do primeiro mês | `100` (mantém a etapa 2) | Etapa 2 | O primeiro mês começa descansado; a energia pela saúde vale do mês 2 em diante |

**Arredondamento**, explícito e sempre em inteiros (sem fração de centavo em nenhum passo): os juros do cartão são arredondados **para cima** ao centavo e o rendimento da reserva **para baixo**. É como faz quem empresta e quem guarda: a fração de centavo nunca fica a favor do cliente. A conta usa o resto da divisão inteira, sem ponto flutuante: `juros = (divida * 1500 - resto) / 10000 + (resto > 0 ? 1 : 0)`, com `resto = (divida * 1500) % 10000`, e o mesmo para o rendimento sem o `+1`. Um valor que deixaria de ser exato em centavos é recusado com `RangeError`.

**Reserva de emergência.** O Caderno de Educação Financeira do Banco Central (Cidadania Financeira, 2ª edição revisada, 2026, [PDF](https://www.bcb.gov.br/content/cidadaniafinanceira/documentos_cidadania/Cuidando_do_seu_dinheiro_Gestao_de_Financas_Pessoais/caderno_cidadania_financeira.pdf)) é a referência da ideia: "manter uma reserva financeira (a reserva de emergência) para cobrir eventualidades é um importante cuidado para você não cair no endividamento" (seção "Despesas emergenciais"); "Pague-se primeiro: separe o dinheiro da reserva assim que receber seu salário"; e "aplique sua reserva de emergência em um investimento de alta liquidez e baixo risco" (p. 61). O poupador dos robôs faz exatamente isso: guarda 10% da renda no começo do mês.

**Simplificações**, para a revisão conferir:
- **O rotativo dura um mês** (Resolução CMN 4.549/2017: o rotativo só vale até a fatura seguinte). A dívida do fim do mês recebe os juros de um mês e a fatura é paga no começo do mês seguinte, com o saldo; o que não couber vira **parcelamento**, a 9,5% ao mês, em 12 parcelas fixas. Se já havia parcelado, o parcelado inteiro é refeito em 12 parcelas novas. Se o mês volta a fechar negativo, a dívida nova já contém os juros pagos e paga juros de novo: é assim que os juros sobre juros aparecem.
- **Teto da Lei 14.690/2023**: juros e encargos de uma dívida não passam de 100% do valor original. O jogo soma a dívida original de tudo o que foi para o cartão enquanto a dívida não acaba (cada fechamento negativo é uma compra nova no cartão, com valor original próprio) e soma os juros cobrados; quando a soma dos juros chega à soma das dívidas originais, os juros param. Quando a dívida acaba, as duas somas voltam a zero. (Corrige a versão anterior deste plano, que dizia que 15% nunca chegaria perto do teto: a revisão mostrou que, rolando a fatura inteira todo mês, uma dívida acima de R$ 9.366,67 crescia para sempre, achado 4.)
- Os pagamentos do cartão nunca deixam o saldo negativo: juros do rotativo, principal e parcela saem do que há, nessa ordem (a dívida mais cara primeiro). A parcela que o saldo não cobre fica no parcelado, sem multa de atraso.
- Não há juros de mora, multa nem IOF: o custo do jogo fica um pouco abaixo do real.
- Guardar na reserva só vale até o saldo do mês (não se guarda o que não se tem). Guardar tudo no começo do mês e comprar no vermelho dá o mesmo resultado de não guardar, mais o rendimento; o balanço deixa isso claro com a situação `"coberto_pela_reserva"` e a mensagem (achado 5 da revisão). Se isso deve custar algo, decide-se na etapa 4, quando a reserva puder ser sacada.
- A reserva só entra por decisão do jogador (`guardarNaReserva`) e só sai sozinha, no fechamento, para cobrir o saldo negativo. Tirar da reserva por vontade própria (para uma melhoria da casa, por exemplo) fica para a etapa 4, se ela precisar.
- **O mês 4 do imprevisto dos robôs é escolha do cenário** (achado 3 da revisão): a reserva leva tempo para se formar. Com R$ 300,00 por mês, no mês 1 o poupador só cobre metade de um imprevisto de R$ 600,00 (o resto vai para o cartão, em todas as sementes), no mês 2 cobre por pouco (R$ 600,00 mais o rendimento) e do mês 3 em diante sobra folga. O equilibrado vai para o cartão em qualquer mês, porque o imprevisto chega depois das compras. Os dois cenários (mês 1 e mês 4) estão nos testes.
- O sorteio dos imprevistos (quais, quanto e com que frequência) fica para a interface do mês (etapa 5) ou para uma etapa de conteúdo; aqui a regra só recebe o imprevisto pronto. Os robôs usam um imprevisto fixo de R$ 600,00 (um eletrodoméstico quebrado, exemplo do Caderno).
- Quem diz quanto custa cada partida é quem chama `aplicarResultado` (a interface da etapa 5): minijogos de recuperação custam 20; as compras do mês não custam energia. O contrato dos minijogos não muda.

## Regras do mês, com as consequências

O saldo que passa de um mês para o outro nunca é negativo: `iniciarMes` recusa saldo inicial negativo (achado 7 da revisão), porque um negativo sem juros fugiria da regra do cartão. Uma partida que começa devendo começa com `dividaCartaoCentavos`; o cenário "apertado" dos robôs começa com R$ 1.000,00 de dívida do cartão e saldo zero.

Ordem no começo do mês (`iniciarMes`), para o início `{ mes, semente, saldoCentavos, saude, energia, reservaCentavos, dividaCartaoCentavos, parceladoCentavos, parcelaCentavos, dividaOriginalCentavos, encargosCartaoCentavos }` (o cartão incoerente, como encargos acima da dívida original, é recusado):
1. Rendimento da reserva (para baixo).
2. Renda e contas fixas, como na etapa 2.
3. Juros do rotativo (15%) e do parcelado (9,5%), para cima e limitados pelo que resta do teto (`cobrarCartao`, em `regras/consequencias.js`).
4. Pagamentos, com o que há de saldo: lançamentos "Juros do cartão (rotativo, 15% ao mês)" e "Pagamento da dívida do cartão" (o principal), com o percentual montado a partir dos valores, e "Parcela do cartão (parcelamento, 9,5% ao mês)". `faturaCartaoCentavos` é principal mais juros do rotativo, pagos ou não.
5. O que da fatura não coube vai para o parcelado, refeito em 12 parcelas fixas.

Durante o mês: resultados de minijogo (com custo de energia opcional), `guardarNaReserva(mes, valorCentavos)` e `aplicarImprevisto(mes, { descricao, valorCentavos })`. Todos seguem a linha do mês da etapa 2 (uma ação por versão, mês fechado recusa).

No fechamento (`fecharMes`), se o saldo do mês é negativo: a reserva cobre o que puder e o resto vai para o cartão. `inicioDoProximoMes` passa o saldo que sobrou (nunca negativo), a reserva, a dívida do cartão e a energia da faixa de saúde.

## Formato do balanço (campos novos)

| Campo | O que é |
|---|---|
| `saldoFinalCentavos`, `situacao` | O saldo do mês antes do fechamento, como na etapa 2. A situação é `"positivo"`, `"zerado"`, `"coberto_pela_reserva"` (fechou no vermelho e a reserva cobriu tudo, nada foi para o cartão) ou `"negativo"` (algo foi para o cartão) |
| `mensagemSituacao` | Uma frase para o jogador com o valor do mês em reais, o que a reserva cobriu e o que foi para o cartão |
| `jurosCartaoCentavos` | Juros do rotativo cobrados no começo do mês |
| `faturaCartaoCentavos` | Fatura do rotativo no começo do mês (dívida anterior mais juros) |
| `jurosParceladoCentavos`, `parcelaPagaCentavos` | Juros do parcelado no mês e a parcela paga |
| `pagoAoCartaoCentavos` | Tudo o que saiu do saldo para o cartão no mês (juros, principal e parcela) |
| `parceladoNoMesCentavos` | O que da fatura não coube e foi para o parcelamento |
| `parceladoCentavos`, `parcelaCentavos` | Saldo do parcelamento e a parcela fixa, que passam para o mês seguinte |
| `dividaOriginalCentavos`, `encargosCartaoCentavos` | Soma das dívidas originais e dos juros cobrados enquanto a dívida não acaba (o teto da lei) |
| `reservaInicialCentavos` | Reserva no começo do mês, antes do rendimento |
| `rendimentoReservaCentavos` | Rendimento da reserva no começo do mês |
| `guardadoNaReservaCentavos` | Quanto o jogador guardou no mês |
| `imprevistosCentavos` | Soma dos imprevistos do mês (negativo ou zero) |
| `reservaCobriuCentavos` | Quanto a reserva cobriu do saldo negativo no fechamento |
| `foiParaOCartaoCentavos` | Quanto foi para o cartão no fechamento (a dívida do mês seguinte, antes dos juros) |
| `reservaFinalCentavos` | Reserva depois do fechamento |
| `saldoSeguinteCentavos` | Saldo que passa para o mês seguinte (nunca negativo) |
| `patrimonioCentavos` | Saldo seguinte mais reserva menos a dívida do cartão (rotativo e parcelado) |
| `energia`, `energiaDoProximoMes` | Energia que sobrou no fim do mês e a do mês seguinte, pela faixa de saúde |

A conta do balanço passa a ser: saldo inicial mais a soma dos lançamentos do mês (renda, contas, juros e fatura, minijogos, reserva e imprevistos) é igual ao saldo final.

## Como fazer

1. `regras/valores_das_consequencias.js`: taxas, energia por faixa e custo da partida, com nome e origem.
2. `regras/consequencias.js`: juros do cartão e rendimento da reserva em inteiros, energia pela saúde, partidas que cabem e o fechamento (reserva antes do cartão).
3. `regras/mes.js`: início do mês com juros, rendimento e fatura; `guardarNaReserva`, `aplicarImprevisto` e o custo de energia em `aplicarResultado`; o fechamento e o mês seguinte com as consequências.
4. `regras/balanco.js`: campos novos.
5. `robos/robos_do_mes.js`: o poupador guarda a reserva com `guardarNaReserva`; `jogarMeses` aceita imprevistos por mês.
6. Cada critério com teste que falha primeiro; mutações (tirar o juro, inverter reserva e cartão, energia que não depende da saúde) derrubam testes. Atualizar o `README.md` do núcleo e o `ROADMAP.md`.

## Números dos robôs

50 sementes, seis meses, partindo de saldo zero (médias em reais, pelo `jogarMeses`, depois das correções da revisão: parcelamento, teto e partidas de recuperação):

| Robô | Juros do cartão por mês (rotativo e parcelado), do mês 1 ao 6 | Dívida no fim (rotativo e parcelado) | Soma dos déficits sem juros | Reserva no fim | Patrimônio no fim | Saúde no fim | Energia do mês 7 | Partidas de recuperação em 6 meses |
|---|---|---|---|---|---|---|---|---|
| Gastador | 0,00; 64,66; 136,37; 220,12; 302,71; 371,18 (total 1.095,04) | 3.612,99 (mínimo 2.217,25; 1.825,48 no parcelado) | 2.517,95 | 0,00 | -3.612,99 | 49,2 | 79,2 | 25,0 |
| Equilibrado | zero | zero | — | 0,00 | 75,70 | 100 | 100 | 29 |
| Poupador | zero | zero | — | 1.831,77 | 1.831,77 | 99,4 | 100 | 29 |

Começando com R$ 1.000,00 de dívida no cartão: o gastador termina devendo R$ 5.608,79 (R$ 2.090,85 de juros em seis meses); o equilibrado e o poupador pagam R$ 150,00 de juros no mês 1 e quitam.

Imprevisto de R$ 600,00: no mês 4, a reserva do poupador cobre em todas as 50 sementes (reserva final média de R$ 1.223,34) e o equilibrado vai para o cartão em todas, pagando em média R$ 81,75 de juros no mês 5; no mês 1, o poupador cobre R$ 300,00 com a reserva e leva R$ 300,00 ao cartão em todas (R$ 45,00 de juros no mês 2), e o equilibrado paga em média R$ 84,50 de juros no mês 2.

Partida longa do gastador (sementes 1 a 3, 240 meses): a dívida chega a uns R$ 10 mil no mês 12, R$ 41 mil no 24, R$ 127 mil no 60, R$ 260 mil no 120 e R$ 525 mil no 240, crescendo em linha (os encargos nunca passam da dívida original), sem `RangeError`.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Valores das consequências | `src/nucleo/testes/consequencias.test.js` |
| 2. Saldo negativo vira dívida do cartão | `src/nucleo/testes/consequencias.test.js` |
| 3. Juros do cartão | `src/nucleo/testes/consequencias.test.js` |
| 4. Reserva de emergência | `src/nucleo/testes/consequencias.test.js` |
| 5. Rendimento da reserva | `src/nucleo/testes/consequencias.test.js` |
| 6. Reserva antes do cartão | `src/nucleo/testes/consequencias.test.js` |
| 7. Imprevisto | `src/nucleo/testes/consequencias.test.js` |
| 8. Energia pela saúde | `src/nucleo/testes/consequencias.test.js` e `src/nucleo/testes/mes.test.js` |
| 9. O que a etapa 2 garantiu continua | `src/nucleo/testes/mes.test.js`, `src/nucleo/testes/balanco.test.js` e `src/nucleo/testes/consequencias.test.js` |
| 10. Robôs do mês | `src/nucleo/testes/robos_do_mes.test.js` |
| 11. Imprevisto nos robôs | `src/nucleo/testes/robos_do_mes.test.js` |
| 12. Parcelamento e teto da lei | `src/nucleo/testes/consequencias.test.js` e `src/nucleo/testes/robos_do_mes.test.js` |
