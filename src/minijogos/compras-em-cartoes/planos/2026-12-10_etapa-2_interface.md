# Plano: Compras em cartões, etapa 2: interface

**Status:** Em andamento
**Frente:** Compras em cartões · **Etapa:** 2

## Objetivo

A tela da compra em cartões, em DOM e CSS (sem Three.js), com teclado e toque: recebe um contêiner e uma partida das regras da etapa 1, mostra a lista, o orçamento e, item por item, os três cartões; o jogador escolhe um cartão ou pula o item; no fim, mostra as estrelas, o resumo e as explicações curtas das escolhas e devolve o resultado do contrato. A ligação ao núcleo (registro em `src/nucleo/minijogos.js`) é a etapa 3.

## Critérios de aceite

1. **Mesma partida, mesmos cartões.** Dada uma partida criada com uma semente, quando a tela é montada duas vezes e jogada com as mesmas escolhas, então cada item mostra os mesmos cartões, na mesma ordem e com os mesmos textos (nome, preço, promoção, preço por unidade levada e custo pela lista), e os nomes batem com a lista das regras.
2. **O teclado completa a partida.** Dada a tela montada, quando o jogador usa só o teclado (Tab para chegar aos cartões e ao botão de pular, setas para andar entre os cartões, Enter ou Espaço para escolher), então ele passa por todos os itens, chega ao fim e conclui a partida; e dado o foco num cartão, quando ele aperta as setas, então o foco anda entre os três cartões e dá a volta nas pontas, sempre com foco visível.
3. **O toque funciona.** Dada a tela num celular de 360 px com toque, quando o jogador toca nos cartões e no botão de pular, então a partida chega ao fim; e todo alvo de toque (cartões, pular e concluir) tem pelo menos 44 px de altura e de largura.
4. **Resultado da tela igual ao das regras.** Dadas as escolhas de um robô (o comparador, e uma sequência com itens pulados), quando são feitas pela tela, então o resultado devolvido pela tela (promessa e callback) é igual ao de `resultadoDaPartida` para as mesmas escolhas; e dadas as escolhas do robô comparador, quando a partida termina pela tela, então ela mostra 3 estrelas.
5. **Gasto e orçamento anunciados.** Dada a tela, quando ela abre e a cada escolha ou pulo, então o gasto e o orçamento ficam visíveis numa região `aria-live` que muda com o gasto novo, os cartões têm nome acessível com o produto e o preço, e o item atual é dito como "Item n de N".
6. **360 px sem rolagem horizontal.** Dada uma tela de 360 px de largura (e uma de computador), quando o jogador está num item e no fim da partida, então a página não rola na horizontal.
7. **Som desligado não toca.** Dado o som desligado, quando o jogador joga a partida inteira, então nenhum `AudioContext` é criado e nenhum som começa; e dado o som ligado, quando ele escolhe, pula e termina, então os sons tocam pelo motor de som.
8. **Explicações no fim.** Dada uma partida terminada, quando a tela do fim aparece, então mostra as estrelas (com texto para o leitor de tela), o resumo e uma explicação por item, iguais às de `avaliarPartida`, sem tom de sermão.
9. **Estado da tela puro.** Dada a partida, quando o estado da tela anda (foco, escolha, pulo, fim), então as funções de `regras/tela.js` devolvem objetos novos congelados, não mudam o que receberam e recusam escolha depois do fim.
10. **Movimento reduzido.** Dado o navegador com `prefers-reduced-motion: reduce`, quando os cartões aparecem e recebem foco, então não há transição nem animação.

## Desenho

**Entrada e saída.** `montarCompras(conteiner, partida, { motor, receitas, aoTerminar, documento })` monta a tela e devolve `{ terminou, desmontar }`: `terminou` é uma promessa que resolve com o resultado do contrato (`resultadoDaPartida`) quando o jogador conclui na tela do fim, e `aoTerminar(resultado)` é chamado junto. A interface importa só as regras do próprio minijogo (que importam o contrato) e `src/compartilhado/` (som e paleta); não importa o núcleo nem se registra nele.

**Estado da tela (`regras/tela.js`, puro).** `{ partida, itemAtual, foco, fim }`: `criarTela`, `moverFoco` (com volta nas pontas), `escolherNaTela` (cartão ou `null` para pular; avança o item e marca o fim no último) e `painelDaTela` (gasto, orçamento, sobra ou estouro e "Item n de N"). Os textos de cada cartão (preço, promoção, por unidade, pela lista e o nome acessível) saem de `regras/rotulos.js`, também puro. O DOM só desenha o estado.

**Tela.** No topo, o painel com o gasto e o orçamento (região `aria-live="polite"`) e a lista com o que já foi escolhido. No meio, o item atual e os três cartões como `<button>` num grupo com foco itinerante (um só cartão na ordem do Tab; as setas andam entre eles; Home e End vão às pontas). Embaixo, "Pular este item". Cada cartão mostra nome, quanto leva, o preço pago no caixa, a promoção (etiqueta "Leve 3 pague 2" ou "20% de desconto"), o preço por unidade levada e o custo pela quantidade da lista; o destaque da loja ganha a etiqueta "Destaque da loja". Sem grupo NOVA nos cartões: aprender a reconhecer é o jogo, e o grupo aparece nas explicações do fim. No fim, estrelas, o que valeu cada uma, o resumo das regras, as explicações e o botão "Concluir".

**Visual.** Calmo e cartoon: cores de `src/compartilhado/visual/paleta.json` (creme, branco quente, verde, madeira, amarelo para a promoção), bordas grossas arredondadas e sombra chapada. Em telas estreitas os cartões ficam em coluna; a partir de 40rem, em três colunas. Foco visível com contorno grosso. Com `prefers-reduced-motion: reduce`, sem transições.

**Som.** Pelo motor de som compartilhado (`criarMotorDeSom`), recebido nas opções: escolher, pular e terminar tocam uma receita cada; o motor não toca nada com o som desligado. Ainda não há receitas próprias para escolha, pulo e fim: por enquanto as três usam a bolha (`RECEITA_EXEMPLO`), e as receitas são pedidas à frente de sons.

**Página de demonstração.** `interface/demo.html` e `interface/demo.js` montam a tela com uma semente da URL (`?semente=7`), o botão de som e o resultado num `<pre>`, abertos pelo `npm run dev` em `/desafio-IA_QRCODE/src/minijogos/compras-em-cartoes/interface/demo.html`. Não entram no build nem no fluxo do jogo (nenhuma entrada nova no Vite nem rota em `src/main.js`).

**Testes de navegador.** O projeto `navegador` do Vitest só descobre `tests/navegador/`, que fica fora do módulo. O teste de navegador do módulo fica em `testes/navegador/interface.test.js`, que hoje roda no projeto `unidade` (abre o servidor de desenvolvimento do Vite e o Chromium); o pedido de mover `src/**/testes/navegador/` para o projeto `navegador` vai no relatório.

## Como fazer

1. Este plano e o roadmap micro com a etapa 2 em andamento.
2. Teste de unidade de `regras/tela.js` e `regras/rotulos.js` que falha; depois as funções.
3. Teste de navegador que falha (página de demonstração, teclado, toque, resultado, 360 px, som, explicações, movimento reduzido); depois `interface/` (tela, cartão, fim, CSS e a página de demonstração).
4. Atualizar o `README.md` do minijogo (`## Arquivos`).

## Pronto quando

- [ ] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Mesma partida, mesmos cartões | `testes/navegador/interface.test.js` |
| 2. O teclado completa a partida | `testes/navegador/interface.test.js` e `testes/tela.test.js` (foco) |
| 3. O toque funciona | `testes/navegador/interface.test.js` |
| 4. Resultado da tela igual ao das regras | `testes/navegador/interface.test.js` |
| 5. Gasto e orçamento anunciados | `testes/navegador/interface.test.js` e `testes/tela.test.js` (painel) |
| 6. 360 px sem rolagem horizontal | `testes/navegador/interface.test.js` |
| 7. Som desligado não toca | `testes/navegador/interface.test.js` |
| 8. Explicações no fim | `testes/navegador/interface.test.js` |
| 9. Estado da tela puro | `testes/tela.test.js` |
| 10. Movimento reduzido | `testes/navegador/interface.test.js` |
