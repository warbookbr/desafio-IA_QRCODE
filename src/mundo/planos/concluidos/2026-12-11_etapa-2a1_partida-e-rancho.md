# Plano: Mundo e interface, etapa 2a.1: a partida, o rancho e a barra de verdade

**Status:** Concluído (PR #27)
**Frente:** Mundo e interface · **Etapa:** 2a.1 (primeira parte da 2a)

## Objetivo

A primeira fatia jogável do Marco 1 ([decisão 004](../../../../docs/decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md), seção "Ordem"): a pessoa escolhe a dificuldade normal, faz o rancho no Mercadão (a oferta do mês e uma pergunta por semana), avança as quatro semanas vendo o que mudou, guarda no cofrinho para a meta da vez, melhora a casa com o dinheiro de verdade e vê o balanço do mês num cartão, com "Começar o mês 2". Tudo passa pelo módulo puro de partida no núcleo e fica salvo a cada ação.

## Divisão da etapa 2a

A linha 2a do roadmap da frente é grande demais para um PR revisável. Fica dividida assim:

- **2a.1 (este plano):** o módulo de partida (`src/nucleo/regras/partida.js`) com a máquina de estados da semana e o registro de ações; o save v2 (`casa-em-dia.progresso.v2`, gravado a cada ação, que guarda o registro e refaz a partida); só a dificuldade normal, com tranquila e apertada "em desenvolvimento" na tela inicial; o roteiro provisório do ano 1 no mundo (meta, tarefa e oferta de cada semana, lido até o conteúdo 5 chegar); o rancho no Mercadão (oferta com "Deixar" e "Levar" e as quatro perguntas com "Prato simples", "Prato colorido" e "Comida prática"); a barra com 4 indicadores, o cofrinho dentro do dinheiro e a meta como régua; o "!" que não cobre mais o chip do bem-estar; o cofrinho (guardar e tirar); o balão de melhoria com "Melhorar este" e "Melhorar o conjunto" e os preços de `bens.json`; o resumo "O que mudou nesta semana"; "Avançar semana", o balanço como cartão e "Começar o mês 2"; o teste de navegador que joga o mês inteiro pela API da partida.
- **2a.2 (plano seguinte):** a câmera de rua e casa (botão, atalho, toque duplo, corte com movimento reduzido e os testes dela); a plaquinha "À venda" com o que falta; a tela do conjunto com até quatro linhas de peças; a cena da geladeira e do armário no resumo, com os rótulos embaixo de cada objeto; a reserva num objeto da casa; a tarefa "Cortar a grama"; as pendências da arrumação (mapa encaixe para bem no mundo, paleta duplicada, `cena-referencia.json` enxuta, TV, cozinha e banheiro tocáveis).

Fora da 2a inteira (Marco 2): eventos em balões, efeitos da comida na saúde e na energia, o cartão de escolha Mercadão ou Mercadinho e a raspadinha. Por isso o evento urgente de exemplo (o carro quebrou) deixa de aparecer ao avançar; o diálogo continua no código para a 2b.

## Critérios de aceite

1. **Partida nova.** Dada uma semente e a dificuldade normal, quando a partida é criada, então ela está no mês 1, semana 1, na etapa do rancho, com o registro de ações vazio e o dinheiro, o cofrinho, a saúde, a energia e o bem-estar do mês do núcleo; e dada a tranquila ou a apertada, então é recusada com a mensagem "em desenvolvimento".
2. **Rancho.** Dado o mês na etapa do rancho com uma oferta no roteiro, quando a pessoa escolhe "Levar" ou "Deixar" e depois um prato por semana, de 1 a 4, então a partida aceita uma pergunta por vez (e uma semana já respondida pode ser trocada antes da quarta), o cartão mostra o total até ali (e avisa quando o dinheiro do mês não cobre), e depois da quarta resposta mostra a lista das semanas e "Pagar R$ X"; só ao pagar aplica no mês do núcleo uma compra com o preço dos quatro pratos, a ida ao Mercadão e o efeito da oferta levada, com cobertura da cesta 1, e passa para a etapa da semana; e dada uma pergunta fora de ordem, um prato desconhecido ou o rancho já feito, então a ação é recusada sem mudar nada.
3. **Avançar semana.** Dada a etapa da semana, quando a pessoa avança nas semanas 1 a 3, então o mês vai para a semana seguinte e a partida guarda o resumo "O que mudou na semana N", uma linha por efeito (indicador, causa e variação), sem linha de valor zero e com cada real contado uma vez só (a melhoria paga em parte com o cofrinho tem uma linha do dinheiro e uma do cofrinho que somam o preço); e dado o rancho por fazer, então avançar é recusado.
4. **Balanço e mês seguinte.** Dada a semana 4, quando a pessoa avança, então o mês fecha, a partida vai para a etapa do balanço com o balanço do núcleo, e o que aconteceu na semana 4 aparece num resumo antes do cartão; as linhas do cartão (com o saldo que veio do mês anterior) somam o "Sobrou"; e quando a pessoa começa o mês seguinte, então a partida está no mês 2, semana 1, na etapa do rancho, com a meta, a tarefa e a oferta do mês 2 do roteiro.
5. **Cofrinho e melhoria.** Dada a etapa da semana (depois do rancho e antes do balanço; no rancho e no balanço, guardar, tirar e melhorar são recusados), quando a pessoa guarda ou tira do cofrinho, então o dinheiro e o cofrinho mudam pelo núcleo; e quando melhora um item da casa (`{ objeto, alvos, nivel }`), então o preço vem da tabela de melhorias do roteiro, sai do dinheiro e, se faltar, do cofrinho, e o nível fica na casa da partida; e dado um preço maior que o dinheiro mais o cofrinho, um salto de nível, um objeto ou peça desconhecida, ou uma peça só de um objeto que só melhora em conjunto, então é recusado.
6. **Registro e save v2.** Dada uma partida com ações, quando ela é gravada e lida de novo, então a leitura refaz as mesmas ações e chega à mesma partida; o save grava a versão das regras e a do roteiro; e dado um texto danificado, de outra versão (do formato, das regras ou do roteiro) ou com uma ação que não vale, então a leitura começa um jogo novo com um aviso claro na tela inicial, sem apagar nada: o save antigo só sai quando a pessoa começa a partida nova.
7. **Roteiro e preços.** Dado o roteiro provisório do ano 1, quando o mundo o lê, então há 12 meses de 4 semanas com a tarefa de cada semana, a meta da vez de cada mês (a coluna `meta_da_vez` do anexo da decisão 004, menos o mês 1; veja "Diferenças em relação ao anexo") e no máximo uma oferta por mês, iguais ao anexo; e o preço da meta e das melhorias vem de `bens.json` sempre que o bem existe lá.
8. **Melhorar este e o conjunto.** Dado um objeto melhorável, quando o balão abre, então tem no máximo dois botões de compra, "Melhorar este" e "Melhorar o conjunto"; "Melhorar o conjunto" só aparece com duas ou mais peças atrasadas e cobra só o que falta; nas janelas (só conjunto, seção H) não há "Melhorar este"; e o botão que não cabe no dinheiro mais o cofrinho fica desligado com o valor que falta.
9. **Tela inicial.** Dado o jogo sem progresso salvo, quando a página abre, então aparece a tela inicial com "Normal" para começar e "Tranquila" e "Apertada" desligadas com `aria-disabled` (seguem no Tab), marcadas "Em desenvolvimento"; e dado um progresso salvo, então o jogo continua de onde parou, sem a tela inicial.
10. **Barra com 4 indicadores e a meta como régua.** Dada a partida em andamento, quando a barra aparece no celular e no computador, então mostra só Dinheiro (com o cofrinho embaixo do saldo, num chip de largura fixa), Saúde, Energia e Bem-estar, o leitor de tela lê "Dinheiro: R$ X; no cofrinho, R$ Y", e embaixo, afastada, a régua de 13 px com "Meta ·", o ícone e o nome à esquerda e "R$ X de R$ preço" à direita; e o "!" do lembrete não cobre nenhum chip da barra.
11. **Rancho, resumo e balanço na tela.** Dada a semana 1 com o rancho por fazer, quando a pessoa toca "Avançar semana" (ou o portão), então abre o cartão da oferta, centralizado, com "Deixar" e "Levar", e depois a pergunta "Semana N: o que a família vai comer?" com os três pratos, preço, corações e raios; quando avança as semanas, então aparece o cartão "O que mudou na semana N"; e na semana 4, o cartão do balanço com os números do núcleo e "Começar o mês 2". O rancho tem botão de fechar, anuncia a troca de semana ao leitor de tela e prende o foco; "Recomeçar" no menu pede confirmação.
12. **Mês inteiro no navegador.** Dado o jogo aberto num Chromium sem tela, quando um teste joga o mês inteiro pela API da partida (`window.__mundo.jogar`), então a barra, a semana e o balanço da tela batem com o estado da partida, o save fica no `localStorage` a cada ação, e recarregar a página volta ao mesmo ponto.

## Decisões

- **Partida como registro de ações.** `partida.js` guarda a semente, a dificuldade e a lista de ações; o estado é refeito aplicando as ações em ordem sobre o mês do núcleo (que só aceita uma ação por versão). O save v2 grava `{ versao: 2, versaoDoJogo, semente, dificuldade, acoes }`, em que `versaoDoJogo` junta a versão das regras da partida (`VERSAO_DAS_REGRAS`) e a do roteiro (`VERSAO_DO_ROTEIRO`): o mesmo registro só reproduz a mesma partida com as mesmas regras e os mesmos preços. Troque a versão do roteiro quando um preço mudar.
- **O roteiro entra por parâmetro.** O núcleo não guarda preço nem dado de produto; a partida recebe o roteiro (pratos, ida ao Mercadão, ofertas, metas e tarefas). O mundo passa o roteiro provisório de `src/mundo/regras/roteiro.js` até o conteúdo 5 trazer o de verdade.
- **Preços provisórios dos pratos** são os do rascunho da decisão 004, em reais inteiros a pedido da usuária: R$ 259, R$ 313 e R$ 282 por semana (o rascunho tem R$ 282,20 para a comida prática; a conta do mercadinho na seção A da decisão continua com R$ 282,20 até o conteúdo 5 fechar os números). A ida de carro custa R$ 9,00 e 10 de energia. A oferta tem um efeito em centavos no rancho: a boa abate (o fardo de feijão sai mais barato por quilo), a ruim soma.
- **A melhoria da casa** sai do saldo pela despesa do núcleo e, se faltar, do cofrinho antes; o nível fica na casa da partida (`{ alvo: nivel }`). A compra por conjuntos de verdade (desconto de obra, conquista) chega com o núcleo 6.
- **Sem efeitos da comida** nas semanas (Marco 2): a compra pesa como hoje, no gasto e na cobertura da cesta.
- **A ida ao Mercadão entra como item da compra**, não como `custoDeEntrada` (seção O): o contrato do resultado das compras no núcleo ainda não tem `custoDeEntrada`, e acrescentar o campo não é simples nesta etapa. Por isso ela conta na linha "Comida" do balanço e na cobertura da cesta. Fica para quando o núcleo ganhar o campo.
- **A tabela de melhorias** (o preço de cada nível por peça, o nome com gênero, "Sofá novo", e as janelas só em conjunto) faz parte do roteiro e entra no núcleo por parâmetro: o núcleo confere o objeto, as peças, o nível seguinte e cobra o preço da tabela. A ação não leva preço.
- **Paredes e piso:** até o conteúdo 5 separar os dois bens, as paredes de dentro ficam com a metade do preço de `paredes_e_piso` arredondada para baixo e o piso com o resto, para as duas somarem o preço inteiro.

## Diferenças em relação ao anexo e pendências

- **Meta do mês 1:** o anexo (`roteiro_ano1.csv`) põe "Fechar o mês no azul e guardar R$ 100" como meta da vez do mês 1 e "Temperos na janela" como melhoria sugerida. O código segue o texto da decisão 004 (a meta é o item): "Vasinhos de temperos", R$ 180. Os outros meses seguem a coluna `meta_da_vez`.
- **Ano 2:** depois do mês 12, `mesDoRoteiro` repete o ano 1. A decisão 004 (seção G) manda voltar ao saco sorteado no ano 2. Fica pendente até o conteúdo 5 trazer o saco.
- **Energia da ida:** com menos energia que a ida custa, a partida cobra o que resta, sem avisar. Fica como está até os efeitos da comida (Marco 2) mexerem na energia.
- **Cerca:** a seção H fala em "só a frente, 8 m, ou toda, 48 m"; o jogo vende módulo a módulo, e a meta "Cerca da frente" do mês 3 não tem compra correspondente. Registrado no roadmap da frente.

## Fora do plano, aprovado pela usuária neste PR

- O **micro-ondas** em `bens.json` (R$ 300, cozinha) e a **dica nova da raspadinha** na seção P da decisão 004 ("R$ 5 por semana dá R$ 240 no ano, quase um micro-ondas") foram pedidos pela usuária durante esta etapa e entraram num commit separado. O micro-ondas tem três níveis iguais porque o formato de `bens.json` exige exatamente três níveis; um bem de nível único precisa de mudança no formato do conteúdo e fica pendente para a frente do conteúdo. O GLB ficou como pendência em Modelos 3D.

## Avaliação dos textos (skill avaliar-nomes, sem leitor independente)

Feita só pelo agente, sem leitor sem contexto. Os textos citados na revisão do PR:

| Texto | O que um leigo entende | Problema | Ficou |
|---|---|---|---|
| "Sofá nova", "Piso nova" | Erro de digitação | Gênero fixo | "Sofá novo", "Piso novo", "Janelas novas" (tabela do roteiro) |
| "Guardado no cofrinho −R$ 50" ao tirar | Que guardou | Sinal e nome trocados (item 1) | "Guardado no cofrinho" e "Tirado do cofrinho", cada um com a linha do dinheiro e a do cofrinho |
| "Energia da semana 2 · Energia +25" | A energia da semana 2 | Repete o indicador (item 8) e fala da semana seguinte | "Descanso do fim de semana · Energia +25", no cartão "O que mudou na semana N" |
| "Salário de R$ 3.000 e a casa vazia" | A casa começa sem móveis | A casa tem móveis; o valor estava escrito à mão | "Salário de R$ 3.000 por mês", com o valor vindo do núcleo |
| "O \"por\" era o preço de sempre: nada mudou." | Nada aconteceu | Item 12 ("nada mudou") | "o café custou o mesmo" ao levar e "não era desconto" ao deixar |
| "Guardado: R$ X. No dinheiro: R$ Y." | Duas contas misturadas | Item 11 (ponto e frase) | Duas linhas: "No cofrinho" e "Dinheiro do mês" |
| "Deixar", "Levar" | Deixar ou levar a oferta | Nenhum, com o produto no cartão | Manter |
| "Ir ao Mercadão" | Ir fazer as compras | Nenhum | Manter |
| "Continuar" | Fechar o resumo e seguir | Nenhum | Manter |
| "Pagar R$ X" | Pagar as compras do mês | Nenhum | Novo, no fim do rancho |
| "Recomeçar do mês 1?" / "Continuar jogando" | Perder a partida / voltar ao jogo | Nenhum | Novo |

## Como fazer

1. Testes que falham primeiro: `src/nucleo/testes/partida.test.js`, `src/nucleo/testes/progresso_da_partida.test.js`, `src/mundo/testes/roteiro.test.js` e os novos casos em `src/mundo/testes/tela.test.js`.
2. `src/nucleo/regras/partida.js` e `progresso_da_partida.js`; `src/mundo/regras/roteiro.js` e `precos.js`; a tela ligada à partida.
3. Interface: tela inicial, barra, régua, cofrinho, rancho, resumo e balanço.
4. Teste de navegador do mês inteiro e ajuste dos testes antigos do mundo ao fluxo novo.
5. `npm run foto` das telas principais, conferidas contra `docs/referencias/`.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [x] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1 a 5 | `src/nucleo/testes/partida.test.js` |
| 6 | `src/nucleo/testes/progresso_da_partida.test.js` |
| 7 | `src/mundo/testes/roteiro.test.js` |
| 8 | `src/mundo/testes/tela.test.js` |
| 9 a 12 | `src/mundo/testes/navegador/partida.test.js` |

## Ajustes depois das fotos da revisão

- Ícones de escala: o cheio é preenchido e passa de 3:1 sobre o fundo; o vazio é só um contorno fino (1,25) e claro (bege), sem preenchimento. O vazio é decorativo, porque o número está no texto acessível do prato, e por isso fica fora de `PARES_DE_CONTRASTE_GRAFICO` (teste em `cores.test.js`).
- Total do rancho: antes da primeira escolha, a linha é "Ida ao Mercadão R$ 9" com a explicação (a oferta levada e os pratos entram quando a primeira semana é escolhida). Depois, a linha é "Total da semana 1", "Total das semanas 1 e 2", e assim por diante, até "Total do mês (4 semanas)", sempre com a ida.
- Balanço: a frase usa reais inteiros, como o resto da tela, e fala em cofrinho. Os medidores mostram a variação com sinal (em verde ou vermelho) ou "sem mudança". A energia entrou como "Energia no mês que vem": ela vem da saúde, e a energia que sobrou no mês não passa para o seguinte.
