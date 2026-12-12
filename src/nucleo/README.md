# Núcleo: o mês e a casa

O jogo principal: a rodada mensal em 4 semanas, o balanço, as consequências, as melhorias da casa, o bem-estar, a dificuldade, o progresso salvo e o contrato que liga o mês aos minijogos. Andamento em [`ROADMAP.md`](ROADMAP.md).

## Responsabilidade

| Faz | Não faz |
|---|---|
| Renda, contas, saldo, saúde, energia, bem-estar, reserva, juros, dificuldade e balanço do mês | Não sabe como um minijogo funciona por dentro |
| Define o contrato dos minijogos e valida o resultado de cada um | Não guarda dados de produto ou preço (vêm de `src/conteudo/`) |
| Serializa e valida o progresso, que a interface salva só no navegador | Não envia nada para fora do navegador |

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
| `energia` | inteiro | De 0 a 100: a energia que dá para gastar agora, na semana |
| `bemEstar` | inteiro, **opcional** | De 0 a 100 (núcleo 5; o núcleo sempre manda) |
| `semana` | inteiro, **opcional** | De 1 a `SEMANAS_DO_MES` (4) (núcleo 5; o núcleo sempre manda) |

**Resultado** (o que o minijogo devolve):

| Campo | Tipo | Regra |
|---|---|---|
| `minijogo` | texto | Identificador do minijogo: o nome da pasta em `src/minijogos/` |
| `variacaoDinheiroCentavos` | inteiro | Negativo quando gastou, positivo quando ganhou |
| `variacaoSaude` | inteiro | De `-LIMITE_VARIACAO_SAUDE` a `+LIMITE_VARIACAO_SAUDE` (hoje 10, fechado na etapa 2). No mês, a soma das variações aplicadas fica em ±`LIMITE_VARIACAO_SAUDE_MES` (20): o núcleo corta o que passar |
| `variacaoBemEstar` | inteiro, **opcional** | De `-LIMITE_VARIACAO_BEM_ESTAR` a `+LIMITE_VARIACAO_BEM_ESTAR` (10); sem o campo, vale 0 (núcleo 5, compatível com os minijogos de antes). No mês, a soma fica em ±`LIMITE_VARIACAO_BEM_ESTAR_MES` (20) |
| `coberturaDaCesta` | número, **opcional** | De 0 a 1: a parte da lista de compras que a partida comprou (itens comprados sobre itens da lista). Só vale nos minijogos de compras: com ela, a cesta do mês é medida pelo que foi comprado, e não pelo que foi pago |
| `itens` | lista | Cada item: `produto` (texto), `quantidade` (inteiro a partir de 1) e `precoUnitarioCentavos` (inteiro a partir de 0); pode ser vazia |
| `resumo` | texto | Uma frase para o balanço do mês, até 200 caracteres |

Todos os campos são obrigatórios, menos `variacaoBemEstar` e `coberturaDaCesta` no resultado e `bemEstar` e `semana` no estado, e campo desconhecido é recusado (pega erro de digitação). A versão do contrato continua 1: os campos novos são opcionais. `validarEstadoDoMes` e `validarResultado` devolvem `{ ok: true, valor }`, com uma cópia congelada, ou `{ ok: false, erros }`, com uma mensagem em português por problema, no formato `resultado.itens[1].quantidade: precisa ser no mínimo 1; recebi 0.`

## Registro dos minijogos

Um minijogo é um objeto `{ id, nome, jogar(estadoDoMes), tipo? }`; `id` é o nome da pasta e `jogar` devolve o resultado (ou uma promessa dele). `tipo` é `"compras"` (as compras do mês, sem custo de energia) ou `"recuperacao"` (o padrão, que gasta energia); `listar()` devolve `{ id, nome, tipo }`, e `executar` devolve o tipo junto com o resultado, para o mês aplicá-lo pelo tipo. `criarRegistro()` (em `regras/registro.js`) registra e executa: `executar(id, estadoDoMes)` valida o estado, entrega ao minijogo uma cópia congelada, valida o resultado e confere que o `minijogo` do resultado é o mesmo `id`. Devolve `{ ok: true, resultado, tipo }` ou `{ ok: false, erros }`; com `ok: false` nada do mês muda. Os minijogos do jogo ficam em `minijogos.js`, e quem acrescenta cada um é o orquestrador, no merge da frente.

## O mês

Regras puras em `regras/`, valores e justificativas no [plano da etapa 2](planos/concluidos/2026-12-10_etapa-2_o-mes.md). Dinheiro em centavos inteiros.

1. `iniciarPartida({ semente, dificuldade })`: mês 1, saúde 60, energia 100, bem-estar 60, dívida do cartão 0 e o saldo, a reserva e a casa da dificuldade (padrão `"normal"`: saldo 0, reserva 0 e a casa vazia).
2. `iniciarMes(inicio)`: a reserva rende, o saldo anterior (nunca negativo) recebe a renda da dificuldade (na normal, R$ 3.000,00), paga as contas fixas (R$ 1.595,00: aluguel, energia, água, gás, internet e celular, transporte, as mesmas nas três dificuldades), recebe as vantagens da casa e paga o cartão (juros, fatura do rotativo e parcela; o que não couber vira parcelamento); cada movimento vira um lançamento. O bem-estar recebe o começo do mês (a volta para 60, a mesa, a dívida, as coisas quebradas). O mês começa na semana 1, com a primeira parcela da energia. Início inválido lança `RangeError` com mensagem em português.
3. `estadoParaMinijogo(mes)`: o estado do contrato, com uma semente própria do mês (`sementeDoMes`, a mesma em todas as semanas), a energia da semana, o bem-estar e a semana.
4. `aplicarResultado(mes, resultado, { custoEnergia, tipo })`: valida pelo contrato e devolve `{ ok: true, mes }` com saldo, saúde, bem-estar e energia novos (saúde e bem-estar ficam entre 0 e 100, e a soma do que entrou de fato no mês em cada um fica em ±20: o que passa é cortado e aparece no balanço) ou `{ ok: false, erros }`, sem mudar o mês. `custoEnergia` (padrão 0) é a energia que a partida gasta; sem energia na semana para ela, o resultado é recusado. `tipo` é o do minijogo no registro: `"compras"` (o padrão) ou `"recuperacao"`. A partida de recuperação só devolve o que o mês tirou (equilíbrio da saúde); só as compras contam na comida do mês (até o que saiu do dinheiro) e na cobertura da cesta. O resultado guarda a semana e o tipo.
5. `avancarSemana(mes)`: vai para a semana seguinte, até a 4; a energia da semana nova soma à que sobrou. Na semana 4 é recusado: o fim do mês é `fecharMes`.
6. `guardarNaReserva(mes, valorCentavos)`: tira do saldo e põe na reserva de emergência (no máximo o saldo). `retirarDaReserva(mes, valorCentavos)`: o contrário, sem custo (no máximo a reserva). `aplicarImprevisto(mes, { descricao, valorCentavos })`: uma despesa que sai do saldo. `comprarMelhoria(mes, { id, forma })`: compra uma melhoria da casa à vista (`"a_vista"`, com o saldo) ou parcelada no cartão (`"parcelado"`, só se couber no limite do cartão que sobra). Todos devolvem `{ ok, mes }` ou `{ ok: false, erros }`.
7. `fecharMes(mes)`, em qualquer semana (as que faltam passam sem partidas): a cesta abaixo de 70% da referência tira saúde e o mês fecha e devolve o balanço (renda, contas, juros e fatura do cartão, gastos, ganhos, saldo final e situação, reserva e retirado dela, imprevistos, o fechamento, saúde e faixa, energia (do mês, gasta e a que sobrou), bem-estar (inicial, final, faixa, começo do mês, corte pelo teto), `cestaDoMes`, a dificuldade e o limite do cartão disponível, a casa (`melhorias`, `melhoriasCompradas`, `vantagensDaCasa` aplicadas, `parcelamentosDaCasa`, `parceladoDaCasaCentavos`, juros e parcelas da casa, `valorDasMelhoriasCentavos`), o que mais pesou, resumos e lançamentos). Se o saldo final é negativo, a reserva cobre primeiro e só o resto vai para o cartão; a situação é `positivo`, `zerado`, `coberto_pela_reserva` ou `negativo`, com uma frase em `mensagemSituacao`.
8. `inicioDoProximoMes(balanco)`: o mês seguinte herda a dificuldade, o saldo que sobrou (nunca negativo), a saúde, o bem-estar, as coisas quebradas sem conserto, a reserva, a dívida do cartão, as melhorias da casa e os planos de parcelamento delas; a energia vem da faixa de saúde (a que sobrou se perde). Saldo negativo e saúde 0 não encerram o jogo.

O mês segue em linha: cada versão do mês recebe uma ação só (resultado, semana, reserva, imprevisto ou compra) (o próximo vai para o mês devolvido), um mês fechado recusa resultados em qualquer versão e o mesmo resultado não é aplicado duas vezes. A aplicação é identificada pelo próprio objeto do resultado (cada partida gera um objeto novo, como a cópia que o registro devolve); o controle fica num `WeakMap` em `regras/mes.js`, fora do mês congelado, e um mês que não veio de `iniciarMes` ou `aplicarResultado` é recusado.

Faixas de saúde: 0 a 39 ruim, 40 a 69 regular, 70 a 100 boa. Tudo o que as regras devolvem é congelado.

## A partida

Regras puras em `regras/partida.js` (mundo 2a.1, [plano](../../docs/frentes/planos/concluidos/2026-12-11_etapa-2a1_partida-e-rancho.md)). `criarPartida({ semente, dificuldade }, roteiro)` (só a normal; tranquila e apertada são recusadas como "em desenvolvimento") e `jogar(partida, acao)` devolvem `{ ok, partida }` ou `{ ok: false, erros }`. A partida guarda o registro das ações aceitas (`oferta`, `prato`, `pagar`, `avancar`, `guardar`, `tirar`, `melhorar`, `cortarGrama`, `comecarMes`) e passa pelas etapas `rancho` (a oferta, um prato por semana, que pode ser trocado até pagar, e `pagar`, que lança a compra no mês com a ida ao Mercadão e a cobertura da cesta 1; `totalDoRancho` diz o total e se o dinheiro cobre), `semana` (avançar guarda o resumo da semana, uma linha por efeito, sem valor zero; cofrinho, melhoria e `cortarGrama` só valem aqui; `cortarGrama`, da 2a.2, gasta a energia e dá o bem-estar do `roteiro.cortarGrama` (até o teto do mês; no teto é recusada), uma vez por semana, como tarefa da casa (`aplicarTarefa` em `mes.js`, guardada em `mes.tarefas`, fora dos lançamentos e dos resultados de minijogo), até o minijogo chegar) e `balanco` (o mês fechou; o resumo da semana 4, se houver, vem junto). A melhoria (`{ objeto, alvos, nivel }`) sobe cada peça um nível, cobra o preço da tabela de melhorias do roteiro, sai do saldo e, se faltar, do cofrinho, e o nível fica em `casa` (`{ alvo: nivel }`). `refazerPartida({ semente, dificuldade, acoes }, roteiro)` refaz o estado; o save v2 (`regras/progresso_da_partida.js`, chave `casa-em-dia.progresso.v2`) grava o registro com a versão das regras e a do roteiro, e um save que não serve vira jogo novo com aviso, sem apagar nada. O roteiro (versão, pratos, ida, a tarefa provisória da grama, metas, tarefas, ofertas e tabela de melhorias) entra por parâmetro; o do jogo é o provisório do mundo até o conteúdo 5.

## As consequências

Regras puras em `regras/consequencias.js`, valores com fonte em `regras/valores_das_consequencias.js` e no [plano da etapa 3](planos/concluidos/2026-12-10_etapa-3_consequencias.md). Taxas em pontos-base (1500 é 15%) e contas só com inteiros.

| Consequência | Regra |
|---|---|
| Juros do cartão | O negativo que a reserva não cobre vira dívida do rotativo; no mês seguinte ela paga 15% (taxa média do rotativo, Banco Central, SGS 25477, outubro de 2026: 15,19% a.m.), arredondados para cima ao centavo, e a fatura é paga com o saldo. O rotativo dura um mês: o que não couber vira parcelamento a 9,5% ao mês (SGS 25478: 9,42%) em 12 parcelas fixas. Juros e encargos de uma dívida param em 100% do valor original (Lei 14.690/2023). Os pagamentos do cartão nunca deixam o saldo negativo. Se o mês fecha negativo de novo, a dívida nova já contém os juros: juros sobre juros |
| Reserva de emergência | O jogador guarda do saldo; ela rende 0,7% ao mês (poupança, SGS 195, dezembro de 2026: 0,67%), para baixo ao centavo, e cobre o saldo negativo e os imprevistos antes do cartão |
| Energia pela saúde | A faixa de saúde do fim do mês define a energia do mês seguinte: ruim 60, regular 80, boa 100. Uma partida de recuperação custa 20: cabem 3, 4 e 5 partidas |

## As semanas, o bem-estar e a dificuldade

Regras puras do núcleo 5, valores e justificativas no [plano da etapa 5](planos/concluidos/2026-12-10_etapa-5_semanas-bem-estar-e-dificuldade.md).

- **Semanas** (`regras/semanas.js`): o mês tem 4 semanas. A energia do mês (60, 80 ou 100 pela faixa de saúde, mais a cama, até 100) chega em 4 parcelas que somam o total (15, 20 ou 25 por semana); a que sobra passa para a semana seguinte, nunca para o mês seguinte. A partida custa 20: quem joga tudo faz 3, 4 ou 5 partidas no mês, como antes. Compras, reserva, imprevistos e melhorias valem em qualquer semana.
- **Bem-estar** (`regras/bem_estar.js`, `regras/valores_do_bem_estar.js`): de 0 a 100, começa em 60; faixas baixo (0 a 39), médio (40 a 69) e alto (70 a 100). No começo do mês, primeiro o medidor anda 10% do caminho até 60 (para não saturar: com a mesa e sem dívida, para em 80); depois a mesa dá +2, o rotativo tira 4 (ou, sem ele, as parcelas em aberto tiram 1 a cada R$ 500,00 da parcela do mês, de 1 a 4) e cada coisa quebrada sem conserto tira 2 (até 3, campo `quebradosSemConserto` do início, gancho da etapa 6). Os resultados trazem `variacaoBemEstar`. Tudo no teto de ±20 do mês, que conta só o que entrou de fato (com 100, um +10 não gasta o teto). Ainda não tem consequência em outro medidor.
- **Dificuldade** (`regras/dificuldade.js`, `regras/valores_da_dificuldade.js`):

| | Tranquila | Normal | Apertada |
|---|---|---|---|
| Salário | R$ 3.800,00 | R$ 3.000,00 | R$ 2.600,00 |
| Dinheiro e reserva iniciais | R$ 500,00 e R$ 1.000,00 | zero | zero |
| Casa inicial | Fogão e geladeira | Vazia | Vazia |
| Limite do cartão | R$ 8.000,00 | R$ 6.000,00 | R$ 2.000,00 |
| Eventos (chance por semana, intensidade) | 5%, 75% | 10%, 100% | 15%, 125% |

  Juros, contas, preços e a cesta são os mesmos. O limite vale para as melhorias parceladas (`limiteDisponivelCentavos`, pelo saldo devedor dos planos); o negativo do fim do mês vai para o cartão mesmo acima dele e deixa o disponível em zero. Por desenho, comprar à vista e depois fechar no vermelho leva ao cartão uma dívida acima do limite: não é vantagem (rotativo a 15% e −4 de bem-estar), e o balanço da interface deve dizer que o negativo foi para o cartão acima do limite. Os eventos são só o parâmetro, para a etapa 6. Na apertada, a lição de dinheiro vale; a saúde (que depende da margem sobre a cesta mínima) e o bem-estar do paciente contra o apressado só são acompanhados no eval; o aperto maior virá dos eventos.
- **Equilíbrio da saúde** (`regras/equilibrio_da_saude.js`, `regras/valores_do_equilibrio.js`): a partida de recuperação (o `tipo` do registro) não leva a saúde acima da do começo do mês com o bônus da casa (o corte fica em `saudeCortadaPelaRecuperacao`); no fechamento, a cesta abaixo de 70% tira saúde, dentro do teto de ±20 (`cestaDoMes` no balanço). Se alguma compra informou `coberturaDaCesta`, a cesta é a soma das coberturas (mais a parte da referência que as compras sem cobertura pagaram, até 1) e a saúde cai `ceil(10 × (70% − parte) / 70%)`; senão, é a comida comprada (os itens das compras, até o que saiu do dinheiro) contra a referência, e abaixo de R$ 892,50 cai `ceil(10 × falta / 892,50)`. O minijogo de compras precisa devolver `coberturaDaCesta = itens comprados / itens da lista` e ser registrado com `tipo: "compras"`.
- **Progresso salvo** (`regras/progresso.js`): `gravarProgresso(inicio)` devolve o texto `{ "versao": 1, "inicio": ... }` para a chave `corrida-do-carrinho.progresso.v1` (recusa um início inválido); `lerProgresso({ texto, chavesAntigas })` devolve `{ inicio, aviso, apagar }`: o início validado por `iniciarMes`, ou `null` com um aviso claro quando o dado está corrompido ou é de outra versão, e as chaves a apagar. Nunca lança erro (nem sem argumento). Quem lê e grava o `localStorage` é a interface. Recarregar volta ao começo do mês com os mesmos sorteios; a etapa 6 sorteia o evento de cada semana pela semente do mês mais a semana, e `fecharMes` sorteia os das semanas que faltam (plano da etapa 5).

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

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Etapas do núcleo |
| `contrato/index.js` | Contrato dos minijogos: formatos do estado do mês e do resultado, limites e validação |
| `contrato/validacao.js` | Validadores próprios (inteiro, número, centavos, texto, lista, objeto, opcional) com mensagens em português; copia o valor (leitura única) e valida a cópia |
| `regras/registro.js` | Registro dos minijogos: registra, lista e executa com o contrato |
| `regras/valores_do_mes.js` | Renda e contas fixas da família, em centavos e com a origem de cada número; compras de comida planejadas (DIEESE); saúde e energia iniciais |
| `regras/mes.js` | O mês: começa a partida (na dificuldade) e o mês (juros, rendimento, renda, contas, fatura e o bem-estar do começo), monta o estado do minijogo com a semente do mês, avança as semanas, aplica resultados (saúde, bem-estar e energia), reserva, imprevistos e compras, fecha o mês (com a cesta) e começa o seguinte |
| `regras/balanco.js` | Balanço do fim do mês: entradas, saídas, cartão e limite, reserva, imprevistos, saldo, situação, fechamento, saúde e cesta, energia, bem-estar, semanas e o que mais pesou |
| `regras/valores_das_consequencias.js` | Juros do rotativo, rendimento da reserva, energia por faixa e custo da partida, com a origem de cada número |
| `regras/consequencias.js` | Juros do cartão e rendimento da reserva em centavos inteiros, energia pela saúde, partidas que cabem e o fechamento do negativo (reserva antes do cartão) |
| `regras/valores_da_casa.js` | Catálogo da casa (id da âncora, preço e vantagem de cada melhoria, com a origem) e os tetos das vantagens |
| `regras/casa.js` | Vantagens da casa com os tetos, conferência das melhorias e dos planos, compra à vista ou parcelada, cobrança das parcelas por plano e custo do parcelamento |
| `regras/valores_do_equilibrio.js` | Parte mínima da cesta (70% da referência) e a saúde que o mês perde sem comida, com a origem (núcleo 5) |
| `regras/equilibrio_da_saude.js` | Equilíbrio da saúde: a recuperação só devolve o que o mês tirou e a cesta abaixo de 70% (pela cobertura da lista ou pelo dinheiro) tira saúde |
| `regras/semanas.js` | As 4 semanas do mês e a energia do mês dividida em parcelas semanais (núcleo 5) |
| `regras/valores_do_bem_estar.js` | Bem-estar inicial e os efeitos do começo do mês (volta para 60, mesa, dívida do cartão, coisa quebrada sem conserto), com a origem (núcleo 5) |
| `regras/bem_estar.js` | Bem-estar: faixas, soma sem sair da escala, a volta para 60, o peso das parcelas e o que o começo do mês faz nele |
| `regras/valores_da_dificuldade.js` | As três dificuldades (tranquila, normal e apertada): salário, dinheiro e reserva iniciais, casa inicial, limite do cartão e o parâmetro dos eventos, com a origem (núcleo 5) |
| `regras/dificuldade.js` | Dificuldade pelo id, renda e contas do mês de cada uma e o limite do cartão que sobra para compras novas |
| `regras/dinheiro.js` | Centavos escritos em reais para o jogador (`emReais`) |
| `regras/partida.js` | Partida (mundo 2a.1): a máquina de estados da semana (rancho, semana e balanço) sobre o mês, com o registro de ações; só a normal é jogável; o roteiro entra por parâmetro |
| `regras/progresso_da_partida.js` | Save v2 da partida (`casa-em-dia.progresso.v2`): grava o registro de ações com a versão das regras e do roteiro e lê refazendo a partida; o que não serve vira jogo novo com aviso, sem apagar |
| `regras/progresso.js` | Progresso salvo em regras puras: o início do mês serializado numa chave versionada, lido e validado; dado corrompido ou de outra versão recomeça com aviso (a gravação no `localStorage` é da interface) |
| `regras/saude.js` | Escala da saúde (0 a 100, sem passar dos limites) e faixas ruim, regular e boa |
| `robos/robos_do_mes.js` | Robôs do mês (gastador sem planejamento, equilibrado e poupador): recebem os mesmos sorteios e só a regra de decisão muda; jogam vários meses com semente, em qualquer dificuldade, com imprevistos opcionais por mês; o poupador guarda 10% da renda da dificuldade; as compras são na semana 1 e, em cada semana, jogam as partidas de recuperação que a energia acumulada permite; o passeio dá bem-estar; o robô também recebe a casa e pode retirar da reserva e comprar melhorias; `imprevistoDoMes` troca a geladeira quebrada por outro imprevisto enquanto a geladeira está na garantia; eval em `testes/robos_do_mes.test.js` |
| `robos/robos_da_casa.js` | Robôs da casa (apressado, que compra no cartão tudo o que o limite deixa, e paciente, que junta 10% da renda e compra à vista) e os de controle (cartão sem a geladeira, uma por mês, à vista sem reserva, não guarda e não compra); eval em `testes/robos_da_casa.test.js`, numa grade de cenários de 24 meses |
| `robos/eval.js` | Eval do núcleo para `npm run evals` (`tools/evals.mjs`): adaptador fino sobre os robôs do mês (e `sementeDoMes`, para ler os sorteios) que mede os invariantes do teste dos robôs com limites em contagem de meses, fração de partidas e margem em fração da renda, as métricas de dinheiro e de saúde dos robôs da casa (juros sobre o preço, cesta comprada, patrimônio mais a casa no mês 24, saúde no mês 12, bônus da casa e saúde perdida pela cesta) as métricas por dificuldade (`dificuldade_<id>_`: a lição em cada uma, a reserva de 10%, o bem-estar da mesa e do passeio, o aperto da apertada e a folga da tranquila), as das semanas e da energia e uma sonda da regra do limite do cartão |
| `minijogos.js` | Lista dos minijogos do jogo (vazia até o primeiro minijogo) |
| `testes/` | Testes do módulo, descobertos sozinhos pelo `npm run teste`; `minijogo_exemplo.js` é o minijogo usado só nos testes e `roteiro_de_teste.js`, o roteiro pequeno dos testes da partida |
| `planos/` | Planos das etapas; os concluídos vão para `planos/concluidos/` |
