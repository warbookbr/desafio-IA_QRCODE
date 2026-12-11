# Plano: Conteúdo, etapa 4: eventos e preços dos bens

**Status:** Em andamento
**Frente:** Conteúdo · **Etapa:** 4

## Objetivo

Dar à etapa 6 do núcleo o que ela precisa para os eventos e a casa em níveis: um catálogo de eventos leves (podem esperar, mas pioram) e urgentes (pausam e pedem decisão), cada um com 2 ou 3 opções que dizem antes da escolha o custo de hoje, o custo ao longo do tempo, os efeitos em saúde, energia e bem-estar e como fica cada necessidade da família; e o preço de cada nível dos bens novos (carro, cortador de grama, máquina de lavar, terreno, garagem, árvore, horta, ala, cômodos, móveis, eletrodomésticos, pátio e casa), em centavos inteiros, com fonte ou estimativa marcada. Junto vêm as regras puras de leitura (validação, sorteio por semente, resumo de cada opção), o gate que barra a opção incompleta, a dominante e o custo sem origem, e um robô que joga cada opção por 6 meses com as regras do núcleo e acusa dominância.

## Critérios de aceite

1. **Catálogo dos bens validado.** Dado o arquivo `dados/bens.json`, quando `validarBens` roda, então ele tem exatamente `versao`, `dataReferencia` (`2026-12`) e `bens`, e cada bem tem exatamente `id`, `nome`, `grupo`, `precoPor`, `niveis` (exatamente 3, numerados 1, 2 e 3) e `servicos`; cada nível tem `nivel`, `nome`, `aquisicao` (`inicial`, `compra` ou `automatico`), `precoCentavos`, `requer` e `origem`; campo faltando ou a mais, id repetido ou fora de `minusculas_com_sublinhado`, grupo ou unidade desconhecidos, requisito que aponta para bem ou nível inexistente, nível `inicial` ou `automatico` com preço e nível `compra` sem preço são recusados com mensagem em português que diz o bem e o campo.
2. **Preço em centavos com origem.** Dado um preço de nível ou de serviço, quando a validação roda, então ele é inteiro em centavos, múltiplo de R$ 1,00 (100 centavos), e a origem tem `tipo` `fonte` (a descrição diz a fonte e o ano) ou `estimativa` (a descrição começa com "Estimativa"); preço com fração, sem origem, com origem de outro tipo ou estimativa sem a marca é recusado.
3. **Todos os bens pedidos, coerentes com a renda.** Dado o arquivo real, quando o teste de cobertura roda, então ele tem os 24 bens da etapa (carro, cortador de grama, máquina de lavar, terreno, garagem, árvore, horta, ala de quarto e sala, banheiro, cozinha, TV, sofá, geladeira, fogão, cama, mesa, janelas, portas, cerca, portão, portão do carro, caminho, paredes e piso, casa), o carro com os serviços de revisão, conserto, conserto barato, pneu, freio e custo do mês; a árvore com o nível 2 automático depois do terreno 3, a garagem e a ala depois do terreno 2 e a horta depois do terreno 3; e os preços seguem a renda das dificuldades (tranquila R$ 3.800, normal R$ 3.000, apertada R$ 2.600): nos bens trocados inteiros (móveis, eletrodomésticos e equipamentos) o nível 1 < 2 < 3, o nível 2 cabe numa renda da apertada e o 3 em duas da normal; nenhum degrau de obra passa de 12 rendas da normal e nenhum nível passa de 24; o custo do carro por mês fica em até 20% da renda da apertada; e o nível 2 da geladeira, do fogão, da mesa e da cama é o preço do catálogo da casa do núcleo.
4. **Catálogo dos eventos validado.** Dado o arquivo `dados/eventos.json`, quando `validarEventos(dados, bens)` roda, então cada evento tem exatamente `id`, `tipo` (`leve` ou `urgente`), `tema`, `titulo`, `texto`, `gatilho` (bens com nível mínimo e máximo, e o mês mínimo), `pesos` (um inteiro de 0 a 10 por dificuldade, pelo menos um acima de zero), `afeta` (as necessidades do evento, entre trabalho, comida, sono e higiene), `piora` (só nos leves: a cada quantas semanas, quanto sobe o custo, quanto cai a saúde e o bem-estar, quantas vezes e em que urgente vira; nulo nos urgentes) e `opcoes` (de 2 a 3); id repetido, tema ou tipo desconhecido, bem do gatilho fora do catálogo, nível mínimo acima do máximo, leve sem piora, piora que não piora nada, urgente com piora e piora que vira um evento que não é urgente são recusados com mensagem que diz o evento e o campo.
5. **Cobertura dos eventos.** Dado o arquivo real, quando o teste de cobertura roda, então ele tem pelo menos 24 eventos, leves e urgentes, cobrindo os temas casa, eletrodomésticos, carro, saúde, trabalho, família, promoções e oportunidades, com pelo menos um evento bom (uma opção que dá dinheiro ou bem-estar sem tirar nada além de energia), cada dificuldade com eventos para sortear, e "O carro quebrou" é o do protótipo: levar ao mecânico (R$ 650 agora e ônibus de R$ 45 na semana), mecânico mais barato (R$ 350 e ônibus de R$ 45, com chance de quebrar de novo) e deixar parado e ir de ônibus (R$ 180 por mês e energia −10 por mês até consertar), com os preços iguais aos serviços do carro no catálogo dos bens.
6. **Cada opção diz tudo antes da escolha.** Dada uma opção, quando a validação roda, então ela tem `agora` (custo, saúde, energia e bem-estar de hoje), `aoLongoDoTempo` (custo e efeitos por semana ou por mês, e por quantas vezes ou até resolver, dentro de 6 meses, ou nulo), `risco` (chance, prazo, custo e bem-estar, ou nulo), `deixaQuebrado`, `origem` e `necessidades`, com uma entrada para cada necessidade que o evento afeta (`fica` igual, melhor ou pior, e um texto curto); o gate de conteúdo barra a opção que não declara como fica uma necessidade afetada, dizendo o evento, a opção e a necessidade.
7. **Nenhuma opção dominante.** Dado um evento, quando o gate de conteúdo resume cada opção em 6 meses (custo na semana do evento, custo total esperado em 6 meses com o risco, saúde, energia e bem-estar somados, com a coisa quebrada sem conserto tirando o bem-estar do núcleo, e as necessidades), então ele barra a opção melhor ou igual em todos os eixos e estritamente melhor em um que outra opção do mesmo evento, dizendo as duas; o arquivo real passa.
8. **Custo com origem.** Dada uma opção com algum custo diferente de zero, quando o gate roda, então ele barra a opção sem origem ou com origem que não é fonte nem estimativa marcada; opção sem custo pode ter origem nula.
9. **Texto no tom do projeto.** Dado o catálogo, quando o gate roda, então título, texto, opção, necessidade e risco de cada evento e o nome de cada bem e nível passam pela busca de marca (os nomes dos bens também pelas palavras comuns), de dado pessoal e, nos textos dos eventos, de sermão; os textos dos eventos não têm algarismo (os números ficam nos campos) e têm tamanho máximo; o arquivo real passa.
10. **Robô dos eventos.** Dado o catálogo, quando o robô joga cada opção de cada evento por 6 meses com as regras do núcleo (renda, contas, compras planejadas, imprevisto, cartão, reserva, bem-estar, coisa quebrada e energia das semanas) na família com reserva (a da dificuldade tranquila), em várias sementes quando há risco, então ele mede, contra a mesma família sem o evento, o dinheiro na semana do evento, o patrimônio no fim do mês 6 (com os juros), a saúde e o bem-estar somados nos 6 meses, a energia tirada e as necessidades, e acusa a opção que vence outra em tudo; com o catálogo real não acusa nenhuma, e com uma opção mudada para dominar ele acusa; o eval do módulo (`robos/eval.js`, `avaliar({ semente })`) devolve o número de opções dominantes (máximo 0), o de eventos jogados (mínimo 24) e, só acompanhadas, as dominantes na normal e na apertada.
11. **Leitura pura para o núcleo.** Dado o jogo, quando o núcleo (etapa 6) importar `regras/catalogo.js`, então recebe os dois catálogos validados e congelados e as funções puras `eventosPossiveis` (pelo gatilho e pela dificuldade), `sortearEvento` (a mesma semente dá o mesmo evento, pelo peso da dificuldade), `resumoDaOpcao`, `custoComIntensidade` (a intensidade da dificuldade em pontos-base, arredondada para cima ao real) e `precoDoNivel`; nada disso importa o gate nem a lista de marcas, e `src/nucleo/` não muda.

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

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Catálogo dos bens validado | `testes/bens.test.js`, "validarBens: formato" |
| 2. Preço em centavos com origem | `testes/bens.test.js`, "preço e origem" |
| 3. Todos os bens, coerentes com a renda | `testes/bens.test.js`, "arquivo real: cobertura" e "coerência com a renda" |
| 4. Catálogo dos eventos validado | `testes/eventos.test.js`, "validarEventos: formato" |
| 5. Cobertura dos eventos | `testes/eventos.test.js`, "arquivo real: cobertura" e "o carro quebrou do protótipo" |
| 6. Cada opção diz tudo | `testes/eventos.test.js`, "opção completa" |
| 7. Nenhuma opção dominante | `testes/eventos.test.js`, "dominância" |
| 8. Custo com origem | `testes/eventos.test.js`, "origem do custo" |
| 9. Texto no tom do projeto | `testes/eventos.test.js`, "gate: texto"; `testes/bens.test.js`, "gate dos bens" |
| 10. Robô dos eventos | `testes/robo_dos_eventos.test.js` |
| 11. Leitura pura para o núcleo | `testes/eventos.test.js`, "leitura para o núcleo"; `testes/separacao_gate.test.js` |

## Decisões

- **O preço de um nível é o de subir até ele.** Nos bens trocados inteiros (móveis, eletrodomésticos, equipamentos), é o preço do item novo daquele nível; nas obras, o degrau da obra; no carro, a diferença paga na troca, dando o carro do nível anterior. O nível 1 dos móveis e eletrodomésticos tem preço (usado ou simples) porque a casa da apertada começa quase vazia: quem decide o que a casa já tem é o núcleo, pela dificuldade.
- **Janelas, portas e cerca têm preço por unidade ou por metro** (`precoPor`): melhorar um ou todos é a soma, e quantos há depende do terreno, que é do mundo.
- **A árvore entra sozinha.** docs/JOGO.md diz que ela "entra no nível 1" com o terreno 2 e "sobe sozinha para o nível 2" com o terreno 3: os níveis 1 e 2 são automáticos e só o 3 é comprado.
- **Todos os preços são estimativas marcadas**, de dezembro de 2026, com o raciocínio na descrição; os quatro que repetem o catálogo da casa do núcleo dizem isso. O carro quebrado usa os números do protótipo (pedido do autor).
- **Seis eixos de dominância**: custo na semana do evento, custo total esperado em 6 meses, saúde, energia e bem-estar somados e as necessidades (melhor +1, pior −1). O custo da semana entra porque o dinheiro de hoje pesa: é por ele que a opção mais cara no total ainda faz sentido para quem não tem reserva. O recorrente fica dentro dos 6 meses (até 24 semanas ou 6 meses), para o total não esconder parcelas fora da janela; parcelar é do cartão do núcleo.
- **A energia de um evento só sai** (de −20 a 0): o núcleo não dá energia fora da saúde e da cama.
- **O robô usa a família com reserva** (a da tranquila: R$ 1.000,00 de reserva e R$ 500,00 de saldo), comprando as compras planejadas todo mês: o custo de um evento sai do saldo ou da reserva, e só o grande vai para o cartão, com os juros. Na normal, sem reserva e com sobra de R$ 130,00 depois da comida, todo custo vira dívida, e o rotativo tira 4 de bem-estar por mês: a primeira medida deu 9 pares, em 7 eventos, em que a opção mais barata vence em tudo (carro, pneu, freio, cheiro de gás, aniversário, visita e reunião), porque o bem-estar a mais da opção cara some na dívida. Isso é a lição da reserva, não defeito da opção; fica como métrica acompanhada (`eventos_opcoes_dominantes_normal` e `_apertada`) para a etapa 6 do núcleo calibrar o peso da dívida contra os eventos. A saúde e o bem-estar são somados mês a mês (não só o do fim), para a volta do bem-estar para 60 não apagar o efeito.
- **A intensidade da dificuldade fica para o núcleo**: o conteúdo dá o custo de referência e `custoComIntensidade` aplica os pontos-base da dificuldade, arredondando para cima ao real.
- **Mutações medidas à mão.** 24 mutações nas regras, no gate e no robô (dominância, resumo, necessidade faltando, custo sem origem, estimativa sem a marca, múltiplo do real, piora, gatilho, sorteio, intensidade, coisa quebrada, risco e energia no robô); duas sobreviveram (arredondar a intensidade em vez de para cima e ignorar o nível máximo do gatilho) e ganharam caso de teste; nenhuma sobrevive.
