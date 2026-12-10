# Plano: Núcleo, etapa 5: semanas, bem-estar e dificuldade

**Status:** Em andamento
**Frente:** Núcleo · **Etapa:** 5

## Objetivo

O mês passa a ter 4 semanas, ganha o medidor de bem-estar e a escolha de dificuldade, fecha o equilíbrio da saúde e passa a ter o progresso salvo, tudo em regras puras, sem tela (a interface é da frente Mundo e interface, [decisão 002](../../../docs/decisoes/002_2026-12-10_fazendinha_2_5d.md)).

- **Começo do mês:** salário, contas fixas, cartão, vantagens da casa e o progresso salvo (o início do mês serializado).
- **Cada semana:** a energia da semana chega; o jogador joga partidas e faz as compras do mês em qualquer semana.
- **Fim do mês:** balanço (com a cesta e o bem-estar) e as consequências para o mês seguinte.

O que já existe (renda, contas, cartão, reserva, casa) continua valendo. As regras novas do PR #17 (fechado sem merge) voltam adaptadas às semanas: o equilíbrio da saúde, o progresso salvo e o `tipo` no registro.

## Critérios de aceite

1. **O mês em 4 semanas.** Dado um mês começado, quando ele é lido, então está na semana 1; e quando o jogador avança a semana, então o mês vai para a semana seguinte, até a 4, com a mesma linha do mês (uma ação por versão, mês fechado recusa); e quando tenta avançar na semana 4, então é recusado com mensagem em português (o fim do mês é `fecharMes`); e dado um resultado, uma compra de melhoria, a reserva ou um imprevisto, quando chegam em qualquer semana, então são aceitos e o resultado guarda a semana em que foi jogado; e quando o mês fecha antes da semana 4, então as semanas que faltam passam sem partidas.
2. **Energia por semana.** Dada a energia do mês de hoje (60, 80 ou 100 pela faixa de saúde, mais a cama, até 100), quando o mês começa, então ela é dividida em 4 parcelas semanais que somam exatamente a energia do mês (15, 20 ou 25 por semana; com a cama, até 25); e quando o jogador avança a semana, então a energia da semana nova soma à que sobrou da anterior, nunca passando de 100; e quando o mês fecha, então a energia que sobrou não passa para o mês seguinte; e dado um jogador que joga toda partida de 20 que cabe em cada semana, quando o mês acaba, então ele jogou 3, 4 ou 5 partidas, como no mês de hoje.
3. **Bem-estar.** Dado o começo da partida, quando ela começa, então o bem-estar é 60 (de 0 a 100); e dado um mês, quando começa, então a mesa (refeição em família) dá +2, a dívida do cartão tira 4 (rotativo) ou 2 (só parcelas, da fatura ou da casa) e cada coisa quebrada sem conserto tira 2 (até 3 coisas); e quando um resultado traz `variacaoBemEstar`, então ela entra no mês; e a soma de tudo no mês fica em ±20, com o bem-estar entre 0 e 100 e o corte no balanço; e quando o mês fecha, então o balanço traz o bem-estar inicial, o final, a faixa, o que pesou e o começo do mês, e o mês seguinte herda o bem-estar e as coisas quebradas.
4. **Contrato com bem-estar, compatível.** Dado um resultado sem `variacaoBemEstar`, quando é validado e aplicado, então é aceito e vale 0; e dado um resultado com `variacaoBemEstar` inteiro de -10 a +10, quando é validado, então é aceito; e fora disso (fração, texto, fora do limite), então é recusado com o caminho do campo; e a versão do contrato continua 1 e os testes dos minijogos que já existem passam sem mudança.
5. **Dificuldade.** Dadas as três dificuldades (tranquila, normal e apertada), quando são lidas, então cada uma tem salário, dinheiro inicial, reserva inicial, melhorias iniciais da casa, limite do cartão e o parâmetro de eventos (frequência e intensidade), com origem; os juros, as contas e os preços são os mesmos nas três; e quando a partida começa numa dificuldade, então o saldo, a reserva e a casa iniciais são os dela e cada mês recebe o salário dela; e sem dificuldade, então é a normal, que é o jogo de hoje (renda R$ 3.000,00, contas R$ 1.595,00, casa vazia, sem saldo nem reserva); e dada uma dificuldade desconhecida, quando a partida ou o mês começam, então são recusados com mensagem em português.
6. **Limite do cartão.** Dado um mês com limite L e dívida no cartão D (parcelamento da fatura mais os planos da casa), quando o jogador compra uma melhoria parcelada que passa de L − D, então a compra é recusada com mensagem em português que diz o limite disponível e o mês não muda; e quando cabe, então é aceita; e dado um mês que fecha no vermelho, quando o negativo passa do limite, então ele vai mesmo assim para o cartão (é a fatura) e bloqueia compras novas até baixar.
7. **A recuperação só devolve o que o mês tirou.** Dado um mês que começou com saúde S e bônus de saúde da casa B, quando uma partida de recuperação (a que gasta energia) pede mais saúde, então a saúde depois dela não passa de S + B, o que passou aparece em `saudeCortadaPelaRecuperacao` e não conta no teto de ±20; e quando a partida tira saúde, ou o resultado não gasta energia (as compras), então ele entra como antes, só com o teto de ±20.
8. **A cesta abaixo de 70% tira saúde.** Dado um mês fechado, quando a comida comprada (a soma de quantidade vezes preço dos itens dos resultados) fica abaixo de 70% da cesta de referência (R$ 1.275,00, que dão R$ 892,50), então a saúde cai `ceil(10 × falta / 892,50)`, de 1 a 10, dentro do teto de ±20 do mês, e o balanço traz `cestaDoMes`; e quando a comida chega a 70%, então nada muda.
9. **Tipo do minijogo.** Dado um minijogo registrado com `tipo` `"compras"` ou `"recuperacao"` (sem `tipo`, recuperação), quando a lista é lida, então cada um vem com o tipo; e dado um tipo desconhecido, quando é registrado, então é recusado com mensagem em português.
10. **Progresso salvo.** Dado o início de um mês, quando é serializado, então vira o texto `{ "versao": 1, "inicio": ... }` para a chave `corrida-do-carrinho.progresso.v1`, e lido de volta dá o mesmo início, com a dificuldade, o bem-estar e a casa; e dado um texto com JSON inválido, campo fora do formato, outra versão ou uma chave de versão antiga, quando é lido, então devolve "recomeçar" com um aviso claro e a lista de chaves a apagar, sem lançar erro; e dado um início inválido, quando se tenta serializar, então é recusado.
11. **Robôs em cada dificuldade.** Dados os robôs do mês (6 meses) e os da casa (24 meses), 50 sementes, em cada dificuldade, quando os meses fecham, então:
    - em todas, quem guarda e planeja termina melhor: o patrimônio do poupador passa o do gastador, e o patrimônio mais a casa do paciente passa o do apressado, na média;
    - em todas, o equilibrado e o poupador nunca fecham um mês no negativo, o paciente nunca usa o cartão (nem com o imprevisto de R$ 600,00 no mês 6), o apressado paga em juros mais de 60% do que parcelou e tem menos bem-estar que o paciente no mês 12;
    - na apertada, quem planeja fica no azul com esforço (o equilibrado, o poupador e o paciente compram menos que a cesta inteira, na média) e quem parcela tudo afunda (o gastador fecha o sexto mês no negativo em todas as sementes; o apressado deve mais do que tem no mês 12 em todas as sementes, come abaixo de 70% da cesta no primeiro ano, perde saúde pela cesta e tem menos patrimônio mais casa no mês 24 que o paciente em todas as sementes e menos saúde no mês 12, na média); e o limite do cartão impede o apressado de parcelar a casa toda no mês 1;
    - na tranquila, há folga: o gastador nunca fecha um mês no negativo e o equilibrado compra a cesta inteira todo mês, mas o gastador termina o sexto mês com menos patrimônio que o equilibrado;
    - a normal dá os mesmos números de dinheiro da etapa 4.
12. **Eval por dificuldade.** Dado o eval do núcleo, quando roda, então traz métricas por dificuldade com limite na metade do valor de hoje (ou fração 1 para os invariantes), e as mutações dos robôs que quebram a lição numa dificuldade reprovam a conferência (`tests/unidade/evals.test.js`), sem gravar nada em `evals/`.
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

### Bem-estar

Medidor de 0 a 100, começa em 60 (o mesmo da saúde inicial). Faixas como as da saúde: 0 a 39 baixo, 40 a 69 médio, 70 a 100 alto. Ainda não tem consequência em outro medidor: as consequências e os minijogos que mexem nele (lazer, férias, cortar a grama, trabalho extra) vêm depois; aqui ficam as regras e os ganchos.

| Gancho | Efeito | Justificativa |
|---|---|---|
| Resultado de minijogo (`variacaoBemEstar`) | De −10 a +10 por partida | O mesmo limite da saúde: uma partida move no máximo um décimo da escala. É o gancho do lazer, das férias, da casa arrumada (cortar a grama) e do trabalho extra |
| Teto do mês | ±20 | O mesmo da saúde: nenhum minijogo compensa sozinho um mês ruim |
| Mesa (refeição em família) | +2 por mês, do mês seguinte à compra | Guia Alimentar, cap. 4: comer em companhia. Pequeno, como o bônus de saúde da casa |
| Dívida do cartão no começo do mês | −4 com rotativo (o mês anterior fechou no vermelho e foi ao cartão); −2 com só parcelas (parcelamento da fatura ou planos da casa) | Dívida pesa; o rotativo, a dívida de emergência, pesa mais. Ao longo de um ano de parcelas, −24: a mesma ordem da saúde que a cesta tira de quem parcela |
| Coisa quebrada sem conserto | −2 por coisa, no começo do mês, até 3 coisas (−6) | Gancho dos eventos da etapa 6 (`quebradosSemConserto` no início do mês); a etapa 6 decide quando algo quebra e quando é consertado |

Tudo o que mexe no bem-estar conta no teto de ±20 do mês, na ordem em que acontece (o começo do mês primeiro).

### Dificuldade

| | Tranquila | Normal | Apertada |
|---|---|---|---|
| Salário (renda da família) | R$ 3.800,00 | R$ 3.000,00 | R$ 2.800,00 |
| Dinheiro inicial | R$ 500,00 | R$ 0,00 | R$ 0,00 |
| Reserva inicial | R$ 1.000,00 | R$ 0,00 | R$ 0,00 |
| Casa inicial | Geladeira nova e fogão | Vazia (geladeira velha, fora do catálogo) | Vazia |
| Limite do cartão | R$ 8.000,00 | R$ 6.000,00 | R$ 3.000,00 |
| Eventos: chance por semana | 5% | 10% | 15% |
| Eventos: intensidade (sobre o custo de referência) | 75% | 100% | 125% |
| Contas fixas, juros, preços, cesta | Os das etapas 2 e 3 | Os das etapas 2 e 3 | Os das etapas 2 e 3 |

- **Normal = o jogo de hoje:** dois salários mínimos menos o INSS (R$ 3.000,00), casa vazia e nada guardado. O limite de R$ 6.000,00 (duas rendas) cabe a casa toda parcelada no mês 1 (R$ 5.078,00): os robôs da etapa 4 jogam igual.
- **Tranquila:** uns 2,5 salários mínimos menos o INSS (R$ 3.800,00). A sobra do mês (R$ 2.205,00) cobre a cesta mais cara do sorteio (125%, R$ 1.594) com os lanches e o passeio do gastador: há folga.
- **Apertada:** uns 1,85 salário mínimo menos o INSS (R$ 2.800,00). A sobra (R$ 1.205,00) cobre uns 88% da cesta média sorteada: quem planeja fica no azul comendo menos que a cesta inteira, e quem guarda 10% compra uns 68% (esforço). O limite de R$ 3.000,00 (uma renda, a metade da normal) deixa o apressado parcelar quatro melhorias no mês 1, não a geladeira junto.
- **Calibração da apertada (proposta inicial R$ 2.600,00 e limite R$ 1.500,00):** com R$ 2.600,00, o poupador comia 55% da cesta e o paciente terminava o mês 12 com saúde 47,6, atrás do apressado (67,1): guardar 10% custava mais saúde que parcelar, e a lição se invertia na saúde. Com R$ 2.700,00, empatavam (63,6 contra 64,8). Com R$ 2.800,00 o paciente fica à frente (83,3 contra 80,8). O limite de R$ 1.500,00 segurava tanto o apressado (só a horta e o fogão) que ele quase não parcelava: com R$ 3.000,00 ele parcela como "quem parcela tudo" e afunda (deve mais do que tem no mês 12 em todas as sementes).
- **Eventos:** só o parâmetro, para a etapa 6 calibrar com o catálogo do conteúdo (pontos-base: chance 500, 1000 e 1500 por semana; intensidade 7500, 10000 e 12500).
- **O limite do cartão** vale para compras novas (melhorias parceladas): o que passa do limite disponível não é comprado. O negativo do fim do mês vai para o cartão mesmo acima do limite (é a fatura, e o jogo ainda não tem outra dívida), e o limite disponível fica zero até a dívida baixar.
- O bem-estar inicial é 60 nas três; a saúde inicial (60) e a energia inicial (100) também.

Os números finais, depois de rodar os robôs em cada dificuldade, ficam na seção "Números dos robôs".

## Equilíbrio da saúde

Decisão já tomada (orquestrador, revisão do PR #14), com o código e os testes do PR #17 adaptados às semanas:

- **Recuperação:** a partida que gasta energia (`custoEnergia > 0`) é de recuperação. O ganho de saúde dela não passa de `saudeMaximaDaRecuperacao`, a saúde do começo do mês com o bônus da casa. A perda passa inteira. As compras não gastam energia e continuam subindo a saúde (até o teto de ±20).
- **Cesta:** a referência é a das compras planejadas (R$ 1.275,00, 1,5 cesta do DIEESE). A comida comprada no mês é a soma dos itens dos resultados (quantidade vezes preço). No fechamento, abaixo de 70% (R$ 892,50), a saúde cai `ceil(10 × (892,50 − comprada) / 892,50)`: sem comida nenhuma, 10. Entra no teto de ±20.
- Os valores ficam num arquivo próprio (`regras/valores_do_equilibrio.js`), e não em `valores_das_consequencias.js`: o conteúdo exige um assunto educativo para cada taxa em pontos-base daquele arquivo, e a cesta mínima não é taxa de juros.

## Progresso salvo

Chave `corrida-do-carrinho.progresso.v1`, um JSON `{ "versao": 1, "inicio": { ... } }`, em que `inicio` é o início do mês das regras (`inicioDoProximoMes`), validado por `iniciarMes` ao ler. Qualquer outra chave `corrida-do-carrinho.progresso.v<n>` é de versão antiga: é apagada, com aviso. O que acontece dentro do mês (semanas, partidas, compras) não é gravado: recarregar volta ao começo do mês, com os mesmos sorteios. A gravação no `localStorage` é da interface. A versão continua 1 porque o formato do PR #17 nunca foi publicado.

## Formato (campos novos)

Início do mês, todos opcionais (sem eles, o jogo de hoje):
- `dificuldade`: `"tranquila"`, `"normal"` (padrão) ou `"apertada"`;
- `bemEstar`: de 0 a 100 (padrão 60);
- `quebradosSemConserto`: inteiro de 0 a 3 (padrão 0).

Mês: `semana` (1 a 4), `energiaDoMes`, `energiaPorSemana` (as 4 parcelas), `energia` (a que dá para gastar agora), `dificuldade`, `limiteCartaoCentavos`, `bemEstarInicial`, `bemEstar`, `variacaoBemEstarDoMes`, `bemEstarNoComecoDoMes` (`{ casa, divida, quebrados }`), `saudeMaximaDaRecuperacao`, `saudeCortadaPelaRecuperacao`, `comidaCompradaCentavos`. Cada resultado guarda `semana`, `recuperacao` e `variacaoBemEstar`.

Balanço: os campos do mês, mais `cestaDoMes`, `bemEstarFinal`, `faixaBemEstar`, `bemEstarCortadoPeloTeto` e `oQuePesou.bemEstar`.

## Como fazer

1. Este plano.
2. Testes que falham e as regras, nesta ordem: contrato (`variacaoBemEstar`), equilíbrio da saúde, semanas e energia, bem-estar, dificuldade e limite do cartão, `tipo` no registro, progresso salvo.
3. Robôs: `jogarMeses` anda pelas semanas (compras na semana 1, partidas que cabem em cada semana, imprevisto na semana 4) e aceita a dificuldade; o poupador e o paciente guardam 10% da renda da dificuldade; o apressado só parcela o que cabe no limite. Teste dos robôs em cada dificuldade e métricas por dificuldade no eval, com as mutações.
4. Atualizar o `README.md` do núcleo e o `ROADMAP.md`.

## Números dos robôs

50 sementes (1 a 50), médias, com as partidas de recuperação, pelas regras desta etapa (semanas, equilíbrio da saúde e bem-estar). Robôs do mês: 6 meses; robôs da casa: 24 meses, sem imprevisto (e com o imprevisto de R$ 600,00 no mês 6, onde indicado).

**Robôs do mês, no sexto mês:**

| Dificuldade | Robô | Patrimônio | Fecha o mês 6 no negativo | Cesta comprada | Saúde | Bem-estar |
|---|---|---|---|---|---|---|
| Tranquila | Gastador | R$ 4.004,75 | 0 de 50 | 100% | 53,3 | 72 |
| Tranquila | Equilibrado | R$ 5.769,31 | 0 de 50 | 100% | 84,0 | 72 |
| Tranquila | Poupador | R$ 6.718,75 | 0 de 50 | 100% | 84,0 | 60 |
| Normal | Gastador | −R$ 3.612,99 | 50 de 50 | 100% | 47,3 | 52 |
| Normal | Equilibrado | R$ 75,70 | 0 de 50 | 97,9% | 77,3 | 63,7 |
| Normal | Poupador | R$ 1.831,77 | 0 de 50 | 80,8% | 71,0 | 60 |
| Apertada | Gastador | −R$ 5.211,26 | 50 de 50 | 100% | 47,3 | 52 |
| Apertada | Equilibrado | R$ 8,07 | 0 de 50 | 88,0% | 74,3 | 60 |
| Apertada | Poupador | R$ 1.709,66 | 0 de 50 | 67,7% | 66,9 | 60 |

**Robôs da casa:**

| Dificuldade | Robô | Patrimônio + casa no mês 24 (com imprevisto) | Patrimônio no mês 12 | Juros em 24 meses | Cesta no 1º ano | Saúde no mês 12 | Bem-estar no mês 12 |
|---|---|---|---|---|---|---|---|
| Tranquila | Apressado | R$ 24.807,25 (R$ 24.207,25) | R$ 9.115,17 | R$ 1.206,80 | 100% | 100 | 60 |
| Tranquila | Paciente | **R$ 26.520,93** (R$ 25.920,93) | R$ 10.370,74 | zero | 100% | 100 | 80 |
| Normal | Apressado | R$ 6.018,92 (R$ 6.018,92) | −R$ 664,00 | R$ 3.647,53 | 57,0% | 65,7 | 60 |
| Normal | Paciente | **R$ 7.415,57** (R$ 6.794,12) | R$ 1.088,41 | zero | 81,5% | 92,5 | 68 |
| Apertada | Apressado | R$ 5.078,00 (R$ 5.078,00) | −R$ 2.836,20 | R$ 3.647,53 | 64,4% | 80,8 | 60 |
| Apertada | Paciente | **R$ 6.924,36** (R$ 6.302,53) | R$ 849,55 | zero | 68,4% | 83,3 | 66 |

- **A lição vale nas três:** o poupador termina o sexto mês com mais patrimônio que o gastador em todas as sementes, e o paciente termina o mês 24 com mais patrimônio mais casa que o apressado, sem e com o imprevisto. Na normal, os números de dinheiro são os da etapa 4 (o limite de R$ 6.000,00 não segura ninguém).
- **Apertada:** o gastador fecha o sexto mês no negativo em todas as sementes; o equilibrado fica no azul comendo 88% da cesta e o poupador, 68% (esforço); o apressado deve mais do que tem no mês 12 em todas as sementes, come 64% da cesta no primeiro ano, perde saúde pela cesta e fica atrás do paciente no mês 24 em todas as sementes. A diferença de saúde no mês 12 é pequena (2,5 pontos): guardar 10% também aperta a comida. Ela fica só acompanhada no eval.
- **Tranquila:** ninguém fecha no negativo, todos compram a cesta inteira e a saúde dos robôs da casa chega a 100 (folga). A lição aparece no dinheiro (o paciente à frente em 0,45 renda no mês 24) e no bem-estar (80 contra 60: a dívida pesa).
- **Bem-estar:** só a mesa, a dívida e o passeio dos robôs (lazer, +2) mexem nele por enquanto; o gastador perde 4 por mês no rotativo e ganha 2 no passeio; o apressado perde 2 por mês com as parcelas e ganha 2 com a mesa. As consequências do bem-estar e os minijogos que mexem nele vêm depois.

**Métricas novas no eval do núcleo**, com o prefixo `dificuldade_<id>_`, limite na metade do valor de hoje ou fração 1 e contagem 0 para os invariantes:

| Métrica | Tranquila | Normal | Apertada |
|---|---|---|---|
| `poupador_menos_gastador_patrimonio_sobre_renda` | 0,714 (mín. 0,35) | 1,815 (mín. 0,9) | 2,472 (mín. 1,23) |
| `planejadores_meses_negativos` | 0 (máx. 0) | 0 (máx. 0) | 0 (máx. 0) |
| `casa_paciente_sem_cartao_fracao` | 1 (mín. 1) | 1 (mín. 1) | 1 (mín. 1) |
| `casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda` | 0,451 (mín. 0,22) | 0,466 (mín. 0,23) | 0,659 (mín. 0,32) |
| `casa_patrimonio_com_casa_mes24_com_imprevisto_paciente_menos_apressado_sobre_renda` | 0,451 (mín. 0,22) | 0,258 (mín. 0,12) | 0,437 (mín. 0,21) |
| `casa_apressado_juros_sobre_preco_minimo` | 0,718 (mín. 0,36) | 0,718 (mín. 0,36) | 0,718 (mín. 0,36) |
| `casa_paciente_menos_apressado_bem_estar_mes12` | 20 (mín. 10) | 8 (mín. 4) | 6 (mín. 3) |
| `casa_paciente_menos_apressado_saude_mes12` | 0 (só acompanhada) | 26,86 (só acompanhada) | 2,46 (só acompanhada) |
| `gastador_negativo_fracao` | — | — | 1 (mín. 1) |
| `casa_apressado_deve_mais_que_tem_mes12_fracao` | — | — | 1 (mín. 1) |
| `casa_apressado_cesta_primeiro_ano` | — | — | 64,37 (máx. 70) |
| `gastador_meses_negativos` | 0 (máx. 0) | — | — |
| `equilibrado_cesta_completa_fracao` | 1 (mín. 1) | — | — |

As métricas do equilíbrio da saúde (do PR #17) também entram: `casa_paciente_menos_apressado_saude_mes12` (26,86; mín. 13), `casa_paciente_bonus_de_saude_da_casa_24m` (14,48; mín. 7) e `casa_apressado_saude_perdida_pela_cesta_24m` (23,48; mín. 11). O limite de `poupador_menos_gastador_saude_media` passa de 25 para 12: o valor caiu de 50,2 para 23,66 porque antes vinha da saturação em 100, que o equilíbrio da saúde acabou; o novo limite é a metade do valor de hoje, como os outros.

**Mutações** (`tests/unidade/evals.test.js`), cada uma reprova a conferência:
- os robôs do mês ignoram a dificuldade (todos jogam a normal);
- o apressado só parcela a horta (nunca afunda);
- o apressado ignora o limite do cartão (a compra é recusada e o eval falha).

## Mudanças de número nos testes das etapas 2 a 4

- **A energia chega por semana:** o mês que começa com energia 100 tem 25 para gastar na semana 1 (`energia`), e o total do mês fica em `energiaDoMes`. Os testes que liam a energia do mês passaram a ler `energiaDoMes`; o que jogava 3 partidas com energia 60 avança até a semana 4 antes; o estado do minijogo traz a energia da semana (25, ou 10 de um mês com 42).
- **A cesta abaixo de 70% tira saúde e a recuperação tem teto** (do PR #17): os testes que mediam outra coisa compram a cesta de referência para não perder saúde no fechamento; o mês sem compras perde 10; o equilibrado sem dinheiro fecha com −10; o poupador fica entre regular e boa (energia 80 ou 100), não sempre em 100.
- **O início e o balanço ganharam campos:** `iniciarPartida` e `inicioDoProximoMes` trazem `dificuldade`, `bemEstar` e `quebradosSemConserto`; `oQuePesou` traz `bemEstar`.
- **Os robôs recebem a renda e o limite na casa:** o paciente e o poupador guardam 10% da renda da dificuldade (`reservaDoPoupador`); o apressado só parcela o que cabe no limite. As mutações dos testes dos evals seguem o código novo.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. O mês em 4 semanas | `src/nucleo/testes/semanas.test.js` |
| 2. Energia por semana | `src/nucleo/testes/semanas.test.js` |
| 3. Bem-estar | `src/nucleo/testes/bem_estar.test.js` |
| 4. Contrato com bem-estar, compatível | `src/nucleo/testes/contrato.test.js` e os testes dos minijogos |
| 5. Dificuldade | `src/nucleo/testes/dificuldade.test.js` |
| 6. Limite do cartão | `src/nucleo/testes/dificuldade.test.js` |
| 7. A recuperação só devolve o que o mês tirou | `src/nucleo/testes/equilibrio_da_saude.test.js` |
| 8. A cesta abaixo de 70% tira saúde | `src/nucleo/testes/equilibrio_da_saude.test.js` |
| 9. Tipo do minijogo | `src/nucleo/testes/registro.test.js` |
| 10. Progresso salvo | `src/nucleo/testes/progresso.test.js` |
| 11. Robôs em cada dificuldade | `src/nucleo/testes/robos_por_dificuldade.test.js` |
| 12. Eval por dificuldade | `src/nucleo/robos/eval.js` e `tests/unidade/evals.test.js` |
| 13. O que as etapas 2 a 4 garantiram continua | `src/nucleo/testes/` (todos) |
