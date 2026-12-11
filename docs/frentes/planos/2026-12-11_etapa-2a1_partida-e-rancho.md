# Plano: Mundo e interface, etapa 2a.1: a partida, o rancho e a barra de verdade

**Status:** Em andamento
**Frente:** Mundo e interface · **Etapa:** 2a.1 (primeira parte da 2a)

## Objetivo

A primeira fatia jogável do Marco 1 ([decisão 004](../../decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md), seção "Ordem"): a pessoa escolhe a dificuldade normal, faz o rancho no Mercadão (a oferta do mês e uma pergunta por semana), avança as quatro semanas vendo o que mudou, guarda no cofrinho para a meta da vez, melhora a casa com o dinheiro de verdade e vê o balanço do mês num cartão, com "Começar o mês 2". Tudo passa pelo módulo puro de partida no núcleo e fica salvo a cada ação.

## Divisão da etapa 2a

A linha 2a do roadmap da frente é grande demais para um PR revisável. Fica dividida assim:

- **2a.1 (este plano):** o módulo de partida (`src/nucleo/regras/partida.js`) com a máquina de estados da semana e o registro de ações; o save v2 (`casa-em-dia.progresso.v2`, gravado a cada ação, que guarda o registro e refaz a partida); só a dificuldade normal, com tranquila e apertada "em desenvolvimento" na tela inicial; o roteiro provisório do ano 1 no mundo (meta, tarefa e oferta de cada semana, lido até o conteúdo 5 chegar); o rancho no Mercadão (oferta com "Deixar" e "Levar" e as quatro perguntas com "Prato simples", "Prato colorido" e "Comida prática"); a barra com 4 indicadores, o cofrinho dentro do dinheiro e a meta como régua; o "!" que não cobre mais o chip do bem-estar; o cofrinho (guardar e tirar); o balão de melhoria com "Melhorar este" e "Melhorar o conjunto" e os preços de `bens.json`; o resumo "O que mudou nesta semana"; "Avançar semana", o balanço como cartão e "Começar o mês 2"; o teste de navegador que joga o mês inteiro pela API da partida.
- **2a.2 (plano seguinte):** a câmera de rua e casa (botão, atalho, toque duplo, corte com movimento reduzido e os testes dela); a plaquinha "À venda" com o que falta; a tela do conjunto com até quatro linhas de peças; a cena da geladeira e do armário no resumo, com os rótulos embaixo de cada objeto; a reserva num objeto da casa; a tarefa "Cortar a grama"; as pendências da arrumação (mapa encaixe para bem no mundo, paleta duplicada, `cena-referencia.json` enxuta, TV, cozinha e banheiro tocáveis).

Fora da 2a inteira (Marco 2): eventos em balões, efeitos da comida na saúde e na energia, o cartão de escolha Mercadão ou Mercadinho e a raspadinha. Por isso o evento urgente de exemplo (o carro quebrou) deixa de aparecer ao avançar; o diálogo continua no código para a 2b.

## Critérios de aceite

1. **Partida nova.** Dada uma semente e a dificuldade normal, quando a partida é criada, então ela está no mês 1, semana 1, na etapa do rancho, com o registro de ações vazio e o dinheiro, o cofrinho, a saúde, a energia e o bem-estar do mês do núcleo; e dada a tranquila ou a apertada, então é recusada com a mensagem "em desenvolvimento".
2. **Rancho.** Dado o mês na etapa do rancho com uma oferta no roteiro, quando a pessoa escolhe "Levar" ou "Deixar" e depois um prato por semana, de 1 a 4, então a partida aceita uma pergunta por vez (e uma semana já respondida pode ser trocada antes da quarta), e só na quarta resposta aplica no mês do núcleo uma compra com o preço dos quatro pratos, a ida ao Mercadão e o efeito da oferta levada, com cobertura da cesta 1, e passa para a etapa da semana; e dada uma pergunta fora de ordem, um prato desconhecido ou o rancho já feito, então a ação é recusada sem mudar nada.
3. **Avançar semana.** Dada a etapa da semana, quando a pessoa avança nas semanas 1 a 3, então o mês vai para a semana seguinte e a partida guarda o resumo "O que mudou nesta semana", uma linha por efeito (indicador, causa e variação), sem linha de valor zero; e dado o rancho por fazer, então avançar é recusado.
4. **Balanço e mês seguinte.** Dada a semana 4, quando a pessoa avança, então o mês fecha, a partida vai para a etapa do balanço com o balanço do núcleo; e quando a pessoa começa o mês seguinte, então a partida está no mês 2, semana 1, na etapa do rancho, com a meta, a tarefa e a oferta do mês 2 do roteiro.
5. **Cofrinho e melhoria.** Dada a etapa da semana, quando a pessoa guarda ou tira do cofrinho, então o dinheiro e o cofrinho mudam pelo núcleo; e quando melhora um item da casa, então o preço sai do dinheiro e, se faltar, do cofrinho, e o nível fica na casa da partida; e dado um preço maior que o dinheiro mais o cofrinho, então é recusado.
6. **Registro e save v2.** Dada uma partida com ações, quando ela é gravada e lida de novo, então a leitura refaz as mesmas ações e chega ao mesmo estado; e dado um texto danificado, de outra versão ou com uma ação que não vale, então a leitura recomeça a partida com um aviso claro e manda apagar a chave.
7. **Roteiro e preços.** Dado o roteiro provisório do ano 1, quando o mundo o lê, então há 12 meses de 4 semanas com a tarefa de cada semana, a meta da vez de cada mês e no máximo uma oferta por mês, iguais ao anexo da decisão 004; e o preço da meta e das melhorias vem de `bens.json` sempre que o bem existe lá.
8. **Melhorar este e o conjunto.** Dado um objeto melhorável, quando o balão abre, então tem no máximo dois botões de compra, "Melhorar este" e "Melhorar o conjunto"; "Melhorar o conjunto" só aparece com duas ou mais peças atrasadas e cobra só o que falta; e o botão que não cabe no dinheiro mais o cofrinho fica desligado com o valor que falta.
9. **Tela inicial.** Dado o jogo sem progresso salvo, quando a página abre, então aparece a tela inicial com "Normal" para começar e "Tranquila" e "Apertada" desligadas, marcadas "Em desenvolvimento"; e dado um progresso salvo, então o jogo continua de onde parou, sem a tela inicial.
10. **Barra com 4 indicadores e a meta como régua.** Dada a partida em andamento, quando a barra aparece no celular e no computador, então mostra só Dinheiro (com o cofrinho embaixo do saldo, num chip de largura fixa), Saúde, Energia e Bem-estar, o leitor de tela lê "Dinheiro: R$ X; no cofrinho, R$ Y", e embaixo, afastada, a régua de 13 px com "Meta ·", o ícone e o nome à esquerda e "R$ X de R$ preço" à direita; e o "!" do lembrete não cobre nenhum chip da barra.
11. **Rancho, resumo e balanço na tela.** Dada a semana 1 com o rancho por fazer, quando a pessoa toca "Avançar semana" (ou o portão), então abre o cartão da oferta, centralizado, com "Deixar" e "Levar", e depois a pergunta "Semana N: o que a família vai comer?" com os três pratos, preço, corações e raios; quando avança as semanas, então aparece o cartão "O que mudou nesta semana"; e na semana 4, o cartão do balanço com os números do núcleo e "Começar o mês 2".
12. **Mês inteiro no navegador.** Dado o jogo aberto num Chromium sem tela, quando um teste joga o mês inteiro pela API da partida (`window.__mundo.jogar`), então a barra, a semana e o balanço da tela batem com o estado da partida, o save fica no `localStorage` a cada ação, e recarregar a página volta ao mesmo ponto.

## Decisões

- **Partida como registro de ações.** `partida.js` guarda a semente, a dificuldade e a lista de ações; o estado é refeito aplicando as ações em ordem sobre o mês do núcleo (que só aceita uma ação por versão). O save v2 grava só `{ versao: 2, semente, dificuldade, acoes }`: o mesmo registro reproduz a mesma partida.
- **O roteiro entra por parâmetro.** O núcleo não guarda preço nem dado de produto; a partida recebe o roteiro (pratos, ida ao Mercadão, ofertas, metas e tarefas). O mundo passa o roteiro provisório de `src/mundo/regras/roteiro.js` até o conteúdo 5 trazer o de verdade.
- **Preços provisórios dos pratos** são os do rascunho da decisão 004 (R$ 259,00, R$ 313,00 e R$ 282,20 por semana) e a ida de carro, R$ 9,00 e 10 de energia. A oferta tem um efeito em centavos no rancho: a boa abate (o fardo de feijão sai mais barato por quilo), a ruim soma.
- **A melhoria da casa** sai do saldo pela despesa do núcleo e, se faltar, do cofrinho antes; o nível fica na casa da partida (`{ alvo: nivel }`). A compra por conjuntos de verdade (desconto de obra, conquista) chega com o núcleo 6.
- **Sem efeitos da comida** nas semanas (Marco 2): a compra pesa como hoje, no gasto e na cobertura da cesta.

## Como fazer

1. Testes que falham primeiro: `src/nucleo/testes/partida.test.js`, `src/nucleo/testes/progresso_da_partida.test.js`, `src/mundo/testes/roteiro.test.js` e os novos casos em `src/mundo/testes/tela.test.js`.
2. `src/nucleo/regras/partida.js` e `progresso_da_partida.js`; `src/mundo/regras/roteiro.js` e `precos.js`; a tela ligada à partida.
3. Interface: tela inicial, barra, régua, cofrinho, rancho, resumo e balanço.
4. Teste de navegador do mês inteiro e ajuste dos testes antigos do mundo ao fluxo novo.
5. `npm run foto` das telas principais, conferidas contra `docs/referencias/`.

## Pronto quando

- [ ] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1 a 5 | `src/nucleo/testes/partida.test.js` |
| 6 | `src/nucleo/testes/progresso_da_partida.test.js` |
| 7 | `src/mundo/testes/roteiro.test.js` |
| 8 | `src/mundo/testes/tela.test.js` |
| 9 a 12 | `src/mundo/testes/navegador/partida.test.js` |
