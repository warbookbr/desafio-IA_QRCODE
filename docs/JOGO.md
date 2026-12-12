# O jogo

Nome provisório: **Casa em Dia** ([decisão 003](decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md)). Compras do mês, roteiro do ano 1 e melhorias em conjunto: [decisão 004](decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md).

## Ideia

Um jogo calmo de casa e vizinhança, visto de cima em 2.5D, no estilo de jogos de fazendinha, sobre saúde financeira e alimentar. O jogador cuida do dinheiro, da comida, da saúde e do bem-estar de uma família pequena, semana a semana. A casa começa simples, num bairro em que algumas casas vizinhas são bem mais ricas, e cresce conforme o jogador se organiza. O jogo não tem fim: metas aparecem pelo caminho.

As escolhas têm consequência: o cartão cobra juros, a comida pesa na saúde, a geladeira velha estraga, o trabalho extra cansa. Minijogos curtos movimentam o dinheiro, a saúde e o bem-estar.

## A tela

- **O mundo é a tela inteira:** a casa no centro, o pátio com cerquinha, a rua e as casas vizinhas ao fundo. Câmera alta e inclinada, perto da isométrica.
- **Uma câmera só, com zoom:** afastada, mostra a rua e os vizinhos; aproximada sobre a casa, esconde o telhado e baixa as paredes da frente. Pinça e roda do mouse fazem o zoom, o toque duplo no chão vazio aproxima e um botão alterna entre "Ver a casa" e "Ver a rua". Detalhes no [guia de interface](frentes/mundo-e-interface-guia.md#câmera-e-toque).
- **Barra fina no topo:** quatro indicadores (dinheiro, com o cofrinho da reserva dentro dele, saúde, energia e bem-estar) e o mês e a semana, em ícones com número, e a meta da vez como uma régua com o item, o ícone e "R$ X de R$ preço" ([decisão 004](decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md)). A meta da vez fica sempre visível.
- **Tocar num objeto abre um balão ali mesmo:** a geladeira mostra o estado e as opções, o canteiro mostra a horta, o carro mostra a revisão, um objeto da casa guarda a reserva, a porta e o portão levam para fora (as compras do mês, a feira, o trabalho extra, as férias). Uma plaquinha "À venda" marca cada área de expansão e abre a compra.
- **Poucos botões, grandes:** "Avançar semana", menu (som, dificuldade, recomeçar) e metas. Nada de página com rolagem: o balanço do mês é um cartão por cima do mundo.
- Por enquanto o jogador só toca nos objetos; não há personagem andando.

## Começo do jogo e dificuldade

**Por enquanto, só a normal é jogável** ([decisão 004](decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md)): tranquila e apertada ficam no código e nos testes e aparecem na tela inicial como "em desenvolvimento", sem toque, até terem roteiro e balanço próprios. Os números das três:

| | Tranquila | Normal | Apertada |
|---|---|---|---|
| Renda do mês (líquida) | R$ 3.800,00 | R$ 3.000,00 | R$ 2.600,00 |
| Saldo inicial | R$ 500,00 | Nada | Nada |
| Reserva inicial | R$ 1.000,00 | Nada | Nada |
| Casa inicial | A da normal, com geladeira e fogão no nível 2 | Geladeira, fogão, cama, mesa, sofá, TV e carro no nível 1 | Geladeira, fogão, cama e mesa no nível 1; sem sofá, sem TV e sem carro |
| Limite do cartão | R$ 8.000,00 | R$ 6.000,00 | R$ 2.000,00 |
| Eventos que custam: chance por semana (vira a proporção no saco) | 5% (raros) | 10% | 15% (frequentes) |
| Eventos: intensidade (do custo de referência) | 75% (leves) | 100% | 125% (mais pesados) |
| Juros e preços | Reais | Reais | Reais |

A normal é o jogo das etapas 2 a 4 do núcleo. Na apertada, a sobra do mês (R$ 1.005,00) compra uns 73% da cesta média, o limite não cabe a casa toda parcelada e a lição de planejar aparece no dinheiro e no bem-estar; a saúde só é acompanhada. A casa inicial em níveis está em [A casa inicial](#a-casa-inicial). A chance e a intensidade dos eventos são a proposta inicial para a etapa 6 do núcleo, que sorteia os eventos por saco (ver [Eventos](#eventos)). O limite do cartão barra a compra parcelada que não cabe no que sobra dele; a compra à vista não passa pelo limite. Números, origem e calibração com os robôs no [plano da etapa 5 do núcleo](../src/nucleo/planos/concluidos/2026-12-10_etapa-5_semanas-bem-estar-e-dificuldade.md).

A família é fixa por enquanto: um adulto e uma criança, sem nomes reais. As necessidades dela aparecem nas compras e nos eventos. A cesta de referência do conteúdo, que hoje fala em dois adultos e uma criança, é ajustada a essa família (decisão 004).

## O tempo

Cada mês tem **4 semanas**.

1. **Começo do mês:** entra o salário e vencem as contas fixas.
2. **Cada semana:** uma decisão de energia (um minijogo ou uma tarefa), pelo menos um acontecimento no mundo e uma decisão de dinheiro opcional. A meta é de 1 a 3 minutos por semana. "Avançar semana" passa para a seguinte.
3. **Fim do mês:** balanço com o saldo, a saúde, o bem-estar e o que pesou em cada um; consequências para o mês seguinte. O balanço termina com um gancho para o mês seguinte e o botão "Começar o mês 2" (ou o mês que vier).

**A semana nunca fica vazia:** tarefas baratas, sem minijogo, custam de 5 a 10 de energia: cozinhar em casa, arrumar a casa e, por enquanto, cortar a grama (até o minijogo dela ficar pronto). **As compras do mês** ([decisão 004](decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md)): no começo do mês, "Mercadão" (a ida custa transporte e energia; sem carro, volta com o frete do mercado) ou "Mercadinho da esquina" (automático, 25% mais caro, com um aviso leve no resumo); no Marco 1 há só o rancho no Mercadão, e a escolha entra no Marco 2. No rancho, no máximo uma oferta do mês ("Levar" ou "Deixar") e uma pergunta por semana ("Semana 1: o que a família vai comer?"), com "Prato simples" (arroz, feijão e ovo), "Prato colorido" (com salada e fruta) e "Comida prática" (congelados e lanches). A comida custa só dinheiro na hora; a saúde, a energia e o bem-estar vêm do consumo em cada semana. A feira é comprada na semana em que é comida e não estraga; só a oferta de perecível em excesso pode estragar, com aviso na hora.

**Progresso salvo:** a partir da etapa 2a do mundo, o jogo guarda o início do mês e um registro das ações do mês, reaplicadas pelas regras, e grava a cada ação, na chave `casa-em-dia.progresso.v2` (até lá, a etapa 5 do núcleo guarda só o início do mês). A migração de uma versão do save para a seguinte, testada com fixtures, começa depois da publicação; até lá, o save de outra versão recomeça a partida com um aviso.

**Energia por semana:** a energia do mês (60, 80 ou 100, pela saúde do mês anterior; a cama dá +20, até 100) é dividida em 4 parcelas que somam o total: 15, 20 ou 25 por semana. A energia que sobra numa semana passa para a seguinte, dentro do mês, nunca acima de 100; a que sobra no fim do mês se perde. Cada minijogo declara o seu custo de entrada no registro, e o núcleo o cobra; hoje a partida de recuperação custa 20, e cabem 3, 4 ou 5 no mês. As tarefas custam de 5 a 10.

**Bem-estar (0 a 100, começa em 60):** todo começo de mês, antes dos outros efeitos, ele anda 10% do caminho de volta para 60 (assim não satura em 100). Depois vêm os efeitos do começo do mês: a mesa dá +2; o rotativo do cartão tira 1 a cada R$ 300,00 de dívida, de 1 a 4 (era 4 fixo até a etapa 5 do núcleo; o proporcional entra na etapa 6); as parcelas em aberto (do cartão ou da casa) tiram 1 a cada R$ 500,00 de parcela do mês, de 1 a 4 (o rotativo, quando há, vale no lugar das parcelas); cada coisa quebrada sem conserto tira 2, até 3 coisas. Partidas e passeios mudam o bem-estar até ±10 por partida, e o mês todo muda até ±20 (conta só o que entrou de fato, depois de limitar de 0 a 100).

**Cesta e saúde:** a cesta abaixo de 70% da referência tira até 10 de saúde no fechamento (até o núcleo 6; depois, com a despensa semanal da decisão 004, a saúde da comida é aplicada semana a semana e esta regra sai). O minijogo de compras informa `coberturaDaCesta` (de 0 a 1, os itens da lista comprados); com ela, a parte da cesta é essa cobertura mais a comida paga fora do minijogo; sem ela, conta o dinheiro gasto em comida. Item sem pagamento não conta como comida, e a partida de recuperação (o minijogo de tipo `recuperacao`) só devolve a saúde que o mês tirou.

## Os medidores

| Medidor | Sobe com | Desce com |
|---|---|---|
| Dinheiro (saldo, cofrinho e cartão) | Salário, trabalho extra, rendimento da reserva | Contas, compras, eventos, juros |
| Saúde | Comida boa, cesta completa, melhorias da casa | Comida ultraprocessada, cesta incompleta |
| Energia (por semana) | Saúde boa, cama boa | Cada minijogo ou tarefa |
| Bem-estar | Lazer, férias, casa arrumada, refeição em família | Trabalho extra, dívida, coisa quebrada sem conserto |

## Eventos

Aparecem como balão sobre o mundo, com duas ou três escolhas; cada escolha mostra antes o custo e o efeito. Três tipos ([decisão 003](decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md)):

- **Urgentes:** o jogo pausa até a escolha. Só para saúde, quebra grave e segurança ("o carro quebrou", "remédio para a criança").
- **Leves:** podem esperar e ficam como lembrete, mas pioram com o tempo ("a geladeira está fazendo barulho": consertar agora custa pouco; depois pode estragar). Ignorar também é uma opção, com custo.
- **Oportunidades:** um balão que não pausa e expira no fim da semana ("promoção relâmpago", o convite de um vizinho para cortar a grama).

**Como aparecem:**
- Os eventos que custam são sorteados por "saco", sem reposição, com um intervalo mínimo entre urgentes; o saco sai da semente da partida.
- No máximo um urgente por semana e no máximo 3 leves pendentes.
- Acontecimentos neutros ou bons aparecem quase toda semana.
- **No ano 1, um roteiro fixo de 48 semanas, sem sorteio** ([decisão 004](decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md)): eventos, tarefa, meta da vez, melhoria sugerida e a oferta do mês, com condições escritas (a geladeira só quebra se o barulho foi ignorado). No máximo um urgente por semana. Entra a oferta relâmpago na rede social, no evento `promocao_relampago`, ruim (uma fritadeira em doze vezes, "só hoje") e boa (o item da meta mais barato). O saco sorteado vale do ano 2 em diante.
- Pendências e efeitos em curso atravessam os meses.

A dificuldade define a frequência e a intensidade. O catálogo de eventos, com custos e fontes, fica no conteúdo.

**Regras das opções:**
- Cada opção diz, antes da escolha, como fica cada necessidade da família (trabalho, comida, sono) e o custo total no tempo (não só o de hoje: parcelas, juros, o conserto adiado que piora). Na tela, é um botão de duas linhas (hoje e ao longo do tempo), com ícones de necessidade que mostram se ela fica melhor, igual ou pior, e um "Ver detalhes".
- Nenhuma opção é dominante: a que custa menos cobra em outra necessidade ou no tempo, e as opções baratas têm risco e desgaste reais. Um robô jogador acusa a opção que vence as outras em tudo, em cada dificuldade (núcleo, etapa 6).
- O gate de conteúdo barra a opção que não diz como fica alguma necessidade (conteúdo, etapa 4).

## A casa e o patrimônio

- **Bens em níveis:** `src/conteudo/dados/bens.json` é a fonte única de id, nível e preço de cada bem. O núcleo guarda `bens: { id: nivel }` (0 é "não tem"), e o mundo liga cada encaixe a um bem numa tabela só, conferida por um teste entre os módulos.
- **Três níveis em tudo que melhora:** cerca, portão, janelas, paredes e piso, móveis (sofá, mesa, cama) e eletrodomésticos têm nível 1 (simples e gasto, o começo), 2 (bom) e 3 (o melhor, sem chegar ao luxo das vizinhas chiques). Cada nível vale mais que o anterior e se vê no mundo.
- **Necessidade e conforto:** os bens de necessidade (geladeira, fogão, cama...) dão vantagem de dinheiro, energia ou saúde; os de conforto (sofá, TV...) dão um bem-estar pequeno, com retorno decrescente.
- **Melhorar este ou o conjunto** ([decisão 004](decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md)): cada balão tem no máximo dois botões, "Melhorar este" e "Melhorar o conjunto". O do conjunto aparece com duas ou mais peças atrasadas e cobra só o que falta; só a obra (casa por fora, cerca toda, paredes e piso) tem 5% de desconto, e completar um conjunto de loja (cozinha, sala) dá +2 de bem-estar uma vez. Banheiro, janelas e caminho são grupos fechados; eletrodomésticos e móveis são individuais. A cerca e os portões novos, que aparecem quando o terreno cresce, entram no nível 1.
- **Casa nível 2 é pintura e telhado:** quando a pintura da fachada e o telhado novo estão no nível 2, a casa sobe sozinha; a parte elétrica fica para o nível 3.
- **"Libera" quer dizer "pode comprar":** um nível do terreno libera bens para compra. A exceção é a árvore, que chega sozinha.
- **Patrimônio:** as obras contam pelo preço; os móveis e os eletrodomésticos se depreciam (núcleo, etapa 7).
- **Melhorias novas:** máquina de lavar, cortador de grama e outras, também em níveis.
- **Expansão da casa:** uma ala lateral de quarto e sala de estar, entre a casa e a garagem (para o lado, não para trás), liberada no terreno nível 2. Obra cara, boa para ensinar a juntar dinheiro.
- **Cozinha, TV e sofá em 3 níveis:** a cozinha (pia e armário com gavetas), a TV e o sofá sobem de nível como os outros móveis.
- **Banheiro como grupo:** vaso, pia, toalheiro, papel e lixeira sobem de nível juntos; o box entra no nível 2 (simples) e fica de vidro no nível 3.
- **Horta do quintal em 3 níveis**, no terreno 3: nível 1 com canteiros (4 × 3 m), nível 2 com tela de sombreamento (5 × 3,5 m) e nível 3 em estufa (8 × 5 m). A tela de sombreamento, o plástico da estufa e as divisórias do banheiro da casa ([decisão 005](decisoes/005_2026-12-12_parede_translucida_do_banheiro.md)) são as únicas peças transparentes do mundo.
- **Temperos na janela:** a horta em vasos do núcleo 4 vira o bem `temperos_na_janela`, que não depende do terreno.
- **Desgaste:** cada eletrodoméstico e o carro têm vida útil; perto do fim surgem eventos de aviso. Consertar custa menos que trocar, até certo ponto.
- **Carro:** ajuda em algumas tarefas, tem custo fixo e quebra. A família começa com ele na tranquila e na normal; na apertada, vai de ônibus.
- **Equipamentos abrem possibilidades:** com o cortador de grama, aparece o trabalho de cortar a grama dos vizinhos.
- **Itens melhoráveis:** terreno, garagem, árvore, horta e a ala da casa sobem de nível, como as melhorias.

### A casa inicial

Em níveis, por dificuldade (0 é "não tem"):

| Dificuldade | Começa com |
|---|---|
| Tranquila | Tudo da normal, mais geladeira e fogão no nível 2 |
| Normal | Geladeira, fogão, cama, mesa, sofá, TV e carro no nível 1 |
| Apertada | Geladeira, fogão, cama e mesa no nível 1; sem sofá, sem TV e sem carro (vai de ônibus) |

Casa, terreno, cerca, portão, caminho, janelas, portas, banheiro, cozinha e paredes e piso começam no nível 1 nas três dificuldades. Os outros bens (máquina de lavar, cortador de grama, garagem, árvore, horta, ala da casa e temperos na janela) começam em 0.

### O terreno em 3 níveis

Aprovado pelo autor em 2026-12-10; a expansão da casa passou do nível 3 (para trás) para o nível 2 (para o lado) em 2026-12-11. As medidas e as coordenadas (x e z) são as do mundo do jogo.

| Nível | Tamanho | O que muda |
|---|---|---|
| 1 | 12 × 14 (x de −10 a 2, z de −6 a 8) | Sem árvore, grama alta, portão de carro em x de −9 a −6 |
| 2 | 20 × 14 (expansão lateral, x até 10) | Libera a garagem nível 1 (x de 5,5 a 9,5, z de −5 a 1) e um portão de carro novo (z 8, x de 6 a 9); o portão antigo vira cerca. A árvore entra no nível 1. Libera também a expansão da casa: a ala lateral de quarto e sala, entre a casa e a garagem |
| 3 | 20 × 22 (expansão para trás, até z −14, alinhado ao fundo das casas chiques) | Libera só a horta do quintal nível 1 (fundo à direita); a árvore sobe sozinha para o nível 2, e o jogador pode comprar o nível 3 dela |

Cada área de expansão tem uma plaquinha "À venda", sempre visível, que abre a compra do nível seguinte do terreno. O terreno 2 aparece à venda no mês 9 e é comprado por acordo com o vizinho, sem juros e fora do cartão: entrada de R$ 4.500 e 18 parcelas de R$ 750 (R$ 18.000 no total) ([decisão 004](decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md)).

## Renda

- Salário fixo, todo mês, definido pela dificuldade.
- Renda extra em minijogos de tipo `renda`: paga pouco por partida, custa bem-estar e saúde e tem um teto natural de 2 a 3 vizinhos, cada um uma vez por mês. O evento da grama de um vizinho é o convite; o minijogo é a execução.
- Melhora de emprego (curso, promoção) como meta de longo prazo; no ano 1, a promoção no trabalho dá +15% na renda para quem fez o curso técnico.
- **Válvulas da dívida:** renegociação (24 parcelas a 3% ao mês, no ano 1), ajuda da família e hora extra, para quem caiu no rotativo ter saída além de cortar gastos (núcleo, etapa 7). O jogo acompanha quantos meses seguidos o jogador passa no rotativo.
- **Cansaço:** −1 de bem-estar a cada 10 de energia gasta, arredondado para baixo ([decisão 004](decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md)).

### Curva de progressão

Alvo na normal, para quem joga bem e faz renda extra: a primeira melhoria no mês 1 ou 2, algo visível a cada 2 ou 3 meses, o terreno 2 perto do mês 12 a 18 (no balanço do ano 1, no mês 16) e o terreno 3 perto do mês 30. Nenhum jogador fica mais de três meses sem uma melhoria visível: o roteiro tem coisas pequenas e baratas. Um robô "jogador típico" mede a curva na etapa 7 do núcleo e calibra a renda extra, a melhora de emprego e os níveis 2 baratos, sem baratear os juros.

## Metas

O jogo não tem fim. Uma **meta da vez** fica sempre visível na tela, curta e do momento: guardar R$ 300, trocar a cerca, fechar o mês no azul. Metas maiores aparecem aos poucos, como conquistas, cada uma com uma pequena recompensa visual na casa: reserva de três meses de contas, cartão quitado, cozinha completa, primeiras férias, horta produzindo.

## Minijogos

Cada minijogo declara no registro o seu tipo (`compras`, `recuperacao`, `renda` ou `lazer`) e o seu custo de entrada (`custoDeEntrada`), que o núcleo cobra. O estado do mês entregue ao minijogo ganha os campos opcionais `bens` e `areaDeGrama`, e o contrato continua na versão 1. Os minijogos de ação têm um modo sem pressa.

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
| A casa | No núcleo 4, cinco melhorias (horta em vasos, fogão, mesa, cama, geladeira) compradas com o que sobra, à vista só com saldo no momento da compra ou parceladas no cartão (cada compra é um plano próprio de 12 parcelas a 9,5% ao mês, com o teto de 100% dos encargos por dívida); as vantagens valem do mês seguinte em diante, com teto mensal. A lição é de dinheiro e aparece no mês 24: quem guarda e compra à vista termina com mais patrimônio e casa do que quem parcela tudo. O equilíbrio da saúde: a recuperação só devolve o que o mês tirou e a cesta abaixo de 70% da referência tira saúde. Na etapa 6 do núcleo, elas passam para o modelo de bens em níveis ([decisão 003](decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md)) |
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
| Semana com decisão de energia, acontecimento e decisão de dinheiro | Toda semana tem o que fazer em 1 a 3 minutos, mesmo com pouca energia ([decisão 003](decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md)) |
| Eventos em três tipos, sorteados por saco | Pausar só o que é grave; o saco evita o mesmo azar em sequência ([decisão 003](decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md)) |
| Compras como plano da comida das quatro semanas: Mercadão ou Mercadinho da esquina, uma pergunta por semana | A tela de cartões tinha números demais e o efeito só aparecia no fim; assim a escolha pesa nas semanas, e nenhum prato é sempre o certo ([decisão 004](decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md)) |
| Ano 1 roteirizado, só na dificuldade normal | O autor quer o primeiro ano contado como uma história; uma dificuldade só deixa o roteiro e o balanço calibráveis ([decisão 004](decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md)) |
| Bens em níveis com fonte única em `bens.json` | Uma lista só de bens para o conteúdo, o núcleo e o mundo ([decisão 003](decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md)) |
| A partida como módulo puro do núcleo | O mundo só desenha e chama ações; os robôs e o teste de navegador jogam pela mesma API ([decisão 003](decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md)) |
| Três níveis por item, melhorando um ou todos | Pedido do autor: a casa melhora aos poucos e de forma visível; cada nível é uma peça com a mesma pegada, trocada no mesmo encaixe |
| Protótipo com formas simples antes das peças finais | Cada objeto do mundo é um encaixe com nome e medidas; a peça do Modelar entra no mesmo encaixe depois, sem mexer no resto |

## Experiência do jogador

- **Primeiro mês:** ensina uma coisa por semana (compras, um minijogo de energia, um evento leve, o balanço e a reserva), pelo próprio mundo, com balões de dica e uma agenda de eventos roteirizada.
- **Diversão medida:** os evals acompanham as semanas sem decisão, os meses até a primeira melhoria, os meses entre melhorias, os urgentes por mês e a fração de escolhas não triviais (núcleo, etapa 7).
- **Som e música:** opcionais. O jogo funciona igual sem eles; o motor de som e o botão já existem, e cada evento sonoro é um gancho que pode ficar vazio.
- **Acessibilidade:** pausa, som desligável, cores da escala NOVA seguras para daltônicos e opção de reduzir o movimento da câmera (a troca entre a rua e a casa vira um corte). O leitor de tela ouve só o resumo da semana; o urgente é um `alertdialog` com o foco no título; o zoom tem atalho e botão; os minijogos de ação têm um modo sem pressa.
- **Celular e navegador:** tela de carregamento e mensagem clara quando o navegador não tem WebGL; os minijogos em 2D funcionam mesmo assim.
- **Conteúdo educativo:** as mensagens se apoiam no Guia Alimentar para a População Brasileira e em materiais de educação financeira do Banco Central, sem tom de sermão; os preços têm data de referência.

## Em aberto

- Nome do jogo: "Casa em Dia" é provisório. "Corrida do Carrinho" é o nome de um minijogo.
- Os números do desgaste, da depreciação, da renda extra, das vantagens de cada nível e das válvulas da dívida: fechados no plano da etapa que precisa deles, com robôs jogadores. Os da dificuldade e do bem-estar estão acima (etapa 5 do núcleo).
- As regras de cada minijogo: fechadas no plano da etapa que precisa delas, com critério de aceite. Renda e contas fixas estão no plano da etapa 2 do núcleo; juros, parcelamento, reserva e energia, no da etapa 3.
