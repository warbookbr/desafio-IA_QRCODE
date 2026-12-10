# Plano: Núcleo, etapa 5: semanas, bem-estar e dificuldade

**Status:** Concluído (PR #20)
**Frente:** Núcleo · **Etapa:** 5

## Objetivo

O mês passa a ter 4 semanas, ganha o medidor de bem-estar e a escolha de dificuldade, fecha o equilíbrio da saúde e passa a ter o progresso salvo, tudo em regras puras, sem tela (a interface é da frente Mundo e interface, [decisão 002](../../../../docs/decisoes/002_2026-12-10_fazendinha_2_5d.md)).

- **Começo do mês:** salário, contas fixas, cartão, vantagens da casa e o progresso salvo (o início do mês serializado).
- **Cada semana:** a energia da semana chega; o jogador joga partidas e faz as compras do mês em qualquer semana.
- **Fim do mês:** balanço (com a cesta e o bem-estar) e as consequências para o mês seguinte.

O que já existe (renda, contas, cartão, reserva, casa) continua valendo. As regras novas do PR #17 (fechado sem merge) voltam adaptadas às semanas: o equilíbrio da saúde, o progresso salvo e o `tipo` no registro.

## Critérios de aceite

1. **O mês em 4 semanas.** Dado um mês começado, quando ele é lido, então está na semana 1; e quando o jogador avança a semana, então o mês vai para a semana seguinte, até a 4, com a mesma linha do mês (uma ação por versão, mês fechado recusa); e quando tenta avançar na semana 4, então é recusado com mensagem em português (o fim do mês é `fecharMes`); e dado um resultado, uma compra de melhoria, a reserva ou um imprevisto, quando chegam em qualquer semana, então são aceitos e o resultado guarda a semana em que foi jogado; e quando o mês fecha antes da semana 4, então as semanas que faltam passam sem partidas.
2. **Energia por semana.** Dada a energia do mês de hoje (60, 80 ou 100 pela faixa de saúde, mais a cama, até 100), quando o mês começa, então ela é dividida em 4 parcelas semanais que somam exatamente a energia do mês (15, 20 ou 25 por semana; com a cama, até 25); e quando o jogador avança a semana, então a energia da semana nova soma à que sobrou da anterior, nunca passando de 100; e quando o mês fecha, então a energia que sobrou não passa para o mês seguinte; e dado um jogador que joga toda partida de 20 que cabe em cada semana, quando o mês acaba, então ele jogou 3, 4 ou 5 partidas, como no mês de hoje.
3. **Bem-estar.** Dado o começo da partida, quando ela começa, então o bem-estar é 60 (de 0 a 100); e dado um mês, quando começa, então primeiro o bem-estar anda 10% do caminho até 60 (arredondado em direção a 60), e depois a mesa (refeição em família) dá +2, a dívida do cartão tira 4 (rotativo) ou, só com parcelas (da fatura ou da casa), 1 a cada R$ 500,00 (ou fração) da parcela do mês, de 1 a 4, e cada coisa quebrada sem conserto tira 2 (até 3 coisas); e quando um resultado traz `variacaoBemEstar`, então ela entra no mês; e a soma do que entrou de fato no mês (depois do corte na escala de 0 a 100) fica em ±20, com o corte no balanço: com o medidor em 100, um +10 não aplica nada e não gasta o teto, e o mês não cai mais de 20; e quando o mês fecha, então o balanço traz o bem-estar inicial, o final, a faixa, o que pesou e o começo do mês, e o mês seguinte herda o bem-estar e as coisas quebradas.
4. **Contrato com bem-estar, compatível.** Dado um resultado sem `variacaoBemEstar`, quando é validado e aplicado, então é aceito e vale 0; e dado um resultado com `variacaoBemEstar` inteiro de -10 a +10, quando é validado, então é aceito; e fora disso (fração, texto, fora do limite), então é recusado com o caminho do campo; e dado um resultado com `coberturaDaCesta` (número de 0 a 1, opcional), quando é validado, então é aceito, e fora disso (texto, `null`, `NaN`, fora de 0 a 1) é recusado com o caminho do campo; e dado o estado do mês entregue ao minijogo, quando é montado, então traz também `bemEstar` e `semana` (opcionais no contrato); e a versão do contrato continua 1 e os testes dos minijogos que já existem passam sem mudança.
5. **Dificuldade.** Dadas as três dificuldades (tranquila, normal e apertada), quando são lidas, então cada uma tem salário, dinheiro inicial, reserva inicial, melhorias iniciais da casa, limite do cartão e o parâmetro de eventos (frequência e intensidade), com origem; os juros, as contas e os preços são os mesmos nas três; e quando a partida começa numa dificuldade, então o saldo, a reserva e a casa iniciais são os dela e cada mês recebe o salário dela; e sem dificuldade, então é a normal, que é o jogo de hoje (renda R$ 3.000,00, contas R$ 1.595,00, casa vazia, sem saldo nem reserva); e dada uma dificuldade desconhecida, quando a partida ou o mês começam, então são recusados com mensagem em português.
6. **Limite do cartão.** Dado um mês com limite L e dívida no cartão D (parcelamento da fatura mais os planos da casa), quando o jogador compra uma melhoria parcelada que passa de L − D (um centavo que seja), então a compra é recusada com mensagem em português que diz o limite disponível e o mês não muda; e quando cabe (inclusive igual a L − D), então é aceita; e dado um plano da casa já com parcelas pagas, quando o limite é calculado, então o plano ocupa o saldo devedor, não o preço; e dado o jogador que compra à vista e depois fecha o mês no vermelho, quando o negativo vai ao cartão, então ele vai mesmo acima do limite (é desenho: o limite barra compras novas, não a fatura); e dado um mês que fecha no vermelho, quando o negativo passa do limite, então ele vai mesmo assim para o cartão (é a fatura) e bloqueia compras novas até baixar.
7. **A recuperação só devolve o que o mês tirou.** Dado um mês que começou com saúde S e bônus de saúde da casa B, quando uma partida de recuperação (o minijogo de `tipo` `"recuperacao"` no registro, aplicado com `opcoes.tipo`, gaste energia ou não) pede mais saúde, então a saúde depois dela não passa de S + B, o que passou aparece em `saudeCortadaPelaRecuperacao` e não conta no teto de ±20; e quando a partida tira saúde, ou o resultado é das compras (o tipo padrão, mesmo gastando energia), então ele entra como antes, só com o teto de ±20, que conta só a saúde que entrou de fato (com saúde 100, um +10 não gasta o teto).
8. **A cesta abaixo de 70% tira saúde.** Dado um mês fechado sem cobertura informada, quando a comida comprada (a soma de quantidade vezes preço dos itens das compras, até o que saiu do dinheiro; itens de recuperação e itens sem pagamento não contam) fica abaixo de 70% da cesta de referência (R$ 1.275,00, que dão R$ 892,50), então a saúde cai `ceil(10 × falta / 892,50)`, de 1 a 10, dentro do teto de ±20 do mês, e o balanço traz `cestaDoMes`; e quando a comida chega a 70%, então nada muda; e dado um mês em que alguma compra informou `coberturaDaCesta`, quando fecha, então a cesta é medida pela cobertura (somada entre as idas ao mercado, mais a parte da referência que as compras sem cobertura pagaram, até 1) e a mesma regra dos 70% vale sobre ela; e dados os quatro robôs do minijogo de compras jogando o mês pelo núcleo, quando compram a lista inteira, então nenhum perde saúde pela cesta.
9. **Tipo do minijogo.** Dado um minijogo registrado com `tipo` `"compras"` ou `"recuperacao"` (sem `tipo`, recuperação), quando a lista é lida ou ele é executado, então vem com o tipo (que vai para `aplicarResultado`); e dado um tipo desconhecido, quando é registrado ou aplicado, então é recusado com mensagem em português.
10. **Progresso salvo.** Dado o início de um mês, quando é serializado, então vira o texto `{ "versao": 1, "inicio": ... }` para a chave `corrida-do-carrinho.progresso.v1`, e lido de volta dá o mesmo início, com a dificuldade, o bem-estar e a casa; e dado um texto com JSON inválido, campo fora do formato, outra versão ou uma chave de versão antiga, quando é lido, então devolve "recomeçar" com um aviso claro e a lista de chaves a apagar, sem lançar erro; e dado um início inválido, quando se tenta serializar, então é recusado; e quando a leitura vem sem argumento, então começa um jogo novo, sem lançar erro; e dado um mês jogado pela metade, quando o jogador recarrega, então volta ao começo do mesmo mês, com a mesma semente, e nada do que fez muda os sorteios (a regra que a etapa 6 segue está em "Progresso salvo").
11. **Robôs em cada dificuldade.** Dados os robôs do mês (6 meses) e os da casa (24 meses), 50 sementes, em cada dificuldade, quando os meses fecham, então:
    - em todas, quem guarda e planeja termina melhor: o patrimônio do poupador passa o do gastador, e o patrimônio mais a casa do paciente passa o do apressado, na média;
    - em todas, o equilibrado e o poupador nunca fecham um mês no negativo, o poupador e o paciente guardam 10% da renda da dificuldade, o paciente nunca usa o cartão (nem com o imprevisto de R$ 600,00 no mês 6) e o apressado paga em juros mais de 60% do que parcelou;
    - na tranquila e na normal, o apressado tem menos bem-estar que o paciente no mês 12 (na apertada, só acompanhado);
    - na apertada, quem planeja fica no azul com esforço (o equilibrado, o poupador e o paciente compram menos que a cesta inteira, na média) e quem parcela fica para trás no dinheiro (o gastador fecha o sexto mês no negativo em todas as sementes; o apressado tem menos patrimônio mais casa no mês 24 que o paciente em todas as sementes, sem e com o imprevisto, e come abaixo de 70% da cesta de referência no primeiro ano pela medida da regra); e o limite do cartão impede o apressado de parcelar a casa toda no mês 1; a saúde, na apertada, só é acompanhada (ver "Calibração da apertada");
    - na tranquila, há folga: o gastador nunca fecha um mês no negativo e o equilibrado compra a cesta inteira todo mês, mas o gastador termina o sexto mês com menos patrimônio que o equilibrado;
    - a normal dá os mesmos números de dinheiro da etapa 4.
12. **Eval por dificuldade.** Dado o eval do núcleo, quando roda, então traz métricas por dificuldade com limite na metade do valor de hoje (ou fração 1 e contagem 0 para os invariantes), métricas das semanas e da energia (todo mês chega à semana 4 e gasta a energia que cabe) e uma sonda da regra do limite; e dadas as mutações dos robôs, das regras e dos valores das dificuldades listadas em "Mutações", quando a conferência roda numa cópia com cada uma, então reprova (`tests/unidade/evals.test.js`), sem gravar nada em `evals/`.
13. **O que as etapas 2 a 4 garantiram continua.** Dados os testes das etapas 2 a 4, quando rodam com as regras novas, então passam, com as mudanças de número que as regras desta etapa explicam (a energia da semana no lugar da do mês, a cesta abaixo de 70% e a recuperação com teto), registradas neste plano.

## Números propostos

### Energia por semana

Hoje a energia do mês é 60, 80 ou 100 (saúde ruim, regular ou boa) e cada partida custa 20: cabem 3, 4 e 5 partidas no mês. A cama dá +20, até 100.

| Faixa | Energia do mês (hoje) | Por semana | Partidas no mês |
|---|---|---|---|
| Ruim | 60 | 15 | 3 |
| Regular | 80 | 20 | 4 |
| Boa | 100 | 25 | 5 |
| Ruim com cama | 80 | 20 | 4 |

- A energia do mês é a mesma de hoje (pela faixa, mais a cama, até 100). Ela é dividida em 4 parcelas que somam exatamente o total: a semana `s` recebe `floor(E × s / 4) − floor(E × (s − 1) / 4)` (para 60, 80 e 100, iguais).
- **A energia que sobra numa semana passa para a seguinte, dentro do mês; não passa para o mês seguinte.** Sem isso, 3 e 5 partidas por mês não se dividem em 4 semanas: ou a partida mudaria de custo, ou o número de partidas do mês mudaria, e com ele o equilíbrio da saúde e do dinheiro. Com a sobra, quem joga toda partida que cabe faz exatamente `floor(E / 20)` partidas no mês, como hoje, e a energia nunca passa de 100 (a soma do mês é no máximo 100).
- O custo da partida continua 20, e a cama continua dando +20 no mês (+5 por semana).
- **O que a energia rende hoje (revisão do PR #20, achado 3).** O desenho fica: a recuperação só devolve o que o mês tirou. Por isso, para quem planeja e come bem, as partidas de recuperação valem zero (100% da saúde pedida é cortada), e só o gastador ganha com elas; e a perda da cesta vem no fechamento, depois das partidas, e o teto do mês seguinte já parte da saúde menor. A energia vai servir também aos minijogos de bem-estar (lazer, férias) e de renda extra (trabalho extra), que ainda não existem: é com eles que a energia passa a render para quem planeja. O eval exige que os robôs avancem as semanas e gastem a energia que cabe (`semanas_meses_sem_chegar_a_semana_4` e `energia_meses_fora_da_conta`, máximo 0).

### Bem-estar

Medidor de 0 a 100, começa em 60 (o mesmo da saúde inicial). Faixas como as da saúde: 0 a 39 baixo, 40 a 69 médio, 70 a 100 alto. Ainda não tem consequência em outro medidor: as consequências e os minijogos que mexem nele (lazer, férias, cortar a grama, trabalho extra) vêm depois; aqui ficam as regras e os ganchos.

| Gancho | Efeito | Justificativa |
|---|---|---|
| Resultado de minijogo (`variacaoBemEstar`) | De −10 a +10 por partida | O mesmo limite da saúde: uma partida move no máximo um décimo da escala. É o gancho do lazer, das férias, da casa arrumada (cortar a grama) e do trabalho extra |
| Teto do mês | ±20 | O mesmo da saúde: nenhum minijogo compensa sozinho um mês ruim |
| Volta para o meio | No começo de todo mês, antes dos outros efeitos: 10% do caminho até 60, arredondado em direção a 60 (de 100, −4; de 0, +6; de 51 a 69, nada) | Revisão do PR #20, achado 7: sem ela, a mesa (+2 por mês, para sempre) levava todo mundo sem dívida a 100, e o medidor deixava de informar. Com ela, a mesa sem dívida para em 80 |
| Mesa (refeição em família) | +2 por mês, do mês seguinte à compra | Guia Alimentar, cap. 4: comer em companhia. Pequeno, como o bônus de saúde da casa |
| Dívida do cartão no começo do mês | −4 com rotativo (o mês anterior fechou no vermelho e foi ao cartão); com só parcelas (parcelamento da fatura ou planos da casa), −1 a cada R$ 500,00 (ou fração) da parcela do mês (a da fatura mais a dos planos), de −1 a −4 | Revisão do PR #20, achado 7: a parcela pesa pelo tamanho, e não igual para a horta e para a casa toda. A horta parcelada (R$ 25,70 por mês) tira 1; a casa toda na normal (perto de R$ 725 por mês), 2. O rotativo, a dívida de emergência, pesa mais |
| Coisa quebrada sem conserto | −2 por coisa, no começo do mês, até 3 coisas (−6) | Gancho dos eventos da etapa 6 (`quebradosSemConserto` no início do mês); a etapa 6 decide quando algo quebra e quando é consertado |

Tudo o que mexe no bem-estar conta no teto de ±20 do mês, na ordem em que acontece (o começo do mês primeiro). **O teto conta só o que entrou de fato** (revisão do PR #20, achado 4): a variação aplicada é a que sobra depois do corte na escala de 0 a 100. Com o medidor em 100, dois +10 não aplicam nada e não gastam o teto, e quatro −10 depois tiram só 20; com 95, um +10 aplica 5 e o balanço mostra 5 cortados. A saúde segue a mesma regra (com 100 e com 0), nos resultados e na cesta do fechamento.

**Dívida em vários medidores.** A dívida já pesa no dinheiro (juros), na saúde (a parcela come a comida, e a cesta abaixo de 70% tira saúde) e no bem-estar. Hoje o bem-estar não tem consequência; quando tiver (etapa 6 ou depois), ela não pode voltar para o dinheiro ou para a saúde pelo mesmo caminho, para a dívida não punir duas vezes.

### Dificuldade

| | Tranquila | Normal | Apertada |
|---|---|---|---|
| Salário (renda da família) | R$ 3.800,00 | R$ 3.000,00 | R$ 2.600,00 |
| Dinheiro inicial | R$ 500,00 | R$ 0,00 | R$ 0,00 |
| Reserva inicial | R$ 1.000,00 | R$ 0,00 | R$ 0,00 |
| Casa inicial | Geladeira nova e fogão | Vazia (geladeira velha, fora do catálogo) | Vazia |
| Limite do cartão | R$ 8.000,00 | R$ 6.000,00 | R$ 2.000,00 |
| Eventos: chance por semana | 5% | 10% | 15% |
| Eventos: intensidade (sobre o custo de referência) | 75% | 100% | 125% |
| Contas fixas, juros, preços, cesta | Os das etapas 2 e 3 | Os das etapas 2 e 3 | Os das etapas 2 e 3 |

- **Normal = o jogo de hoje:** dois salários mínimos menos o INSS (R$ 3.000,00), casa vazia e nada guardado. O limite de R$ 6.000,00 (duas rendas) cabe a casa toda parcelada no mês 1 (R$ 5.078,00): os robôs da etapa 4 jogam igual.
- **Tranquila:** uns 2,5 salários mínimos menos o INSS (R$ 3.800,00). A sobra do mês (R$ 2.205,00) cobre a cesta mais cara do sorteio (125%, R$ 1.594) com os lanches e o passeio do gastador: há folga.
- **Apertada:** uns 1,7 salário mínimo menos o INSS (R$ 2.600,00). A sobra (R$ 1.005,00) cobre uns 79% da cesta de referência e uns 73% da cesta média sorteada: quem planeja fica no azul comendo menos que a cesta inteira, e quem guarda 10% compra uns 58% da referência (esforço). O limite de R$ 2.000,00 (um terço da normal) deixa o apressado parcelar a horta, o fogão e a mesa no mês 1, não a casa toda. **O aperto maior da apertada vem dos eventos da etapa 6** (15% de chance por semana, 125% do custo de referência), que ainda não existem: hoje, para quem planeja, a apertada é a normal com R$ 400,00 a menos.
- **Calibração da apertada (revisão do PR #20, achado 2).** A lição de dinheiro (quem guarda e planeja termina melhor) vale em todo salário e limite testados. A de saúde não: ela depende da margem do salário sobre a cesta mínima (R$ 892,50). Saúde média no mês 12, sementes 1 a 50, limite de R$ 3.000,00 (da revisão):

  | Salário da apertada | Paciente | Apressado | Sementes com o paciente à frente |
  |---|---|---|---|
  | R$ 2.600,00 | 47,6 | 50,4 | 2 de 50 |
  | R$ 2.700,00 | 63,6 | 64,8 | 11 de 50 |
  | R$ 2.750,00 | 76,3 | 78,3 | 8 de 50 |
  | R$ 2.800,00 | 83,3 | 80,8 | 40 de 50 |
  | R$ 2.850,00 | 85,0 | 95,1 | 0 de 50 |
  | R$ 2.900,00 | 87,5 | 98,1 | 0 de 50 |

  Com salário de R$ 2.800,00, o limite também mexe: R$ 1.500,00 dá 0 de 50, R$ 2.500,00 dá 32 de 50, e R$ 3.500,00 e R$ 6.000,00 dão 50 de 50. O motivo: com R$ 2.800,00, o paciente tem R$ 925,00 para a comida depois de guardar 10%, só R$ 32,50 acima do mínimo de R$ 892,50; com um pouco mais de salário, o apressado deixa de perder pela cesta e ganha o bônus de saúde da casa mais cedo. **Decisão do orquestrador:** a apertada volta a R$ 2.600,00 e limite de R$ 2.000,00; a lição de dinheiro é exigida nas três dificuldades; a saúde (e, com a parcela proporcional, o bem-estar paciente contra apressado) na apertada só é acompanhada no eval, sem mínimo. Com R$ 2.600,00, guardar 10% deixa o paciente comendo 60% da referência e ele termina o mês 12 com saúde 47,6 contra 58,8 do apressado (e o mês 24 com 51,9 contra 93,5): na apertada, sem eventos, guardar custa comida. A etapa 6 (eventos) e os minijogos de renda extra são o que deve dar à reserva o valor dela na apertada.
- **Eventos:** só o parâmetro- **Eventos:** só o parâmetro, para a etapa 6 calibrar com o catálogo do conteúdo (pontos-base: chance 500, 1000 e 1500 por semana; intensidade 7500, 10000 e 12500).
- **O limite do cartão** vale para compras novas (melhorias parceladas): o que passa do limite disponível não é comprado. O negativo do fim do mês vai para o cartão mesmo acima do limite (é a fatura, e o jogo ainda não tem outra dívida), e o limite disponível fica zero até a dívida baixar. **Por desenho** (revisão do PR #20, achado 13): comprar à vista e depois fechar no vermelho leva ao cartão uma dívida acima do limite. Não é vantagem (o rotativo cobra 15% no mês seguinte e o bem-estar perde 4), e a interface deve dizer, no balanço, que o negativo foi para o cartão mesmo acima do limite.
- O bem-estar inicial é 60 nas três; a saúde inicial (60) e a energia inicial (100) também.

Os números finais, depois de rodar os robôs em cada dificuldade, ficam na seção "Números dos robôs".

## Equilíbrio da saúde

Decisão já tomada (orquestrador, revisão do PR #14), com o código e os testes do PR #17 adaptados às semanas:

- **Recuperação:** quem decide é o `tipo` do minijogo no registro (revisão do PR #20, achado 11): o registro devolve o tipo com o resultado, e `aplicarResultado(mes, resultado, { custoEnergia, tipo })` o recebe (`"compras"` é o padrão). A partida de recuperação, gaste energia ou não, não passa de `saudeMaximaDaRecuperacao`, a saúde do começo do mês com o bônus da casa. A perda passa inteira. As compras continuam subindo a saúde (até o teto de ±20), mesmo que gastem energia.
- **Cesta pelo dinheiro (sem cobertura):** a referência é a das compras planejadas (R$ 1.275,00, 1,5 cesta do DIEESE). A comida do mês é a soma dos itens das compras (quantidade vezes preço), até o que saiu do dinheiro em cada resultado: item sem pagamento não conta, e os itens de uma partida de recuperação também não. No fechamento, abaixo de 70% (R$ 892,50), a saúde cai `ceil(10 × (892,50 − comprada) / 892,50)`: sem comida nenhuma, 10. Entra no teto de ±20. É a medida dos robôs do mês, cuja "cesta" é a referência inteira.
- **Cesta pela cobertura da lista (revisão do PR #20, achado 1).** O minijogo de compras tem listas de 6 a 8 itens e orçamento médio de R$ 230,00: pelo dinheiro, quem compara preço perdia mais saúde que quem cai na promoção, sempre. Por isso o resultado pode trazer `coberturaDaCesta`, a parte da lista comprada, de 0 a 1. Se alguma compra do mês a traz, a cesta é medida por ela: a soma das coberturas (em pontos-base, de 0 a 10000) mais a parte da referência que as compras sem cobertura pagaram, até a cesta inteira, e a saúde cai `ceil(10 × (7000 − parte) / 7000)` abaixo de 70%. O balanço mostra `cestaDoMes.medida` (`"dinheiro"` ou `"cobertura"`) e `partePontosBase`, a mesma medida que o eval usa. **O que o minijogo precisa devolver:** `coberturaDaCesta = itens comprados / itens da lista` (em `compras-em-cartoes`, `avaliacao.itensComprados / partida.lista.itens.length`), e ser registrado com `tipo: "compras"`. Os quatro robôs dele compram a lista inteira: pela cobertura, nenhum perde saúde pela cesta (antes, de 7 a 8 pontos por mês, todos).
- Os valores ficam num arquivo próprio- Os valores ficam num arquivo próprio (`regras/valores_do_equilibrio.js`), e não em `valores_das_consequencias.js`: o conteúdo exige um assunto educativo para cada taxa em pontos-base daquele arquivo, e a cesta mínima não é taxa de juros.

## Progresso salvo

Chave `corrida-do-carrinho.progresso.v1`, um JSON `{ "versao": 1, "inicio": { ... } }`, em que `inicio` é o início do mês das regras (`inicioDoProximoMes`), validado por `iniciarMes` ao ler. Qualquer outra chave `corrida-do-carrinho.progresso.v<n>` é de versão antiga: é apagada, com aviso. O que acontece dentro do mês (semanas, partidas, compras) não é gravado: recarregar volta ao começo do mês, com os mesmos sorteios. A gravação no `localStorage` é da interface. A versão continua 1 porque o formato do PR #17 nunca foi publicado. `lerProgresso()` sem argumento começa um jogo novo, sem erro.

**Recarregar não é atalho (revisão do PR #20, achado 12).** A regra que a etapa 6 segue: o sorteio do evento de cada semana vem só da semente do mês (`sementeDoMes(semente, mes)`) mais o número da semana, e nunca do que o jogador fez; e o progresso é gravado no começo do mês. Assim, recarregar no meio do mês volta ao começo dele com os mesmos sorteios (desfazer uma compra ruim não muda o que vem), e o jogador que recarrega para "ver o evento" e depois joga diferente encontra o mesmo evento. Fechar o mês cedo também não foge dos eventos: `fecharMes` sorteia os eventos das semanas que faltam. O que dá para testar hoje está em `progresso.test.js`: recarregar devolve o mesmo mês, a semente do estado do minijogo é a mesma em qualquer semana e depois de qualquer ação, e fechar cedo não muda o início do mês seguinte.

## Formato (campos novos)

Início do mês, todos opcionais (sem eles, o jogo de hoje):
- `dificuldade`: `"tranquila"`, `"normal"` (padrão) ou `"apertada"`;
- `bemEstar`: de 0 a 100 (padrão 60);
- `quebradosSemConserto`: inteiro de 0 a 3 (padrão 0).

Mês: `semana` (1 a 4), `energiaDoMes`, `energiaPorSemana` (as 4 parcelas), `energia` (a que dá para gastar agora), `energiaGasta`, `dificuldade`, `limiteCartaoCentavos`, `bemEstarInicial`, `bemEstar`, `variacaoBemEstarDoMes`, `bemEstarNoComecoDoMes` (`{ tendencia, casa, divida, quebrados }`), `bemEstarNoComecoAplicado` (o que o começo do mês aplicou de fato), `quebradosSemConserto`, `saudeMaximaDaRecuperacao`, `saudeCortadaPelaRecuperacao`, `comidaCompradaCentavos`, `coberturaDaCestaPontosBase` (`null` se nenhuma compra informou) e `comidaSemCoberturaCentavos`. Cada resultado guarda `tipo`, `semana`, `recuperacao`, `variacaoSaudeAplicada`, `variacaoBemEstar` e `variacaoBemEstarAplicada`.

Balanço: os campos do mês, mais `semana` (a em que fechou), `resultadosPorSemana`, `limiteDisponivelCentavos` (depois do fechamento), `energia` (a que sobrou e se perde), `cestaDoMes` (`{ medida, compradaCentavos, referenciaCentavos, minimaCentavos, coberturaPontosBase, partePontosBase, saudePedida, saude }`), `bemEstarFinal`, `faixaBemEstar`, `bemEstarCortadoPeloTeto` e `oQuePesou.bemEstar`.

Contrato: no resultado, `variacaoBemEstar` (inteiro de −10 a 10) e `coberturaDaCesta` (número de 0 a 1), opcionais; no estado do mês, `bemEstar` (0 a 100) e `semana` (1 a 4), opcionais. A versão continua 1.

`aplicarResultado(mes, resultado, { custoEnergia, tipo })`: `tipo` `"compras"` (padrão) ou `"recuperacao"`. O registro devolve `{ ok, resultado, tipo }`.

## Como fazer

1. Este plano.
2. Testes que falham e as regras, nesta ordem: contrato (`variacaoBemEstar`), equilíbrio da saúde, semanas e energia, bem-estar, dificuldade e limite do cartão, `tipo` no registro, progresso salvo.
3. Robôs: `jogarMeses` anda pelas semanas (compras na semana 1, partidas que cabem em cada semana, imprevisto na semana 4) e aceita a dificuldade; o poupador e o paciente guardam 10% da renda da dificuldade; o apressado só parcela o que cabe no limite. Teste dos robôs em cada dificuldade e métricas por dificuldade no eval, com as mutações.
4. Atualizar o `README.md` do núcleo e o `ROADMAP.md`.

## Números dos robôs

50 sementes (1 a 50), médias, com as partidas de recuperação, pelas regras desta etapa depois da revisão do PR #20 (semanas, equilíbrio da saúde, bem-estar com a volta para 60 e a parcela proporcional, apertada com R$ 2.600,00 e limite de R$ 2.000,00). Robôs do mês: 6 meses; robôs da casa: 24 meses, sem imprevisto (e com o imprevisto de R$ 600,00 no mês 6, onde indicado). A cesta é a da regra (`cestaDoMes.partePontosBase`, sobre a referência de R$ 1.275,00).

**Robôs do mês, no sexto mês:**

| Dificuldade | Robô | Patrimônio | Fecha o mês 6 no negativo | Cesta (regra) | Saúde | Bem-estar |
|---|---|---|---|---|---|---|
| Tranquila | Gastador | R$ 4.004,75 | 0 de 50 | 100% | 53,3 | 71 |
| Tranquila | Equilibrado | R$ 5.769,31 | 0 de 50 | 100% | 84,0 | 71 |
| Tranquila | Poupador | R$ 6.718,75 | 0 de 50 | 98,6% | 84,0 | 60 |
| Normal | Gastador | −R$ 3.612,99 | 50 de 50 | 100% | 47,3 | 52 |
| Normal | Equilibrado | R$ 75,70 | 0 de 50 | 99,9% | 77,3 | 63,7 |
| Normal | Poupador | R$ 1.831,77 | 0 de 50 | 86,7% | 71,0 | 60 |
| Apertada | Gastador | −R$ 6.779,45 | 50 de 50 | 100% | 47,3 | 52 |
| Apertada | Equilibrado | R$ 0,00 | 0 de 50 | 78,8% | 68,5 | 60 |
| Apertada | Poupador | R$ 1.587,53 | 0 de 50 | 58,4% | 49,7 | 60 |

**Robôs da casa:**

| Dificuldade | Robô | Patrimônio + casa no mês 24 (com imprevisto) | Patrimônio no mês 12 | Juros em 24 meses | Cesta no 1º ano (regra) | Saúde tirada pela cesta em 24 meses | Saúde nos meses 12 e 24 | Bem-estar nos meses 12 e 24 |
|---|---|---|---|---|---|---|---|---|
| Tranquila | Apressado | R$ 24.807,25 (R$ 24.207,25) | R$ 9.115,17 | R$ 1.206,80 | 98,7% | 0 | 100 e 100 | 70 e 80 |
| Tranquila | Paciente | **R$ 26.520,93** (R$ 25.920,93) | R$ 10.370,74 | zero | 98,7% | 0 | 100 e 100 | 75 e 80 |
| Normal | Apressado | R$ 6.018,92 (R$ 6.018,92) | −R$ 664,00 | R$ 3.647,53 | 61,0% | 23,5 | 65,7 e 100 | 60 e 76 |
| Normal | Paciente | **R$ 7.415,57** (R$ 6.794,12) | R$ 1.088,41 | zero | 87,8% | 0 | 92,5 e 100 | 68 e 80 |
| Apertada | Apressado | R$ 2.579,00 (R$ 2.579,00) | −R$ 828,42 | R$ 1.852,55 | 58,5% | 30 | 58,8 e 93,5 | 70 e 75 |
| Apertada | Paciente | **R$ 6.446,36** (R$ 5.849,31) | R$ 606,60 | zero | 59,6% | 48 | 47,6 e 51,9 | 66 e 80 |

- **A lição de dinheiro vale nas três:** o poupador termina o sexto mês com mais patrimônio que o gastador em todas as sementes, e o paciente termina o mês 24 com mais patrimônio mais casa que o apressado, sem e com o imprevisto (na apertada, em todas as sementes, com 1,49 renda de diferença). Na normal, os números de dinheiro são os da etapa 4.
- **Apertada:** o gastador fecha o sexto mês no negativo em todas as sementes; o equilibrado fica no azul comendo 79% da referência e o poupador, 58% (esforço); o limite de R$ 2.000,00 deixa o apressado parcelar só a horta, o fogão e a mesa no mês 1 (a cama vem depois, e a geladeira nunca cabe). **A saúde se inverte:** sem eventos, guardar 10% custa comida, e o paciente perde 48 pontos pela cesta em 24 meses, contra 30 do apressado, que ganha o bônus de saúde da casa antes. A saúde e o bem-estar (66 contra 70 no mês 12: a parcela do apressado é pequena, −1 por mês, e a mesa dele chega antes) do paciente contra o apressado ficam só acompanhados na apertada. Fica para a etapa 6: os eventos são o que dá à reserva o valor dela na apertada.
- **Tranquila:** ninguém fecha no negativo, todos compram a cesta inteira e a saúde dos robôs da casa chega a 100 (folga). A lição aparece no dinheiro (o paciente à frente em 0,45 renda no mês 24) e no bem-estar (75 contra 70 no mês 12).
- **Bem-estar:** a volta para 60 acaba com a saturação: quem tem a mesa e não deve para em 80 (o paciente, nas três dificuldades, no mês 24). O gastador perde 4 por mês no rotativo e ganha 2 no passeio; o apressado da normal (parcela de uns R$ 725) perde 2 por mês e ganha 2 com a mesa, e no mês 24, já sem parcelas, está em 76.
- **Pendências registradas:** a saúde ainda satura em 100 perto do mês 24 na tranquila e na normal (o bônus de saúde da casa, +1 por melhoria, para sempre; revisão do PR #20, achado 14), e a energia ainda não rende para quem planeja (achado 3). As duas ficam para a etapa 6 e para os minijogos de bem-estar e de renda extra.

**Métricas por dificuldade no eval do núcleo**, com o prefixo `dificuldade_<id>_`, limite na metade do valor de hoje ou fração 1 e contagem 0 para os invariantes ("acomp." = só acompanhada):

| Métrica | Tranquila | Normal | Apertada |
|---|---|---|---|
| `poupador_menos_gastador_patrimonio_sobre_renda` | 0,714 (mín. 0,35) | 1,815 (mín. 0,9) | 3,218 (mín. 1,6) |
| `planejadores_meses_negativos` | 0 (máx. 0) | 0 (máx. 0) | 0 (máx. 0) |
| `planejadores_meses_sem_guardar_10_por_cento_da_renda` | 0 (máx. 0) | 0 (máx. 0) | 0 (máx. 0) |
| `casa_paciente_sem_cartao_fracao` | 1 (mín. 1) | 1 (mín. 1) | 1 (mín. 1) |
| `casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda` | 0,451 (mín. 0,22) | 0,466 (mín. 0,23) | 1,487 (mín. 0,74) |
| `casa_patrimonio_com_casa_mes24_com_imprevisto_paciente_menos_apressado_sobre_renda` | 0,451 (mín. 0,22) | 0,258 (mín. 0,12) | 1,258 (mín. 0,62) |
| `casa_apressado_juros_sobre_preco_minimo` | 0,718 (mín. 0,36) | 0,718 (mín. 0,36) | 0,718 (mín. 0,36) |
| `casa_paciente_bem_estar_mes24_acima_de_60` | 20 (10 a 30) | 20 (10 a 30) | 20 (10 a 30) |
| `casa_paciente_menos_apressado_bem_estar_mes12` | 5 (mín. 2,5) | 8 (mín. 4) | −4 (acomp.) |
| `equilibrado_menos_poupador_bem_estar_mes6` (o passeio) | 11 (mín. 5,5) | 3,72 (mín. 1,86) | — |
| `casa_paciente_menos_apressado_saude_mes12` | 0 (acomp.) | 26,86 (acomp.) | −11,14 (acomp.) |
| `gastador_negativo_fracao` | — | — | 1 (mín. 1) |
| `casa_apressado_atras_do_paciente_mes24_fracao` | — | — | 1 (mín. 1) |
| `casa_apressado_casa_toda_no_mes1_fracao` | — | — | 0 (máx. 0) |
| `casa_apressado_cesta_primeiro_ano` (regra) | — | — | 58,48 (máx. 70) |
| `equilibrado_cesta_media` (regra) | — | — | 78,82 (máx. 80) |
| `gastador_meses_negativos` | 0 (máx. 0) | — | — |
| `equilibrado_cesta_completa_fracao` (a cesta sorteada) | 1 (mín. 1) | — | — |
| `casa_paciente_primeira_compra_mes_maximo` | 1 (máx. 1) | — | — |
| `casa_paciente_valor_da_casa_mes1_sobre_renda` | 0,942 (mín. 0,47) | — | — |
| `casa_apressado_limite_que_sobra_mes1_sobre_renda` | 1,663 (mín. 0,83) | — | — |

Sem prefixo, em todos os robôs e dificuldades: `semanas_meses_sem_chegar_a_semana_4` (0, máx. 0), `energia_meses_fora_da_conta` (0, máx. 0: a energia gasta é `20 × floor(energiaDoMes / 20)`), e a sonda da regra do limite, `limite_dificuldades_com_parcelado_acima_do_limite` (0, máx. 0) e `limite_compras_recusadas_na_apertada` (2, mín. 1): os robôs respeitam o limite sozinhos, então o eval tenta parcelar a casa toda no mês 1 de cada dificuldade sem olhar o limite. Sai `casa_apressado_deve_mais_que_tem_mes12_fracao` (revisão do PR #20, achado 6: valia para qualquer robô com uma parcela e sem reserva, do mês 1 ao 23); a cesta da apertada passa a usar a medida da regra (`cestaDoMes`).

As métricas do equilíbrio da saúde (do PR #17) também entram: `casa_paciente_menos_apressado_saude_mes12` (26,86; mín. 13), `casa_paciente_bonus_de_saude_da_casa_24m` (14,48; mín. 7) e `casa_apressado_saude_perdida_pela_cesta_24m` (23,48; mín. 11). Os limites de `poupador_menos_gastador_saude_media` (de 25 para 12) e `equilibrado_menos_gastador_saude_media` (de 25 para 15) passam à metade do valor de hoje (23,66 e 30): os valores caíram de 50,2 e 50,8 porque antes vinham da saturação em 100, que o equilíbrio da saúde acabou. As duas seguem o mesmo critério (revisão do PR #20, achado 10).

**Mutações** (`tests/unidade/evals.test.js`), cada uma reprova a conferência:
- robôs do mês: ignoram a dificuldade (todos jogam a normal); o poupador guarda 10% da renda da normal em toda dificuldade; o passeio sem bem-estar ou tirando bem-estar; o equilibrado que nunca passeia; os robôs que nunca avançam a semana; os que não jogam a recuperação; a recuperação aplicada sem o tipo (vira compra, sem o teto);
- robôs da casa: o apressado só parcela a horta; o apressado ignora o limite do cartão (a compra é recusada e o eval falha); o paciente guarda 10% da renda da normal em toda dificuldade;
- regras e valores: a tranquila sem saldo nem reserva, sem a casa inicial ou com limite de R$ 3.000,00; a apertada com salário de R$ 2.700,00, R$ 2.800,00 ou R$ 2.900,00 ou limite de R$ 6.000,00; o limite que não barra nada; a mesa sem bem-estar; o bem-estar sem a volta para 60 (satura); a dívida que não pesa no bem-estar; a cesta abaixo de 70% que não tira saúde; a energia que não passa de semana; a energia do mês inteira em cada semana.

Continuam cegas ao eval, de propósito (os testes de unidade as barram): o apressado que não volta para comprar a cama na apertada, o limite menor na apertada (só reforça a lição), a parcela que pesa mais (o eval só exige o paciente à frente), o teto que conta o pedido, a recuperação decidida pelo custo de energia e o item sem pagamento contado como comida (os robôs sempre pagam e sempre passam o tipo com o custo).

Mutações das regras contra os testes de unidade (revisão do PR #20, 119 mutações): 116 reprovam. As três que passam não mudam o comportamento: o teto de 3 coisas quebradas (o início da partida já recusa mais de 3), o progresso salvo como lista aceito como objeto (a validação dos campos recusa a lista logo depois) e a troca que só remove um comentário da casa. O piso de 1 ponto da parcela, o arredondamento da cobertura e o teto da parte paga pelo dinheiro ganharam teste direto.

## Mudanças de número nos testes das etapas 2 a 4

- **A energia chega por semana:** o mês que começa com energia 100 tem 25 para gastar na semana 1 (`energia`), e o total do mês fica em `energiaDoMes`. Os testes que liam a energia do mês passaram a ler `energiaDoMes`; o que jogava 3 partidas com energia 60 avança até a semana 4 antes; o estado do minijogo traz a energia da semana (25, ou 10 de um mês com 42).
- **A cesta abaixo de 70% tira saúde e a recuperação tem teto** (do PR #17): os testes que mediam outra coisa compram a cesta de referência para não perder saúde no fechamento; o mês sem compras perde 10; o equilibrado sem dinheiro fecha com −10; o poupador fica entre regular e boa (energia 80 ou 100), não sempre em 100.
- **O início e o balanço ganharam campos:** `iniciarPartida` e `inicioDoProximoMes` trazem `dificuldade`, `bemEstar` e `quebradosSemConserto`; `oQuePesou` traz `bemEstar`.
- **Revisão do PR #20:** o teste da casa que fechava o mês com a cesta "de graça" (sem mexer no saldo) passa a pagar a cesta e receber o mesmo valor de volta, porque item sem pagamento não conta mais como comida; as partidas de recuperação dos testes e dos robôs passam `tipo: "recuperacao"`; `SEMANAS_DO_MES` mora no contrato (as regras reexportam).
- **Os robôs recebem a renda e o limite na casa:** o paciente e o poupador guardam 10% da renda da dificuldade (`reservaDoPoupador`); o apressado só parcela o que cabe no limite. As mutações dos testes dos evals seguem o código novo.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [x] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. O mês em 4 semanas | `src/nucleo/testes/semanas.test.js` |
| 2. Energia por semana | `src/nucleo/testes/semanas.test.js` |
| 3. Bem-estar | `src/nucleo/testes/bem_estar.test.js` |
| 4. Contrato com bem-estar, compatível | `src/nucleo/testes/contrato.test.js`, `mes.test.js` (estado do minijogo) e os testes dos minijogos |
| 5. Dificuldade | `src/nucleo/testes/dificuldade.test.js` |
| 6. Limite do cartão | `src/nucleo/testes/dificuldade.test.js` |
| 7. A recuperação só devolve o que o mês tirou | `src/nucleo/testes/equilibrio_da_saude.test.js` |
| 8. A cesta abaixo de 70% tira saúde | `src/nucleo/testes/equilibrio_da_saude.test.js` e `cesta_das_compras.test.js` (os robôs do minijogo de compras pelo núcleo) |
| 9. Tipo do minijogo | `src/nucleo/testes/registro.test.js` e `equilibrio_da_saude.test.js` |
| 10. Progresso salvo | `src/nucleo/testes/progresso.test.js` |
| 11. Robôs em cada dificuldade | `src/nucleo/testes/robos_por_dificuldade.test.js` |
| 12. Eval por dificuldade | `src/nucleo/robos/eval.js` e `tests/unidade/evals.test.js` |
| 13. O que as etapas 2 a 4 garantiram continua | `src/nucleo/testes/` (todos) |
