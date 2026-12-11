# Plano: Compras em cartões, etapa 2: interface

**Status:** Em andamento
**Frente:** Compras em cartões · **Etapa:** 2

## Objetivo

A tela da compra em cartões, em DOM e CSS (sem Three.js), com teclado e toque: recebe um contêiner e uma partida das regras da etapa 1, mostra a lista, o orçamento e, item por item, os três cartões; o jogador escolhe um cartão ou pula o item; no fim, mostra as estrelas, o resumo e as explicações curtas das escolhas e devolve o resultado do contrato. A ligação ao núcleo (registro em `src/nucleo/minijogos.js`) é a etapa 3.

## Critérios de aceite

1. **Mesma partida, mesmos cartões.** Dada uma partida criada com uma semente, quando a tela é montada duas vezes e jogada com as mesmas escolhas, então cada item mostra os mesmos cartões, na mesma ordem e com os mesmos textos (nome, quanto leva, o que se paga pela lista, promoção, preço sem desconto e por kg ou litro), e os nomes batem com a lista das regras.
2. **O teclado completa a partida.** Dada a tela montada, quando o jogador usa só o teclado (Tab para chegar aos cartões e aos botões, setas para andar entre os cartões, Enter ou Espaço para escolher), então ele passa por todos os itens, chega ao fim e conclui a partida; e dado o foco num cartão, quando ele aperta as setas, Home ou End, então o foco anda entre os três cartões, dá a volta nas pontas, a página não rola e a dica das setas aparece só depois do primeiro foco pelo teclado.
3. **O toque funciona.** Dada a tela num celular de 360 px com toque, quando o jogador toca nos cartões, em pular e em voltar, então a partida chega ao fim sem a dica das setas; e todo alvo de toque (cartões, pular, voltar e concluir) tem pelo menos 44 px de altura e de largura.
4. **Resultado da tela igual ao das regras.** Dadas as escolhas de um robô (o comparador, e uma sequência com itens pulados e com voltas), quando são feitas pela tela, então o resultado devolvido pela tela (promessa e callback, chamado uma vez) é igual ao de `resultadoDaPartida` para as mesmas escolhas; e dadas as escolhas do robô comparador, quando a partida termina pela tela, então ela mostra 3 estrelas.
5. **Gasto e orçamento anunciados.** Dada a tela, quando ela abre e a cada escolha, então o gasto e o saldo ficam numa região `role="status"` que só muda quando o texto muda, o painel marca o estouro, os cartões têm nome acessível curto (nome, o que se paga pela lista e promoção) com os detalhes em `aria-describedby`, o item atual é dito como "Item n de N" e a lista diz o que foi escolhido, pulado e o item atual (`aria-current`).
6. **360 px sem rolagem horizontal.** Dada uma tela de 360 px de largura (e uma de computador, com os cartões em três colunas), quando o jogador está num item e no fim da partida, então a página não rola na horizontal.
7. **Som desligado não toca.** Dado o som desligado, quando o jogador joga a partida inteira, então nenhum `AudioContext` é criado e nenhum som começa; e dado o som ligado, quando ele escolhe, então o som toca pelo motor de som.
8. **Explicações no fim, com os números.** Dada uma partida terminada, quando a tela do fim aparece, então mostra as estrelas (com texto, ligado ao título que recebe o foco), o motivo de cada estrela com os números (quanto passou do orçamento ou quanto sobrou, os ultraprocessados contra o limite de 20%, quantos itens faltaram), a saúde da compra, o resumo e uma explicação por item, iguais às das regras, sem tom de sermão.
9. **Estado da tela puro.** Dada a partida, quando o estado da tela anda (foco, escolha, pulo, volta, fim, painel e lista), então as funções de `regras/tela.js` e `regras/rotulos.js` devolvem objetos novos congelados, não mudam o que receberam, recusam escolha depois do fim e voltar no primeiro item, e o fim vem também com tudo pulado.
10. **Movimento reduzido.** Dado o navegador com `prefers-reduced-motion: reduce`, quando os cartões aparecem, recebem foco ou o mouse passa por eles, então não há transição, animação nem deslocamento.
11. **Entrada repetida e voltar.** Dado um item na tela, quando o jogador dá clique duplo, dois toques no mesmo ponto ou segura Enter, então só um item é escolhido; e dado um item escolhido, quando ele toca em "Voltar ao item anterior" (também na tela do fim), então a última escolha é desfeita, o foco vai ao cartão que estava escolhido e o resultado final continua igual ao das regras.
12. **Sem rolagem de página, título e foco à vista.** Dada a tela em 360x640, 390x844, 1280x720 e 1920x1080, quando o jogador está num item e no fim, então a página não rola, o cartão grande fica inteiro dentro da janela, o item (título e três cartões) cabe sem rolar o meio do cartão, a cabeça ocupa até 30% da altura e, a cada escolha ou pulo, o título e o cartão com foco ficam abaixo da cabeça e dentro do meio; dado o celular deitado (640x360) ou uma tela baixa pelo teclado, quando as setas andam, então o cartão focado fica dentro do meio do cartão grande; e dado o texto a 200%, quando a cabeça passaria de 30%, então ela rola junto com o resto e o título continua visível.
13. **Erros de fora não param a tela.** Dado um motor de som que lança erro, quando o jogador escolhe, então a tela muda (o estado muda antes do som); e dado um `aoTerminar` que lança erro, quando o jogador conclui, então `terminou` resolve com o resultado mesmo assim, o callback é chamado uma vez e o foco vai ao título do fim.
14. **Desmontar no meio.** Dada uma partida em andamento, quando a tela é desmontada, então o contêiner fica vazio, `terminou` resolve com `null` (partida abandonada) e `aoTerminar` não é chamado; e dada uma partida concluída, quando é desmontada, então `terminou` continua com o resultado.
15. **Um som por evento.** Dados um motor e receitas diferentes para escolha, pulo e fim, quando o jogador joga a partida, então cada evento toca a própria receita, uma vez, depois de a tela mudar, e o último item toca só a do fim.
16. **Ids únicos e nível do título.** Dadas duas telas na mesma página, quando são montadas, então nenhum id se repete, nenhuma usa `h1` e o título da tela é `h2` (ou o nível pedido em `nivelDoTitulo`), com o do item um nível abaixo.
17. **Contraste e hover.** Dado o foco pelo teclado num cartão, em pular ou em voltar, quando o anel aparece, então tem 3 px ou mais e contraste de 4,5:1 ou mais sobre o fundo do elemento e o de fora; todo texto da tela, no item e no fim, tem 4,5:1 ou mais sobre o próprio fundo; as etiquetas têm 14 px ou mais; e dado um aparelho sem hover, quando o cartão é tocado, então ele não fica levantado.
18. **Preço possível no cartão.** Dada qualquer partida (1.500 sementes), quando uma armadilha aparece, então o preço dela cabe sozinho no orçamento, o número grande do cartão é o que o caixa cobra (nenhum valor rateado) e o que ela faz levar a mais fica escrito à vista no cartão, com o preço por kg ou litro; dado um cartão com "leve 3 pague 2", quando aparece, então mostra o que se paga de fato e quanto leva a mais ("Você paga R$ 80,00 e leva 12 (a lista pede 4)"), nenhum valor rateado, e o mesmo valor aparece na explicação do fim; e dada uma embalagem com medida no conteúdo, quando o cartão aparece, então mostra o preço por kg ou por litro, e sem medida não mostra comparação.
19. **Explicação só entre substitutos.** Dada uma escolha na limpeza, quando a explicação é montada, então ela não compara com outro produto de limpeza (detergente não é comparado com água sanitária); nas outras necessidades, compara com o cartão mais barato no caixa do mesmo nível ou menos processado.
20. **Cobertura da cesta e só dinheiro.** Dada uma partida com qualquer escolha, quando o resultado é montado (pelas regras ou pela tela), então ele traz `coberturaDaCesta` = itens comprados / itens da lista, de 0 a 1, continua válido pelo contrato e, pela decisão 003 (a compra grande é uma por mês e custa só dinheiro), só mexe no dinheiro (o gasto), na saúde da comida e na cobertura: nada de energia nem de bem-estar; a ligação ao núcleo que usa esses números é a etapa 3.
21. **Por cima do mundo, no guia de interface.** Dada a tela montada, quando ela abre, então é um diálogo modal (`role="dialog"`, `aria-modal`, nome "Compras do mês") fixo por cima do mundo, com o foco no título, o primeiro Tab no primeiro cartão e o Tab dando a volta dentro do cartão grande; usa a Nunito, as cores do tema do mundo, os botões `.botao` e o anel de foco do guia.

## Desenho

**Entrada e saída.** `montarCompras(conteiner, partida, { motor, receitas, aoTerminar, nivelDoTitulo, documento })` monta a tela e devolve `{ terminou, desmontar }`: `terminou` é uma promessa que resolve com o resultado do contrato (`resultadoDaPartida`) quando o jogador conclui na tela do fim, e `aoTerminar(resultado)` é chamado depois, num try/catch. `desmontar` antes de concluir resolve `terminou` com `null` (partida abandonada). Os ids levam um prefixo por montagem; o título da tela é `h2` por padrão. A interface importa só as regras do próprio minijogo (que importam o contrato) e `src/compartilhado/` (som e paleta); não importa o núcleo nem se registra nele.

**Estado da tela (`regras/tela.js`, puro).** `{ partida, itemAtual, foco, fim }`: `criarTela`, `moverFoco` (com volta nas pontas), `escolherNaTela` (cartão ou `null` para pular; avança o item e marca o fim no último), `voltarNaTela` (desfaz a última escolha), `painelDaTela` (gasto, orçamento, sobra ou estouro e "Item n de N") e `entradaAceita` (a trava da entrada repetida). Os textos de cada cartão e do fim saem de `regras/rotulos.js`, também puro, e a medida da embalagem de `regras/medida.js`. O DOM só desenha o estado.

**Preço no cartão (revisão do PR #15).** O cartão mostra o que o jogador paga de fato no caixa para levar o que a lista pede; no "leve 3 pague 2", com as unidades a mais ("Você paga R$ 80,00 e leva 12 (a lista pede 4)"). O custo rateado (`custoPelaListaCentavos`) continua nas regras, para o robô comparador, mas não aparece na tela: ninguém consegue pagar só a parte da lista. A explicação do fim usa o mesmo valor e a mesma construção ("você pagou R$ 80,00 e levou 12 (a lista pedia 4)"). "Por unidade" virou preço por kg ou por litro, lido da embalagem do conteúdo ("350 g", "1 litro", "barra de 90 g"); sem medida ("dúzia", "6 tabletes"), não há comparação. No desconto, o cartão mostra o preço sem desconto. A explicação compara com o cartão mais barato no caixa do mesmo nível, e não compara na limpeza (os três produtos não se substituem).

**Entrada repetida e voltar.** Tecla segurada (`event.repeat`) não ativa o botão. Clique e toque ficam travados por 300 ms depois de cada desenho (`data-pronta` marca quando a trava sai) e o clique duplo (`detail` 2 ou mais) é ignorado; a ativação pelo teclado (`detail` 0) não espera. "Voltar ao item anterior" desfaz a última escolha, também na tela do fim.

**Para a etapa 3 (decisão 003).** A compra grande é uma por mês e custa só dinheiro, sem energia: no registro, o tipo é `compras` e o custo de entrada não tem energia; quem garante "uma por mês" e o lembrete da semana 3 é o núcleo. O resultado desta etapa já está nesse formato (critério 20).

**Erros de fora.** A tela muda antes do som, e o som fica num try/catch: um motor quebrado não deixa a tela diferente do estado. `terminou` resolve antes de `aoTerminar`, que roda num try/catch. Depois de concluir, o foco vai ao título do fim.

**Tela (retomada no guia de interface).** A tela abre por cima do mundo, como os diálogos do mundo: um véu escuro e um cartão grande no centro (`role="dialog"`, `aria-modal`), com o foco no título ao abrir e o Tab preso dentro dele. O cartão tem três partes: a cabeça (título e a carteira com o gasto e o saldo numa região `role="status"`, trocada só quando o texto muda), o meio (a fila de passos da lista e o item) e o rodapé (os botões). Só o meio rola, e só se não couber; a página nunca rola. Se a cabeça passar de 30% da altura (texto a 200%), ela rola junto com o resto. A cada item novo, o meio volta ao alto. A fila de passos mostra o número de cada item (marca de escolhido e de pulado), com o nome no computador; o detalhe (": pulado", ": agora") fica para o leitor de tela. No meio, o item atual e os três cartões como `<button>` num grupo com foco itinerante (um só cartão na ordem do Tab; as setas andam entre eles; Home e End vão às pontas). No rodapé, "Voltar ao item anterior" ("Voltar" à vista no celular, com o resto para o leitor de tela) e "Pular este item". A dica das setas aparece só depois do primeiro foco pelo teclado e é a descrição do grupo de cartões; o nome acessível do cartão é curto (nome, o que se paga, promoção) e os detalhes vão em `aria-describedby`. Cada cartão mostra nome, quanto leva, o que se paga no caixa pela lista, a promoção (etiqueta "Leve 3 pague 2" ou "20% de desconto"), o preço sem desconto e o preço por kg ou litro; o destaque da loja ganha a etiqueta "Destaque da loja". Sem grupo NOVA nos cartões: aprender a reconhecer é o jogo, e o grupo aparece nas explicações do fim. Cada cartão mostra, à esquerda, as etiquetas, o nome e quanto leva; à direita (embaixo, no cartão em pé do computador), "Você paga", o valor do caixa em letra grande, o que leva a mais (em telha-escura, a pista justa da armadilha), o preço sem desconto e o por kg ou litro. No fim, à esquerda o placar (estrelas, o motivo de cada uma com os números, a saúde da compra e o resumo) e à direita as explicações; no rodapé, "Voltar ao item anterior" e "Concluir" (primário); o título do fim recebe o foco e tem as estrelas e o resumo como descrição.

**Visual.** O do guia de interface (`docs/frentes/mundo-e-interface-guia.md`), reaproveitado de `src/mundo/`: `estilos/base.css` (medidas, `.botao`, anel de foco) e `estilos/dialogos.css`, a Nunito de `interface/fontes.js`, os ícones de `interface/icones.js` e as cores de `regras/tema.js` (paleta v2), postas como `--cor-*` na raiz da tela por `interface/cores.js`. Cartões em creme com borda bege e base mais grossa, como as escolhas dos diálogos do mundo; o destaque da loja com borda amarela; etiqueta de promoção em amarelo e a do destaque em azul-escuro. No celular os cartões ficam deitados, um embaixo do outro; a partir de 40rem, em pé, em três colunas; em telas baixas, a fila de passos sai da vista e tudo fica mais fino; em 1920x1080, as letras crescem. Foco com o anel duplo do guia (branco 3 px e carvão 3 px). Etiquetas de 14 px. O cartão levanta no hover só com `@media (hover: hover)`. Com `prefers-reduced-motion: reduce`, sem transições, animação nem deslocamento. Como a tela cobre o mundo (e o botão de som dele), o canto reservado da versão anterior (`--compras-recuo-direito`) saiu.

**Som.** Pelo motor de som compartilhado (`criarMotorDeSom`), recebido nas opções: escolher, pular e terminar tocam uma receita cada, depois de a tela mudar (o último item toca só a do fim); o motor não toca nada com o som desligado. Ainda não há receitas próprias para escolha, pulo e fim: por enquanto as três usam a bolha (`RECEITA_EXEMPLO`), e as receitas são pedidas à frente de sons.

**Página de demonstração.** `interface/demo.html` e `interface/demo.js` montam o mundo de `src/mundo/` por baixo (a planta 2D, sem Three.js; com `&mundo=3d`, em 3D) e a tela por cima, com uma semente da URL (`?semente=7`); o resultado fica em `window.__resultado`. Abertos pelo `npm run dev` em `/desafio-IA_QRCODE/src/minijogos/compras-em-cartoes/interface/demo.html`. Não entram no build nem no fluxo do jogo (nenhuma entrada nova no Vite nem rota em `src/main.js`).

**Testes de navegador.** Ficam em `testes/navegador/` (`interface.test.js` e `robustez.test.js`, com o apoio em `apoio_navegador.js`) e rodam no projeto `navegador` do Vitest, que descobre `src/**/testes/navegador/` desde o commit do orquestrador no PR #15 (o projeto `unidade` os exclui, então o Chromium fica fora do gate rápido). Abrem o servidor de desenvolvimento do Vite e o Chromium; os casos de borda montam a tela direto pelo módulo na página.

## Como fazer

1. Este plano e o roadmap micro com a etapa 2 em andamento.
2. Teste de unidade de `regras/tela.js` e `regras/rotulos.js` que falha; depois as funções.
3. Teste de navegador que falha (página de demonstração, teclado, toque, resultado, 360 px, som, explicações, movimento reduzido); depois `interface/` (tela, cartão, fim, CSS e a página de demonstração).
4. Atualizar o `README.md` do minijogo (`## Arquivos`).
5. Correções da revisão do PR #15: preço possível no cartão e por kg ou litro, entrada repetida e voltar, título e foco abaixo do painel, fim com os números, erros de fora, desmontar, leitor de tela, mutações, contraste, dica das setas, foco depois de concluir, ids e nível do título, recuo do painel pela página, hover, explicação da limpeza; critérios 11 a 19.
6. Retomada depois do guia de interface (decisão 002): a tela vira um cartão grande por cima do mundo, com os estilos de `src/mundo/`, sem rolagem de página; armadilha sempre possível de pagar e de detectar (critério 18) e cobertura da cesta no resultado (critério 20); critérios 12, 17, 20 e 21.

## Pronto quando

- [x] Cada critério de aceite tem teste (também os da revisão do PR #15).
- [ ] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Mesma partida, mesmos cartões | `testes/navegador/interface.test.js` |
| 2. O teclado completa a partida | `testes/navegador/interface.test.js` e `testes/tela.test.js` (foco) |
| 3. O toque funciona | `testes/navegador/interface.test.js` |
| 4. Resultado da tela igual ao das regras | `testes/navegador/interface.test.js`, `testes/navegador/robustez.test.js` e `testes/tela.test.js` |
| 5. Gasto e orçamento anunciados | `testes/navegador/interface.test.js` e `testes/tela.test.js` (painel) |
| 6. 360 px sem rolagem horizontal | `testes/navegador/interface.test.js` |
| 7. Som desligado não toca | `testes/navegador/interface.test.js` |
| 8. Explicações no fim, com os números | `testes/navegador/interface.test.js` e `testes/rotulos.test.js` |
| 9. Estado da tela puro | `testes/tela.test.js` e `testes/rotulos.test.js` |
| 10. Movimento reduzido | `testes/navegador/interface.test.js` |
| 11. Entrada repetida e voltar | `testes/navegador/robustez.test.js` e `testes/tela.test.js` |
| 12. Título e foco à vista | `testes/navegador/robustez.test.js` |
| 13. Erros de fora não param a tela | `testes/navegador/robustez.test.js` |
| 14. Desmontar no meio | `testes/navegador/robustez.test.js` |
| 15. Um som por evento | `testes/navegador/robustez.test.js` |
| 16. Ids únicos e nível do título | `testes/navegador/robustez.test.js` |
| 17. Contraste e hover | `testes/navegador/robustez.test.js` |
| 18. Preço possível no cartão | `testes/armadilha_e_cobertura.test.js`, `testes/rotulos.test.js` e `testes/navegador/interface.test.js` |
| 19. Explicação só entre substitutos | `testes/explicacoes.test.js` |
| 20. Cobertura da cesta e só dinheiro | `testes/armadilha_e_cobertura.test.js` e `testes/navegador/interface.test.js` |
| 21. Por cima do mundo, no guia de interface | `testes/navegador/interface.test.js` e `testes/navegador/robustez.test.js` |
