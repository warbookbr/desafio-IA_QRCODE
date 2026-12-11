# Plano: Conteúdo, etapa 4: eventos e preços dos bens

**Status:** Em andamento
**Frente:** Conteúdo · **Etapa:** 4

## Objetivo

Dar à etapa 6 do núcleo o que ela precisa para os eventos e a casa em níveis: um catálogo de eventos leves (podem esperar, mas pioram) e urgentes (pausam e pedem decisão), cada um com 2 ou 3 opções que dizem antes da escolha o custo de hoje, o custo ao longo do tempo, os efeitos em saúde, energia e bem-estar e como fica cada necessidade da família; e o preço de cada nível dos bens novos (carro, cortador de grama, máquina de lavar, terreno, garagem, árvore, horta, ala, cômodos, móveis, eletrodomésticos, pátio e casa), em centavos inteiros, com fonte ou estimativa marcada. Junto vêm as regras puras de leitura (validação, sorteio por semente, resumo de cada opção), o gate que barra a opção incompleta, a dominante e o custo sem origem, e um robô que joga cada opção por 6 meses com as regras do núcleo e acusa dominância.

## Critérios de aceite

1. **Catálogo dos bens validado.** Dado o arquivo `dados/bens.json`, quando `validarBens` roda, então ele tem exatamente `versao`, `dataReferencia` (`2026-12`) e `bens`, e cada bem tem exatamente `id`, `nome`, `grupo`, `precoPor`, `niveis` (exatamente 3, numerados 1, 2 e 3) e `servicos`; cada nível tem `nivel`, `nome`, `aquisicao` (`inicial`, `compra` ou `automatico`), `precoCentavos`, `requer` e `origem`; campo faltando ou a mais, id repetido ou fora de `minusculas_com_sublinhado`, grupo ou unidade desconhecidos, requisito que aponta para bem ou nível inexistente, nível `inicial` ou `automatico` com preço e nível `compra` sem preço são recusados com mensagem em português que diz o bem e o campo.
2. **Preço em centavos com origem.** Dado um preço de nível ou de serviço, quando a validação roda, então ele é inteiro em centavos, múltiplo de R$ 1,00 (100 centavos), e a origem tem `tipo` `fonte` (a descrição diz a fonte e o ano) ou `estimativa` (a descrição começa com "Estimativa"); preço com fração, sem origem, com origem de outro tipo ou estimativa sem a marca é recusado.
3. **Todos os bens pedidos, coerentes com a renda.** Dado o arquivo real, quando o teste de cobertura roda, então ele tem os 24 bens da etapa (carro, cortador de grama, máquina de lavar, terreno, garagem, árvore, horta, ala de quarto e sala, banheiro, cozinha, TV, sofá, geladeira, fogão, cama, mesa, janelas, portas, cerca, portão, portão do carro, caminho, paredes e piso, casa), o carro com os serviços de revisão, conserto, conserto barato, pneu, freio e custo do mês; a árvore com o nível 2 automático depois do terreno 3, a garagem e a ala depois do terreno 2 e a horta depois do terreno 3; e os preços seguem a renda das dificuldades (tranquila R$ 3.800, normal R$ 3.000, apertada R$ 2.600): nos bens trocados inteiros (móveis, eletrodomésticos e equipamentos) o nível 1 < 2 < 3, o nível 2 cabe numa renda da apertada e o 3 em duas da normal; nenhum degrau de obra passa de 12 rendas da normal e nenhum nível passa de 24; o custo do carro por mês fica em até 20% da renda da apertada; e o nível 2 da geladeira, do fogão, da mesa e da cama é o preço do catálogo da casa do núcleo.
4. **Catálogo dos eventos validado.** Dado o arquivo `dados/eventos.json`, quando `validarEventos(dados, bens)` roda, então cada evento tem exatamente `id`, `tipo` (`urgente`, `leve` ou `oportunidade`, critério 13), `tema`, `titulo`, `texto`, `gatilho` (bens com nível mínimo e máximo, e o mês mínimo), `pesos` (um inteiro de 0 a 10 por dificuldade, pelo menos um acima de zero), `afeta` (as necessidades do evento, entre trabalho, comida, sono e higiene), `seIgnorado` (só nos leves; desde a revisão do PR #22, no lugar de `piora`), `expiraEm` (só nas oportunidades), `licoes` e `opcoes` (de 2 a 3); id repetido, tema ou tipo desconhecido, bem do gatilho fora do catálogo, nível mínimo acima do máximo, leve sem piora, piora que não piora nada, urgente com piora e piora que vira um evento que não é urgente são recusados com mensagem que diz o evento e o campo.
5. **Cobertura dos eventos.** Dado o arquivo real, quando o teste de cobertura roda, então ele tem pelo menos 24 eventos, leves e urgentes, cobrindo os temas casa, eletrodomésticos, carro, saúde, trabalho, família, promoções e oportunidades, com pelo menos um evento bom (uma opção que dá dinheiro ou bem-estar sem tirar nada além de energia), cada dificuldade com eventos para sortear, e "O carro quebrou" é o do protótipo: levar ao mecânico (R$ 650 agora e ônibus de R$ 45 na semana), mecânico mais barato (R$ 350 e ônibus de R$ 45, com chance de quebrar de novo) e deixar parado e ir de ônibus (R$ 180 por mês e energia −10 por mês até consertar), com os preços iguais aos serviços do carro no catálogo dos bens.
6. **Cada opção diz tudo antes da escolha.** Dada uma opção, quando a validação roda, então ela tem `agora` (custo, saúde, energia e bem-estar de hoje), `aoLongoDoTempo` (custo e efeitos por semana ou por mês, e por quantas vezes ou até resolver, dentro de 6 meses, ou nulo), `risco` (chance, prazo, custo e bem-estar, ou nulo), `deixaQuebrado`, `origem` e `necessidades`, com uma entrada para cada necessidade que o evento afeta (`fica` igual, melhor ou pior, e um texto curto); o gate de conteúdo barra a opção que não declara como fica uma necessidade afetada, dizendo o evento, a opção e a necessidade.
7. **Nenhuma opção dominante.** Dado um evento, quando o gate de conteúdo resume cada opção em 6 meses (custo na semana do evento, custo total esperado em 6 meses com o risco, saúde, energia e bem-estar somados, com a coisa quebrada sem conserto tirando o bem-estar do núcleo, e as necessidades), então ele barra a opção melhor ou igual em todos os eixos e estritamente melhor em um que outra opção do mesmo evento, dizendo as duas; o arquivo real passa.
8. **Custo com origem.** Dada uma opção com algum custo diferente de zero, quando o gate roda, então ele barra a opção sem origem ou com origem que não é fonte nem estimativa marcada; opção sem custo pode ter origem nula.
9. **Texto no tom do projeto.** Dado o catálogo, quando o gate roda, então título, texto, opção, necessidade e risco de cada evento e o nome de cada bem e nível passam pela busca de marca (os nomes dos bens também pelas palavras comuns), de dado pessoal e, nos textos dos eventos, de sermão; os textos dos eventos não têm algarismo (os números ficam nos campos) e têm tamanho máximo; o arquivo real passa.
10. **Robô dos eventos.** Dado o catálogo, quando o robô joga cada opção de cada evento por 6 meses com as regras do núcleo (renda, contas, compras planejadas, imprevisto, cartão, reserva, bem-estar, coisa quebrada e energia das semanas) na família com reserva (a da dificuldade tranquila), em várias sementes quando há risco, então ele mede, contra a mesma família sem o evento, o dinheiro na semana do evento, o patrimônio no fim do mês 6 (com os juros), a saúde e o bem-estar somados nos 6 meses, a energia tirada e as necessidades, e acusa a opção que vence outra em tudo; com o catálogo real não acusa nenhuma, e com uma opção mudada para dominar ele acusa; o eval do módulo (`robos/eval.js`, `avaliar({ semente })`) devolve o número de opções dominantes (máximo 0), o de eventos jogados (mínimo 24) e, só acompanhadas, as dominantes na normal e na apertada.
11. **Leitura pura para o núcleo.** Dado o jogo, quando o núcleo (etapa 6) importar `regras/catalogo.js`, então recebe os dois catálogos validados e congelados e as funções puras `eventosPossiveis` (pelo gatilho e pela dificuldade), `sortearEvento` (a mesma semente dá o mesmo evento, pelo peso da dificuldade), `resumoDaOpcao`, `custoComIntensidade` (a intensidade da dificuldade em pontos-base, arredondada para cima ao real) e `precoDoNivel`; nada disso importa o gate nem a lista de marcas, e `src/nucleo/` não muda.

12. **Encaixes do mundo.** Dado um bem do catálogo, quando `encaixesDoBem(id)` roda, então devolve os encaixes do mundo onde ele aparece (as paredes e piso na parede interna, no piso e no rodapé) ou `sem_modelo`; todo bem tem um dos dois e o id que não existe lança `RangeError`.
13. **Três tipos de evento.** Dado o catálogo, quando a validação roda, então cada evento é `urgente` (pausa: saúde, quebra grave, segurança), `leve` (com `seIgnorado`) ou `oportunidade` (com `expiraEm` 1 e uma opção de deixar passar sem custo); os urgentes são no máximo 40% do catálogo.
14. **Escala, dia de trabalho e piora.** Dado um custo, quando o núcleo cobra, então o `imprevisto` leva a intensidade da dificuldade e a `tabela` não; o dia perdido custa a renda / 30 × 2; a piora do leve ignorado é composta, arredondada para cima ao centavo uma vez só; e o resumo e a cobrança dão o mesmo número (o carro na apertada: R$ 858,00 no total esperado do mecânico).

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

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Catálogo dos bens validado | `testes/bens.test.js`, "validarBens: formato" |
| 2. Preço em centavos com origem | `testes/bens.test.js`, "preço e origem" |
| 3. Todos os bens, coerentes com a renda | `testes/bens.test.js`, "arquivo real: cobertura" e "coerência com a renda" |
| 4. Catálogo dos eventos validado | `testes/eventos.test.js`, "validarEventos: formato" |
| 5. Cobertura dos eventos | `testes/catalogo_de_eventos.test.js`, "arquivo real: cobertura", "casa inicial e gatilho", "o carro quebrou do protótipo", "custos que repetem o catálogo dos bens" e "números e coerências da revisão" |
| 6. Cada opção diz tudo | `testes/eventos.test.js`, "opção completa" |
| 7. Nenhuma opção dominante | `testes/resumo_dos_eventos.test.js`, "resumo de 6 meses" e "dominância"; `testes/eventos.test.js`, "lições marcadas"; `testes/catalogo_de_eventos.test.js`, "dominância no catálogo" |
| 8. Custo com origem | `testes/eventos.test.js`, "origem do custo" |
| 9. Texto no tom do projeto | `testes/eventos.test.js`, "gate: texto"; `testes/bens.test.js`, "gate dos bens" |
| 10. Robô dos eventos | `testes/robo_dos_eventos.test.js`; `testes/resumo_dos_eventos.test.js`, "a opção de ignorar o leve" |
| 11. Leitura pura para o núcleo | `testes/catalogo_de_eventos.test.js`, "leitura para o núcleo"; `testes/separacao_gate.test.js` |
| 12. Encaixes do mundo | `testes/bens.test.js`, "encaixes do mundo" |
| 13. Três tipos de evento | `testes/eventos.test.js`, "três tipos de evento"; `testes/catalogo_de_eventos.test.js`, "arquivo real: cobertura" |
| 14. Escala, dia de trabalho e piora | `testes/resumo_dos_eventos.test.js`, "custo cobrado de cada parcela" |

## Decisões

- **O preço de um nível é o de subir até ele.** Nos bens trocados inteiros (móveis, eletrodomésticos, equipamentos), é o preço do item novo daquele nível; nas obras, o degrau da obra; no carro, a diferença paga na troca, dando o carro do nível anterior. O nível 1 dos móveis e eletrodomésticos tem preço (usado ou simples) porque a casa da apertada começa quase vazia: quem decide o que a casa já tem é o núcleo, pela dificuldade.
- **Janelas, portas e cerca têm preço por unidade ou por metro** (`precoPor`): melhorar um ou todos é a soma, e quantos há depende do terreno, que é do mundo.
- **A árvore entra sozinha.** docs/JOGO.md diz que ela "entra no nível 1" com o terreno 2 e "sobe sozinha para o nível 2" com o terreno 3: os níveis 1 e 2 são automáticos e só o 3 é comprado.
- **Todos os preços são estimativas marcadas**, de dezembro de 2026, com o raciocínio na descrição; os quatro que repetem o catálogo da casa do núcleo dizem isso. O carro quebrado usa os números do protótipo (pedido do autor).
- **Seis eixos de dominância**: custo na semana do evento, custo total esperado em 6 meses, saúde, energia e bem-estar somados e as necessidades (melhor +1, pior −1). O custo da semana entra porque o dinheiro de hoje pesa: é por ele que a opção mais cara no total ainda faz sentido para quem não tem reserva. O recorrente fica dentro dos 6 meses (até 24 semanas ou 6 meses), para o total não esconder parcelas fora da janela; parcelar é do cartão do núcleo.
- **A energia de um evento só sai** (de −20 a 0): o núcleo não dá energia fora da saúde e da cama.
- **(Substituída na revisão do PR #22.) O robô usa a família com reserva** (a da tranquila: R$ 1.000,00 de reserva e R$ 500,00 de saldo), comprando as compras planejadas todo mês: o custo de um evento sai do saldo ou da reserva, e só o grande vai para o cartão, com os juros. Na normal, sem reserva e com sobra de R$ 130,00 depois da comida, todo custo vira dívida, e o rotativo tira 4 de bem-estar por mês: a primeira medida deu 9 pares, em 7 eventos, em que a opção mais barata vence em tudo (carro, pneu, freio, cheiro de gás, aniversário, visita e reunião), porque o bem-estar a mais da opção cara some na dívida. Isso é a lição da reserva, não defeito da opção; fica como métrica acompanhada (`eventos_opcoes_dominantes_normal` e `_apertada`) para a etapa 6 do núcleo calibrar o peso da dívida contra os eventos. A saúde e o bem-estar são somados mês a mês (não só o do fim), para a volta do bem-estar para 60 não apagar o efeito.
- **A intensidade da dificuldade fica para o núcleo**: o conteúdo dá o custo de referência e `custoComIntensidade` aplica os pontos-base da dificuldade, arredondando para cima ao real.
- **Mutações medidas à mão.** 24 mutações nas regras, no gate e no robô (dominância, resumo, necessidade faltando, custo sem origem, estimativa sem a marca, múltiplo do real, piora, gatilho, sorteio, intensidade, coisa quebrada, risco e energia no robô); duas sobreviveram (arredondar a intensidade em vez de para cima e ignorar o nível máximo do gatilho) e ganharam caso de teste; nenhuma sobrevive.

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

**Dominância depois da revisão** (semente 1, 30 sementes com risco): no resumo, 0 pares na tranquila, na normal e na apertada; no robô, 0, 0 e 0, com 1, 2 e 7 pares da lição. As sementes de 1 a 200 (de 13 em 13) deram 0. Ficam de fora, por desenho: os pares que só diferem em energia nas oportunidades (até 10 de energia, o preço de aproveitar) e o "a pé" contra ignorar a greve.
