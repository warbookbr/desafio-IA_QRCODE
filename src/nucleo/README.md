# Núcleo: o mês e a casa

O jogo principal: a rodada mensal, o balanço, as consequências, as melhorias da casa e o contrato que liga o mês aos minijogos. Andamento em [`ROADMAP.md`](ROADMAP.md).

## Responsabilidade

| Faz | Não faz |
|---|---|
| Renda, contas, saldo, saúde, energia, reserva, juros e balanço do mês | Não sabe como um minijogo funciona por dentro |
| Define o contrato dos minijogos e valida o resultado de cada um | Não guarda dados de produto ou preço (vêm de `src/conteudo/`) |
| Salva o progresso só no navegador | Não envia nada para fora do navegador |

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

Um minijogo é um objeto `{ id, nome, jogar(estadoDoMes) }`; `id` é o nome da pasta e `jogar` devolve o resultado (ou uma promessa dele). `criarRegistro()` (em `regras/registro.js`) registra e executa: `executar(id, estadoDoMes)` valida o estado, entrega ao minijogo uma cópia congelada, valida o resultado e confere que o `minijogo` do resultado é o mesmo `id`. Devolve `{ ok: true, resultado }` ou `{ ok: false, erros }`; com `ok: false` nada do mês muda. Os minijogos do jogo ficam em `minijogos.js`, e quem acrescenta cada um é o orquestrador, no merge da frente.

## O mês

Regras puras em `regras/`, valores e justificativas no [plano da etapa 2](planos/2026-12-10_etapa-2_o-mes.md). Dinheiro em centavos inteiros.

1. `iniciarPartida({ semente })`: mês 1, saldo 0, saúde 60, energia 100, reserva 0 e dívida do cartão 0.
2. `iniciarMes(inicio)`: a reserva rende, o saldo anterior (nunca negativo) recebe a renda (R$ 3.000,00), paga as contas fixas (R$ 1.595,00: aluguel, energia, água, gás, internet e celular, transporte) e o cartão (juros, fatura do rotativo e parcela; o que não couber vira parcelamento); cada movimento vira um lançamento. Início inválido lança `RangeError` com mensagem em português.
3. `estadoParaMinijogo(mes)`: o estado do contrato, com uma semente própria do mês (`sementeDoMes`).
4. `aplicarResultado(mes, resultado, { custoEnergia })`: valida pelo contrato e devolve `{ ok: true, mes }` com saldo, saúde e energia novos (a saúde fica entre 0 e 100, e a soma das variações do mês em ±20: o que passa é cortado e aparece no balanço) ou `{ ok: false, erros }`, sem mudar o mês. `custoEnergia` (padrão 0) é a energia que a partida gasta; sem energia para ela, o resultado é recusado.
5. `guardarNaReserva(mes, valorCentavos)`: tira do saldo e põe na reserva de emergência (no máximo o saldo). `aplicarImprevisto(mes, { descricao, valorCentavos })`: uma despesa que sai do saldo. Os dois devolvem `{ ok, mes }` ou `{ ok: false, erros }`.
6. `fecharMes(mes)`: fecha o mês e devolve o balanço (renda, contas, juros e fatura do cartão, gastos, ganhos, saldo final e situação, reserva, imprevistos, o fechamento, saúde e faixa, energia, o que mais pesou, resumos e lançamentos). Se o saldo final é negativo, a reserva cobre primeiro e só o resto vai para o cartão; a situação é `positivo`, `zerado`, `coberto_pela_reserva` ou `negativo`, com uma frase em `mensagemSituacao`.
7. `inicioDoProximoMes(balanco)`: o mês seguinte herda o saldo que sobrou (nunca negativo), a saúde, a reserva e a dívida do cartão; a energia vem da faixa de saúde. Saldo negativo e saúde 0 não encerram o jogo.

O mês segue em linha: cada versão do mês recebe uma ação só (resultado, reserva ou imprevisto) (o próximo vai para o mês devolvido), um mês fechado recusa resultados em qualquer versão e o mesmo resultado não é aplicado duas vezes. A aplicação é identificada pelo próprio objeto do resultado (cada partida gera um objeto novo, como a cópia que o registro devolve); o controle fica num `WeakMap` em `regras/mes.js`, fora do mês congelado, e um mês que não veio de `iniciarMes` ou `aplicarResultado` é recusado.

Faixas de saúde: 0 a 39 ruim, 40 a 69 regular, 70 a 100 boa. Tudo o que as regras devolvem é congelado.

## As consequências

Regras puras em `regras/consequencias.js`, valores com fonte em `regras/valores_das_consequencias.js` e no [plano da etapa 3](planos/concluidos/2026-12-10_etapa-3_consequencias.md). Taxas em pontos-base (1500 é 15%) e contas só com inteiros.

| Consequência | Regra |
|---|---|
| Juros do cartão | O negativo que a reserva não cobre vira dívida do rotativo; no mês seguinte ela paga 15% (taxa média do rotativo, Banco Central, SGS 25477, outubro de 2026: 15,19% a.m.), arredondados para cima ao centavo, e a fatura é paga com o saldo. O rotativo dura um mês: o que não couber vira parcelamento a 9,5% ao mês (SGS 25478: 9,42%) em 12 parcelas fixas. Juros e encargos de uma dívida param em 100% do valor original (Lei 14.690/2023). Os pagamentos do cartão nunca deixam o saldo negativo. Se o mês fecha negativo de novo, a dívida nova já contém os juros: juros sobre juros |
| Reserva de emergência | O jogador guarda do saldo; ela rende 0,7% ao mês (poupança, SGS 195, dezembro de 2026: 0,67%), para baixo ao centavo, e cobre o saldo negativo e os imprevistos antes do cartão |
| Energia pela saúde | A faixa de saúde do fim do mês define a energia do mês seguinte: ruim 60, regular 80, boa 100. Uma partida de recuperação custa 20: cabem 3, 4 e 5 partidas |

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
| `regras/valores_das_consequencias.js` | Juros do rotativo, rendimento da reserva, energia por faixa e custo da partida, com a origem de cada número |
| `regras/consequencias.js` | Juros do cartão e rendimento da reserva em centavos inteiros, energia pela saúde, partidas que cabem e o fechamento do negativo (reserva antes do cartão) |
| `regras/saude.js` | Escala da saúde (0 a 100, sem passar dos limites) e faixas ruim, regular e boa |
| `robos/robos_do_mes.js` | Robôs do mês (gastador sem planejamento, equilibrado e poupador): recebem os mesmos sorteios e só a regra de decisão muda; jogam vários meses com semente, com imprevistos opcionais por mês; o poupador guarda a reserva; depois das compras, jogam as partidas de recuperação que a energia permite; eval em `testes/robos_do_mes.test.js` |
| `robos/eval.js` | Eval do núcleo para `npm run evals` (`tools/evals.mjs`): adaptador fino sobre os robôs do mês (e `sementeDoMes`, para ler os sorteios) que mede os invariantes do teste dos robôs com limites em contagem de meses, fração de partidas e margem em fração da renda |
| `minijogos.js` | Lista dos minijogos do jogo (vazia até o primeiro minijogo) |
| `testes/` | Testes do módulo, descobertos sozinhos pelo `npm run teste`; `minijogo_exemplo.js` é o minijogo usado só nos testes |
| `planos/` | Planos das etapas; os concluídos vão para `planos/concluidos/` |
