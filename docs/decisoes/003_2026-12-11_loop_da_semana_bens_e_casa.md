# Decisão 003: o loop da semana, os bens em níveis e a casa inicial

**Data:** 2026-12-11 · **Decidido por:** autor (as decisões do grupo F) e orquestrador (os demais grupos, por delegação do autor)

O jogo ganha o nome provisório **Casa em Dia**. Esta decisão fecha como a semana se joga, como a casa cresce e como o progresso é medido, antes de ligar o mundo ao núcleo. Ela não muda as regras do dinheiro que já existem (juros, reserva, parcelamento); muda o ritmo, os eventos, os bens e a ordem das etapas.

## A. Ritmo da semana

**Contexto.** Com 15 a 25 de energia por semana e cada partida custando 20, uma semana com pouca energia podia passar sem nenhuma decisão. O protótipo do mundo (etapa 1) mostrou a casa, mas ainda não havia um motivo claro para tocar em algo a cada semana.

**Decisão.**
- Cada semana tem uma decisão de energia (um minijogo ou uma tarefa), pelo menos um acontecimento no mundo e uma decisão de dinheiro opcional. A meta é de 1 a 3 minutos por semana.
- Tarefas baratas, sem minijogo, custam de 5 a 10 de energia: cozinhar em casa, arrumar a casa e, provisoriamente, cortar a grama. Assim, a semana com pouca energia nunca fica vazia.
- A compra grande (as compras do mês) é uma por mês e custa só dinheiro, sem energia. Se ela ainda não foi feita, um lembrete leve aparece na semana 3.
- Uma "meta da vez" fica sempre visível: guardar R$ 300, trocar a cerca, fechar o mês no azul.
- O balanço termina com um gancho para o mês seguinte.

**Consequências.** A etapa 2a do mundo traz "Avançar semana", a tarefa provisória "Cortar a grama", a meta da vez e o balanço com o gancho. O núcleo passa a conhecer tarefas, além dos minijogos, com custo de energia próprio. Quando o minijogo de cortar a grama for ligado (etapa 3a dele), ele substitui a tarefa provisória.

## B. Curva de progressão

**Contexto.** O jogo não tem fim; o que mantém o interesse é ver a casa melhorar. Sem um alvo, os preços dos bens e a renda extra poderiam deixar a primeira melhoria para muito tarde ou tornar tudo fácil demais.

**Decisão.** Na dificuldade normal, para quem joga bem e faz renda extra:
- a primeira melhoria sai no mês 1 ou 2;
- algo visível muda a cada 2 ou 3 meses;
- o terreno 2 chega perto do mês 12 a 18;
- o terreno 3 chega perto do mês 30.

A curva é medida por um robô "jogador típico" na etapa 7 do núcleo, que calibra a renda extra, a melhora de emprego e os níveis 2 baratos. Os juros não ficam mais baratos para acertar a curva.

**Consequências.** A etapa 7 do núcleo recebe a curva e o robô. Se a curva não fechar, mudam a renda extra, a melhora de emprego e o preço dos níveis 2, nunca os juros nem os preços de referência.

## C. Economia

**Contexto.** O rotativo tirava 4 de bem-estar fixos, fosse a dívida de R$ 50 ou de R$ 5.000. As opções baratas dos eventos corriam o risco de ganhar sempre. Quem caía no rotativo não tinha como sair a não ser cortando gastos.

**Decisão.**
- O peso do rotativo no bem-estar passa a ser proporcional: −1 a cada R$ 300 de dívida, de 1 a 4. Antes era −4 fixo.
- As opções baratas têm risco e desgaste reais.
- A dominância das opções é medida em cada dificuldade.
- A dívida ganha válvulas: renegociação, ajuda da família e hora extra.
- Entra a métrica de meses seguidos no rotativo.
- No patrimônio, as obras contam pelo preço, e os móveis e eletrodomésticos se depreciam.
- A renda extra paga pouco por partida, custa bem-estar e saúde e tem um teto natural: 2 a 3 vizinhos, cada um uma vez por mês.

**Consequências.** A etapa 6 do núcleo traz o peso proporcional do rotativo e a dominância por dificuldade; a etapa 7 traz a depreciação, as válvulas da dívida e a métrica do rotativo. A regra do bem-estar que diz que o rotativo vale no lugar das parcelas continua valendo, e a dívida não pode pesar duas vezes no mesmo mês.

## D. Eventos

**Contexto.** A decisão 002 tinha só leves e urgentes. Na prática, quase tudo era urgente: uma promoção relâmpago pausava o jogo como um remédio para a criança. Muitas pausas cansam, e um sorteio puro pode repetir o mesmo azar três semanas seguidas.

**Decisão.**
- Três tipos de evento:
  - **urgente:** pausa o jogo; só para saúde, quebra grave e segurança;
  - **leve:** espera e piora com o tempo; ignorar também é uma opção, com custo;
  - **oportunidade:** um balão que não pausa e expira no fim da semana.
- Os eventos que custam são sorteados por "saco", sem reposição, com um intervalo mínimo entre urgentes.
- No máximo um urgente por semana e no máximo 3 leves pendentes.
- Acontecimentos neutros ou bons aparecem quase toda semana.
- No mês 1, a agenda de eventos é roteirizada, para o tutorial.
- Pendências e efeitos em curso atravessam os meses.

**Consequências.** A etapa 6 do núcleo implementa os três tipos, o saco, a agenda do mês 1 e as pendências entre meses. A chance por semana de cada dificuldade passa a ser a proporção de eventos que custam no saco; os números finais saem dessa etapa. O saco e a ordem saem da semente da partida, para que recarregar ou fechar o mês cedo não seja atalho. O catálogo da etapa 4 do conteúdo (PR #22, aberto) classifica eventos como leves ou urgentes; os que não são de saúde, quebra grave ou segurança passam a leves ou oportunidades quando o núcleo 6 os ler. A etapa 2b do mundo mostra os três tipos em balões.

## E. Bens

**Contexto.** O núcleo 4 tem cinco melhorias soltas (horta em vasos, fogão, mesa, cama, geladeira), cada uma comprada uma vez. O mundo já desenha três níveis por item, e o conteúdo 4 traz os preços dos bens em três níveis. Faltava uma fonte única para não haver três listas de bens diferentes.

**Decisão.**
- `src/conteudo/dados/bens.json` é a fonte única de id, nível e preço. O núcleo guarda `bens: { id: nivel }`, e o mundo mapeia encaixe para bem numa tabela só, com um teste entre módulos que confere que os dois lados batem.
- As necessidades dão vantagem de dinheiro, energia ou saúde. O conforto dá um bem-estar pequeno, com retorno decrescente.
- A cerca e os portões novos (os que aparecem quando o terreno cresce) entram no nível 1, e "Melhorar todos" cobra só o que falta.
- "Libera" quer dizer "pode comprar". A exceção é a árvore, que chega sozinha.
- A horta em vasos do núcleo 4 vira o bem `temperos_na_janela`, e a horta do quintal fica no terreno 3.

**Casa inicial por dificuldade, em níveis** (0 significa que a família não tem o bem):

| Dificuldade | Começa com |
|---|---|
| Tranquila | Tudo da normal, mais geladeira e fogão no nível 2 |
| Normal | Geladeira, fogão, cama, mesa, sofá, TV e carro no nível 1 |
| Apertada | Geladeira, fogão, cama e mesa no nível 1; sem sofá, sem TV e sem carro (vai de ônibus) |

Casa, terreno, cerca, portão, caminho, janelas, portas, banheiro, cozinha e paredes e piso começam no nível 1 nas três dificuldades. Os demais bens (máquina de lavar, cortador de grama, garagem, árvore, horta, ala da casa e temperos na janela) começam em 0.

**Consequências.** A etapa 6 do núcleo começa pelo modelo de bens em níveis e pela casa inicial por dificuldade; as cinco melhorias do núcleo 4 passam para esse modelo. Até lá, a etapa 2a do mundo lê as melhorias do núcleo 4 por um adaptador que já as entrega no formato `{ id: nivel }`; quando o núcleo 6 chegar, só o adaptador muda. O bem `temperos_na_janela` entra em `bens.json` junto com a etapa 6 do núcleo. A tabela "Bens iniciais" da dificuldade, em `docs/JOGO.md`, passa a ser a tabela acima.

## F. Decisões do autor em 2026-12-11

**Contexto.** O autor reviu o visual da casa e do terreno e fechou o que estava em aberto nas pendências de design.

**Decisão.**
- A expansão da casa é uma ala lateral de quarto e sala, entre a casa e a garagem, liberada no terreno 2.
- O terreno tem 3 níveis (medidas em `docs/JOGO.md`).
- TV, cozinha e sofá têm 3 níveis.
- O banheiro é um grupo que sobe junto.
- A horta do quintal tem 3 níveis: nível 1 de 4 × 3 m com canteiros, nível 2 de 5 × 3,5 m com tela de sombreamento e nível 3 de 8 × 5 m em estufa. A tela é descrita pelo tipo, sem nome de marca.
- Uma plaquinha "À venda" marca cada área de expansão e abre a compra.
- A transparência é permitida só na tela de sombreamento e no plástico da estufa. (Em 2026-12-12 entrou a parede translúcida do banheiro: [decisão 005](005_2026-12-12_parede_translucida_do_banheiro.md).)

**Consequências.** O nível 2 da horta muda de 6 × 4 m para 5 × 3,5 m, e o texto deixa de usar o nome de marca da tela. Hoje o gate dos modelos reprova qualquer alfa menor que 1 e o guia de estilo pede peças opacas; a exceção para esses dois materiais entra com as peças da horta, na frente de Modelos 3D, junto com a mudança no gate. A cena de referência do Modelar (`src/mundo/dados/cena-referencia.json`) ainda traz a horta de 6 × 4 m e a expansão atrás da casa; ela é atualizada quando chegar a casa nova do Modelar.

## G. Câmera e toque

**Contexto.** Com a vizinhança e o terreno crescendo, o jogador precisa ver a rua e, ao mesmo tempo, o que está dentro da casa. O protótipo tem uma câmera que some com o telhado de perto, mas sem um jeito claro de alternar entre as duas vistas.

**Decisão.**
- Uma câmera só, com zoom. Afastada, ela mostra a rua e os vizinhos; aproximada sobre a casa, esconde o telhado e baixa as paredes da frente.
- Pinça e roda do mouse fazem o zoom; o toque duplo aproxima só quando cai no chão vazio; o toque simples num objeto abre o balão na hora; um botão alterna entre "Ver a casa" e "Ver a rua".
- Com movimento reduzido, a troca entre as vistas é um corte, sem animação.
- De longe, o marcador de um objeto de dentro fica sobre o telhado; tocar nele aproxima a câmera e abre o balão.
- A plaquinha "À venda" fica sempre visível e ganha um marcador quando a câmera está longe.
- Cada opção de evento aparece num botão de duas linhas (o que acontece hoje e ao longo do tempo), com ícones de necessidade que mostram se ela fica melhor, igual ou pior, e um "Ver detalhes".

**Consequências.** A etapa 2a do mundo traz a câmera de rua e casa; a 2b traz o botão de opção de evento. O guia de interface ganha a seção de câmera e toque.

## H. Minijogos e contrato

**Contexto.** Hoje o custo de energia de uma partida vem do tipo do minijogo (`compras` não gasta; `recuperacao` gasta 20). Com renda extra, lazer e tarefas, um tipo só não diz quanto cada coisa custa.

**Decisão.**
- O custo de entrada fica declarado no registro do minijogo e é cobrado pelo núcleo (`custoDeEntrada`).
- Entram os tipos `renda` e `lazer`, além de `compras` e `recuperacao`.
- `estadoDoMes` ganha os campos opcionais `bens` e `areaDeGrama`. O contrato continua na versão 1, porque os campos novos são opcionais.
- O evento da grama dos vizinhos é o convite, e o minijogo é a execução.

**Consequências.** Essas mudanças do contrato entram no começo da etapa 6 do núcleo, com o modelo de bens. A etapa 3a do cortar a grama (grama de casa) depende do núcleo 5: sem `areaDeGrama`, o minijogo usa a área do terreno nível 1, e o resultado já traz `variacaoBemEstar`; o tipo `lazer` e o `custoDeEntrada` passam a valer no registro quando o núcleo 6 chegar. A etapa 3b (vizinhos com cortador) depende do núcleo 7, que traz a renda extra.

## I. Save

**Contexto.** O progresso salvo do núcleo 5 guarda só o início do mês. Quem fecha o navegador no meio do mês perde as semanas jogadas, e o nome da chave ainda é o do minijogo antigo.

**Decisão.**
- O save guarda o início do mês mais um registro das ações do mês, reaplicadas pelas funções puras, e é gravado a cada ação.
- A chave nova é `casa-em-dia.progresso.v2`.
- A migração por versão, testada com fixtures, começa depois da publicação. Até lá, o save de outra versão recomeça a partida com um aviso, como hoje.

**Consequências.** A etapa 2a do mundo traz o save com o registro de ações, guardado pelo módulo de partida do núcleo. A chave antiga (`corrida-do-carrinho.progresso.v1`) é apagada com o aviso de versão antiga.

## J. Acessibilidade

**Contexto.** Os números da barra ficavam numa região `aria-live`, e cada mudança era lida pelo leitor de tela, o que vira ruído numa semana cheia.

**Decisão.**
- A região `aria-live` anuncia só o resumo da semana.
- O evento urgente é um `alertdialog`, com o foco no título.
- O zoom tem atalho de teclado e botão.
- Os minijogos de ação ganham um modo sem pressa.

**Consequências.** O guia de interface muda a barra e o urgente. O modo sem pressa entra no plano de cada minijogo de ação; a etapa 8 do núcleo confere a acessibilidade do jogo todo.

## K. Arquitetura

**Contexto.** O `mes.js` do núcleo já tem perto de 600 linhas, e o mundo precisaria guardar a semana em que o jogador está, quais ações fez e o que falta. Guardar isso no mundo misturaria regra com desenho.

**Decisão.**
- Um módulo puro de partida no núcleo (`src/nucleo/regras/partida.js`) guarda a máquina de estados da semana e o registro de ações. O mundo só desenha e chama ações.
- Os robôs e um teste de navegador jogam um mês inteiro pela mesma API.
- `mes.js` é dividido em arquivos de eventos e de bens.
- Evals de diversão: semanas sem decisão, meses até a primeira melhoria, meses entre melhorias, urgentes por mês e fração de escolhas não triviais.

**Consequências.** O módulo de partida é feito na etapa 2a do mundo, que por isso toca `src/nucleo/` e não roda junto com uma etapa do núcleo. A etapa 6 do núcleo depende dele, divide o `mes.js` e passa os robôs do mês para a API da partida. Os evals de diversão entram com o robô "jogador típico", na etapa 7 do núcleo.

## Ordem das etapas

- **Mundo e interface:** a etapa 2 se divide em 2a (a fatia mínima do Marco 1, sem eventos) e 2b (eventos em balões, no Marco 2).
- **Núcleo:** a etapa 6 começa pelo modelo de bens e pela casa inicial por dificuldade; a etapa 7 recebe a curva, a depreciação, as válvulas da dívida e o robô "jogador típico".
- **Cortar a grama:** a etapa 3 se divide em 3a (grama de casa, depende do núcleo 5) e 3b (vizinhos com cortador, depende do núcleo 7).
- **Marcos:** o Marco 1 usa o mundo 2a e as compras em cartões 2 e 3; o Marco 2 usa o mundo 2b, o núcleo 6 e 7, o mundo 3, o cortar a grama e o conteúdo 4.

## O que continua valendo

As regras do mês, do cartão, da reserva e da casa (núcleo 1 a 5), os juros e preços iguais em todas as dificuldades, a energia pela saúde, o contrato na versão 1, o catálogo e os preços do conteúdo, a decisão 002 (tela, estilo, semanas e bem-estar) e o fluxo por PR com revisão independente.

## Situação em 2026-12-11

- O PR #22 (conteúdo, etapa 4) teve o merge feito: o catálogo de eventos e os preços dos bens estão em `src/conteudo/dados/`. A reclassificação dos eventos que não são de saúde, quebra grave ou segurança continua com o núcleo 6 (seção D).
- A horta e a transparência (seção F) já foram resolvidas pelos Modelos 3D 2 (PR #24): a horta n2 tem 5 × 3,5 m com `tela-sombreamento`, a n3 tem 8 × 5 m com `plastico-estufa`, e o gate dos modelos aceita alfa menor que 1 só nesses dois materiais. A cena de referência do Modelar veio junto, com a ala lateral; a expansão n3 dela continua como pendência dos Modelos 3D 3.
- A decisão 004 muda parte desta (compras, eventos do ano 1, barra e melhorias); o que muda está na seção dela sobre a decisão 003.
