# Plano: Compras em cartões, etapa 1: regras

**Status:** Em andamento
**Frente:** Compras em cartões · **Etapa:** 1

## Objetivo

As regras da compra em cartões, em JavaScript puro e sem tela: a partida recebe o estado do mês (contrato), sorteia com a semente uma lista de necessidades, mostra três cartões por item, soma o gasto em centavos (com as promoções), mede a saúde da compra pelo grupo NOVA, dá de 0 a 3 estrelas e devolve um resultado válido pelo contrato. Robôs jogadores com estratégias fixas mostram, em teste, que pegar toda promoção dá no máximo uma estrela e que comparar preço e escolher o menos processado dá três. A interface é da etapa 2 e a ligação ao núcleo, da etapa 3.

## Critérios de aceite

1. **Mesma semente, mesma lista.** Dado um estado do mês com uma semente, quando a lista é montada duas vezes, então os itens, os cartões, a ordem e as promoções são idênticos; e dadas sementes diferentes, quando as listas são montadas, então elas variam (em 50 sementes aparecem listas diferentes e todos os tamanhos de 6 a 8).
2. **Opções coerentes com o conteúdo.** Dado o catálogo de necessidades do minijogo, quando ele é conferido contra `src/conteudo/dados/`, então cada cartão aponta para um produto que existe, com o nome, o grupo NOVA e o preço de referência do conteúdo, cada necessidade tem 3 cartões de produtos diferentes, as de comida têm ao menos um cartão in natura ou ingrediente culinário e as de limpeza só têm produtos de limpeza; e dada uma lista sorteada, quando é montada, então ela tem de 6 a 8 itens sem repetir necessidade, cada um com exatamente um cartão em destaque.
3. **Promoção calculada certo em centavos.** Dado um cartão com "leve 3 pague 2", quando é escolhido, então leva 3 vezes a quantidade da lista e paga 2 vezes, em centavos inteiros; dado um cartão com desconto, quando é escolhido, então o preço unitário cai exatamente a porcentagem anunciada, em centavos inteiros; e dada qualquer lista sorteada, quando é montada, então tem de 2 a 4 promoções, sempre no cartão em destaque, e os dois destaques de maior custo da lista têm "leve 3 pague 2".
4. **Resultado sempre válido pelo contrato.** Dada qualquer partida (qualquer semente e qualquer combinação de escolhas, inclusive pular itens ou não escolher nada), quando o resultado é montado, então ele passa em `validarResultado`, o `minijogo` é `compras-em-cartoes`, `variacaoDinheiroCentavos` é o gasto com sinal negativo (zero sem compra), a soma dos itens fecha com o gasto, `variacaoSaude` fica entre -10 e +10 e o resumo cabe em 200 caracteres; e dado um estado do mês inválido, quando a partida é criada, então é recusada com os erros do contrato.
5. **Saúde da compra.** Dadas as escolhas, quando a saúde é calculada, então cada item de comida vale +1 (in natura ou ingrediente culinário), 0 (processado) ou -1 (ultraprocessado ou pulado), a limpeza não conta, e a variação é `round(10 × soma / itens de comida)`: tudo in natura dá +10 e tudo ultraprocessado dá -10.
6. **Estrelas.** Dada uma partida avaliada, quando as estrelas são contadas, então ela ganha uma por lista completa (nenhum item pulado), uma por gasto dentro do orçamento e uma por ultraprocessados até 20% do gasto em comida (exige ter comprado comida), de 0 a 3.
7. **Escolha fora do orçamento não é bloqueada.** Dada uma partida em que as escolhas passam do orçamento, quando o jogador escolhe mais um cartão, então a escolha é aceita, e a avaliação e o resumo do resultado mostram o estouro em centavos; e dada uma partida dentro do orçamento, quando é avaliada, então o estouro é zero.
8. **Explicação de cada escolha.** Dada uma partida avaliada, quando a interface pede as explicações, então cada item tem uma frase curta (até 160 caracteres), sem tom de sermão, que cita o grupo NOVA do que foi escolhido e, quando houver, a conta da promoção ou a opção mais barata.
9. **Regras puras.** Dada uma partida, quando o jogador escolhe ou ela é avaliada, então as funções devolvem objetos novos congelados e não mudam o que receberam.
10. **Robôs jogadores.** Dados três robôs (o que pega toda promoção, o que compara preço e escolhe o menos processado e o que escolhe ao acaso) jogando as mesmas 200 sementes, quando as partidas são avaliadas, então o da promoção fica com no máximo 1 estrela em todas, o comparador fica com 3 estrelas em todas e o aleatório fica no meio na média de estrelas e de saúde; e todos os resultados passam no contrato; e quando `avaliar` do `robos/eval.js` roda, então devolve as métricas no formato da frente de Evals, com todas as que têm limite dentro dele.

## Desenho

**Entrada e saída.** `criarPartida(estadoDoMes, { orcamentoCentavos })` valida o estado com `validarEstadoDoMes` e usa a `semente` dele; `escolher(partida, item, cartao)` (com `cartao` `null` para pular) devolve a partida nova; `avaliarPartida` dá gasto, estouro, saúde, estrelas e explicações (é o que a interface da etapa 2 mostra); `resultadoDaPartida` monta o resultado e o passa por `validarResultado`. O minijogo importa só `src/nucleo/contrato/`, os JSON de `src/conteudo/dados/` e o sorteio com semente de `src/compartilhado/regras/aleatorio.js` (pasta pura, a mesma que o contrato cita para a semente).

**Necessidades.** Um catálogo próprio (`regras/necessidades.js`) com 11 necessidades: 10 de comida e uma de limpeza. Cada uma tem 3 cartões `{ produto, quantidade }` com produtos do conteúdo (a quantidade é a da unidade de venda, perto do que a família de três pessoas usa num período de compras) e um cartão em destaque: o mais chamativo, quase sempre o ultraprocessado (na limpeza, o mais caro). A lista sorteia de 6 a 8 necessidades sem repetir e embaralha os cartões de cada item. Por que um catálogo do minijogo e não a cesta inteira: a cesta de referência tem 36 produtos e nenhuma alternativa; o minijogo precisa de substitutos plausíveis lado a lado (fruta, doce de leite ou chocolate na sobremesa), e isso é regra de jogo, não conteúdo.

| Necessidade | Cartões (quantidade) | Destaque |
|---|---|---|
| Arroz ou massa | arroz branco (2), macarrão (8), macarrão instantâneo (20) | macarrão instantâneo |
| Proteína da semana | coxa de frango (4), ovos (4), salsicha (6) | salsicha |
| Sobremesa | banana (8), doce de leite (3), chocolate (6) | chocolate |
| Lanche da escola | maçã (3), pão caseiro de milho (2), biscoito recheado (6) | biscoito recheado |
| Bebida da mesa | laranja para suco (6), refresco em pó (20), refrigerante (4) | refrigerante |
| Café da manhã da criança | leite (6), achocolatado (4), iogurte (16) | achocolatado |
| Para passar no pão | manteiga (2), doce de leite (2), margarina (3) | margarina |
| Tempero | alho (2), caldo em tablete (4), tempero pronto (4) | tempero pronto |
| Legumes | cenoura (3), abóbora (3), milho em conserva (4) | milho em conserva |
| Jantar de dia corrido | ovos (2), sardinha (3), pizza congelada (1) | pizza congelada |
| Limpeza da casa | água sanitária (2), detergente (4), sabão líquido (1) | sabão líquido |

**Promoções.** Toda lista tem de 2 a 4 promoções, sempre no cartão em destaque (é a tática de venda). Os dois destaques de maior custo da lista sempre têm "leve 3 pague 2" (a loja empurra o tíquete maior); as outras promoções caem em destaques sorteados entre os demais e são "leve 3 pague 2" (2 em 3) ou desconto de 20% ou 30% (1 em 3). "Leve 3 pague 2" leva 3 vezes a quantidade da lista e paga 2 vezes: parece vantagem, mas a conta sobe (o dobro do que a lista pedia daquele item). O desconto baixa o preço de verdade, mas num ultraprocessado. Porcentagens múltiplas de 10 sobre preços múltiplos de R$ 0,10 dão centavos exatos. No resultado, o "leve 3 pague 2" vira duas linhas: as unidades pagas e as levadas de graça (preço 0), para a soma fechar em centavos.

**Orçamento.** Se o núcleo não mandar um, o orçamento é o custo da lista planejada (em cada item, o cartão menos processado e, entre esses, o mais barato) com 10% de folga, arredondado para cima ao real. A folga é a margem de quem compara preço e ainda leva algo diferente do planejado; com ela, em 20.000 sementes, o robô da promoção passa do orçamento em todas (o mais perto fica 22% acima). Uma primeira versão punha os dois "leve 3 pague 2" garantidos em destaques sorteados: em 5.000 sementes, uma ficava dentro do orçamento (1% abaixo), porque a promoção caía nos itens baratos; por isso eles vão nos destaques de maior custo. A etapa 3 decide se o núcleo manda o orçamento pela sobra do mês.

**Saúde.** Por item de comida: +1 in natura ou ingrediente culinário, 0 processado, -1 ultraprocessado; item de comida pulado vale -1 (faltou comida em casa: pular não pode ser um jeito de ganhar saúde). A limpeza não conta. A variação é `round(10 × soma / itens de comida)`, sempre dentro de ±10 (o limite do contrato), sem depender do tamanho da lista.

**Estrelas.** Lista completa, gasto dentro do orçamento e ultraprocessados até 20% do gasto em comida (exige ter comprado comida, para não premiar a compra vazia). 20% é o dobro do teto da cesta de referência (10%): cabe um ultraprocessado escolhido de propósito, mas não a compra pela promoção.

**Explicações.** Frases montadas pelas regras com os números da partida, curtas e sem tom de sermão: o grupo NOVA do escolhido, a conta da promoção ("Leve 3 pague 2: R$ 78,00 pelo triplo da lista; só a lista saía R$ 39,00") e, quando houver, a opção mais barata. Os textos educativos com fonte são das etapas 3 e 4 do conteúdo.

## Robôs

| Robô | Regra de decisão |
|---|---|
| Promoção | Pega o cartão com promoção; sem promoção, o cartão em destaque |
| Comparador | Pega o cartão menos processado (in natura e ingrediente culinário primeiro) e, entre esses, o de menor custo para a quantidade da lista; só aceita promoção se ela baixar esse custo |
| Aleatório | Sorteia um dos três cartões com uma semente própria (derivada da semente da partida) |

O eval joga as 200 sementes de 1 a 200 com o mesmo estado do mês. `robos/eval.js` segue a convenção da frente de Evals (`avaliar({ semente })` devolve `{ metricas }`, cada métrica com `valor`, limites opcionais, `melhor` e `descricao`): a fração de sementes em que o robô da promoção fica com no máximo 1 estrela e a do comparador com 3 estrelas têm mínimo 1; as médias de estrelas e de saúde de cada robô e a ordem do aleatório entre os dois são acompanhadas.

**Números dos robôs** (estrelas 0/1/2/3 e saúde média, sementes 1 a 20.000; o eval usa 1 a 200): promoção 0/20.000/0/0 e -9,06; comparador 0/0/0/20.000 e +10; aleatório 0/13.932/4.377/1.691 e +0,35.

## Como fazer

1. `regras/necessidades.js`: o catálogo e a ordem dos grupos NOVA.
2. `regras/lista.js`: monta a lista com a semente (itens, cartões com nome, grupo, preço e custo, destaque e promoções) e o orçamento sugerido.
3. `regras/partida.js`: cria a partida, registra escolhas, avalia (gasto, estouro, saúde, estrelas) e monta o resultado do contrato.
4. `regras/explicacoes.js`: as frases de cada escolha e o formato em reais.
5. `robos/robos_compras.js`: os três robôs e `jogarComRobo`; `robos/eval.js`: as métricas no formato da frente de Evals; o teste em `testes/robos.test.js` confere os robôs e chama `avaliar`.
6. Cada critério com teste que falha primeiro. Atualizar o `README.md` e o `ROADMAP.md` do minijogo.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Mesma semente, mesma lista | `testes/lista.test.js` |
| 2. Opções coerentes com o conteúdo | `testes/lista.test.js` |
| 3. Promoção calculada certo em centavos | `testes/promocao.test.js` |
| 4. Resultado sempre válido pelo contrato | `testes/partida.test.js` |
| 5. Saúde da compra | `testes/partida.test.js` |
| 6. Estrelas | `testes/partida.test.js` |
| 7. Escolha fora do orçamento não é bloqueada | `testes/partida.test.js` |
| 8. Explicação de cada escolha | `testes/explicacoes.test.js` |
| 9. Regras puras | `testes/partida.test.js` |
| 10. Robôs jogadores | `testes/robos.test.js` |
