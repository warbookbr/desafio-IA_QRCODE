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
5. `resultadoDaPartida(partida)`: o resultado do contrato (`minijogo: "compras-em-cartoes"`), validado. O "leve 3 pague 2" vira duas linhas, as pagas e as levadas de graça (preço 0), para a soma fechar.

**Saúde:** cada item de comida vale +1 (in natura ou ingrediente culinário), 0 (processado) ou -1 (ultraprocessado ou pulado); a limpeza não conta; a variação é `sinal(soma) × round(10 × |soma| / itens de comida)`, de -10 a +10. **Estrelas:** lista completa, gasto dentro do orçamento (exige a lista completa) e ultraprocessados até 20% do gasto em comida (exige ter comprado comida); não comprar nada dá 0.

**Robôs** (`robos/robos_compras.js`): o da promoção pega toda promoção (sem promoção, o destaque); o comparador pega o menos processado e, entre esses, o de menor custo pela quantidade da lista com a promoção; o que evita promoção faz o mesmo sem nunca pegar promoção; o aleatório sorteia. Nas sementes de 1 a 200, o da promoção fica com 1 estrela em todas, o comparador com 3 em todas e pega promoção boa em 98% delas, o que evita promoção nunca passa o comparador e o aleatório fica no meio. `robos/eval.js` segue a convenção de `tools/evals.mjs` e é conferido no `npm run gates`.

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Etapas do minijogo |
| `regras/necessidades.js` | Catálogo das 11 necessidades: 3 cartões (produto e quantidade), o destaque, se é estocável e o papel do cartão natural; nível de processamento por grupo NOVA |
| `regras/lista.js` | Lista sorteada com a semente (itens, cartões com preço, custo e preço por unidade levada, destaque, armadilhas e promoções boas) e orçamento sugerido |
| `regras/partida.js` | Partida: cria pelo estado do mês, registra escolhas, avalia (gasto, estouro, saúde, estrelas) e monta o resultado do contrato |
| `regras/tela.js` | Estado da tela: item atual, foco com volta nas pontas, escolha ou pulo, fim, painel de gasto e orçamento e a lista com o que já foi escolhido |
| `regras/rotulos.js` | Textos de cada cartão (nome, quanto leva, preço no caixa, promoção, por unidade, pela lista e nome acessível), das estrelas e dos critérios |
| `regras/explicacoes.js` | Frase curta de cada escolha (grupo NOVA, conta da promoção, cartão mais barato do mesmo nível) e formato em reais |
| `interface/compras.js` | Tela da compra: `montarCompras(conteiner, partida, { motor, receitas, aoTerminar })` devolve `{ terminou, desmontar }`; painel de gasto e orçamento (`aria-live`), lista, teclado (Tab, setas, Home, End, Enter, Espaço), toque e sons de escolha, pulo e fim |
| `interface/cartoes.js` | Desenho do item: título "Item n de N", os três cartões (botões com foco itinerante e nome acessível) e "Pular este item" |
| `interface/fim.js` | Desenho do fim: estrelas, critérios, resumo e a explicação de cada escolha, com "Concluir" |
| `interface/cores.js` | Paleta de `src/compartilhado/visual/paleta.json` como variáveis CSS `--cor-*` |
| `interface/dom.js` | Ajudante que cria elementos com atributos e filhos |
| `interface/compras.css` | Estilo calmo e cartoon (só cores da paleta), 360 px em coluna e 3 colunas a partir de 40rem, foco visível, alvos de 44 px e `prefers-reduced-motion` |
| `interface/demo.html` | Página de demonstração fora do fluxo do jogo (`npm run dev`, depois `/desafio-IA_QRCODE/src/minijogos/compras-em-cartoes/interface/demo.html?semente=7`); é a página dos testes de navegador |
| `interface/demo.js` | Monta a demonstração: partida pela semente da URL, botão e motor de som e o resultado em `window.__resultado` |
| `robos/robos_compras.js` | Robôs jogadores (promoção, comparador, evita promoção e aleatório), `jogarComRobo` e `jogarComEstrategia` |
| `robos/eval.js` | Eval do minijogo para o executor dos evals: `avaliar({ semente })` e `metricasDosJogos`, com as métricas dos robôs em 200 sementes |
| `testes/apoio.js` | Estado do mês de exemplo e sementes dos testes |
| `testes/lista.test.js` | Mesma semente, mesma lista; cartões coerentes com o conteúdo; orçamento sugerido |
| `testes/promocao.test.js` | Armadilhas e promoções boas, conta em centavos, também no resultado |
| `testes/partida.test.js` | Resultado válido pelo contrato, saúde, estrelas, estouro do orçamento e regras puras |
| `testes/explicacoes.test.js` | Explicação de cada escolha e formato em reais |
| `testes/tela.test.js` | Estado da tela (foco, escolha, fim, regras puras), painel e textos dos cartões |
| `testes/navegador/interface.test.js` | Tela no Chromium (servidor de desenvolvimento do Vite): mesmos cartões, teclado, toque em 360 px, resultado igual ao das regras, 3 estrelas do comparador, `aria-live`, som desligado, explicações e movimento reduzido; `COMPRAS_SCREENSHOTS=<pasta>` salva screenshots |
| `testes/robos.test.js` | Robôs com limites fixos em 200 sementes, robôs de controle e o `robos/eval.js` (valores e limites que falham) |
| `planos/` | Planos das etapas; os concluídos vão para `planos/concluidos/` |
