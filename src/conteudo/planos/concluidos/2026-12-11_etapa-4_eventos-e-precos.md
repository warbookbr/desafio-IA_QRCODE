# Plano: Conteúdo, etapa 4: eventos e preços dos bens

**Status:** Em andamento
**Frente:** Conteúdo · **Etapa:** 4

## Objetivo

Dar à etapa 6 do núcleo o que ela precisa para os eventos e a casa em níveis: um catálogo de eventos leves (podem esperar, mas pioram) e urgentes (pausam e pedem decisão), cada um com 2 ou 3 opções que dizem antes da escolha o custo de hoje, o custo ao longo do tempo, os efeitos em saúde, energia e bem-estar e como fica cada necessidade da família; e o preço de cada nível dos bens novos (carro, cortador de grama, máquina de lavar, terreno, garagem, árvore, horta, ala, cômodos, móveis, eletrodomésticos, pátio e casa), em centavos inteiros, com fonte ou estimativa marcada. Junto vêm as regras puras de leitura (validação, sorteio por semente, resumo de cada opção), o gate que barra a opção incompleta, a dominante e o custo sem origem, e um robô que joga cada opção por 6 meses com as regras do núcleo e acusa dominância.

## Critérios de aceite

1. **Catálogo dos bens validado.** Dado o arquivo `dados/bens.json`, quando `validarBens` roda, então ele tem exatamente `versao`, `dataReferencia` (`2026-12`) e `bens`, e cada bem tem exatamente `id`, `nome`, `grupo`, `precoPor`, `niveis` (exatamente 3, numerados 1, 2 e 3) e `servicos`; cada nível tem `nivel`, `nome`, `aquisicao` (`inicial`, `compra` ou `automatico`), `precoCentavos`, `requer` e `origem`; campo faltando ou a mais, id repetido ou fora de `minusculas_com_sublinhado`, grupo ou unidade desconhecidos, requisito que aponta para bem ou nível inexistente, nível `inicial` ou `automatico` com preço e nível `compra` sem preço são recusados com mensagem em português que diz o bem e o campo.
2. **Preço em centavos com origem.** Dado um preço de nível ou de serviço, quando a validação roda, então ele é inteiro em centavos, múltiplo de R$ 1,00 (100 centavos), e a origem tem `tipo` `fonte` (a descrição diz a fonte e o ano) ou `estimativa` (a descrição começa com "Estimativa"); preço com fração, sem origem, com origem de outro tipo ou estimativa sem a marca é recusado.
3. **Todos os bens pedidos, coerentes com a renda.** Dado o arquivo real, quando o teste de cobertura roda, então ele tem os 24 bens da etapa (carro, cortador de grama, máquina de lavar, terreno, garagem, árvore, horta, ala de quarto e sala, banheiro, cozinha, TV, sofá, geladeira, fogão, cama, mesa, janelas, portas, cerca, portão, portão do carro, caminho, paredes e piso, casa), o carro com os serviços de revisão, conserto, conserto barato, pneu, freio e custo do mês; a árvore com o nível 2 automático depois do terreno 3, a garagem e a ala depois do terreno 2 e a horta depois do terreno 3; e os preços seguem a renda das dificuldades (tranquila R$ 3.800, normal R$ 3.000, apertada R$ 2.600): nos bens trocados inteiros (móveis, eletrodomésticos e equipamentos) o nível 1 < 2 < 3, o nível 2 cabe numa renda da apertada e o 3 em duas da normal; nenhum degrau de obra passa de 12 rendas da normal e nenhum nível passa de 24; o custo do carro por mês fica em até 20% da renda da apertada; e o nível 2 da geladeira, do fogão, da mesa e da cama é o preço do catálogo da casa do núcleo.
4. **Catálogo dos eventos validado.** Dado o arquivo `dados/eventos.json`, quando `validarEventos(dados, bens)` roda, então cada evento tem exatamente `id`, `tipo` (`urgente`, `leve` ou `oportunidade`, critério 13), `tema`, `titulo`, `texto`, `gatilho` (bens com nível mínimo e máximo, e o mês mínimo), `pesos` (um inteiro de 0 a 10 por dificuldade, pelo menos um acima de zero), `afeta` (as necessidades do evento, entre trabalho, comida, sono e higiene), `urgencia` (só no urgente: saúde, quebra grave ou segurança, num tema em que o motivo vale), `seIgnorado` (só nos leves; desde a revisão do PR #22, no lugar de `piora`), `expiraEm` (só nas oportunidades), `licoes` (cada uma com as dificuldades, as medidas e o motivo em que vale) e `opcoes` (de 2 a 3), e o arquivo tem os rótulos das soluções (`solucoes`); id repetido, tema ou tipo desconhecido, bem do gatilho fora do catálogo, nível mínimo acima do máximo, leve sem piora, piora que não piora nada, urgente com piora e piora que vira um evento que não é urgente são recusados com mensagem que diz o evento e o campo.
5. **Cobertura dos eventos.** Dado o arquivo real, quando o teste de cobertura roda, então ele tem pelo menos 24 eventos dos três tipos, cobrindo os temas casa, eletrodomésticos, carro, saúde, trabalho, família, promoções e oportunidades, com eventos bons (uma opção que dá dinheiro ou bem-estar sem tirar nada além de energia), cada dificuldade com eventos para sortear com a casa inicial, o carro parado sem os eventos do carro, e "O carro quebrou" é o do protótipo: levar ao mecânico (R$ 650 agora), mecânico mais barato (R$ 350, com metade de chance de quebrar de novo, com guincho e um dia perdido) e deixar parado e ir de ônibus (até consertar, com o cansaço do trajeto); nas três, a semana de ônibus troca o combustível pela passagem (11 passagens de R$ 5,00 menos R$ 50 de combustível: R$ 5 por semana), e os preços e a escala de todo custo que repete o catálogo dos bens são os dele, conferidos pelo id da opção.
6. **Cada opção diz tudo antes da escolha.** Dada uma opção, quando a validação roda, então ela tem `agora` (custo, saúde, energia e bem-estar de hoje), `aoLongoDoTempo` (custo e efeitos por semana ou por mês, e por quantas vezes ou até resolver, dentro de 6 meses, ou nulo), `risco` (chance, prazo, custo e bem-estar, ou nulo), `deixaQuebrado`, `origem` e `necessidades`, com uma entrada para cada necessidade que o evento afeta (`fica` igual, melhor ou pior, e um texto curto); o gate de conteúdo barra a opção que não declara como fica uma necessidade afetada, dizendo o evento, a opção e a necessidade.
7. **Nenhuma opção dominante.** Dado um evento, quando o gate de conteúdo resume cada opção em 6 meses em cada dificuldade (custo na semana do evento, pelo preço cheio; custo total esperado em 6 meses com o risco; saúde, energia e bem-estar somados, com a coisa quebrada sem conserto e o cansaço da energia; e a meta aberta; o rótulo da necessidade não é eixo), então ele barra a opção melhor ou igual em todos os eixos e estritamente melhor em um que outra opção do mesmo evento, dizendo as duas e a dificuldade; só sai da contagem o par com lição para aquela dificuldade e o resumo, e o gate imprime as lições aplicadas; o arquivo real passa, e a mutação do bolo simples com bem-estar 5 é barrada.
8. **Custo com origem.** Dada uma opção com algum custo diferente de zero, quando o gate roda, então ele barra a opção sem origem ou com origem que não é fonte nem estimativa marcada; opção sem custo pode ter origem nula.
9. **Texto no tom do projeto.** Dado o catálogo, quando o gate roda, então título, texto, opção, necessidade e risco de cada evento e o nome de cada bem e nível passam pela busca de marca (os nomes dos bens também pelas palavras comuns), de dado pessoal e, nos textos dos eventos, de sermão; os textos dos eventos não têm algarismo (os números ficam nos campos) e têm tamanho máximo; o arquivo real passa.
10. **Robô dos eventos.** Dado o catálogo, quando o robô joga cada opção de cada evento (e a de ignorar dos leves) por 6 meses com as regras do núcleo (renda, contas da casa inicial com a regra do carro, compras, imprevisto, cartão, reserva, bem-estar, coisa quebrada e energia das semanas), em cada dificuldade com a intensidade dela, com o evento em cada semana do mês 1 e do mês 3 (antes e depois das compras) e com duas famílias (a que corta a cesta até a parte mínima e a que compra a cesta inteira), em 30 sementes quando há risco, então ele mede, contra a mesma família sem o evento, o dinheiro na semana do evento, o patrimônio no fim (o do núcleo e o sem piso, que desconta a cesta cortada e não satura), a saúde e o bem-estar somados mês a mês (com o cansaço da energia, pela mesma função do resumo), a energia tirada e a meta aberta, e acusa a opção que vence outra em tudo; com o catálogo real não acusa nenhuma em nenhum dos 16 contextos das três dificuldades, nenhum par de urgente ou leve depende só da energia (no resumo e no robô) e nenhuma lição fica parada; com uma opção mudada para dominar, ele acusa fora da dificuldade e da família da lição; o eval do módulo (`robos/eval.js`, `avaliar({ semente })`) devolve o pior contexto de cada dificuldade (máximo 0 nas três), o número de eventos jogados (mínimo 24) e, só acompanhados, os pares da lição e as opções jogadas.
11. **Leitura pura para o núcleo.** Dado o jogo, quando o núcleo (etapa 6) importar `regras/catalogo.js`, então recebe os dois catálogos validados e congelados e as funções puras `eventosPossiveis` (pelo gatilho, pela dificuldade e pelos bens parados), `sortearEvento` (a mesma semente dá o mesmo evento, pelo peso da dificuldade), `resumoDaOpcao`, `custoCobrado`, `energiaDaSemana`, `valoresDoMesDaFamilia` (as contas com a regra do carro) e `precoDoNivel`; nada disso importa o gate nem a lista de marcas, e `src/nucleo/` não muda.

12. **Encaixes do mundo.** Dado um bem do catálogo, quando `encaixesDoBem(id)` roda, então devolve os encaixes do mundo onde ele aparece (as paredes e piso na parede interna, no piso e no rodapé) ou `sem_modelo`; todo bem tem um dos dois e o id que não existe lança `RangeError`.
13. **Três tipos de evento.** Dado o catálogo, quando a validação roda, então cada evento é `urgente` (pausa: saúde, quebra grave, segurança), `leve` (com `seIgnorado`) ou `oportunidade` (com `expiraEm` 1 e uma opção de deixar passar sem custo); os urgentes são no máximo 40% do catálogo.
14. **Escala, dia de trabalho e piora.** Dado um custo, quando o núcleo cobra, então a escala vem da natureza do custo (`imprevisto` só para a mão de obra chamada às pressas; produto, peça, material, serviço agendado, transporte, documentos e serviço prestado são `tabela`, também nos serviços de `bens.json`), e o `imprevisto` leva a intensidade da dificuldade e a `tabela` não; o dia perdido custa a renda / 30 × 2 e a hora extra a renda / 220 × 1,5; a piora do leve ignorado incide sobre o custo de hoje da solução escolhida ao resolver, para depois das `vezes` e vem depois da intensidade; tudo numa conta em centavos inteiros, com um arredondamento só, no fim, e o meio centavo para longe do zero; e o resumo e a cobrança dão o mesmo número (o carro na apertada: R$ 812,50 do mecânico e R$ 5,00 da semana de ônibus, R$ 817,50 na semana; a revisão ignorada na normal: o mecânico a R$ 823,40 na semana 9). A mutação que zera a piora quebra um teste.

## Como fazer

1. Teste primeiro: `testes/bens.test.js` (critérios 1 a 3), `testes/eventos.test.js` (4 a 9 e 11) e `testes/robo_dos_eventos.test.js` (10); falham porque nem as regras nem os arquivos existem.
2. `regras/bens.js`: grupos, unidades, a origem do custo (compartilhada com os eventos), `validarBens`, `precoDoNivel`, `servicoDoBem`.
3. `regras/eventos.js`: temas, necessidades, `validarEventos`, `resumoDaOpcao`, `dominancias`, `eventosPossiveis`, `sortearEvento`, `custoComIntensidade`.
4. `regras/catalogo.js`: lê os dois JSON (`with { type: "json" }`), valida e exporta congelado.
5. `regras/gate_conteudo.js`: `verificarBens` e `verificarEventos`; marcas de carro, eletrodoméstico, loja e aplicativo em `marcas_barradas.js`.
6. `dados/bens.json` e `dados/eventos.json`.
7. `robos/robo_dos_eventos.js` e `robos/eval.js`.
8. README do módulo (seções e "Arquivos") e ROADMAP.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.
- [x] Revisão do PR #22 aplicada (abaixo).
- [x] Segunda revisão do PR #22 aplicada (abaixo).

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Catálogo dos bens validado | `testes/bens.test.js`, "validarBens: formato" |
| 2. Preço em centavos com origem | `testes/bens.test.js`, "preço e origem" |
| 3. Todos os bens, coerentes com a renda | `testes/bens.test.js`, "arquivo real: cobertura" e "coerência com a renda" |
| 4. Catálogo dos eventos validado | `testes/eventos.test.js`, "validarEventos: formato", "lições marcadas", "urgência por motivo" e "rótulos das soluções e texto da opção de ignorar" |
| 5. Cobertura dos eventos | `testes/catalogo_de_eventos.test.js`, "arquivo real: cobertura", "casa inicial e gatilho" (com o carro parado), "o carro quebrou do protótipo", "custos que repetem o catálogo dos bens" e "números e coerências da revisão" |
| 6. Cada opção diz tudo | `testes/eventos.test.js`, "opção completa" |
| 7. Nenhuma opção dominante | `testes/resumo_dos_eventos.test.js`, "resumo de 6 meses" e "dominância"; `testes/eventos.test.js`, "lições marcadas"; `testes/catalogo_de_eventos.test.js`, "dominância no catálogo" (com a mutação do bolo) |
| 8. Custo com origem | `testes/eventos.test.js`, "origem do custo" |
| 9. Texto no tom do projeto | `testes/eventos.test.js`, "gate: texto" e "rótulos das soluções e texto da opção de ignorar"; `testes/bens.test.js`, "gate dos bens" |
| 10. Robô dos eventos | `testes/robo_dos_eventos.test.js`, "robô dos eventos" e "robô dos eventos no catálogo real, em todos os contextos"; `testes/resumo_dos_eventos.test.js`, "a opção de ignorar o leve" |
| 11. Leitura pura para o núcleo | `testes/catalogo_de_eventos.test.js`, "leitura para o núcleo"; `testes/bens.test.js`, "valoresDoMesDaFamilia"; `testes/separacao_gate.test.js` |
| 12. Encaixes do mundo | `testes/bens.test.js`, "encaixes do mundo" |
| 13. Três tipos de evento | `testes/eventos.test.js`, "três tipos de evento"; `testes/catalogo_de_eventos.test.js`, "arquivo real: cobertura" |
| 14. Escala, dia de trabalho e piora | `testes/resumo_dos_eventos.test.js`, "arredondamento único", "custo cobrado de cada parcela" e "a opção de ignorar o leve"; `testes/eventos.test.js`, "cada custo diz a natureza"; `testes/bens.test.js`, "escala dos serviços pela regra única" |

## Decisões

- **O preço de um nível é o de subir até ele.** Nos bens trocados inteiros (móveis, eletrodomésticos, equipamentos), é o preço do item novo daquele nível; nas obras, o degrau da obra; no carro, a diferença paga na troca, dando o carro do nível anterior. O nível 1 dos móveis e eletrodomésticos tem preço (usado ou simples) porque a casa da apertada começa quase vazia: quem decide o que a casa já tem é o núcleo, pela dificuldade.
- **Janelas, portas e cerca têm preço por unidade ou por metro** (`precoPor`): melhorar um ou todos é a soma, e quantos há depende do terreno, que é do mundo.
- **A árvore entra sozinha.** docs/JOGO.md diz que ela "entra no nível 1" com o terreno 2 e "sobe sozinha para o nível 2" com o terreno 3: os níveis 1 e 2 são automáticos e só o 3 é comprado.
- **Todos os preços são estimativas marcadas**, de dezembro de 2026, com o raciocínio na descrição; os que repetem o catálogo da casa do núcleo dizem isso. O carro quebrado usa os números do protótipo (pedido do autor).
- **Eixos da dominância**: dinheiro na semana do evento (pelo preço cheio, o que se repete começa no período seguinte), custo total esperado em 6 meses com o risco, saúde, energia, bem-estar (com o cansaço da energia) e a meta aberta. O rótulo da necessidade não é eixo: o custo da solução dela já está nos números, e a necessidade pior precisa pesar um mínimo (R$ 10,00, um dia de trabalho ou 2 de bem-estar) para o rótulo não ser enfeite. O recorrente fica dentro dos 6 meses; parcelar é do cartão do núcleo.
- **A energia tem custo: o cansaço.** Cada 10 de energia tirada na semana, ou fração, custa 1 de bem-estar, e a energia sai até o limite de 20 por semana. A mesma função (`energiaDaSemana`) serve o resumo e o robô, para a energia nunca ser de graça e nenhum par depender só dela. Os consertos de quem faz sozinho tiram 15 de energia (uma tarde de trabalho pesado), que agora custa 2 de bem-estar.
- **A meta aberta é eixo.** O curso técnico abre a melhora de emprego (núcleo 7): sem esse eixo, "fica para outra vez" vencia em tudo e a lição escondia o que o curso dá.
- **Escala por uma regra só** (`NATUREZAS_DO_CUSTO` em `regras/bens.js`): `tabela` é o produto, a peça ou o material comprado na loja, o serviço agendado com preço de tabela, o transporte, os documentos e o serviço prestado; `imprevisto` é só a mão de obra chamada às pressas, que leva a intensidade da dificuldade. Vale nos eventos e nos serviços de `bens.json`; a hora extra paga pela renda da dificuldade.
- **O carro troca a passagem pelo combustível, nunca os dois.** `bens.json` diz, no carro, que ele substitui a conta de transporte (`substitui`) e que, parado, deixa de pagar o combustível (`parado.semServicos`); os documentos seguem. `valoresDoMesDaFamilia` aplica isso para o núcleo e o robô. O seguro fica fora das contas: é escolha do núcleo 6. Com a casa inicial e a cesta planejada, a sobra do mês é R$ 900,00 na tranquila, R$ 100,00 na normal (R$ 80,00 com o carro parado) e −R$ 270,00 na apertada, que não tem carro e vai de ônibus. Os eventos do carro não disparam com ele parado, e a família dele pode pegar a greve.
- **A intensidade da dificuldade fica para o núcleo**: o conteúdo dá o custo de referência e `custoCobrado` aplica a intensidade (só no imprevisto), depois a piora, os dias perdidos e a hora extra, numa conta em centavos inteiros com um arredondamento só.
- **Lições quase só no robô.** No resumo, só a greve tem lição (pegar o aplicativo vence ignorar a greve). As outras aparecem no robô porque o rotativo do núcleo tira 4 de bem-estar por mês com qualquer dívida: na normal sem reserva e na apertada, a opção cara vai para o cartão e perde o bem-estar que dava. Cada lição diz a dificuldade e a família em que vale, e o teste "nenhuma lição parada" garante que nenhuma sobra. O peso fixo do rotativo deve ser medido de novo na etapa 6 do núcleo, que pode reduzir essas lições.
- **(Substituída na revisão do PR #22.) O robô usava só a família com reserva.** Hoje joga as três dificuldades, as duas famílias e 16 contextos (semanas 1 a 4 dos meses 1 e 3).
- **Mutações medidas à mão.** 24 mutações nas regras, no gate e no robô na primeira revisão; na segunda, a do bolo simples com bem-estar 5 (barrada nas três dificuldades) e a que zera a piora (muda o número no resumo e o patrimônio no robô) viraram testes.

## Revisão do PR #22

Achado → o que mudou:

1. **Custo sem escala e dia de trabalho sem preço** → cada custo tem `escala` (`imprevisto` ou `tabela`) e `diasDeTrabalho`; `custoDaFalta` (renda / 30 × 2 por dia) e `custoCobrado` em `regras/resumo_dos_eventos.js`.
2. **Dominância só na família com reserva** → o robô joga nas três dificuldades, com a intensidade de cada uma e a família que reage (corta a cesta até 70% e usa a reserva antes do cartão). O gate exige zero na normal; o eval, zero nas três. Os pares que são a lição do evento (aniversário, visita, promoção e o aplicativo na greve) têm `licao: true` e justificativa e saem da contagem. Carro, pneu, freio e gás não têm conserto barato dominante.
3. **Ignorar de graça** → todo leve tem `seIgnorado`, que vira uma opção no resumo e na dominância (`opcaoDeIgnorar`); `custoComPiora` compõe a piora e arredonda para cima ao centavo.
4. **Energia sem custo** → a energia acima de 20 na semana vira −1 de bem-estar a cada 10; os pares que só diferiam em energia (atestado e faltar, a pé, reunião, consertos de quem faz sozinho) foram acertados à mão.
5. **Necessidade sem solução** → cada necessidade tem `solucao` com id, custo, escala, dias, energia e semanas; a dominância compara necessidade por necessidade, sem compensar uma com a outra.
6. **Incoerências** → o estepe leva ao pneu novo depois; fechar o registro tem custo recorrente e só a higiene; deixar o carro parado desconta o combustível, o carro tem combustível e seguro no catálogo e há uma passagem só (R$ 5,00); a geladeira só quebra no nível 1 ou pelo desgaste; o curso técnico abre a meta `melhora_de_emprego` (núcleo 7).
7. **Números** → antitérmico de farmácia R$ 20 com o pronto atendimento como alternativa; biscoito, visita para 3 pessoas e lavanderia com preço próprio.
8. **Testes frouxos** → gatilho com a casa inicial e mínimo de eventos possíveis no começo (15, com 6 leves e 4 urgentes); todos os custos que repetem o catálogo conferidos; `TAMANHOS` com mínimo e máximo de cada campo.
9. **Arredondamento** → contas inteiras em pontos-base, um arredondamento só, igual no resumo e na cobrança (o carro na apertada: R$ 813,00 + R$ 45,00).
10. **Nomes** → "sombrite" virou "tela de sombreamento" (e "Sombrite" entrou nas marcas); "vizinhas chiques" virou "vizinhas de alto padrão".

Pedidos seguintes do coordenador: três tipos de evento (critério 13, no máximo 40% urgentes: 8 de 29); "libera" quer dizer "pode comprar" (só a árvore chega sozinha); o curso técnico com `abreMeta`; e os encaixes do mundo (critério 12).

**Decisão 003 (docs/decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md) manda sobre o pedido:** a oportunidade expira no fim da semana (`expiraEm` 1); a casa inicial é a da tabela da decisão (a normal com carro e a apertada sem TV, por isso a TV 1 virou compra); a horta 2 é de 5 × 3,5 m; e `temperos_na_janela` entra em `bens.json` junto com a etapa 6 do núcleo, então não entrou aqui (as mudas de presente pedem a horta).

**Dominância depois da primeira revisão** (substituída pela medida da segunda, abaixo): no resumo, 0 pares nas três dificuldades; no robô, só na semana 1 do mês 1 e com a família que reage.

## Segunda revisão do PR #22

Achado → o que mudou → teste que cobre:

1. **O robô só media a semana 1 e saturava no piso** → 16 contextos (semanas 1 a 4 dos meses 1 e 3) e duas famílias (a que corta a cesta e a que não corta); o patrimônio sem piso entra como eixo; a métrica é o pior contexto, e o eval exige 0 nas três. Testes: robô, "mede fora da semana 1", "a família que reage corta a cesta…", "não acusa nenhuma opção dominante em nenhum contexto…" e "o eval do módulo…".
2. **A lição isentava tudo** → `licao` é `{ dificuldades, medidas, motivo }` e só isenta ali; o gate imprime as lições aplicadas. Testes: resumo, "a lição só vale na dificuldade e na medida que ela diz"; catálogo, "a lição de um par não cobre o resumo: a mutação do bolo…"; robô, "nenhuma lição parada".
3. **Energia sem custo no robô** → `energiaDaSemana` (o cansaço) no resumo e no robô; o teste é de desigualdade estrita. Testes: resumo, "a energia custa bem-estar…"; robô, "a energia tem custo no robô…, estritamente"; catálogo e robô, "nenhum par depende só da energia" nas três dificuldades.
4. **Piora sobre o custo errado** → incide sobre o custo de hoje da solução escolhida ao resolver, para depois das `vezes`, vem depois da intensidade e arredonda uma vez; `opcaoDeIgnorar` usa `inicio`. Testes: resumo, "ordem fixa…", "a piora para depois das vezes…", "sem piora, o urgente sai pelo preço de hoje…", "começa na semana do evento…" e "a revisão atrasada ignorada…"; robô, "joga a opção de ignorar do leve…".
5. **Escala sem regra** → a natureza do custo decide a escala (critério 14), também nos serviços de `bens.json`; pneu novo e pastilhas são tabela; a hora extra paga pela renda. Testes: bens, "escala dos serviços pela regra única"; eventos, "cada custo diz a natureza…"; catálogo, "repetem o preço e a escala…" e "a hora extra paga pela renda…".
6. **Carro com passagem e combustível juntos** → a regra do carro (decisão acima), com a sobra da normal positiva e o carro parado sem os eventos do carro. Testes: bens, "o carro de quem tem carro…", "valoresDoMesDaFamilia…" e "a sobra do mês…"; catálogo, "o carro parado…" e "tem as três opções do protótipo…"; robô, "a família da casa inicial…".
7. **O rótulo "melhor" ou "pior" livrava a opção** → a necessidade não é eixo, e a pior pesa um mínimo. Testes: eventos, "a necessidade pior pesa…"; resumo, "a necessidade não é eixo…".
8. **A semana do evento escondia o preço de loja** → mostra o preço cheio, e o que se repete começa no período seguinte. Testes: catálogo, "o preço de loja (tabela)…"; resumo, "o que se repete começa no período seguinte…".
9. **Testes frouxos** → os ids são comparados, a urgência é regra da validação e o robô é testado fora da semana 1. Testes: catálogo, "toda opção cuja origem cita…, pelo id" e "no máximo 40%…"; eventos, "urgência por motivo"; robô, "mede fora da semana 1".
10. **Arredondamento em vários lugares** → uma conta em centavos inteiros, o meio centavo para longe do zero, igual para ganho e custo. Testes: resumo, "arredondamento único" e "o risco entra pela chance…".
11. **Critérios desatualizados** → os critérios 4, 5, 7, 10, 11 e 14 foram reescritos.
12. **Rótulos no código** → "Deixar para depois" e os rótulos das soluções estão no arquivo e passam pelo gate de texto. Teste: eventos, "rótulos das soluções e texto da opção de ignorar".

**Eventos mudados na segunda revisão, e por quê:**

- O carro quebrou: a semana de ônibus custa 11 passagens menos o combustível da semana (R$ 5,00), pela regra do carro.
- Pneu furado: o pneu novo é peça de loja (tabela); o borracheiro e o estepe deixam o pneu gasto (risco de 70% em 12 semanas); o estepe tira 15 de energia.
- Cheiro de gás, cano estourado e portão emperrado: trocar a mangueira, o conserto próprio e ajustar o portão tiram 15 de energia, com o material pela tabela, e o cheiro de gás tem risco com um dia perdido.
- Freio chiando e chuveiro queimado: a peça é tabela; o chuveiro tem banho frio até o fim de semana.
- Remédio e dor de dente: o pronto atendimento é uma saída de R$ 30,00; a noite mal dormida tira energia e bem-estar.
- Gripe forte: esperar o atestado cansa (15 de energia); trabalhar doente tira sono.
- Goteira e mofo: o balde e a lona e a janela aberta tiram bem-estar por 4 semanas; limpar o mofo tira 20 de energia.
- Aniversário: a festa em casa tira 10 de energia (era 20), para o cansaço não a deixar abaixo do bolo simples na tranquila.
- Reunião na escola: ir e compensar custa as duas passagens (R$ 10,00) e dá 3 de bem-estar: ir de ônibus tem custo real, e o sossego de ter ido vale mais que ler o recado.
- Visita da tia: receber dá 4 de bem-estar e receber e passear 6 (com R$ 75,00 e 10 de energia), para o cansaço não apagar a visita.
- Hora extra: as horas (8 ou 4) pagam pela renda da dificuldade.
- Curso técnico: a meta aberta é eixo, e a lição saiu.
- Colchão em promoção: as noites melhores dão bem-estar por 6 meses.

**Dominância depois da segunda revisão** (30 sementes com risco): no resumo, 0 pares nas três dificuldades fora a lição da greve; no robô, 0 em todos os contextos, com os pares da lição entre parênteses.

| Mês | Semana | Tranquila, reage | Tranquila, não corta | Normal, reage | Normal, não corta | Apertada, reage | Apertada, não corta |
|---|---|---|---|---|---|---|---|
| 1 | 1 | 0 (1) | 0 (3) | 0 (5) | 0 (8) | 0 (8) | 0 (3) |
| 1 | 2 | 0 (3) | 0 (3) | 0 (6) | 0 (8) | 0 (14) | 0 (3) |
| 1 | 3 | 0 (3) | 0 (3) | 0 (6) | 0 (8) | 0 (14) | 0 (3) |
| 1 | 4 | 0 (3) | 0 (3) | 0 (6) | 0 (8) | 0 (14) | 0 (3) |
| 3 | 1 | 0 (1) | 0 (1) | 0 (4) | 0 (6) | 0 (8) | 0 (3) |
| 3 | 2 | 0 (1) | 0 (1) | 0 (5) | 0 (6) | 0 (14) | 0 (3) |
| 3 | 3 | 0 (1) | 0 (1) | 0 (5) | 0 (6) | 0 (14) | 0 (3) |
| 3 | 4 | 0 (1) | 0 (1) | 0 (6) | 0 (6) | 0 (14) | 0 (3) |

O patrimônio do núcleo satura no piso (na semana 2 do mês 1, na apertada, o encanador e o pneu novo dão 0), e o sem piso não (−R$ 434,84 e −R$ 569,21): é ele que separa as opções caras quando a família já está no cartão.
