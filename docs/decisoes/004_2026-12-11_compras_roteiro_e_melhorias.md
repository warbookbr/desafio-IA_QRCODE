# Decisão 004: compras do mês, roteiro do ano 1 e melhorias em conjunto

**Data:** 2026-12-11 · **Decidido por:** autor (as decisões finais desta página, aprovadas depois das pranchas) e orquestrador (os detalhes, por delegação do autor)

As compras do mês deixam de ser uma prova de cartões e passam a ser o plano da comida das quatro semanas. O primeiro ano vira um roteiro fixo, semana a semana, jogado só na dificuldade normal por enquanto. As melhorias da casa passam a ser compradas por peça ou por conjunto, e a casa nível 2, o terreno 2 e as saídas da dívida ganham regras próprias. Esta decisão consolida os rascunhos das compras (versão 1, a tela do rancho) e do roteiro (versão 2, o ano 1 e as melhorias), a dinâmica das compras, o roteiro e o balanço do ano 1 e a proposta das melhorias; onde as decisões finais do autor divergem dos rascunhos, valem as daqui.

As regras do dinheiro (juros do cartão, teto de encargos, reserva e o rendimento dela), o contrato na versão 1 e os preços de `src/conteudo/dados/bens.json` continuam valendo, salvo o que está escrito aqui.

## A. Compras do mês: Mercadão ou Mercadinho da esquina

**Contexto.** A tela da etapa 2 das compras em cartões tinha 8 itens com 3 cartões cada e mais de 100 números por partida; o robô comparador fazia 3 estrelas em todas as sementes, e o efeito só aparecia num texto no fim. O autor achou a tela cansativa e perguntou qual o sentido de escolher as compras e como isso pesa no jogo.

**Decisão.**
- No começo do mês, um cartão com dois botões grandes. Na tela, eles se chamam **"Mercadão"** ("Mais longe e mais barato. Você faz uma lista e vai uma vez.", com as etiquetas "Mais barato", "Gasta energia" e "Feira toda semana"; o custo da ida já entra no "Mais barato") e **"Mercadinho da esquina"** ("Perto e sem planejar. Você compra quando faltar.", com "Mais caro", "Pouca verdura" e "Não gasta energia"). Os chips ficam um por linha nos dois cartões. Cada etiqueta fala de um indicador só e leva o ícone dele, verde quando é bom e vermelho quando é ruim. Dentro dos cartões, o texto fica alinhado à esquerda; só selos curtos, números de destaque e botões são centralizados. Os nomes de tela são esses dois em todo lugar (documentos, roadmaps e código); "rancho" fica só como o nome da compra grande feita no Mercadão:
  - **"Mercadão":** mais longe e mais barato; abre as perguntas da seção B. A ida custa transporte e energia: com carro, uns 15 km de combustível (R$ 9,00) e 10 de energia; sem carro, a ida é de ônibus e a **volta é com o frete do mercado** (seção L).
  - **"Mercadinho da esquina":** perto, sem tela e sem planejar. É automático: o núcleo compra semana a semana o que falta, **25% mais caro**, com pouca verdura e muito pronto.
- Quem compra no Mercadinho da esquina vê um **aviso leve no resumo** da semana e no balanço ("Gasto a mais no mercadinho: R$ 308"), nunca uma bronca; quando é zero, o resumo diz isso também.
- O mercadinho nunca é uma ação por item. Uma semana do rancho deixada sem comida também vai para o mercadinho, com o motivo no resumo.
- Os preços saem do catálogo do conteúdo, iguais em todas as dificuldades.

**Consequências.** As estrelas da compra em cartões saem. O preço por quilo fica só na oferta do mês. O acréscimo de 25%, o transporte da ida e o frete são números do conteúdo, com origem. A conta do rascunho (cinco planos, acréscimos de 20%, 25% e 30%) não achou plano dominante. Com 25%, o mercadinho custa R$ 308 a mais no mês que o rancho de prato simples: a semana do mercadinho é metade prato simples e metade comida prática, (R$ 259,00 + R$ 282,20) ÷ 2 = R$ 270,60, que com 25% a mais vira R$ 338,25, e 4 × R$ 338,25 = R$ 1.353,00; o rancho é 4 × R$ 259,00 = R$ 1.036,00 mais R$ 9,00 de combustível = R$ 1.045,00; a diferença é R$ 1.353,00 − R$ 1.045,00 = R$ 308,00. Em troca, o mercadinho poupa uns 30 de energia no mês.

## B. O rancho: uma pergunta por semana

**Decisão.**
- Depois da oferta do mês (seção D), uma pergunta por vez: **"Semana 1: o que a família vai comer?"**, depois a semana 2, a 3 e a 4. Quatro perguntas e acabou; sem tela de fim, com uma linha de retorno por toque.
- Cada pergunta tem três botões grandes, cada um com o nome, o preço da semana, os **corações de saúde** e os **raiozinhos da energia para cozinhar**:

| Botão | O que é | Preço da semana (rascunho) | Saúde | Energia para cozinhar |
|---|---|---|---|---|
| **Prato simples** | Arroz, feijão e ovo (com um pouco de frango ou carne, leite, pão, batata e cebola) | R$ 259 | ♥♥ | ⚡⚡ |
| **Prato colorido** | O prato simples com salada e fruta, da feira da semana | R$ 313 | ♥♥♥ | ⚡⚡⚡ |
| **Comida prática** | Congelados e lanches | R$ 282 | ♥ | nenhum |

- Os preços do rascunho saíram da cesta de referência de hoje, dividida por quatro; mudam quando a cesta for ajustada para a família de referência (seção M).
- No teclado: Tab entre os botões, Enter escolhe; tocar de novo numa semana já respondida volta a ela.

**Consequências.** Os nomes foram escolhidos para quem nunca jogou entender sem explicação (skill de projeto `avaliar-nomes`). A interface das compras em cartões é refeita na etapa 2 dela; ficam o diálogo isolado do mundo, o som, as cores e os testes de acessibilidade.

## C. A feira é da semana, e nada estraga por padrão

**Contexto.** A primeira prancha punia a verdura com "murcha aqui" e um lixo padrão; o autor apontou que assim ninguém compraria verdura.

**Decisão.**
- A feira é comprada na semana em que é comida: escolher "Prato colorido" numa semana é uma ida rápida à feira naquela semana, já no preço e com um pouco de energia.
- O fresco não estraga. Não há aviso de validade nem lixo padrão.
- O desperdício só existe numa oferta de perecível em excesso, com aviso na hora ("A família come menos de 1 kg por semana; o resto pode estragar") e, se estragar, o resumo diz o quê e por quê.

## D. A oferta do mês

**Decisão.**
- No rancho, **no máximo uma oferta por mês**, boa ou ruim, como um cartão rápido com **"Levar"** e **"Deixar"**, antes da primeira pergunta.
- O cartão da oferta é centralizado (é o anúncio de um produto só): o preço, "Hoje R$ X o quilo" comparado com "Normal R$ Y o quilo", o selo de desconto e quanto dura, sem letra miúda. Depois do toque, uma linha diz se foi boa compra.
- Boas: desconto de verdade em algo da lista; pacote maior mais barato por quilo que dura (um fardo de feijão abate o feijão do mês seguinte). Ruins: ultraprocessado em destaque; perecível em excesso; pacote maior mais caro por quilo; "de/por" em que o "por" é o preço de sempre.
- No ano 1, a oferta de cada mês vem do roteiro (seção G).

## E. A comida pesa ao longo das semanas

**Decisão.**
- A comida custa **só dinheiro na hora**. A saúde, a energia e o bem-estar vêm do **consumo nas semanas**, no começo de cada uma.
- Proposta de partida para o núcleo, alinhada à prancha da semana 3 (os números finais saem dos robôs): saúde por semana, prato colorido +1 (fruta e verdura), prato simples 0, Mercadinho da esquina −1 e comida prática −2, aplicada na semana seguinte ("Comida prática na semana passada: Saúde −2"); energia para cozinhar por semana, prato simples 10, prato colorido 10 mais 5 da ida à feira ("Ida à feira: Energia −5"), comida prática 0 e mercadinho 5; comida prática dá +1 de bem-estar na semana (a criança gosta), com retorno decrescente.
- **Saúde baixa dá menos energia no mês seguinte** (a regra da energia pela saúde, que já existe). É esse laço que segura a comida prática: um mês só não mostra a conta, por isso os robôs jogam pelo menos seis meses.
- **O resumo da semana** se chama "O que mudou nesta semana": uma linha por efeito, com o ícone do indicador, a causa curta e a variação alinhada à direita, em verde ou vermelho. Só aparece o que teve efeito; o mercadinho entra só quando houve gasto nele ("Faltou café, comprado no mercadinho: −R$ 12"). Na cena, os rótulos ficam embaixo de cada objeto, e a barra mostra a meta como "R$ X de R$ meta".
- Sem dinheiro para o mercadinho, o que faltou fica de fora e o bem-estar cai; nada de cartão escondido.

**Consequências.** Com os campos novos do contrato (seção O), o núcleo aplica a saúde semana a semana e deixa de usar a `variacaoSaude` da partida e a regra da cesta abaixo de 70%, para a comida não pesar duas vezes.

## F. O painel com quatro indicadores e só a dificuldade normal

**Decisão.**
- O painel fica com **Dinheiro, Saúde, Energia e Bem-estar**. A reserva entra no dinheiro como um **cofrinho** pequeno, com o valor guardado embaixo do saldo ("R$ 1.405" e, menor, "cofrinho R$ 300"). As regras da reserva não mudam. O leitor de tela lê "Dinheiro: R$ 1.405; no cofrinho, R$ 300".
- **A meta como régua:** a meta da vez é o próprio item a comprar. Embaixo dos indicadores, um pouco afastada deles, fica uma barra fina (13 px), sem número dentro; embaixo dela, uma linha com "Meta ·", o ícone e o nome do item à esquerda e "R$ X de R$ preço" à direita. O valor guardado é o cofrinho. O chip do dinheiro tem largura fixa, para os indicadores não se mexerem quando o saldo muda. Os nomes de meta são curtos e cabem numa linha ("Vasinhos de temperos"). Esta régua substitui a barra das outras pranchas ("Meta: guardar R$ 100 · R$ 0 de R$ 100" e a linha "Depois:").
- Por enquanto, **só a dificuldade normal** é jogável. Tranquila e apertada ficam no código e nos testes, marcadas como "em desenvolvimento", e aparecem assim na tela inicial, sem toque. Voltam quando tiverem roteiro e balanço próprios.

## G. Roteiro fixo do ano 1

**Contexto.** Na decisão 003, os eventos saíam de um saco sorteado pela semente. O autor quer o primeiro ano contado como uma história, semana a semana.

**Decisão.**
- As **48 semanas** do ano 1 seguem um roteiro fixo e linear, sem sorteio por enquanto: eventos, tarefa da semana, meta da vez, melhoria sugerida e a oferta do mês.
- Um evento pode ter condição, escrita no roteiro (a geladeira só quebra se o barulho foi ignorado; a renegociação só aparece para quem está há 2 meses no rotativo).
- No máximo um urgente por semana: 8 no ano (conferido no roteiro anexo), nenhum nos meses 1, 2, 3, 5 e 11; 7 semanas totalmente calmas.
- A semana 1 de todo mês é a das compras.
- **Promoção relâmpago na rede social**, que reaproveita o evento `promocao_relampago` do catálogo, com duas versões novas: a **ruim** (mês 3), uma fritadeira em doze vezes de R$ 39,90, "só hoje" (R$ 478,80, quando outra loja vende por R$ 299); e a **boa** (mês 8), o item da meta mais barato (o tanquinho por R$ 480, só para quem ainda não tem). A mesma mecânica aparece contra e a favor do jogador.
- Outros eventos novos do roteiro: conta de luz alta, elogio da vizinha (recompensa da cerca), terreno à venda, promoção no trabalho, 13º salário em duas parcelas, ceia de fim de ano, renegociação da dívida, passeio no parque e ajuda da família. Os do catálogo que o roteiro usa: xepa da feira, geladeira com barulho e geladeira que quebrou, aniversário da criança, curso técnico, hora extra, visita da tia, grama dos vizinhos, colchão em promoção, gripe forte, remédio da criança, pneu furado, reunião da escola, dor de dente, cano estourado, leve três pague dois, goteira e carro quebrado.
- Do ano 2 em diante, volta o saco sorteado da decisão 003, com o catálogo inteiro.

**Mês a mês (meta da vez):** 1, temperos na janela; 2, cortador de grama; 3, cerca da frente (e a oferta relâmpago ruim); 4, mesa com quatro cadeiras (a geladeira quebra se o barulho foi ignorado); 5, cofrinho de R$ 300; 6, colchão novo; 7, caminho de cimento (renegociação para quem afundou); 8, tanquinho (a oferta relâmpago boa); 9, entrada do terreno (a plaquinha "À venda" aparece); 10 e 11, entrada do terreno (13º no mês 11); 12, entrada do terreno ou pintura da fachada, com a ceia e um susto.

## H. Melhorias por peça ou por conjunto

**Decisão.**
- Cada balão de melhoria tem **no máximo dois botões**: **"Melhorar este"** e **"Melhorar o conjunto"**. O que é proibido é um botão por peça no balão; a tela do conjunto pode listar as peças que ele melhora, até quatro linhas.
- "Melhorar o conjunto" só aparece com **duas ou mais peças atrasadas**, leva todas ao mesmo nível seguinte e **cobra só o que falta**. Se não cabe no dinheiro mais o cofrinho, o botão fica desligado com o valor que falta.
- **Desconto de 5% só em obra** feita por uma equipe numa visita: casa por fora, cerca toda, paredes e piso. Loja (cozinha, sala) não tem desconto; completar um **conjunto de loja** dá uma conquista visual ("Cozinha completa", "Sala completa") e **+2 de bem-estar uma vez**.
- Três categorias, sem sobreposição:
  - **Só conjunto** (o balão tem só "Melhorar o conjunto"): banheiro (vaso, pia, suportes, lixeira e a porta do banheiro; n2 com box simples, n3 com box de vidro), as três janelas e o caminho.
  - **Peça com conjunto** (os dois botões): geladeira, fogão e armário e pia, na cozinha; sofá e TV, na sala; a cerca (só a frente, 8 m, ou toda, 48 m); paredes e piso (pintura de dentro e piso); pintura da fachada e telhado, na casa por fora.
  - **Só individual** (só "Melhorar este"): o que não pertence a nenhum conjunto: cama, mesa, tanquinho, cortador, temperos na janela, porta da entrada e terreno.
- Bens novos ou divididos em `bens.json`: `fachada`, `telhado`, `cerca_da_frente`, `porta_da_entrada`, `temperos_na_janela`, `paredes` e `piso`; `portas` sai (a da entrada vira bem próprio, a do banheiro vai para o conjunto dele); cada bem ganha `conjunto` e um `efeito` por nível, e o topo do arquivo ganha a lista `conjuntos` com o tipo e o desconto.

## I. Casa nível 2: pintura e telhado

**Decisão.** A casa nível 2 deixa de ter um preço de R$ 20.000. Ela é consequência: quando a **pintura da fachada** (R$ 5.000) e o **telhado novo**, com calhas (R$ 9.000), estão no nível 2, a casa sobe sozinha; juntos, como obra, custam R$ 13.300 com os 5%. A **parte elétrica** sai do nível 2 e vai para o **nível 3** (fachada, telhado com varanda e elétrica).

## J. Terreno 2 por acordo com o vizinho

**Decisão.** A plaquinha "À venda" do lote do lado aparece no mês 9, com uma barra do que falta. O terreno 2 é comprado por **acordo com o vizinho, sem juros e fora do cartão**: **entrada de R$ 4.500 e 18 parcelas de R$ 750**, R$ 18.000 no total, o mesmo preço à vista. No [balanço do ano 1](004_anexos/balanco_ano1.md), o jogador cuidadoso compra o **terreno no mês 16**, dentro da janela de 12 a 18 meses da curva da decisão 003; à vista (R$ 18.000), ele não chegava até o mês 18.

## K. Cansaço, dívida e renda

**Decisão.**
- O **cansaço arredonda para baixo**: −1 de bem-estar a cada 10 de energia gasta, sem contar a fração. Com o arredondamento para cima de hoje, o curso técnico derrubava o bem-estar do jogador cuidadoso a 40; para baixo, ele fica entre 62 e 80 no ano.
- Saídas do ano 1 para quem afundou ou quer crescer: a **renegociação em 24 parcelas a 3% ao mês** (só para quem está há 2 meses no rotativo com mais de R$ 2.000) e a **promoção no trabalho, de +15% na renda** (só para quem fez o curso técnico). A hora extra e a ajuda da família seguem como válvulas da decisão 003.

## L. Rancho sem carro

**Decisão.** Sem carro (o carro quebrado e deixado parado, ou a apertada quando voltar), a ida ao Mercadão é de ônibus e a **volta do rancho é com o frete do mercado**, cobrado junto da compra. O valor do frete é do conteúdo, com origem. O Mercadinho da esquina não tem ida nem frete.

## M. Família de referência

**Decisão.** A família é **um adulto e uma criança**: o `docs/JOGO.md` manda. A cesta de referência do conteúdo, que hoje fala em dois adultos e uma criança, precisa ser ajustada a essa família, e os preços dos três pratos (seção B) mudam junto.

## N. Melhoria visível cedo

**Contexto.** No balanço do ano 1, o robô médio passou nove meses (do mês 1 ao 10) sem nada visível na casa, e o cuidadoso passou quatro (do mês 12 ao 16, à espera do terreno).

**Decisão.** **Nenhum jogador fica mais de três meses sem uma melhoria visível.** O roteiro precisa de coisas pequenas e baratas no começo (temperos na janela, a frente da cerca, a pintura de dentro, o fogão), e a meta da vez aponta uma melhoria barata quando o jogador passa 3 meses sem nenhuma. O ajuste fica no conteúdo, e o robô médio confere.

## O. Contrato

**Decisão.** O contrato continua na versão 1. O resultado das compras continua com o gasto em centavos, `variacaoSaude` e `coberturaDaCesta`. Cada item ganha três campos opcionais: `semana` (1 a 4), `perecivel` (sim ou não) e `praticidade` (1 a 3: 1 é cozinhar do zero, 3 é pronto). `coberturaDaCesta` passa a ser as semanas com comida comprada divididas por 4. A ida ao mercadão é o `custoDeEntrada` do registro, em energia e dinheiro; ir comprando no mercadinho não tem custo de entrada.

## P. Raspadinha (Marco 2)

**Contexto.** Aprovada pela autora na revisão do PR #25: um evento raro que ensina, sem sermão, que o jogo de azar tem valor esperado negativo.

**Decisão.**
- É um evento raro, 3 ou 4 vezes no ano, em semanas fixas do roteiro do ano 1. O jogador não consegue procurar por ele.
- Custa R$ 5. Quase sempre não paga nada ou paga menos que o preço; às vezes sai um prêmio pequeno. O valor esperado é negativo, e a tabela de prêmios é dado do conteúdo, com origem.
- Comprar dá um pouco de bem-estar e tira dinheiro. Recusar não tem penalidade. O prêmio aparece sem animação chamativa.
- Botões: "Comprar (R$ 5)", "Agora não" e "Não quero mais". "Não quero mais" faz a raspadinha nunca mais aparecer, e a escolha fica no save.
- Na primeira vez, uma dica curta, com os números do jogo (48 semanas no ano e o colchão de casal novo, nível 2 da cama em `bens.json`, a R$ 850): "Dica: quase sempre a raspadinha não paga o que custa. R$ 5 por semana dá R$ 240 no ano, quase um terço do colchão novo." O exemplo pedido citava a cama nova, mas R$ 240 não compra nenhum nível de cama no catálogo (o mais barato é a cama velha, R$ 350); por isso o texto usa o colchão.
- No resumo do fim do ano: "Raspadinhas: gastou R$ X, ganhou R$ Y".

**Consequências.** Fica para o Marco 2, com os eventos em balão. O núcleo guarda o gasto, o prêmio e a recusa definitiva no save; o conteúdo traz o preço, a tabela de prêmios e as semanas no roteiro; o mundo mostra o balão e a dica.

## O que muda na decisão 003

| Na decisão 003 | Agora |
|---|---|
| A compra grande é uma por mês, custa só dinheiro, sem energia, e um lembrete leve aparece na semana 3 se não foi feita (A) | No começo do mês, Mercadão ou Mercadinho da esquina; a ida ao Mercadão custa energia (e combustível ou passagem); a comida custa só dinheiro na hora, e os efeitos vêm do consumo nas semanas. O lembrete sai: sem rancho, a família já está no mercadinho, e o resumo diz quanto custou |
| "Cozinhar em casa" é uma tarefa barata (A) | Cozinhar é automático nas semanas de prato simples ou colorido, com a energia para cozinhar; "cozinhar junto" fica como tarefa opcional, com bem-estar |
| Barra com cinco medidores (dinheiro, saúde, energia, bem-estar e reserva) | Quatro, com o cofrinho dentro do dinheiro |
| Eventos sorteados por saco desde a semana 1, com a agenda roteirizada só no mês 1 (D) | Ano 1 inteiro roteirizado e linear; o saco volta no ano 2 |
| Três dificuldades jogáveis, com a casa inicial de cada uma (E) | Só a normal por enquanto; tranquila e apertada ficam no código como "em desenvolvimento" |
| "Melhorar todos" num grupo (E) | "Melhorar este" e "Melhorar o conjunto", em três categorias (só conjunto, peça com conjunto e só individual), e desconto de 5% só em obra |
| Casa nível 2 por R$ 20.000 (telhado, fachada, calhas e elétrica) | Casa nível 2 automática com a pintura da fachada e o telhado no nível 2; a elétrica vai para o nível 3 |
| `portas` com duas portas; `paredes_e_piso` num bem só | Porta da entrada individual e a do banheiro no conjunto dele; pintura de dentro e piso separados |
| Terreno 2 comprado pelo preço de `bens.json` | Acordo com o vizinho: entrada de R$ 4.500 e 18 parcelas de R$ 750 (R$ 18.000), sem juros |
| Cansaço de −1 de bem-estar a cada 10 de energia ou fração (regra do conteúdo 4, `energiaDaSemana`; a 003 não fixava o arredondamento) | Arredondado para baixo |
| Válvulas da dívida sem números (C) | Renegociação em 24 parcelas a 3% e promoção de +15% no ano 1 |
| Curva: primeira melhoria nos meses 1 ou 2, algo visível a cada 2 ou 3 meses, terreno 2 nos meses 12 a 18 (B) | Mantida; o balanço do ano 1 confirma para o cuidadoso (meses 1, 3, 6, 9, 10, 11 e 12, terreno no 16) e acrescenta que nenhum jogador fica mais de três meses sem melhoria visível |

## Tarefas por frente

**Conteúdo (etapa 5, nova):**
1. O roteiro do ano 1 como dado (48 semanas, com as condições declarativas).
2. Os eventos novos do roteiro em `eventos.json` e as duas versões novas de `promocao_relampago` (ruim, na rede social, e boa), todos com origem dos valores.
3. `bens.json` com os bens novos e divididos, `conjunto`, `efeito` por nível, a lista `conjuntos` com o desconto e a casa automática.
4. Os três pratos como listas de produtos, a cesta de referência para um adulto e uma criança, o acréscimo do mercadinho, o transporte da ida, o frete da volta e o catálogo de ofertas.
5. O acordo do terreno, a renegociação e a promoção, com origem.
6. Itens pequenos e baratos no roteiro, para nenhum jogador ficar mais de três meses sem melhoria visível.

**Núcleo (etapas 6 e 7):**
1. Leitor do roteiro: a semana pede os eventos ao roteiro no ano 1 e ao saco depois.
2. A escolha do mês (Mercadão ou Mercadinho da esquina), a despensa semanal, o mercadinho automático, o desperdício só da oferta em excesso e a troca da regra da cesta pela saúde por semana.
3. A compra de conjunto (cobra o que falta, desconto em obra, conquista e bem-estar uma vez) e a casa que sobe sozinha.
4. O plano sem juros fora do cartão (acordo do terreno), a renegociação e a promoção.
5. O cansaço arredondado para baixo e o teto de conforto (o bem-estar que os bens de conforto dão no mês soma no máximo +4).
6. Os robôs cuidadoso, médio e impulsivo, com os marcos do balanço do ano 1 como teste.

**Mundo e interface (etapa 2a):**
1. A barra com quatro indicadores, o cofrinho no dinheiro, o chip do dinheiro de largura fixa e a meta como régua (seção F).
2. O balão de melhoria com no máximo dois botões e a tela do conjunto com até quatro linhas de peças.
3. A tela inicial com tranquila e apertada "em desenvolvimento".
4. A plaquinha "À venda" do lote do lado com o que falta (com o núcleo 7).
5. O resumo "O que mudou nesta semana", com a cena da geladeira e do armário e os rótulos embaixo de cada objeto (seção E; o conteúdo do resumo chega com o núcleo 6).

**Compras em cartões (etapas 2 e 3):**
1. O cartão do começo do mês (Mercadão ou Mercadinho da esquina), que entra no Marco 2, com o núcleo 6.
2. O cartão da oferta, com "Levar" e "Deixar".
3. As quatro perguntas, uma por vez.
4. O resultado com os campos opcionais do contrato e a ligação ao núcleo.

**Modelos 3D (etapa 3):** as peças novas do mapa (temperos na janela, a cerca da frente separada, a fachada e o telhado em dois estados).

## Ordem

**Marco 1** (confirmado pelo autor): o rancho no Mercadão é a única forma de comprar, sem o cartão de escolha; o roteiro fixo dá a meta, a tarefa e a oferta de cada semana; a compra pesa como hoje (gasto e cobertura da cesta). Os eventos em balão e os efeitos da comida na saúde e na energia ficam para o Marco 2.

1. **Conteúdo 5 e mundo 2a, em paralelo:** os dados da decisão e a fatia mínima do Marco 1 (partida, barra de quatro com a meta como régua, balão de dois botões, só a normal). O mundo 2a lê os dados de exemplo até o conteúdo 5 chegar.
2. **Compras em cartões 2 e 3:** a oferta e as quatro perguntas do rancho no Mercadão; fecha o Marco 1.
3. **Núcleo 6:** bens em níveis com conjuntos e a casa automática, e, juntos, a escolha entre Mercadão e Mercadinho da esquina, o mercadinho automático e a despensa semanal; o leitor do roteiro do ano 1. O cartão de escolha das compras entra junto.
4. **Núcleo 7:** o acordo do terreno, a renegociação, a promoção, o cansaço e os robôs como testes do balanço, rodado de novo no fim.
5. **Mundo 2b e 3:** os eventos do roteiro em balões, o menu, as metas e o tutorial.

## Anexos

Em [`004_anexos/`](004_anexos/): o [roteiro do ano 1](004_anexos/roteiro_ano1.md) com a [tabela das 48 semanas](004_anexos/roteiro_ano1.csv), o [balanço do ano 1](004_anexos/balanco_ano1.md) com os três robôs e a [proposta das melhorias](004_anexos/melhorias.md). Onde um anexo diverge desta página, vale a página.

## Referências visuais

As pranchas aprovadas (a escolha do mês, a pergunta da semana, a oferta, o resumo da semana 3, o balão de melhoria, a meta como régua e as pranchas dos modelos) ficam em [`docs/referencias/`](../referencias/README.md). Nelas, valem os nomes desta página: os pratos da seção B e os botões "Melhorar este" e "Melhorar o conjunto"; a barra de todas segue a meta como régua (seção F).

## O que continua valendo

As regras do mês, do cartão (rotativo de 15%, parcelamento de 9,5% e teto de 100% dos encargos), da reserva (0,7% ao mês), a energia pela saúde, a volta do bem-estar para 60, os tetos de ±20 por mês, o contrato na versão 1, os juros e preços iguais em todas as dificuldades e as decisões 001, 002 e 003 no que esta não muda.
