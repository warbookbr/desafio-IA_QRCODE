# Minijogo: Compras em cartões

As compras do mês em 2D: a lista, as opções de cada item em cartões e o orçamento. É o primeiro minijogo, para fechar o ciclo do mês cedo. Depois da corrida do carrinho, continua como modo simples, útil em celular fraco e para quem prefere jogar sem 3D.

Andamento em [`ROADMAP.md`](ROADMAP.md).

## Estrutura do módulo

| Pasta | O que guarda |
|---|---|
| `regras/` | Regras do minijogo em JavaScript puro, testadas sem navegador |
| `cena/` ou `interface/` | O que o jogador vê e os controles (aqui, `interface/`: DOM e CSS, sem Three.js) |
| `robos/` | Robôs jogadores com estratégias fixas (eval de equilíbrio) |
| `testes/` | Testes do módulo |
| `planos/` | Planos das etapas; os concluídos em `planos/concluidos/` |

Fala com o núcleo só pelo contrato (ver [`src/nucleo/README.md`](../../nucleo/README.md)); não importa outro minijogo.

## Regras

Regras puras em `regras/`, valores e motivos no [plano da etapa 1](planos/concluidos/2026-12-10_etapa-1_regras.md). Dinheiro em centavos inteiros; tudo o que as regras devolvem é congelado.

1. `criarPartida(estadoDoMes, { orcamentoCentavos, lojaSemPromocao })`: valida o estado pelo contrato e monta a lista com a `semente` dele. Devolve `{ ok: true, partida }` ou `{ ok: false, erros }`. Sem orçamento, usa o sugerido: por item, a média do custo a preço cheio dos cartões menos processados, mais 10%, arredondado para cima ao real (não depende das promoções nem de como alguém escolhe).
2. A lista tem de 6 a 8 das 11 necessidades de `regras/necessidades.js`, cada uma com 3 cartões (produto, grupo NOVA e preço de referência do conteúdo, preço por unidade levada e custo da quantidade da lista com a promoção) e um em destaque, o mais processado. Toda lista tem 2 armadilhas ("leve 3 pague 2" nos dois destaques de comida de maior custo: leva o triplo e paga o dobro) e 1 ou 2 promoções boas num cartão menos processado (desconto de 20% ou 30%, ou "leve 3 pague 2" no que não estraga: arroz ou massa e limpeza).
3. `escolher(partida, item, cartao)`: registra o cartão (ou `null` para pular). Nada é bloqueado pelo orçamento.
4. `avaliarPartida(partida)`: gasto, orçamento e estouro, gasto em comida e em ultraprocessados, saúde, estrelas e uma explicação curta por item (para a interface).
5. `resultadoDaPartida(partida)`: o resultado do contrato (`minijogo: "compras-em-cartoes"`), validado. O "leve 3 pague 2" vira duas linhas, as pagas e as levadas de graça (preço 0), para a soma fechar. Leva também `coberturaDaCesta` (`coberturaDaCesta(partida)`: itens comprados / itens da lista, de 0 a 1), campo opcional do contrato que o núcleo usa a partir da etapa 3.

**Saúde:** cada item de comida vale +1 (in natura ou ingrediente culinário), 0 (processado) ou -1 (ultraprocessado ou pulado); a limpeza não conta; a variação é `sinal(soma) × round(10 × |soma| / itens de comida)`, de -10 a +10. **Estrelas:** lista completa, gasto dentro do orçamento (exige a lista completa) e ultraprocessados até 20% do gasto em comida (exige ter comprado comida); não comprar nada dá 0.

**Robôs** (`robos/robos_compras.js`): o da promoção pega toda promoção (sem promoção, o destaque); o comparador pega o menos processado e, entre esses, o de menor custo pela quantidade da lista com a promoção; o que evita promoção faz o mesmo sem nunca pegar promoção; o aleatório sorteia. Nas sementes de 1 a 200, o da promoção fica com 1 estrela em todas, o comparador com 3 em todas e pega promoção boa em 98% delas, o que evita promoção nunca passa o comparador e o aleatório fica no meio. `robos/eval.js` segue a convenção de `tools/evals.mjs` e é conferido no `npm run gates`.

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Etapas do minijogo |
| `regras/necessidades.js` | Catálogo das 11 necessidades: 3 cartões (produto e quantidade), o destaque, se é estocável e o papel do cartão natural; nível de processamento por grupo NOVA |
| `regras/lista.js` | Lista sorteada com a semente (itens, cartões com preço, custo e preço por unidade levada, destaque, armadilhas e promoções boas) e orçamento sugerido |
| `regras/partida.js` | Partida: cria pelo estado do mês, registra escolhas, avalia (gasto, estouro, saúde, estrelas), cobertura da cesta e o resultado do contrato |
| `regras/tela.js` | Estado da tela: item atual, foco com volta nas pontas, escolha ou pulo, voltar ao item anterior, fim, painel de gasto e orçamento, a lista com o que já foi escolhido e a trava de entrada repetida (`entradaAceita`) |
| `regras/rotulos.js` | Textos de cada cartão (o que se paga de fato pela lista, em duas partes: o valor do caixa e o que leva a mais; quanto leva, promoção, preço sem desconto, por kg ou litro; nome acessível curto e descrição) e do fim (estrelas, o motivo de cada uma com os números e a saúde) |
| `regras/medida.js` | Medida da embalagem (g, kg, ml, litro) lida do conteúdo e preço por kg ou por litro; sem medida, nada |
| `regras/explicacoes.js` | Frase curta de cada escolha (grupo NOVA, conta da promoção com o que se pagou e levou, cartão mais barato no caixa do mesmo nível; na limpeza não compara) e formato em reais |
| `interface/compras.js` | Tela da compra, um cartão grande (diálogo modal) por cima do mundo, com os estilos, a fonte e os ícones de `src/mundo/`: `montarCompras(conteiner, partida, { motor, receitas, aoTerminar, nivelDoTitulo })` devolve `{ terminou, desmontar }` (`terminou` resolve com o resultado ao concluir, ou com `null` se desmontada antes; depois de concluir, a tela fica aberta até quem chamou desmontar, e `desmontar` devolve o foco a quem abriu); lista, teclado (Tab, setas, Home, End, Enter, Espaço; tecla segurada não repete), toque e clique travados até o item novo estar pronto, voltar, diálogo isolado do mundo (`interface/foco.js`), sons depois de desenhar e em try/catch |
| `interface/cartoes.js` | Desenho do item: título "Item n de N" e nome, os três cartões (produto à esquerda, conta à direita; foco itinerante, nome acessível curto e detalhes em `aria-describedby`), a dica das setas só para teclado e, no rodapé, "Voltar ao item anterior" e "Pular este item" |
| `interface/fim.js` | Desenho do fim: placar (estrelas, o motivo de cada uma com os números, saúde e resumo) e a explicação de cada escolha; no rodapé, "Voltar ao item anterior" e "Concluir" |
| `interface/cores.js` | Cores do tema do mundo (`src/mundo/regras/tema.js`, paleta v2) como variáveis CSS `--cor-*` na raiz da tela |
| `interface/dom.js` | Ajudantes que criam elementos com atributos e filhos e põem cada valor em reais num trecho que não quebra a linha |
| `interface/foco.js` | Diálogo isolado do mundo: `prenderFoco` do mundo e os casos que ele não cobre, mundo inerte, Esc segurado (a tela não fecha com ele), teclas de fora seguradas e foco devolvido a quem abriu |
| `interface/painel.js` | Cabeça do cartão grande: título e carteira (gasto e saldo numa região viva trocada só quando o texto muda), presa no alto enquanto ocupa até 30% da janela |
| `interface/compras.css` | Estilo do guia de interface: véu sobre o mundo, cartão grande com cabeça, meio (só ele rola, se precisar) e rodapé; nada de rolagem de página de 360x640 a 1920x1080; cartões deitados no celular e em pé, em três colunas, a partir de 40rem; fila de passos (só números no celular); anel de foco duplo, alvos de 44 px, etiquetas de 14 px, hover só com mouse e `prefers-reduced-motion` |
| `interface/demo.html` | Página de demonstração fora do fluxo do jogo (`npm run dev`, depois `/desafio-IA_QRCODE/src/minijogos/compras-em-cartoes/interface/demo.html?semente=7`; `&mundo=3d` põe o mundo em 3D por baixo); é a página dos testes de navegador |
| `interface/demo.js` | Monta a demonstração: o mundo de `src/mundo/` por baixo (planta 2D, ou 3D com `mundo=3d`), a partida pela semente da URL por cima e o resultado em `window.__resultado` |
| `robos/robos_compras.js` | Robôs jogadores (promoção, comparador, evita promoção e aleatório), `jogarComRobo` e `jogarComEstrategia` |
| `robos/eval.js` | Eval do minijogo para o executor dos evals: `avaliar({ semente })` e `metricasDosJogos`, com as métricas dos robôs em 200 sementes |
| `testes/apoio.js` | Estado do mês de exemplo e sementes dos testes |
| `testes/lista.test.js` | Mesma semente, mesma lista; cartões coerentes com o conteúdo; orçamento sugerido |
| `testes/promocao.test.js` | Armadilhas e promoções boas, conta em centavos, também no resultado |
| `testes/partida.test.js` | Resultado válido pelo contrato, saúde, estrelas, estouro do orçamento e regras puras |
| `testes/explicacoes.test.js` | Explicação de cada escolha e formato em reais |
| `testes/tela.test.js` | Estado da tela (foco, escolha, voltar, fim com tudo pulado, entrada repetida, saídas congeladas) e painel |
| `testes/armadilha_e_cobertura.test.js` | Armadilha sempre possível de pagar e de detectar no cartão (1.500 sementes), cobertura da cesta no resultado e resultado só em dinheiro, sem energia (decisão 003) |
| `testes/rotulos.test.js` | Medida da embalagem, textos dos cartões (armadilha sem preço impossível, valor igual ao do fim, por kg ou litro) e do fim com os números |
| `testes/navegador/apoio_navegador.js` | Servidor do Vite, Chromium, página de demonstração e ajudantes dos testes de navegador |
| `testes/navegador/robustez.test.js` | Clique duplo, toque duplo e tecla segurada, voltar, sem rolagem de página e item cabendo no cartão (360x640, 390x844, 1280x720, 1920x1080), foco à vista no celular deitado e com texto a 200%, erros de som e de callback, desmontar, som por evento, ids e nível do título, contraste do foco e de todo texto (em todos os itens de uma partida com armadilha), valor do caixa como maior texto do cartão, valores em reais sem quebra em 360 px, ícone no item pulado, Tab preso no diálogo e hover |
| `testes/navegador/dialogo.test.js` | Foco preso no diálogo (véu, Shift+Tab, Tab, Enter, fim depois de "Concluir"), Esc com o menu do mundo aberto, câmera 3D parada e inerte e foco devolvidos ao desmontar |
| `testes/navegador/interface.test.js` | Tela no Chromium (projeto `navegador`): mesmos cartões, teclado, toque em 360 px, resultado igual ao das regras, 3 estrelas do comparador, região viva, lista, som desligado, fim com os números e movimento reduzido; `COMPRAS_SCREENSHOTS=<pasta>` salva screenshots |
| `testes/robos.test.js` | Robôs com limites fixos em 200 sementes, robôs de controle e o `robos/eval.js` (valores e limites que falham) |
| `planos/` | Planos das etapas; os concluídos vão para `planos/concluidos/` |
