# Plano: Mundo e interface, etapa 2a.3: o micro-ondas, a cerca da frente, a placa e a carga mais leve

**Status:** Concluído (PR #45)
**Frente:** Mundo e interface · **Etapa:** 2a.3 (terceira parte da 2a)

## Objetivo

Fechar o que o jogador vê primeiro do resto da 2a: comprar o micro-ondas, comprar a cerca da frente (a meta do mês 3), ver na placa À venda quanto falta para o terreno ao lado, e não sentir o jogo travar enquanto os modelos 3D ainda entram depois de a página ficar pronta.

## Divisão do resto da 2a

O pedido para a 2a.3 tinha também a tela do conjunto, a cena da geladeira no resumo, a reserva num objeto da casa, o toque duplo e o botão de zoom e as pendências da arrumação. Tudo junto não cabe num PR revisável. Fica assim:

- **2a.3 (este plano):** a compra do micro-ondas (núcleo aceita ir do nível 0 para o 1); a cerca vendida só a frente ou toda, e a meta "Cerca da frente" com compra; a placa À venda com a entrada do terreno e o que falta; a lentidão depois de "pronta" (medida antes e depois).
- **2a.4 (plano seguinte):** a tela do conjunto (até quatro linhas de peças) e o marcador de longe da placa; a cena da geladeira e do armário no resumo, com os rótulos; a reserva num objeto da casa; o toque duplo no chão vazio e o botão de zoom; o micro-ondas, a TV, a cozinha e o banheiro tocáveis; o mapa encaixe para bem no mundo; a paleta duplicada.

## Critérios de aceite

1. **Micro-ondas.** Dada a casa no começo do jogo, sem micro-ondas (nível 0), quando a pessoa abre o balão do fogão depois do rancho, então há o botão "Comprar micro-ondas (R$ 300)", com o preço de `bens.json`; quando toca nele, então a partida cobra R$ 300 (do dinheiro e, se faltar, do cofrinho), o micro-ondas aparece na bancada da cozinha, o aviso diz "Micro-ondas comprado: já está na bancada da cozinha." e o botão some. Dado o rancho por fazer, então o botão fica desligado com "Antes, as compras do mês"; dado o dinheiro mais o cofrinho abaixo do preço, então diz quanto falta. No núcleo, dada uma tabela de melhorias com `nivelInicial: 0` e `nivelMaximo: 1`, quando chega a ação `melhorar` no nível 1, então ela é aceita uma vez só; e dado um objeto sem esses campos, então o nível 1 continua recusado (a faixa é de 2 a 3).
2. **Cerca da frente.** Dado o balão da cerca, quando ele abre, então oferece "Melhorar a frente" (os 8 módulos da frente, R$ 480) e "Melhorar a cerca toda", sem "Melhorar este" (decisão 004, seção H); dado o mês 3, quando a pessoa compra a frente, então os 8 módulos sobem para o nível 2, o resto fica no 1 e o preço é igual ao da meta "Cerca da frente"; dada a frente feita, então "a frente" oferece o nível 3 e "a cerca toda" leva o resto ao nível 2, cobrando só os módulos que faltam. Dada a frente no nível 2 ou mais, então a meta "Cerca da frente" fica cumprida e a régua da barra mostra "Cumprida", cheia, em vez de "R$ X de R$ 480".
3. **Placa À venda.** Dada uma partida, quando a pessoa abre o balão da placa, então ele diz a entrada do terreno (R$ 4.500, a meta "terreno" do roteiro) e quanto falta contando o dinheiro e o cofrinho, ou que os dois já cobrem a entrada; nos dois casos, diz que a compra do terreno chega numa próxima versão do jogo. No terreno 2, fala do terreno nos fundos.
4. **Carga sem travar.** Dada a página pronta com os modelos 3D ainda entrando, quando chegam peças novas, então o mundo desenha no máximo um quadro de carga a cada 500 ms (e não um por peça) e cada peça espera a vez da página antes de entrar; dada a CPU 6 vezes mais lenta, quando a pessoa toca "Normal" logo depois de "pronta", então o navegador entrega ao menos uma medida do Event Timing e a resposta (da entrada do toque até o quadro seguinte, não o clique medido de fora da página da tabela abaixo) fica abaixo de 500 ms. A prova principal da melhora é a conta de quadros e de tarefas longas: o limite de 500 ms do Event Timing só vigia regressão, porque antes já dava de 240 a 360 ms. Dada uma troca de nível (uma compra), então a peça nova entra no quadro seguinte, sem esperar o lote de 500 ms. Dado um navegador sem `scheduler.yield` (Safari), então a fila cede a vez por um canal de mensagem, sem esperar quadro e sem parar com a aba escondida, e só depois de 8 ms de trabalho seguido.

## Decisões

- **A faixa de níveis fica na tabela de melhorias do roteiro** (`nivelInicial`, padrão 1, e `nivelMaximo`, padrão 3), lida por `faixaDeNiveis` no núcleo. Assim o micro-ondas (0 a 1) não é um caso especial do núcleo, e os saves antigos refazem a mesma partida.
- **A versão do roteiro não muda.** A tabela ganhou o micro-ondas, mas nenhuma ação antiga muda de resultado; trocar a versão apagaria os saves sem motivo. **Risco aceito:** um save com a compra do micro-ondas aberto por um pacote antigo (aba velha em cache, ou volta de versão) cai em "progresso danificado" e some quando a pessoa começa outra partida. O caminho de ida (save antigo no código novo) está certo.
- **Meta cumprida por compra:** a meta pode ter `cumpridaCom: { prefixo, nivel }` (só a "Cerca da frente" tem). As metas de juntar dinheiro continuam medidas pelo cofrinho.
- **A compra do micro-ondas fica no balão do fogão**, porque o micro-ondas só aparece depois de comprado e não há o que tocar antes. Tocar o micro-ondas e a cozinha fica para a 2a.4.
- **A cerca fica só com "Melhorar a frente" e "Melhorar a cerca toda"** (decisão da usuária depois da revisão do PR #45): não há melhoria módulo a módulo no balão. Saves antigos com módulos soltos continuam valendo, e os testes que precisam de um módulo só usam a API da partida.
- **O desconto de 5% da cerca toda (decisão 004, seção H) fica para depois:** a cerca toda cobra o preço cheio por módulo até a tela do conjunto (2a.4) mostrar o desconto.
- **Limite de dois botões de compra (decisão 004, seção H):** hoje o fogão tem "Melhorar este" e o micro-ondas. Se o fogão entrar num conjunto, o balão passaria a três; quando isso acontecer, o micro-ondas sai do balão do fogão para o balão do próprio micro-ondas (2a.4).
- **A cerca toda tem 52 módulos (R$ 3.120)**, não os 48 m da decisão 004: é o que a cena do Modelar tem. A frente tem 8 módulos, os 8 m da decisão. Os saves antigos com módulos soltos continuam valendo (o núcleo aceita qualquer lista de peças no mesmo nível).
- **Lentidão:** a página continua marcando "pronta" antes dos GLB (o jogador já vê e toca o mundo com as formas simples). O que pesava era um quadro inteiro desenhado por peça que entrava; agora as peças entram juntas num quadro a cada 500 ms, e a fila de carga cede a vez à página (`scheduler.yield`, ou um quadro) antes de cada peça.

## Medidas da lentidão (antes e depois)

Build de teste, Chromium sem tela, 390x844, três rodadas de cada; "clique" é do clique em "Normal" logo depois de "pronta" até o quadro seguinte, medido de fora da página.

| Medida | Antes | Depois |
|---|---|---|
| Clique, CPU 6 vezes mais lenta | 1.007, 1.070 e 962 ms | 776, 880 e 818 ms |
| Clique, CPU 12 vezes mais lenta | 1.776, 1.858 e 2.220 ms | 1.602, 1.684 e 1.566 ms |
| Tempo entre "pronta" e os modelos todos, CPU 6x | 3,2 s | 1,5 s |
| Tarefas longas (mais de 50 ms) nesse tempo, CPU 6x | 18 | 7 |
| Event Timing do clique em "Normal", CPU 6x (teste) | 240 a 360 ms | cerca de 250 ms |

Na revisão do PR #45, a fila passou a ceder só depois de 8 ms de trabalho seguido e, sem `scheduler.yield`, por um canal de mensagem; a troca de nível pede o quadro na hora.

Depois de os modelos entrarem, o mesmo clique leva cerca de 390 ms com a CPU 6x: é o custo de desenhar a cena, que fica para a etapa de desempenho.

## Como fazer

1. Testes que falham primeiro: `src/nucleo/testes/partida.test.js` (nível 0 para 1), `src/mundo/testes/tela.test.js` (micro-ondas, cerca e placa) e `src/mundo/testes/carga.test.js` (ceder a vez).
2. `partida.js` com `faixaDeNiveis`; o roteiro com o micro-ondas; `tela.js` com `ofertaDoMicroOndas`, `comprarMicroOndas`, `melhorarTrecho` e `textoDaPlaca`; o balão com os botões novos.
3. `carga.js`, `montagem.js` e `mundo3d.js` com a carga que cede a vez e junta os quadros.
4. O teste de navegador da compra e da resposta logo depois de "pronta".
5. `npm run foto` do balão do fogão e da cerca no celular e no computador.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [x] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1 | `src/nucleo/testes/partida.test.js`, `src/mundo/testes/tela.test.js`, `src/mundo/testes/navegador/partida.test.js` e `src/mundo/testes/navegador/mundo_balao.test.js` |
| 2 | `src/mundo/testes/tela.test.js`, `src/mundo/testes/navegador/partida.test.js` (compra da frente no mês 3 e "Cumprida") e `src/mundo/testes/navegador/sem_webgl.test.js` (rótulo da planta) |
| 3 | `src/mundo/testes/tela.test.js` e `src/mundo/testes/navegador/mundo_balao.test.js` |
| 4 | `src/mundo/testes/carga.test.js`, `src/mundo/testes/montagem.test.js` e `src/mundo/testes/navegador/partida.test.js` |

## Avaliação dos textos (sem leitor independente)

| Texto | O que um leigo entende | Problema | Ficou |
|---|---|---|---|
| "Comprar micro-ondas (R$ 300)" | Comprar um micro-ondas por R$ 300 | Nenhum | Novo, no balão do fogão |
| "Fica na bancada da cozinha" | Onde ele vai ficar | Nenhum | Novo |
| "Micro-ondas comprado: já está na bancada da cozinha." | Deu certo, e onde ver | Nenhum | Novo, no aviso rápido |
| "Melhorar a frente (R$ 480)" | Arrumar só a cerca da frente | Nenhum; bate com a meta "Cerca da frente" | Novo, no lugar de "Melhorar este" na cerca |
| "Melhorar a cerca toda" | Arrumar a cerca inteira | Nenhum | Novo, no lugar de "Melhorar o conjunto" na cerca |
| "A entrada é de R$ 4.500. Faltam R$ X, contando o dinheiro e o cofrinho. A compra do terreno chega numa próxima versão do jogo." | Quanto custa, quanto falta juntar e que ainda não dá para comprar | A primeira versão só dizia que a compra não existia quando o dinheiro já cobria | Novo, na placa |
| "Cumprida" (na régua da meta) | A meta do mês foi feita | Nenhum | Novo, na barra |
