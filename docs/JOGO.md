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
| Os vilões são táticas de venda, não alimentos | O Guia Alimentar recomenda evitar ultraprocessados, sem demonizar comida nem quem come; "o mercado tenta te convencer e você pode desviar" é a lição mais verdadeira |
| Produtos com nome genérico, sem marca real | Mostrar uma marca real como vilã ou prejudicial pode trazer problema legal |
| Personagens, itens e visual próprios | A inspiração em jogos de corrida é de gênero; nada é copiado de um jogo existente |
| A barra de saúde não encerra a partida | Ela pesa na nota final; o jogo não pune com "game over" por comida |
| Sem data nem prazo: o roadmap é feito inteiro, fase a fase | Decisão do autor; cada fase entrega algo que funciona, então o jogo pode ser mostrado ao fim de qualquer uma |

## A partida

1. **Início:** o jogador recebe a lista da semana (por exemplo uma proteína, duas frutas, arroz e leite), o orçamento e o tempo.
2. **No mercado:** cada item da lista tem opções na prateleira, com preço e grupo NOVA diferentes. As pontas de gôndola têm promoções chamativas, quase sempre de ultraprocessados.
3. **Barras:** orçamento e saúde da compra mudam a cada item pego.
4. **Obstáculos:** outros carrinhos e chão molhado; bater custa tempo.
5. **Vilões:** táticas de venda perseguem o carrinho. Quando acertam, um ultraprocessado cai no carrinho e baixam a saúde e o orçamento. Dá para desviar, frear ou usar um item de defesa.
6. **Fim:** no caixa, a partida vira uma nota fiscal com o total, a parte em ultraprocessados e as trocas que teriam sido melhores.

## Vilões e itens

| Nome | Tipo | O que faz |
|---|---|---|
| Promoção Relâmpago | Vilão | Rápida e chamativa; persegue o carrinho |
| Leve 3 Pague 2 | Vilão | Joga três pacotes de uma vez |
| Ponta de Gôndola | Vilão | Fecha o caminho no fim do corredor |
| Fome de Última Hora | Vilão | Aparece quando o tempo está acabando |
| Lista de compras | Defesa | Escudo: ignora uma promoção |
| Feira fresca | Bônus | Pegar in natura dá turbo |
| Comparar preço | Bônus | Mostra por alguns segundos o preço por quilo nas prateleiras |

Os vilões entram numa fase própria, depois de o carrinho já ser divertido sozinho.

## Experiência do jogador

- **Primeiros 30 segundos:** tutorial curto dos controles e do objetivo.
- **Acessibilidade:** pausa, som desligável, cores da escala NOVA seguras para daltônicos e opção de reduzir o movimento da câmera.
- **Celular e navegador:** tela de carregamento e mensagem clara quando o navegador não tem WebGL.
- **Conteúdo educativo:** as mensagens se apoiam no Guia Alimentar para a População Brasileira, sem tom de sermão; os preços têm data de referência.
- **Vitrine:** um GIF curto de uma partida no topo do README.

## Em aberto

- Fórmula da pontuação e o que conta como vitória.
- Quantos itens tem a lista e quantas opções por item.
- Tamanho e formato do mercado.
- Nome definitivo do jogo.

Cada ponto em aberto é fechado no plano da fase que precisa dele, com critério de aceite.
