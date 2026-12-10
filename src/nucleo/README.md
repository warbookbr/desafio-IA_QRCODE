# Núcleo: o mês e a casa

O jogo principal: a rodada mensal, o balanço, as consequências, as melhorias da casa e o contrato que liga o mês aos minijogos. Andamento em [`ROADMAP.md`](ROADMAP.md).

## Responsabilidade

| Faz | Não faz |
|---|---|
| Renda, contas, saldo, saúde, energia, reserva, juros e balanço do mês | Não sabe como um minijogo funciona por dentro |
| Define o contrato dos minijogos e valida o resultado de cada um | Não guarda dados de produto ou preço (vêm de `src/conteudo/`) |
| Salva o progresso só no navegador | Não envia nada para fora do navegador |
| Mostra o mês: a casa, o calendário, a escolha do minijogo e o balanço (a entrada do jogo) | Não desenha a tela de um minijogo |

## Contrato dos minijogos

Fica em `contrato/` e é a única parte do núcleo que um minijogo pode importar (`import { validarResultado } from "../../../nucleo/contrato/index.js"`); o gate de arquitetura confere. É JavaScript puro, validado por código próprio, sem biblioteca. **Dinheiro sempre em centavos inteiros** (R$ 12,50 é `1250`); fração, texto, `NaN` ou número grande demais para ser exato são recusados.

**Estado do mês** (o que o núcleo entrega ao minijogo, validado e congelado):

| Campo | Tipo | Regra |
|---|---|---|
| `versaoContrato` | inteiro | Igual a `VERSAO_CONTRATO` (hoje `1`) |
| `mes` | inteiro | A partir de 1 |
| `semente` | inteiro | Semente do sorteio da partida (`src/compartilhado/regras/aleatorio.js`) |
| `saldoCentavos` | inteiro | Pode ser negativo |
| `saude` | inteiro | De 0 a 100 |
| `energia` | inteiro | De 0 a 100 |

**Resultado** (o que o minijogo devolve):

| Campo | Tipo | Regra |
|---|---|---|
| `minijogo` | texto | Identificador do minijogo: o nome da pasta em `src/minijogos/` |
| `variacaoDinheiroCentavos` | inteiro | Negativo quando gastou, positivo quando ganhou |
| `variacaoSaude` | inteiro | De `-LIMITE_VARIACAO_SAUDE` a `+LIMITE_VARIACAO_SAUDE` (hoje 10, fechado na etapa 2). No mês, a soma das variações aplicadas fica em ±`LIMITE_VARIACAO_SAUDE_MES` (20): o núcleo corta o que passar |
| `itens` | lista | Cada item: `produto` (texto), `quantidade` (inteiro a partir de 1) e `precoUnitarioCentavos` (inteiro a partir de 0); pode ser vazia |
| `resumo` | texto | Uma frase para o balanço do mês, até 200 caracteres |

Todos os campos são obrigatórios e campo desconhecido é recusado (pega erro de digitação). `validarEstadoDoMes` e `validarResultado` devolvem `{ ok: true, valor }`, com uma cópia congelada, ou `{ ok: false, erros }`, com uma mensagem em português por problema, no formato `resultado.itens[1].quantidade: precisa ser no mínimo 1; recebi 0.`

## Registro dos minijogos

Um minijogo é um objeto `{ id, nome, jogar(estadoDoMes), tipo? }`; `id` é o nome da pasta, `jogar` devolve o resultado (ou uma promessa dele) e `tipo` (núcleo 5) é `"compras"` (as compras do mês, sem custo de energia, uma vez por mês na tela) ou `"recuperacao"` (o padrão: cada partida gasta 20 de energia e só devolve a saúde que o mês tirou). `listar()` devolve `{ id, nome, tipo }`. `criarRegistro()` (em `regras/registro.js`) registra e executa: `executar(id, estadoDoMes)` valida o estado, entrega ao minijogo uma cópia congelada, valida o resultado e confere que o `minijogo` do resultado é o mesmo `id`. Devolve `{ ok: true, resultado }` ou `{ ok: false, erros }`; com `ok: false` nada do mês muda. Os minijogos do jogo ficam em `minijogos.js`, e quem acrescenta cada um é o orquestrador, no merge da frente.

## O mês

Regras puras em `regras/`, valores e justificativas no [plano da etapa 2](planos/2026-12-10_etapa-2_o-mes.md). Dinheiro em centavos inteiros.

1. `iniciarPartida({ semente })`: mês 1, saldo 0, saúde 60, energia 100, reserva 0, dívida do cartão 0 e a casa vazia.
2. `iniciarMes(inicio)`: a reserva rende, o saldo anterior (nunca negativo) recebe a renda (R$ 3.000,00), paga as contas fixas (R$ 1.595,00: aluguel, energia, água, gás, internet e celular, transporte), recebe as vantagens da casa e paga o cartão (juros, fatura do rotativo e parcela; o que não couber vira parcelamento); cada movimento vira um lançamento. Início inválido lança `RangeError` com mensagem em português.
3. `estadoParaMinijogo(mes)`: o estado do contrato, com uma semente própria do mês (`sementeDoMes`).
4. `aplicarResultado(mes, resultado, { custoEnergia })`: valida pelo contrato e devolve `{ ok: true, mes }` com saldo, saúde e energia novos (a saúde fica entre 0 e 100, e a soma das variações do mês em ±20: o que passa é cortado e aparece no balanço) ou `{ ok: false, erros }`, sem mudar o mês. `custoEnergia` (padrão 0) é a energia que a partida gasta; sem energia para ela, o resultado é recusado. A partida que gasta energia é de recuperação: só devolve o que o mês tirou (veja [O equilíbrio da saúde](#o-equilíbrio-da-saúde)).
5. `guardarNaReserva(mes, valorCentavos)`: tira do saldo e põe na reserva de emergência (no máximo o saldo). `retirarDaReserva(mes, valorCentavos)`: o contrário, sem custo (no máximo a reserva). `aplicarImprevisto(mes, { descricao, valorCentavos })`: uma despesa que sai do saldo. `comprarMelhoria(mes, { id, forma })`: compra uma melhoria da casa à vista (`"a_vista"`, com o saldo) ou parcelada no cartão (`"parcelado"`). Todos devolvem `{ ok, mes }` ou `{ ok: false, erros }`.
6. `fecharMes(mes)`: fecha o mês e devolve o balanço (renda, contas, juros e fatura do cartão, gastos, ganhos, saldo final e situação, reserva e retirado dela, imprevistos, o fechamento, saúde e faixa, energia, a casa (`melhorias`, `melhoriasCompradas`, `vantagensDaCasa` aplicadas, `parcelamentosDaCasa`, `parceladoDaCasaCentavos`, juros e parcelas da casa, `valorDasMelhoriasCentavos`), o que mais pesou, resumos e lançamentos). Se o saldo final é negativo, a reserva cobre primeiro e só o resto vai para o cartão; a situação é `positivo`, `zerado`, `coberto_pela_reserva` ou `negativo`, com uma frase em `mensagemSituacao`. No fechamento, a cesta do mês abaixo de 70% da referência tira saúde (`cestaDoMes`).
7. `inicioDoProximoMes(balanco)`: o mês seguinte herda o saldo que sobrou (nunca negativo), a saúde, a reserva, a dívida do cartão, as melhorias da casa e os planos de parcelamento delas; a energia vem da faixa de saúde. Saldo negativo e saúde 0 não encerram o jogo.

O mês segue em linha: cada versão do mês recebe uma ação só (resultado, reserva, imprevisto ou compra) (o próximo vai para o mês devolvido), um mês fechado recusa resultados em qualquer versão e o mesmo resultado não é aplicado duas vezes. A aplicação é identificada pelo próprio objeto do resultado (cada partida gera um objeto novo, como a cópia que o registro devolve); o controle fica num `WeakMap` em `regras/mes.js`, fora do mês congelado, e um mês que não veio de `iniciarMes` ou `aplicarResultado` é recusado.

Faixas de saúde: 0 a 39 ruim, 40 a 69 regular, 70 a 100 boa. Tudo o que as regras devolvem é congelado.

## As consequências

Regras puras em `regras/consequencias.js`, valores com fonte em `regras/valores_das_consequencias.js` e no [plano da etapa 3](planos/concluidos/2026-12-10_etapa-3_consequencias.md). Taxas em pontos-base (1500 é 15%) e contas só com inteiros.

| Consequência | Regra |
|---|---|
| Juros do cartão | O negativo que a reserva não cobre vira dívida do rotativo; no mês seguinte ela paga 15% (taxa média do rotativo, Banco Central, SGS 25477, outubro de 2026: 15,19% a.m.), arredondados para cima ao centavo, e a fatura é paga com o saldo. O rotativo dura um mês: o que não couber vira parcelamento a 9,5% ao mês (SGS 25478: 9,42%) em 12 parcelas fixas. Juros e encargos de uma dívida param em 100% do valor original (Lei 14.690/2023). Os pagamentos do cartão nunca deixam o saldo negativo. Se o mês fecha negativo de novo, a dívida nova já contém os juros: juros sobre juros |
| Reserva de emergência | O jogador guarda do saldo; ela rende 0,7% ao mês (poupança, SGS 195, dezembro de 2026: 0,67%), para baixo ao centavo, e cobre o saldo negativo e os imprevistos antes do cartão |
| Energia pela saúde | A faixa de saúde do fim do mês define a energia do mês seguinte: ruim 60, regular 80, boa 100. Uma partida de recuperação custa 20: cabem 3, 4 e 5 partidas |

## A casa

Regras puras em `regras/casa.js`, catálogo com a origem de cada número em `regras/valores_da_casa.js` e no [plano da etapa 4](planos/concluidos/2026-12-10_etapa-4_a-casa.md). O id de cada melhoria é o nome da âncora da peça 3D no nos-modelar.

| Id | Melhoria | Preço | Vantagem por mês |
|---|---|---|---|
| `ancora-horta` | Horta em vasos | R$ 180,00 | R$ 20,00 a menos em verduras e temperos |
| `ancora-fogao` | Fogão de 4 bocas com forno | R$ 899,00 | Saúde +1 (cozinhar em casa, Guia Alimentar) |
| `ancora-mesa` | Mesa com 4 cadeiras | R$ 650,00 | Saúde +1 (comer em companhia, Guia Alimentar) |
| `ancora-cama` | Colchão de casal novo | R$ 850,00 | Energia +20, até 100 |
| `ancora-geladeira` | Geladeira frost-free duplex, classe A na etiqueta do Inmetro | R$ 2.499,00 | R$ 30,00 a menos (R$ 20,00 de energia e R$ 10,00 de comida que não estraga, estimativa) |

- A vantagem vale do mês seguinte à compra em diante, no começo do mês: a economia é um lançamento `casa` (antes do cartão), a saúde e a energia não passam de 100 e só o bônus aplicado de fato aparece em `vantagensDaCasa` e conta no teto de ±20 do mês. Tetos por mês (`TETOS_DA_CASA`): R$ 50,00, saúde +2 e energia +20.
- À vista: a compra não deixa o saldo negativo na hora (a regra vale no momento da ação; um gasto depois pode levar o mês ao vermelho, como qualquer gasto). Para pagar com a reserva, retira-se antes.
- Parcelado: cada compra abre um plano próprio de 12 parcelas a 9,5% ao mês (`parcelamentosDaCasa`), sem mudar os outros planos nem o parcelamento da fatura; os juros de cada plano param em 100% do preço dele (Lei 14.690/2023, por dívida) e a 12ª parcela quita o que resta. A parcela que o saldo não cobre vai para o parcelamento da fatura da etapa 3. `custoDoParcelamento(preco)` mostra a parcela, a última, o total e os juros como o cartão cobra.
- Retirar da reserva e guardar com parcelas pendentes são permitidos, sem custo; guardar tudo e gastar no vermelho dá o mesmo patrimônio de não guardar.
- O balanço traz `melhorias`, `melhoriasCompradas`, `vantagensDaCasa`, os planos e os juros da casa, `retiradoDaReservaCentavos` e `valorDasMelhoriasCentavos`; o patrimônio continua financeiro e desconta o parcelado da casa.

## O equilíbrio da saúde

Regras puras em `regras/equilibrio_da_saude.js`, valores em `regras/valores_das_consequencias.js` e números no [plano da etapa 5](planos/2026-12-10_etapa-5_interface-do-mes.md). Fecham a pendência da etapa 4: com as partidas de recuperação, a saúde de todos saturava em 100 e anulava as vantagens de saúde da casa.

| Regra | Como funciona |
|---|---|
| A recuperação só devolve o que o mês tirou | A partida que gasta energia (`custoEnergia > 0`) não leva a saúde acima de `saudeMaximaDaRecuperacao`, a saúde do começo do mês com o bônus da casa; o que passou fica em `saudeCortadaPelaRecuperacao` e não conta no teto de ±20. Perdas passam inteiras; as compras (sem custo de energia) sobem a saúde como antes |
| A cesta abaixo de 70% tira saúde | A comida comprada é a soma dos itens dos resultados do mês (quantidade vezes preço). No fechamento, abaixo de 70% da cesta de referência (as compras planejadas, R$ 1.275,00: mínimo de R$ 892,50), a saúde cai `ceil(10 × falta / mínimo)`, de 1 a 10, dentro do teto de ±20 do mês. O balanço traz `cestaDoMes`: `compradaCentavos`, `referenciaCentavos`, `minimaCentavos`, `saudePedida` e `saude` (a aplicada) |

Com as duas regras, no mês 12 o paciente tem saúde 92,5 e o apressado 65,7, na média (antes, os dois tinham 100), e o paciente recebe 14,5 pontos do bônus de saúde da casa em 24 meses (antes, 0,3).

## A tela do mês

A entrada do jogo (`src/main.js`) abre a tela do mês, em `interface/` (DOM), com a cena da casa em `cena/` (Three.js) e todo o estado da tela em regras puras (`regras/tela_do_mes.js`, `regras/progresso.js`, `regras/ancoras_da_casa.js`). Plano e critérios no [plano da etapa 5](planos/2026-12-10_etapa-5_interface-do-mes.md).

- **A casa:** cena 3D provisória (céu, chão, paredes e um marcador por âncora: porta, horta, fogão, mesa, cama e geladeira), desenhada sob demanda, sem laço de animação. A melhoria comprada aparece como peça; a que falta, só o lugar. Sem WebGL, a casa é uma planta em 2D e uma faixa no topo cita o WebGL; o jogo é o mesmo. A legenda diz em texto o que tem na casa.
- **Ponto de troca do GLB:** quando a frente de Modelos 3D entregar a casa, basta pôr o caminho em `URL_DO_MODELO_DA_CASA` (`cena/casa.js`): o modelo entra por `carregarModeloCartoon` e `trocarPeloModelo` leva os marcadores para as âncoras do GLB, pelo nome (testado com um GLB falso).
- **Calendário:** um dia de compras (minijogo de tipo `"compras"`, sem custo de energia, uma vez por mês) e um dia por partida de recuperação que a energia permite (20 cada). Cada partida recebe uma semente própria (`estadoDaPartida`). Sem minijogos registrados, a tela diz que eles ainda não existem, e o mês fecha mesmo assim.
- **Balanço:** situação, dinheiro, cartão (o que foi e os juros do mês que vem), reserva, saúde (com a cesta e os cortes) e a energia do mês que vem. O mês seguinte já começa no balanço: ali o jogador guarda na reserva, retira dela e compra melhorias, à vista (com a sobra para a comida) ou parceladas (com a parcela e os juros); o mesmo painel está na casa.
- **Progresso:** `{ versao: 1, inicio }` na chave `corrida-do-carrinho.progresso.v1`, gravado no começo de cada mês (recarregar volta ao começo do mês, com os mesmos sorteios). Dado danificado, de outra versão ou numa chave antiga recomeça do mês 1 com aviso e é apagado. "Recomeçar o jogo" pede confirmação num `<dialog>`.
- **Acessibilidade:** botões e campos nativos, o botão de som no cabeçalho (o primeiro do Tab), foco visível, alvos de 44 px, `aria-live` com o que mudou e `role="alert"` nos erros, sem rolagem horizontal em 360 px e sem animação.
- **Dica:** um espaço com texto e fonte (`DICAS_PROVISORIAS`), até o conteúdo educativo novo.

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Etapas do núcleo |
| `contrato/index.js` | Contrato dos minijogos: formatos do estado do mês e do resultado, limites e validação |
| `contrato/validacao.js` | Validadores próprios (inteiro, centavos, texto, lista, objeto) com mensagens em português; copia o valor (leitura única) e valida a cópia |
| `regras/registro.js` | Registro dos minijogos: registra, lista e executa com o contrato |
| `regras/valores_do_mes.js` | Renda e contas fixas da família, em centavos e com a origem de cada número; compras de comida planejadas (DIEESE); saúde e energia iniciais |
| `regras/mes.js` | O mês: começa a partida e o mês (juros, rendimento, renda, contas e fatura), monta o estado do minijogo com a semente do mês, aplica resultados, reserva e imprevistos, fecha o mês e começa o seguinte |
| `regras/balanco.js` | Balanço do fim do mês: entradas, saídas, cartão, reserva, imprevistos, saldo, situação, fechamento, saúde, energia e o que mais pesou |
| `regras/valores_das_consequencias.js` | Juros do rotativo, rendimento da reserva, energia por faixa, custo da partida, parte mínima da cesta e saúde sem cesta, com a origem de cada número |
| `regras/consequencias.js` | Juros do cartão e rendimento da reserva em centavos inteiros, energia pela saúde, partidas que cabem e o fechamento do negativo (reserva antes do cartão) |
| `regras/valores_da_casa.js` | Catálogo da casa (id da âncora, preço e vantagem de cada melhoria, com a origem) e os tetos das vantagens |
| `regras/casa.js` | Vantagens da casa com os tetos, conferência das melhorias e dos planos, compra à vista ou parcelada, cobrança das parcelas por plano e custo do parcelamento |
| `regras/equilibrio_da_saude.js` | Equilíbrio da saúde: cesta de referência e mínima, comida comprada pelos itens, saúde pela cesta e o ganho da recuperação até a saúde do começo do mês |
| `regras/progresso.js` | Progresso salvo: chave versionada, gravar o início do mês e ler de volta, com aviso e recomeço para dado danificado ou de versão antiga |
| `regras/tela_do_mes.js` | Estado da tela do mês sem DOM: calendário, opções de minijogo (custo de energia e motivo), opções da casa (sobra para a comida e custo do parcelamento), linhas do balanço, anúncio e dicas provisórias |
| `regras/ancoras_da_casa.js` | As seis âncoras da casa (porta e as cinco melhorias), com nome, posição da casa provisória e lugar na planta 2D |
| `regras/saude.js` | Escala da saúde (0 a 100, sem passar dos limites) e faixas ruim, regular e boa |
| `robos/robos_do_mes.js` | Robôs do mês (gastador sem planejamento, equilibrado e poupador): recebem os mesmos sorteios e só a regra de decisão muda; jogam vários meses com semente, com imprevistos opcionais por mês; o poupador guarda a reserva; depois das compras, jogam as partidas de recuperação que a energia permite; o robô também recebe a casa e pode retirar da reserva e comprar melhorias; `imprevistoDoMes` troca a geladeira quebrada por outro imprevisto enquanto a geladeira está na garantia; eval em `testes/robos_do_mes.test.js` |
| `robos/robos_da_casa.js` | Robôs da casa (apressado, que compra tudo no cartão no mês 1, e paciente, que junta e compra à vista) e os de controle (cartão sem a geladeira, uma por mês, à vista sem reserva, não guarda e não compra); eval em `testes/robos_da_casa.test.js`, numa grade de cenários de 24 meses, com a saúde que não satura (núcleo 5) |
| `robos/eval.js` | Eval do núcleo para `npm run evals` (`tools/evals.mjs`): adaptador fino sobre os robôs do mês (e `sementeDoMes`, para ler os sorteios) que mede os invariantes do teste dos robôs com limites em contagem de meses, fração de partidas e margem em fração da renda, e as métricas de dinheiro dos robôs da casa (juros sobre o preço, cesta comprada, patrimônio mais a casa no mês 24) e, desde o núcleo 5, de saúde (paciente menos apressado no mês 12, bônus de saúde da casa e saúde perdida pela cesta) |
| `cena/casa.js` | Cena 3D da casa: céu, chão, casa provisória e marcadores das âncoras, desenho sob demanda e o ponto de troca pelo GLB (`ancorasDoModelo`, `trocarPeloModelo`) |
| `interface/entrada.js` | Entrada da página: confere o WebGL, liga o jogo com a cena ou a casa em 2D, põe o botão de som e marca o estado da página para a inspeção |
| `interface/jogo.js` | Controle da tela do mês: mês em andamento, ações pelas regras, progresso no `localStorage`, aviso, anúncio (`aria-live`) e a confirmação de recomeçar |
| `interface/tela_casa.js` | Tela da casa: resumo do mês, casa (cena ou planta 2D) e legenda, calendário, minijogos, dinheiro, dica e fechamento |
| `interface/tela_balanco.js` | Tela do balanço: situação, grupos do balanço, dica e o dinheiro do mês seguinte |
| `interface/painel_dinheiro.js` | Painel do dinheiro: guardar e retirar da reserva e comprar melhorias à vista ou parceladas |
| `interface/elementos.js` | Ajuda para montar o DOM sem `innerHTML`: elementos, seções com título, listas de definição e a dica |
| `interface/mes.css` | Estilo da tela do mês com a paleta: 44 px, foco visível, 360 px sem rolagem horizontal, faixa do aviso sem WebGL e movimento reduzido |
| `minijogos.js` | Lista dos minijogos do jogo (vazia até o primeiro minijogo) |
| `testes/` | Testes do módulo, descobertos sozinhos pelo `npm run teste`; `minijogo_exemplo.js` é o minijogo usado só nos testes. Os de navegador da tela do mês estão em `tests/navegador/tela_do_mes.test.js` até o projeto `navegador` descobrir `testes/navegador/` |
| `planos/` | Planos das etapas; os concluídos vão para `planos/concluidos/` |
