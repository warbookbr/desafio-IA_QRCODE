# Plano: Compras em cartões, etapa 1: regras

**Status:** Concluído (PR #13)
**Frente:** Compras em cartões · **Etapa:** 1

## Objetivo

As regras da compra em cartões, em JavaScript puro e sem tela: a partida recebe o estado do mês (contrato), sorteia com a semente uma lista de necessidades, mostra três cartões por item, soma o gasto em centavos (com as promoções), mede a saúde da compra pelo grupo NOVA, dá de 0 a 3 estrelas e devolve um resultado válido pelo contrato. Robôs jogadores com estratégias fixas mostram, em teste, que pegar toda promoção dá no máximo uma estrela, que comparar preço (com a promoção boa na conta) e escolher o menos processado dá três e que fugir de toda promoção também custa. A interface é da etapa 2 e a ligação ao núcleo, da etapa 3.

## Critérios de aceite

1. **Mesma semente, mesma lista.** Dado um estado do mês com uma semente, quando a lista é montada duas vezes, então os itens, os cartões, a ordem e as promoções são idênticos; e dadas sementes diferentes, quando as listas são montadas, então elas variam (em 50 sementes aparecem listas diferentes e todos os tamanhos de 6 a 8; em 200, toda necessidade aparece e abre a lista ao menos uma vez, e o destaque cai em cada uma das três posições em mais de 25% dos itens).
2. **Opções coerentes com o conteúdo.** Dado o catálogo de necessidades do minijogo, quando ele é conferido contra `src/conteudo/dados/`, então cada cartão aponta para um produto que existe, com o nome, o grupo NOVA e o preço de referência do conteúdo, cada necessidade tem 3 cartões de produtos diferentes, as de comida têm ao menos um cartão in natura ou ingrediente culinário e um destaque mais processado, as de limpeza só têm produtos de limpeza e só o que não estraga (arroz ou massa e limpeza) é estocável; e dada uma lista sorteada, quando é montada, então ela tem de 6 a 8 itens sem repetir necessidade, cada um com exatamente um cartão em destaque, e cada cartão traz o preço por unidade levada e o custo da quantidade da lista com a promoção.
3. **Promoções boas e armadilhas, em centavos.** Dada qualquer lista sorteada, quando é montada, então tem exatamente 2 armadilhas ("leve 3 pague 2" nos dois destaques de comida de maior custo) e 1 ou 2 promoções boas num cartão menos processado de outro item (desconto de 20% ou 30%, ou "leve 3 pague 2" só em necessidade estocável, metade das vezes), no máximo uma promoção por item; dado um cartão com "leve 3 pague 2", quando é escolhido, então leva 3 vezes a quantidade da lista e paga 2 vezes; e dado um cartão com desconto, quando é escolhido, então o preço unitário cai exatamente a porcentagem anunciada, tudo em centavos inteiros.
4. **Resultado sempre válido pelo contrato.** Dada qualquer partida (qualquer semente e qualquer combinação de escolhas, inclusive pular itens ou não escolher nada), quando o resultado é montado, então ele passa em `validarResultado`, o `minijogo` é `compras-em-cartoes`, `variacaoDinheiroCentavos` é o gasto com sinal negativo (zero sem compra), a soma dos itens fecha com o gasto, `variacaoSaude` fica entre -10 e +10, o resumo cabe em 200 caracteres e conta os itens comprados; e dado um estado do mês inválido, quando a partida é criada, então é recusada com os erros do contrato.
5. **Saúde da compra.** Dadas as escolhas, quando a saúde é calculada, então cada item de comida vale +1 (in natura ou ingrediente culinário), 0 (processado) ou -1 (ultraprocessado ou pulado), a limpeza não conta, e a variação é `sinal(soma) × round(10 × |soma| / itens de comida)`: tudo in natura dá +10, tudo ultraprocessado dá -10 e soma +2 e -2 em 8 itens dão +3 e -3 (arredondamento simétrico).
6. **Estrelas.** Dada uma partida avaliada, quando as estrelas são contadas, então ela ganha uma por lista completa, uma por gasto dentro do orçamento (exige a lista completa; gasto igual ao orçamento conta) e uma por ultraprocessados até 20% do gasto em comida (exige ter comprado comida; exatamente 20% conta), de 0 a 3; e quando não compra nada, então fica com 0 estrelas.
7. **Escolha fora do orçamento não é bloqueada.** Dada uma partida em que as escolhas passam do orçamento, quando o jogador escolhe mais um cartão, então a escolha é aceita, e a avaliação e o resumo do resultado mostram o estouro em centavos; e dada uma partida dentro do orçamento, quando é avaliada, então o estouro é zero.
8. **Explicação de cada escolha.** Dada uma partida avaliada, quando a interface pede as explicações, então cada item tem uma frase curta (até 160 caracteres), sem tom de sermão, que começa pelo nome do produto e dois-pontos (concorda com qualquer produto), diz o grupo NOVA (o grupo 1 como "in natura ou minimamente processado"; o alho como tempero natural), traz a conta certa da promoção e, só quando há um cartão mais barato do mesmo nível ou menos processado, o nome e o valor dele.
9. **Regras puras.** Dada uma partida, quando o jogador escolhe ou ela é avaliada, então as funções devolvem objetos novos congelados e não mudam o que receberam.
10. **Robôs jogadores.** Dados quatro robôs (o que pega toda promoção, o comparador, o que evita toda promoção e o aleatório) jogando as sementes de 1 a 200, quando as partidas são avaliadas, então o da promoção fica com no máximo 1 estrela e passa do orçamento em todas, o comparador fica com 3 estrelas em todas, pega a promoção boa sempre que ela vence e nunca uma armadilha (e aproveita alguma em ao menos 90% das sementes), o que evita toda promoção nunca passa o comparador e fica abaixo dele na média de estrelas e de saúde, e o aleatório sorteia os três cartões e fica estritamente entre o da promoção e o comparador na média de estrelas e de saúde; e todos os resultados passam no contrato.
11. **Orçamento independente e controles.** Dada uma lista, quando o orçamento sugerido é calculado, então ele é a média, por item, do custo a preço cheio dos cartões menos processados, mais 10%, arredondado para cima ao real, igual com ou sem promoções; e dados os robôs de controle do teste, quando jogam as mesmas sementes, então o destaque numa loja sem promoção perde a estrela dos ultraprocessados em todas e o robô da promoção gasta mais que ele em todas, o que pega só o mais barato perde a estrela dos ultraprocessados em todas e o que pega o menos processado mais caro passa do orçamento em alguma.
12. **Eval que pode falhar.** Dado o `robos/eval.js`, quando `avaliar({ semente: 1 })` roda, então devolve as métricas no formato de `tools/evals.mjs` (passa em `node tools/evals.mjs --conferir`), os valores batem com os calculados direto das partidas no teste, e quando os robôs são trocados de lugar (por exemplo, o comparador no lugar do da promoção), então cada métrica com limite sai dele.

## Desenho

**Entrada e saída.** `criarPartida(estadoDoMes, { orcamentoCentavos, lojaSemPromocao })` valida o estado com `validarEstadoDoMes` e usa a `semente` dele; `escolher(partida, item, cartao)` (com `cartao` `null` para pular) devolve a partida nova; `avaliarPartida` dá gasto, estouro, saúde, estrelas e explicações (é o que a interface da etapa 2 mostra); `resultadoDaPartida` monta o resultado e o passa por `validarResultado`. `lojaSemPromocao` monta a mesma lista sem promoções; serve ao controle do teste. O minijogo importa só `src/nucleo/contrato/`, os JSON de `src/conteudo/dados/` (com `with { type: "json" }`) e o sorteio com semente de `src/compartilhado/regras/aleatorio.js` (pasta pura, a mesma que o contrato cita para a semente).

**Necessidades.** Um catálogo próprio (`regras/necessidades.js`) com 11 necessidades: 10 de comida e uma de limpeza. Cada uma tem 3 cartões `{ produto, quantidade }` com produtos do conteúdo (a quantidade é a da unidade de venda, perto do que a família de três pessoas usa num período de compras) e um cartão em destaque: o mais chamativo, o mais processado na comida (na limpeza, o mais caro). `estocavel` marca o que não estraga (arroz ou massa e limpeza): lá, a sobra do "leve 3 pague 2" vira estoque. A lista sorteia de 6 a 8 necessidades sem repetir e embaralha os cartões de cada item. Por que um catálogo do minijogo e não a cesta inteira: a cesta de referência tem 36 produtos e nenhuma alternativa; o minijogo precisa de substitutos plausíveis lado a lado (fruta, doce de leite ou chocolate na sobremesa), e isso é regra de jogo, não conteúdo.

| Necessidade | Cartões (quantidade) | Destaque | Estocável |
|---|---|---|---|
| Arroz ou massa | arroz branco (2), macarrão (8), macarrão instantâneo (20) | macarrão instantâneo | sim |
| Proteína da semana | coxa de frango (4), ovos (4), salsicha (6) | salsicha | |
| Sobremesa | banana (8), doce de leite (3), chocolate (6) | chocolate | |
| Lanche da escola | maçã (3), pão caseiro de milho (2), biscoito recheado (6) | biscoito recheado | |
| Bebida da mesa | laranja para suco (6), refresco em pó (20), refrigerante (4) | refrigerante | |
| Café da manhã da criança | leite (6), achocolatado (4), iogurte (16) | achocolatado | |
| Para passar no pão | manteiga (2), doce de leite (2), margarina (3) | margarina | |
| Tempero | alho (2), caldo em tablete (4), tempero pronto (4) | tempero pronto | |
| Legumes | cenoura (3), abóbora (3), milho em conserva (4) | milho em conserva | |
| Jantar de dia corrido | ovos (2), sardinha (3), pizza congelada (1) | pizza congelada | |
| Limpeza da casa | água sanitária (2), detergente (4), sabão líquido (1) | sabão líquido | sim |

**Promoções (revisão do PR #13: promoção não é sempre armadilha).** Toda lista tem duas armadilhas e uma ou duas promoções boas, no máximo uma por item:
- Armadilhas: "leve 3 pague 2" nos dois destaques de comida de maior custo (a loja empurra o tíquete maior). Leva o triplo da lista e paga o dobro, num item mais processado: a conta sobe e a saúde cai. Se caíssem em destaques sorteados, em 5.000 sementes uma ficava dentro do orçamento (a promoção caía nos itens baratos).
- Boas: num cartão menos processado sorteado de outro item. Desconto de 20% ou 30%, ou, em necessidade estocável, "leve 3 pague 2" (metade das vezes): o preço por unidade cai um terço e a sobra não estraga.
- Cada cartão traz `precoPorUnidadeLevadaCentavos` (custo ÷ quantidade levada) e `custoPelaListaCentavos` (o que sai a quantidade da lista com a promoção), para a interface comparar por unidade e não só pelo total.
- Porcentagens múltiplas de 10 sobre preços múltiplos de R$ 0,10 dão centavos exatos. No resultado, o "leve 3 pague 2" vira duas linhas: as unidades pagas e as levadas de graça (preço 0), para a soma fechar.

**Orçamento (revisão do PR #13: não pode sair da lista do comparador).** Se o núcleo não mandar um, o orçamento é, por item, a média do custo a preço cheio dos cartões menos processados (quem escolhe comida de verdade sem comparar preço gasta isso em média), somada, mais 10% de folga, arredondada para cima ao real. Não depende de nenhum robô nem das promoções. Medimos 5% e 10%: com 5%, o comparador chegava a 100% do orçamento em 20.000 sementes, porque o "leve 3 pague 2" bom põe mais dinheiro no estoque; com 10%, o mais perto fica em 95%. Com ela, quem pega o menos processado mais caro passa do orçamento em 7,6% das sementes e o robô da promoção em todas (o mais perto fica 16% acima): o orçamento separa quem compara de quem não compara. A etapa 3 decide se o núcleo manda o orçamento pela sobra do mês.

**Saúde.** Por item de comida: +1 in natura ou ingrediente culinário, 0 processado, -1 ultraprocessado; item de comida pulado vale -1 (faltou comida em casa: pular não pode ser um jeito de ganhar saúde). A limpeza não conta. A variação é `sinal(soma) × round(10 × |soma| / itens de comida)`, simétrica para ganho e perda, sempre dentro de ±10 (o limite do contrato), sem depender do tamanho da lista.

**Estrelas.** Lista completa, gasto dentro do orçamento e ultraprocessados até 20% do gasto em comida. A do orçamento exige a lista completa (comprar menos não é caber no orçamento: quem não compra nada fica com 0 estrelas) e a dos ultraprocessados exige ter comprado comida. Os dois limites são inclusivos e a conta dos 20% é inteira. 20% é o dobro do teto da cesta de referência (10%): cabe um ultraprocessado escolhido de propósito, mas não a compra pela promoção.

**Explicações.** Frases montadas pelas regras com os números da partida, curtas e sem tom de sermão: "Nome: grupo." (dois-pontos, para concordar com "Ovos de galinha" e com "Alho"), com o grupo 1 do conteúdo como "in natura ou minimamente processado" (o conteúdo não separa os dois, como o grupo 1 do Guia Alimentar) e o papel do cartão natural quando o catálogo diz (alho: "tempero natural"). Depois, a conta da promoção ("Leve 3 pague 2: R$ 78,00 pelo triplo da lista; só a lista saía R$ 39,00"; no estocável, o preço por unidade e "vira estoque"; no desconto, o valor antes e depois) ou, só quando há um cartão mais barato do mesmo nível ou menos processado, o nome e o valor dele. Os textos educativos com fonte são das etapas 3 e 4 do conteúdo.

## Robôs

| Robô | Regra de decisão |
|---|---|
| Promoção | Pega o cartão com promoção; sem promoção, o cartão em destaque |
| Comparador | Pega o cartão menos processado e, entre esses, o de menor custo pela quantidade da lista com a promoção (custo × quantidade ÷ quantidade levada, em conta exata): pega a promoção boa quando ela vence |
| Evita promoção | Como o comparador, mas nunca pega cartão com promoção |
| Aleatório | Sorteia um dos três cartões com uma semente própria (derivada da semente da partida) |

Robôs só do teste, para separar os efeitos: o **controle** pega o destaque numa loja sem promoção (mostra que o estouro do orçamento vem da promoção, e não só do processamento); o **barato** pega o cartão de menor custo pela lista e o **caro** pega o menos processado mais caro (mostram que as duas comparações, preço e processamento, importam).

O eval (`robos/eval.js`, convenção de `tools/evals.mjs`: `avaliar({ semente })` devolve `{ metricas }`) joga os quatro robôs em 200 sementes a partir da semente da rodada. Métricas com mínimo: `promocao_ate_1_estrela_fracao` (1), `comparador_3_estrelas_fracao` (1), `comparador_pega_promocao_fracao` (0,9), `evita_promocao_abaixo_do_comparador` (1) e `aleatorio_no_meio` (1). Acompanhadas sem limite: `promocao_acima_do_orcamento_fracao` e a média de estrelas e de saúde de cada robô. O teste tem os próprios limites fixos, confere os valores do eval contra as partidas e troca os robôs de lugar para ver cada limite falhar.

**Números dos robôs** (estrelas 0/1/2/3 e saúde média, sementes 1 a 20.000; o eval usa 1 a 200):

| Robô | Estrelas 0/1/2/3 | Saúde | Pegou promoção | Sem a estrela do orçamento | Sem a dos ultraprocessados |
|---|---|---|---|---|---|
| Promoção | 0/20.000/0/0 | -5,21 | 100% | 20.000 | 20.000 |
| Comparador | 0/0/0/20.000 | +10 | 97,7% | 0 | 0 |
| Evita promoção | 0/0/1.764/18.236 | +7,53 | 0% | 0 | 1.764 |
| Aleatório | 0/11.341/6.003/2.656 | +0,34 | 75,3% | 11.449 | 17.236 |
| Controle (destaque, loja sem promoção) | 0/12.259/7.741/0 | -9,06 | 0% | 12.259 | 20.000 |
| Barato | 0/11.619/8.381/0 | +0,81 | 100% | 11.619 | 20.000 |
| Caro | 0/0/1.530/18.470 | +10 | 88% | 1.530 | 0 |

O que evita toda promoção perde a estrela dos ultraprocessados quando a promoção boa cai no único cartão menos processado do item (a banana na sobremesa, por exemplo): fugir da etiqueta empurra para o mais processado.

## Como fazer

1. `regras/necessidades.js`: o catálogo e a ordem dos grupos NOVA.
2. `regras/lista.js`: monta a lista com a semente (itens, cartões com nome, grupo, preço e custo, destaque e promoções) e o orçamento sugerido.
3. `regras/partida.js`: cria a partida, registra escolhas, avalia (gasto, estouro, saúde, estrelas) e monta o resultado do contrato.
4. `regras/explicacoes.js`: as frases de cada escolha e o formato em reais.
5. `robos/robos_compras.js`: os quatro robôs, `jogarComRobo` e `jogarComEstrategia`; `robos/eval.js`: `metricasDosJogos` e `avaliar` no formato de `tools/evals.mjs`; o teste em `testes/robos.test.js` confere os robôs, os controles e o eval.
7. Correções da revisão do PR #13: promoções boas, orçamento independente, robô que evita promoção, controles, estrela do orçamento com lista completa, arredondamento simétrico, textos e testes para as mutações que sobreviveram.
6. Cada critério com teste que falha primeiro. Atualizar o `README.md` e o `ROADMAP.md` do minijogo.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI (depois das correções da revisão).

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Mesma semente, mesma lista | `testes/lista.test.js` |
| 2. Opções coerentes com o conteúdo | `testes/lista.test.js` |
| 3. Promoções boas e armadilhas, em centavos | `testes/promocao.test.js` |
| 4. Resultado sempre válido pelo contrato | `testes/partida.test.js` |
| 5. Saúde da compra | `testes/partida.test.js` |
| 6. Estrelas | `testes/partida.test.js` |
| 7. Escolha fora do orçamento não é bloqueada | `testes/partida.test.js` |
| 8. Explicação de cada escolha | `testes/explicacoes.test.js` |
| 9. Regras puras | `testes/partida.test.js` |
| 10. Robôs jogadores | `testes/robos.test.js` |
| 11. Orçamento independente e controles | `testes/lista.test.js` e `testes/robos.test.js` |
| 12. Eval que pode falhar | `testes/robos.test.js` e `node tools/evals.mjs --conferir` |
