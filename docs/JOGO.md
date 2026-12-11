# O jogo

## Ideia

Um jogo calmo de casa e vizinhança, visto de cima em 2.5D, no estilo de jogos de fazendinha, sobre saúde financeira e alimentar. O jogador cuida do dinheiro, da comida, da saúde e do bem-estar de uma família pequena, semana a semana. A casa começa simples, num bairro em que algumas casas vizinhas são bem mais ricas, e cresce conforme o jogador se organiza. O jogo não tem fim: metas aparecem pelo caminho.

As escolhas têm consequência: o cartão cobra juros, a comida pesa na saúde, a geladeira velha estraga, o trabalho extra cansa. Minijogos curtos movimentam o dinheiro, a saúde e o bem-estar.

## A tela

- **O mundo é a tela inteira:** a casa no centro, o pátio com cerquinha, a rua e as casas vizinhas ao fundo. Câmera alta e inclinada, perto da isométrica.
- **Barra fina no topo:** dinheiro, saúde, energia, bem-estar, reserva e o mês e a semana, em ícones com número.
- **Tocar num objeto abre um balão ali mesmo:** a geladeira mostra o estado e as opções, o canteiro mostra a horta, o carro mostra a revisão, a porta e o portão levam para fora (mercado, feira, trabalho extra, férias).
- **Poucos botões, grandes:** "Avançar semana", menu (som, dificuldade, recomeçar) e metas. Nada de página com rolagem: o balanço do mês é um cartão por cima do mundo.
- Por enquanto o jogador só toca nos objetos; não há personagem andando.

## Começo do jogo e dificuldade

O jogador escolhe a dificuldade ao começar um jogo novo:

| | Tranquila | Normal | Apertada |
|---|---|---|---|
| Renda do mês (líquida) | R$ 3.800,00 | R$ 3.000,00 | R$ 2.600,00 |
| Saldo inicial | R$ 500,00 | Nada | Nada |
| Reserva inicial | R$ 1.000,00 | Nada | Nada |
| Bens iniciais | Geladeira nova e fogão (já pagos) | Nenhuma melhoria; a geladeira velha | Nenhuma melhoria; casa quase vazia |
| Limite do cartão | R$ 8.000,00 | R$ 6.000,00 | R$ 2.000,00 |
| Eventos: chance por semana | 5% (raros) | 10% | 15% (frequentes) |
| Eventos: intensidade (do custo de referência) | 75% (leves) | 100% | 125% (mais pesados) |
| Juros e preços | Reais | Reais | Reais |

A normal é o jogo das etapas 2 a 4 do núcleo. Na apertada, a sobra do mês (R$ 1.005,00) compra uns 73% da cesta média, o limite não cabe a casa toda parcelada e a lição de planejar aparece no dinheiro e no bem-estar; a saúde só é acompanhada. A chance e a intensidade dos eventos são a proposta inicial para a etapa 6 do núcleo. O limite do cartão barra a compra parcelada que não cabe no que sobra dele; a compra à vista não passa pelo limite. Números, origem e calibração com os robôs no [plano da etapa 5 do núcleo](../src/nucleo/planos/concluidos/2026-12-10_etapa-5_semanas-bem-estar-e-dificuldade.md).

A família é fixa por enquanto: um adulto e uma criança, sem nomes reais. As necessidades dela aparecem nas compras e nos eventos.

## O tempo

Cada mês tem **4 semanas**.

1. **Começo do mês:** entra o salário, vencem as contas fixas e o progresso é salvo.
2. **Cada semana:** o jogador gasta a energia da semana em minijogos e tarefas; podem surgir eventos; as compras do mês podem ser feitas em qualquer semana.
3. **Fim do mês:** balanço com o saldo, a saúde, o bem-estar e o que pesou em cada um; consequências para o mês seguinte.

**Energia por semana:** a energia do mês (60, 80 ou 100, pela saúde do mês anterior; a cama dá +20, até 100) é dividida em 4 parcelas que somam o total: 15, 20 ou 25 por semana. A energia que sobra numa semana passa para a seguinte, dentro do mês, nunca acima de 100; a que sobra no fim do mês se perde. Cada partida de minijogo custa 20, então cabem 3, 4 ou 5 partidas no mês.

**Bem-estar (0 a 100, começa em 60):** todo começo de mês, antes dos outros efeitos, ele anda 10% do caminho de volta para 60 (assim não satura em 100). Depois vêm os efeitos do começo do mês: a mesa dá +2; o rotativo do cartão tira 4; as parcelas em aberto (do cartão ou da casa) tiram 1 a cada R$ 500,00 de parcela do mês, de 1 a 4 (o rotativo, quando há, vale no lugar das parcelas); cada coisa quebrada sem conserto tira 2, até 3 coisas. Partidas e passeios mudam o bem-estar até ±10 por partida, e o mês todo muda até ±20 (conta só o que entrou de fato, depois de limitar de 0 a 100).

**Cesta e saúde:** a cesta abaixo de 70% da referência tira até 10 de saúde no fechamento. O minijogo de compras informa `coberturaDaCesta` (de 0 a 1, os itens da lista comprados); com ela, a parte da cesta é essa cobertura mais a comida paga fora do minijogo; sem ela, conta o dinheiro gasto em comida. Item sem pagamento não conta como comida, e a partida de recuperação (o minijogo de tipo `recuperacao`) só devolve a saúde que o mês tirou.

## Os medidores

| Medidor | Sobe com | Desce com |
|---|---|---|
| Dinheiro (saldo, reserva e cartão) | Salário, trabalho extra, rendimento da reserva | Contas, compras, eventos, juros |
| Saúde | Comida boa, cesta completa, melhorias da casa | Comida ultraprocessada, cesta incompleta |
| Energia (por semana) | Saúde boa, cama boa | Cada minijogo ou tarefa |
| Bem-estar | Lazer, férias, casa arrumada, refeição em família | Trabalho extra, dívida, coisa quebrada sem conserto |

## Eventos

Aparecem como balão sobre o mundo, com duas ou três escolhas; cada escolha mostra antes o custo e o efeito.

- **Leves:** podem esperar e ficam como lembrete, mas pioram se esquecidos ("a geladeira está fazendo barulho": consertar agora custa pouco; depois pode estragar).
- **Urgentes:** o jogo pausa até a escolha ("o carro quebrou", "promoção relâmpago", "remédio para a criança").

A dificuldade define a frequência e a intensidade. O catálogo de eventos, com custos e fontes, fica no conteúdo.

**Regras das opções:**
- Cada opção diz, antes da escolha, como fica cada necessidade da família (trabalho, comida, sono) e o custo total no tempo (não só o de hoje: parcelas, juros, o conserto adiado que piora).
- Nenhuma opção é dominante: a que custa menos cobra em outra necessidade ou no tempo. Um robô jogador acusa a opção que vence as outras em tudo (núcleo, etapa 6).
- O gate de conteúdo barra a opção que não diz como fica alguma necessidade (conteúdo, etapa 4).

## A casa e o patrimônio

- **Três níveis em tudo que melhora:** cerca, portão, janelas, paredes e piso, móveis (sofá, mesa, cama) e eletrodomésticos têm nível 1 (simples e gasto, o começo), 2 (bom) e 3 (o melhor, sem chegar ao luxo das vizinhas chiques). Cada nível vale mais que o anterior e se vê no mundo.
- **Melhorar um ou todos:** o jogador melhora um item por vez ou um grupo inteiro de uma vez (toda a cerca, todas as janelas), pagando a soma, à vista ou parcelado no cartão.
- **Melhorias novas:** máquina de lavar, cortador de grama e outras, também em níveis.
- **Expansão da casa:** uma ala lateral de quarto e sala de estar, entre a casa e a garagem (para o lado, não para trás), liberada no terreno nível 2. Obra cara, boa para ensinar a juntar dinheiro.
- **Cozinha e TV em 3 níveis:** a cozinha (pia e armário com gavetas) e a TV (já na casa nível 1) sobem de nível como os outros móveis.
- **Banheiro como grupo:** vaso, pia, toalheiro, papel e lixeira sobem de nível juntos; o box entra no nível 2 (simples) e fica de vidro no nível 3.
- **Horta em 3 níveis:** nível 1 com canteiros (4 × 3 m), nível 2 com sombrite (6 × 4 m) e nível 3 como estufa (8 × 5 m).
- **Desgaste:** cada eletrodoméstico e o carro têm vida útil; perto do fim surgem eventos de aviso. Consertar custa menos que trocar, até certo ponto.
- **Carro:** opcional; ajuda em algumas tarefas, tem custo fixo e quebra.
- **Equipamentos abrem possibilidades:** com o cortador de grama, aparece o trabalho de cortar a grama dos vizinhos.
- **Itens melhoráveis:** terreno, garagem, árvore, horta e a ala da casa sobem de nível, como as melhorias.

### O terreno em 3 níveis

Aprovado pelo autor em 2026-12-10; a expansão da casa passou do nível 3 (para trás) para o nível 2 (para o lado) em 2026-12-11. As medidas e as coordenadas (x e z) são as do mundo do jogo.

| Nível | Tamanho | O que muda |
|---|---|---|
| 1 | 12 × 14 (x de −10 a 2, z de −6 a 8) | Sem árvore, grama alta, portão de carro em x de −9 a −6 |
| 2 | 20 × 14 (expansão lateral, x até 10) | Libera a garagem nível 1 (x de 5,5 a 9,5, z de −5 a 1) e um portão de carro novo (z 8, x de 6 a 9); o portão antigo vira cerca. A árvore entra no nível 1. Libera também a expansão da casa: a ala lateral de quarto e sala, entre a casa e a garagem |
| 3 | 20 × 22 (expansão para trás, até z −14, alinhado ao fundo das casas chiques) | Libera só a horta nível 1 (fundo à direita); a árvore sobe sozinha para o nível 2, e o jogador pode comprar o nível 3 dela |

## Renda

- Salário fixo, todo mês, definido pela dificuldade.
- Trabalho extra em minijogos que dão dinheiro e custam energia e bem-estar.
- Melhora de emprego (curso, promoção) como meta de longo prazo.

## Metas

O jogo não tem fim. Metas aparecem aos poucos, como conquistas, cada uma com uma pequena recompensa visual na casa: reserva de três meses de contas, cartão quitado, cozinha completa, primeiras férias, horta produzindo.

## Minijogos

| Minijogo | Custa | Dá | O que ensina |
|---|---|---|---|
| Compras em cartões | Dinheiro | Comida e saúde | Comparar preço e grau de processamento |
| Corrida do carrinho | Dinheiro | Comida e saúde | Promoções são táticas de venda |
| Corredor da feira | Energia | Saúde | In natura em vez de ultraprocessado |
| Cortar a grama | Energia e saúde | Bem-estar (casa arrumada); nos vizinhos, com cortador, dinheiro | Renda extra custa tempo e cansaço |
| Férias | Dinheiro | Bem-estar | Juntar dinheiro para um objetivo |
| Jogo da memória | Energia | Saúde ou desconto | Grupos NOVA e preço por quilo |
| Tabuleiro de finanças | Energia | Dinheiro | Reserva de emergência e juros |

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
| A casa | Cinco melhorias (horta, fogão, mesa, cama, geladeira) compradas com o que sobra, à vista só com saldo no momento da compra ou parceladas no cartão (cada compra é um plano próprio de 12 parcelas a 9,5% ao mês, com o teto de 100% dos encargos por dívida); as vantagens valem do mês seguinte em diante, com teto mensal. A lição é de dinheiro e aparece no mês 24: quem guarda e compra à vista termina com mais patrimônio e casa do que quem parcela tudo. O equilíbrio da saúde: a recuperação só devolve o que o mês tirou e a cesta abaixo de 70% da referência tira saúde |
| Energia pela saúde | Saúde ruim, regular ou boa dá energia 60, 80 ou 100 no mês seguinte, dividida em 15, 20 ou 25 por semana; cada partida de minijogo custa 20 ([decisão 002](decisoes/002_2026-12-10_fazendinha_2_5d.md)) |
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
| Fazendinha 2.5D vista de cima, com a interface dentro do jogo | A primeira tela do mês parecia uma página de site; o autor quer uma tela de jogo limpa ([decisão 002](decisoes/002_2026-12-10_fazendinha_2_5d.md)) |
| Estilo "ícone 3D" com acabamento adulto | Referência do autor (carrinho de plástico arredondado), com saturação moderada e superfície fosca para não ficar infantil; guia v2 do Modelar |
| Jogo sem fim, com metas | Decisão do autor; as metas dão direção sem encerrar o jogo |
| Juros e preços iguais em todas as dificuldades | São a parte que ensina; a dificuldade muda o aperto, não a regra |
| Três níveis por item, melhorando um ou todos | Pedido do autor: a casa melhora aos poucos e de forma visível; cada nível é uma peça com a mesma pegada, trocada no mesmo encaixe |
| Protótipo com formas simples antes das peças finais | Cada objeto do mundo é um encaixe com nome e medidas; a peça do Modelar entra no mesmo encaixe depois, sem mexer no resto |

## Experiência do jogador

- **Primeiro mês:** ensina uma coisa por semana (compras, um minijogo de energia, um evento leve, o balanço e a reserva), pelo próprio mundo, com balões de dica.
- **Som e música:** opcionais. O jogo funciona igual sem eles; o motor de som e o botão já existem, e cada evento sonoro é um gancho que pode ficar vazio.
- **Acessibilidade:** pausa, som desligável, cores da escala NOVA seguras para daltônicos e opção de reduzir o movimento da câmera.
- **Celular e navegador:** tela de carregamento e mensagem clara quando o navegador não tem WebGL; os minijogos em 2D funcionam mesmo assim.
- **Conteúdo educativo:** as mensagens se apoiam no Guia Alimentar para a População Brasileira e em materiais de educação financeira do Banco Central, sem tom de sermão; os preços têm data de referência.

## Em aberto

- Nome do jogo. "Corrida do Carrinho" passa a ser o nome de um minijogo.
- Os números do desgaste, da renda extra e dos níveis do terreno e dos itens melhoráveis: fechados no plano da etapa que precisa deles, com robôs jogadores. Os da dificuldade e do bem-estar estão acima (etapa 5 do núcleo).
- As regras de cada minijogo: fechadas no plano da etapa que precisa delas, com critério de aceite. Renda e contas fixas estão no plano da etapa 2 do núcleo; juros, parcelamento, reserva e energia, no da etapa 3.
