# O jogo

## Ideia

O jogador pilota um carrinho de compras em terceira pessoa por um mercado pequeno. Tem cerca de 3 minutos e um orçamento para comprar a lista da semana. A diversão vem do movimento (derrapagem, obstáculos, bônus de tempo); o aprendizado vem das escolhas nas prateleiras e das promoções nas pontas de gôndola.

## Decisões já tomadas

| Decisão | Motivo |
|---|---|
| 3D em terceira pessoa, com o carrinho pilotado | Mais divertido e mostra os modelos do nos-modelar |
| Partida de cerca de 3 minutos | Curta o bastante para jogar de novo |
| Teclado e toque | Precisa funcionar no celular |
| Modelos 3D exportados em GLB, não gerados na hora | O navegador não precisa baixar o núcleo do Modelar nem montar a peça |
| Sons como receita do nos-sonorizar, tocados na hora | A receita pesa menos que um arquivo de áudio |
| Produtos e grupos NOVA do conjunto de avaliação do Monitor de NFC-e | Coerência com o app e rótulos já revisados |
| Robôs jogadores como eval de equilíbrio | Garante que o jogo ensina a lição certa |

## A partida

1. **Início:** o jogador recebe a lista da semana (por exemplo uma proteína, duas frutas, arroz e leite), o orçamento e o tempo.
2. **No mercado:** cada item da lista tem opções na prateleira, com preço e grupo NOVA diferentes. As pontas de gôndola têm promoções chamativas, quase sempre de ultraprocessados.
3. **Barras:** orçamento e saúde da compra mudam a cada item pego.
4. **Obstáculos:** outros carrinhos e chão molhado; bater custa tempo.
5. **Fim:** no caixa, a partida vira uma nota fiscal com o total, a parte em ultraprocessados e as trocas que teriam sido melhores.

## Em aberto

- Fórmula da pontuação e o que conta como vitória.
- Quantos itens tem a lista e quantas opções por item.
- Tamanho e formato do mercado.
- Nome definitivo do jogo.

Cada ponto em aberto é fechado no plano da fase que precisa dele, com critério de aceite.
