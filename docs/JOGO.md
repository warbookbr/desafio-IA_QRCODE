# O jogo

## Ideia

Um jogo calmo, no estilo de jogos de fazendinha, sobre saúde financeira e alimentar. Cada rodada é um mês: o jogador recebe a renda, paga as contas, faz as compras e, no fim do mês, vê o balanço da casa: dinheiro positivo ou negativo, saúde boa ou ruim. As consequências passam para o mês seguinte, e a casa melhora quando o jogador se organiza.

Ao longo do mês, minijogos curtos movimentam o dinheiro e a saúde: as compras do mês, uma corrida pela feira, um jogo da memória e um tabuleiro de finanças.

## O mês

1. **Início:** entra a renda e vencem as contas fixas.
2. **Compras:** o jogador faz as compras do mês num minijogo de compras. O que ele compra define a saúde da casa.
3. **Minijogos de recuperação:** gastam energia e recuperam saúde ou dinheiro, com limite por mês.
4. **Imprevistos:** eventos sorteados, como uma conta extra ou um remédio.
5. **Fim do mês:** balanço com o saldo, a saúde e o que pesou em cada um.

## Consequências

| Situação no fim do mês | Consequência no mês seguinte |
|---|---|
| Fechou negativo | O cartão cobra juros |
| Saúde ruim | Menos energia, ou seja, menos tempo ou tentativas nos minijogos |
| Sobrou dinheiro | Pode ir para a reserva de emergência ou para uma melhoria da casa |
| Tem reserva | Os imprevistos são pagos sem juros |

## Minijogos

| Minijogo | Gênero | O que ensina | O que muda no mês |
|---|---|---|---|
| Compras em cartões | Escolha em cartões, 2D | Comparar preço e grau de processamento | Comida e gasto do mês |
| Corrida do carrinho | Corrida de kart, 3D | Promoções são táticas de venda | Comida e gasto do mês |
| Corredor da feira | Corrida sem fim em três pistas | In natura em vez de ultraprocessado | Recupera saúde |
| Jogo da memória | Pares de cartas | Grupos NOVA e preço por quilo | Recupera saúde ou dá desconto |
| Tabuleiro de finanças | Tabuleiro com dados | Reserva de emergência e juros | Recupera dinheiro |

Na corrida do carrinho, os vilões são táticas de venda que perseguem o carrinho:

| Nome | Tipo | O que faz |
|---|---|---|
| Promoção Relâmpago | Vilão | Rápida e chamativa; persegue o carrinho |
| Leve 3 Pague 2 | Vilão | Joga três pacotes de uma vez |
| Ponta de Gôndola | Vilão | Fecha o caminho no fim do corredor |
| Fome de Última Hora | Vilão | Aparece quando o tempo está acabando |
| Lista de compras | Defesa | Escudo: ignora uma promoção |
| Feira fresca | Bônus | Pegar in natura dá turbo |
| Comparar preço | Bônus | Mostra por alguns segundos o preço por quilo nas prateleiras |

## Decisões já tomadas

| Decisão | Motivo |
|---|---|
| Jogo calmo, com rodadas mensais e consequências | É assim que a saúde financeira e a alimentar funcionam: uma escolha pesa no fim do mês, não na hora ([decisão 001](decisoes/001_2026-12-10_jogo_em_frentes.md)) |
| Minijogos como módulos independentes, ligados ao mês por um contrato | Cada um pode ser feito, testado e revisado em paralelo sem quebrar os outros |
| Cartão como no Brasil | Mês negativo vai ao rotativo (15% ao mês, Banco Central) por um mês; o que não couber vira parcelamento (9,5% ao mês, 12 parcelas); juros e encargos nunca passam de 100% da dívida original (Lei 14.690/2023). A reserva (rende 0,7% ao mês, como a poupança) cobre o negativo antes do cartão |
| A casa | Cinco melhorias (horta, fogão, mesa, cama, geladeira) compradas com o que sobra, à vista só com saldo no momento da compra ou parceladas no cartão (cada compra é um plano próprio de 12 parcelas a 9,5% ao mês, com o teto de 100% dos encargos por dívida); as vantagens valem do mês seguinte em diante, com teto mensal. A lição é de dinheiro e aparece no mês 24: quem guarda e compra à vista termina com mais patrimônio e casa do que quem parcela tudo. O equilíbrio da saúde com as partidas de recuperação fica para a etapa 5 do núcleo |
| Energia pela saúde | Saúde ruim, regular ou boa dá energia 60, 80 ou 100 no mês seguinte; cada partida de minijogo custa 20 |
| Recuperação com limite por mês | O minijogo não pode compensar uma alimentação ou um gasto ruins sem esforço. No núcleo: ±10 de saúde por partida e ±20 por mês |
| Teclado e toque | Precisa funcionar no celular |
| Modelos 3D exportados em GLB, não gerados na hora | O navegador não precisa baixar o núcleo do Modelar nem montar a peça |
| Sons como receita do nos-sonorizar, tocados na hora | A receita pesa menos que um arquivo de áudio |
| Produtos e grupos NOVA do conjunto de avaliação do Monitor de NFC-e | Coerência com o app e rótulos já revisados |
| Robôs jogadores como eval de equilíbrio, em cada minijogo e no mês | Garante que o jogo ensina a lição certa |
| Os vilões são táticas de venda, não alimentos | O Guia Alimentar recomenda evitar ultraprocessados, sem demonizar comida nem quem come |
| Produtos com nome genérico, sem marca real | Mostrar uma marca real como prejudicial pode trazer problema legal |
| Personagens, itens, regras e visual próprios | A inspiração é de gênero (kart, corrida sem fim, tabuleiro); nada é copiado de um jogo existente, nem nomes de marcas |
| Saúde ruim não encerra o jogo | Ela tem consequência no mês seguinte; o jogo não pune com "game over" por comida |
| Progresso salvo só no navegador | Sem servidor, sem conta e sem rastreamento |
| Sem data nem prazo: o roadmap é feito inteiro | Decisão do autor; cada marco deixa o jogo apresentável |

## Experiência do jogador

- **Primeiros minutos:** tutorial curto do mês e de cada minijogo na primeira vez.
- **Acessibilidade:** pausa, som desligável, cores da escala NOVA seguras para daltônicos e opção de reduzir o movimento da câmera.
- **Celular e navegador:** tela de carregamento e mensagem clara quando o navegador não tem WebGL; os minijogos em 2D funcionam mesmo assim.
- **Conteúdo educativo:** as mensagens se apoiam no Guia Alimentar para a População Brasileira e em materiais de educação financeira do Banco Central, sem tom de sermão; os preços têm data de referência.

## Em aberto

- Nome do jogo. "Corrida do Carrinho" passa a ser o nome de um minijogo.
- As regras de cada minijogo: fechadas no plano da etapa que precisa delas, com critério de aceite. Renda e contas fixas estão no plano da etapa 2 do núcleo; juros, parcelamento, reserva e energia, no da etapa 3.
