# Conteúdo

Os dados que todos os minijogos usam: produtos, preços, textos educativos, os bens da casa em níveis com os preços e os eventos com as escolhas, em JSON validado. Andamento em [`ROADMAP.md`](ROADMAP.md).

## Responsabilidade

| Faz | Não faz |
|---|---|
| Produtos com nome genérico, categoria e grupo NOVA | Nada de marca real nem dado pessoal |
| Preços de referência com data e textos com fonte | Não decide regra de jogo |
| Catálogo de eventos e preços dos bens, com origem e leitura pura para o núcleo | Não aplica evento nem compra: isso é do núcleo (etapa 6) |

## Fontes

- Produtos e grupos NOVA: conjunto de avaliação do Monitor de NFC-e (`tests/fixtures/avaliacao_itens_reais.csv` na branch `main`), com o nome tornado genérico.
- Preços: notas reais anonimizadas da branch `main` (`tests/fixtures/`), a cesta básica do DIEESE/Conab de novembro de 2026, a pesquisa Procon-SP/DIEESE de outubro de 2026 e, no que sobra, estimativas marcadas.
- Textos: Guia Alimentar para a População Brasileira (Ministério da Saúde, 2014), Caderno de Educação Financeira do Banco Central (2026), Resolução CMN 4.549/2017 e Lei 14.690/2023, lidos em dezembro de 2026.

## Produtos

`dados/produtos.json` tem 80 produtos com nome genérico. 79 vêm do conjunto de avaliação do Monitor de NFC-e: a categoria de gasto e o grupo NOVA são os de lá; o nome foi reescrito à mão, sem marca, tamanho nem código. A exceção é o feijão carioca, que o conjunto não tem: entrou na etapa 2, com o preço da cesta básica do DIEESE, por ser a base do prato junto com o arroz.

| Campo | Regra |
|---|---|
| `id` | `minusculas_com_sublinhado`, único e estável: os minijogos se referem ao produto por ele (os ids estão gravados no teste, com o feijão da etapa 2) |
| `nome` | Nome para a tela, de 2 a 40 caracteres, só letras, espaço e hífen; único sem diferença de maiúscula ou acento |
| `categoria` | `alimentacao_basica`, `carnes_proteinas`, `hortifruti`, `laticinios_padaria`, `bebidas`, `lanches_doces`, `limpeza_higiene` ou `utilidades_outros` (as do Monitor; rótulos em `CATEGORIAS`) |
| `grupoNova` | `in_natura`, `ingrediente_culinario`, `processado`, `ultraprocessado` ou `nao_alimento` (só em limpeza e utilidades, que só aceitam ele) |
| `unidade` | `kg`, `unidade`, `duzia`, `pacote`, `bandeja`, `caixa`, `lata`, `pote`, `garrafa` ou `litro` |

A validação reaproveita os validadores de `src/nucleo/contrato/validacao.js` (objeto com campos exatos, texto, cópia congelada); os testes daqui conferem só o caminho do campo nas mensagens que vêm de lá. Mudança na assinatura desses validadores precisa rodar também os testes do conteúdo.

**Gate de conteúdo** (`verificarConteudo` em `regras/gate_conteudo.js`, rodado por `testes/produtos.test.js` dentro do `npm run gates:rapido`; só os testes importam o gate, para a lista de marcas reais não ir para o jogo publicado): formato, marca e dado pessoal. As marcas barradas ficam em `regras/marcas_barradas.js`, em duas listas: `MARCAS_BARRADAS` vale para qualquer texto; `MARCAS_PALAVRA_COMUM` (palavras comuns, nomes de pessoa e lugares: "Veja", "Sadia", "Beatriz", "Santa Clara"...) só para o id e o nome do produto e para os textos de preço (fonte, embalagem e origem), para não barrar "veja o preço" ou uma personagem num texto educativo; as frases de `testes/frases_educativas.js` precisam passar no gate geral. A busca é por palavra inteira, sem acento e sem diferença de maiúscula, dentro da mesma frase; letra e número colados viram palavras separadas ("omo5kg") e a marca também é achada escrita junta ("cocacola", "McDonalds"). Marca nova encontrada numa fonte entra na lista antes do produto.

## Preços

`dados/precos.json` dá a cada produto um preço de referência de dezembro de 2026 (`dataReferencia: "2026-12"`), validado por `validarPrecos(dados, produtos)` em `regras/precos.js`. Fontes, prioridade e decisões no [plano da etapa 2](planos/concluidos/2026-12-10_etapa-2_precos.md).

| Campo | Regra |
|---|---|
| `id` | Id de um produto de `dados/produtos.json`; todo produto tem exatamente um preço |
| `precoCentavos` | Preço de uma unidade de venda, inteiro em centavos, múltiplo de 10: o valor da fonte arredondado a R$ 0,10, meio para cima (`arredondarPreco`) |
| `unidade` | A mesma do produto |
| `embalagem` | O que a unidade de venda traz ("5 kg", "500 ml", "dúzia"), até 30 caracteres |
| `origem.tipo` | `nota_real` (nota fiscal real anonimizada), `dieese` (preço médio da cesta básica DIEESE/Conab de novembro de 2026), `pesquisa` (preço médio da pesquisa Procon-SP/DIEESE de outubro de 2026) ou `estimativa` |
| `origem.descricao` | De onde veio o número, com o valor da fonte em reais; nota real só com estado, mês e ano; sem loja, marca, CNPJ, chave, data exata nem consumidor |

São 80 preços: 20 de nota real, 12 do DIEESE, 4 da pesquisa Procon-SP/DIEESE e 44 estimativas. O teste guarda o valor da fonte de cada preço com fonte e confere o arredondamento e o valor escrito na descrição.

**Cesta de referência** (`dados/cesta_referencia.json`): as compras de comida de um mês da família do núcleo (dois adultos e uma criança), com 36 produtos. Com os preços de referência custa R$ 1.253,10, perto das compras planejadas do núcleo (R$ 1.275,00) e dentro da sobra do mês (R$ 1.405,00) mesmo com 10% de alta. `avaliarCesta(itens, precos, produtos, { comprasPlanejadasCentavos, sobraCentavos })` em `regras/cesta.js` confere os limites de `LIMITES_DA_CESTA`: de 95% a 105% das compras planejadas, cabe na sobra com 10% de alta, só alimentos, as categorias do prato, 25 itens distintos e 3 grupos NOVA, 400 g de frutas e legumes por pessoa por dia (OMS, sem batata nem batata-doce: 36 kg no mês), carnes e proteínas até 40% do custo, in natura e ingredientes culinários a partir de 70% e ultraprocessados até 10%. A cesta tem 36 kg de frutas e legumes, 7 kg de feijão, carnes em 35% do custo, 86% em in natura e ingredientes, 1% em ultraprocessados e 74% em preço com fonte. `resumoDaCesta` soma o custo por grupo NOVA, categoria e origem.

O gate de conteúdo também roda sobre os preços: `verificarPrecos(dados, produtos)` confere o formato, passa a fonte, a embalagem e a descrição da origem pela busca de marca (as duas listas) e de dado pessoal (com a chave de acesso em grupos de 4 dígitos) e barra data com dia na origem.

## Textos educativos

`dados/textos.json` tem 60 dicas curtas, de uma ou duas frases, cada uma paráfrase de uma fonte oficial, com o lugar na fonte (página ou artigo): 24 de alimentação e 36 de finanças, em 24 assuntos, com pelo menos 2 por assunto. Validadas por `validarTextos(dados)` em `regras/textos.js`; fontes lidas, assuntos e decisões no [plano da etapa 3](planos/concluidos/2026-12-10_etapa-3_textos.md).

| Campo | Regra |
|---|---|
| `fontes.<id>` | Cadastro das fontes, cada uma com `titulo`, `orgao`, `ano`, `consulta` (`AAAA-MM`, quando foi lida) e `url` `https://` em `gov.br` ou subdomínio |
| `id` | `minusculas_com_sublinhado`, único |
| `tema` | `alimentacao` ou `financas`, o mesmo do assunto |
| `assunto` | Um dos ids de `ASSUNTOS` (grupos NOVA, água, comer em companhia, cozinhar, feira e safra, custo da comida, propaganda, orçamento, lista de compras, promoção, comparar preço, reserva, poupança, imprevistos, juros compostos, cartão de crédito, rotativo, parcelamento, teto dos juros, sair das dívidas, projetos da casa) |
| `texto` | De 30 a 160 caracteres, no máximo duas frases, maiúscula no começo, ponto (ou interrogação ou reticências) no fim, uma linha só e sem algarismo, salvo o ano da própria fonte para datar um dado: taxas e valores ficam no núcleo, com a fonte e a data deles |
| `fonte` | `id` de uma fonte do cadastro e `local` com página (`p. 47`) ou artigo (`Art. 28`) |

`escolherTexto(dados, assunto, semente, { evitar })` devolve um texto do assunto, sempre o mesmo para a mesma semente (sorteio de `src/compartilhado/regras/aleatorio.js`), congelado e com a fonte completa; `evitar` são ids já mostrados (sem sobrar nenhum, volta a todos). `textosDoAssunto` lista os textos de um assunto. Os mapas `ASSUNTO_DO_GRUPO_NOVA`, `ASSUNTO_DA_SITUACAO` (balanço do mês), `ASSUNTO_DA_CONSEQUENCIA` (taxas do núcleo) e `ASSUNTOS_DO_MINIJOGO_DE_COMPRAS` ligam o que o jogo mostra ao assunto; o teste confere que cobrem os grupos NOVA, as taxas de `VALORES_DAS_CONSEQUENCIAS` e as situações do balanço.

O gate de conteúdo também roda sobre os textos: `verificarTextos(dados)` confere o formato, passa o título e o órgão das fontes e o texto e o local de cada dica pela busca geral de marcas (sem as palavras comuns, como nas frases educativas) e de dado pessoal, e barra tom de sermão no texto: `PADROES_DE_SERMAO` em `regras/tom.js` são padrões de cobrança e julgamento dirigidos ao jogador ("você deve", "é preciso", "devemos", "não gaste", "fuja", "evite", "porcaria", "vilão", com plural e flexão), por palavra inteira e sem acento, mais o ponto de exclamação. Frases como "Quem deve no rotativo", "Consumir não é errado" e "nem mocinho nem vilão" passam. A lista é uma rede: o tom continua sendo revisado na leitura. `tools/verificar_arquitetura.mjs` confere que o gate, a lista de marcas e a busca de dado pessoal só são importados pelos testes.

Um minijogo ou o núcleo pode importar `regras/textos.js` e `dados/textos.json` (com `with { type: "json" }` nas pastas puras); o gate, não.

## Bens e preços dos níveis

`dados/bens.json` tem os 24 bens da etapa 4, cada um com três níveis (1 simples e gasto, 2 bom, 3 o melhor sem luxo) e os serviços, validados por `validarBens(dados)` em `regras/bens.js`. Decisões e números no [plano da etapa 4](planos/2026-12-11_etapa-4_eventos-e-precos.md).

| Campo | Regra |
|---|---|
| `id` | `minusculas_com_sublinhado`, único (carro, cortador_de_grama, maquina_de_lavar, terreno, garagem, arvore, horta, ala_quarto_e_sala, banheiro, cozinha, tv, sofa, geladeira, fogao, cama, mesa, janelas, portas, cerca, portao, portao_do_carro, caminho, paredes_e_piso, casa) |
| `grupo` | `veiculo`, `equipamento`, `eletrodomestico`, `movel`, `comodo`, `patio` ou `obra` |
| `precoPor` | `conjunto`, `unidade` (janelas, portas) ou `metro` (cerca): melhorar todos é a soma |
| `niveis` | Exatamente 3, em ordem; cada um com `nome`, `aquisicao` (`inicial`, `compra` ou `automatico`), `precoCentavos` (o de subir até ele; 0 fora da compra), `requer` (`{ bem, nivel }`, como a garagem e a ala no terreno 2 e a horta no terreno 3) e `origem` |
| `servicos` | Consertos e custos: `id`, `nome`, `precoCentavos`, `por` (`vez` ou `mes`) e `origem`; o carro tem revisão, conserto, conserto barato, pneu, freio, combustível e seguro e documentos (estes dois por mês) |
| `origem` | `{ tipo, descricao }`: `fonte` (a descrição diz o ano) ou `estimativa` (começa com "Estimativa"); `null` só sem preço |

Todo preço é inteiro em centavos, em reais inteiros. Os 72 preços (59 de nível e 13 de serviço, fora o inicial e o automático) são estimativas de dezembro de 2026 com o raciocínio na descrição; o nível 2 da geladeira, do fogão, da mesa e da cama repete o catálogo da casa do núcleo. O teste confere a coerência com a renda das dificuldades: nos móveis, eletrodomésticos e equipamentos o preço sobe de nível a nível, o nível 2 cabe numa renda da apertada (R$ 2.600) e o 3 em duas da normal; nenhum degrau de obra passa de 12 rendas da normal; e o custo do carro por mês fica em até 20% da renda da apertada. `bemPeloId`, `precoDoNivel` e `servicoDoBem` leem o catálogo. "Libera" quer dizer "pode comprar": o terreno 2 e 3 abrem a garagem, a ala e a horta para compra; só a árvore chega sozinha (`automatico`). A horta 2 é a da decisão 003, de 5 × 3,5 m com tela de sombreamento.

**Encaixes do mundo**: `encaixesDoBem(id)` diz onde cada bem aparece no mundo 3D (`ENCAIXES_DO_MUNDO`: geladeira, fogão, cama, mesa, sofá, TV, cozinha, banheiro, janela, porta, cerca, portão, portão do carro, caminho, garagem, árvore, horta, ala, casa, parede interna, piso, rodapé e carro); as paredes e piso ocupam a parede interna, o piso e o rodapé. O cortador de grama, a máquina de lavar e o terreno ficam `sem_modelo`. Id que não existe lança `RangeError`; o teste confere que todo bem tem encaixe ou está marcado sem modelo.

**Casa inicial** (`bensIniciais(dificuldade)` em `regras/eventos.js`, pela decisão 003): a normal começa com geladeira, fogão, cama, mesa, sofá, TV e carro no nível 1; a tranquila com o mesmo e geladeira e fogão no nível 2; a apertada só com geladeira, fogão, cama e mesa no nível 1. A casa, o terreno, a cerca, os portões, o caminho, as janelas, as portas, o banheiro, a cozinha e as paredes e piso começam no nível 1 nas três.

## Eventos

`dados/eventos.json` (versão 2) tem 29 eventos com 69 opções: 8 urgentes, 11 leves e 10 oportunidades, nos temas casa, eletrodomésticos, carro, saúde, trabalho, família, promoções e oportunidades, validados por `validarEventos(dados, bens)` em `regras/eventos.js`. "O carro quebrou" é o do protótipo do mundo, com os preços dos serviços do carro.

| Campo | Regra |
|---|---|
| `tipo` | `urgente` (pausa o jogo: saúde, quebra grave, segurança; no máximo 40% do catálogo), `leve` (pode esperar: tem `seIgnorado`) ou `oportunidade` (balão que some: `expiraEm` 1, no fim da semana, como diz a decisão 003, e sempre uma opção de deixar passar sem custo) |
| `gatilho` | `bens` (`{ bem, nivelMinimo, nivelMaximo }`, com 0 para quem não tem o bem) e `mesMinimo` |
| `pesos` | De 0 a 10 por dificuldade do núcleo (0 não sai); a chance e a intensidade da semana são do núcleo |
| `afeta` | As necessidades do evento: `trabalho`, `comida`, `sono`, `higiene` |
| `titulo`, `texto` | De 3 a 40 e de 20 a 160 caracteres, sem algarismo (os números ficam nos campos) |
| `opcoes` | De 2 a 3. Cada uma: `agora` (`custoCentavos`, `escala`, `diasDeTrabalho`, `saude`, `energia`, `bemEstar`), `aoLongoDoTempo` (o mesmo por `semana` ou `mes`, por `vezes` ou `"ate_resolver"`, dentro de 6 meses, ou `null`), `risco` (chance em pontos-base, em até quantas semanas, custo, escala, dias de trabalho, bem-estar e texto, ou `null`), `deixaQuebrado`, `abreMeta` (uma meta de `metas`, ou `null`), `origem` (obrigatória quando há custo) e `necessidades` |
| `necessidades.<n>` | `fica` (igual, melhor ou pior), o texto e a `solucao` concreta (`id` de `SOLUCOES`, custo, escala, dias de trabalho, energia e semanas): a necessidade que fica pior diz como a família resolve e quanto custa |
| `seIgnorado` | Só nos leves e obrigatório: quanto cai a saúde e o bem-estar a cada `por`, quantas `vezes`, a piora do custo por semana em pontos-base e o `depois` (`vira_evento`, com o urgente em `viraEvento`; `fica_quebrado`; ou `passa`). Ignorar nunca sai de graça |
| `licoes` | Até 3 pares `{ dominante, dominada, licao: true, justificativa }`: a opção que vence por ser a lição do evento (a festa simples contra a do salão, receber a visita em casa); saem da contagem de dominância e ficam acompanhados |
| `metas` | Metas que uma opção abre: `melhora_de_emprego` (o curso técnico), com a chance, o aumento da renda, o mês a partir do qual vale e a etapa do núcleo que a aplica (7) |

Custo negativo é ganho. `escala` diz se o custo é `imprevisto` (a intensidade da dificuldade pesa) ou `tabela` (o preço de catálogo, como a passagem e o combustível, igual nas três). O dia de trabalho perdido custa `custoDaFalta(renda, dias)`: a renda dividida por 30, vezes 2 por dia (o dia e o descanso semanal remunerado), arredondado para cima ao centavo. A energia de um evento só sai (de −20 a 0), e a saúde e o bem-estar vão de −10 a 10 por vez, os limites de uma partida no núcleo.

`regras/resumo_dos_eventos.js` faz as contas, com inteiros em pontos-base e um arredondamento só, o mesmo no resumo e na cobrança: `custoCobrado(parcela, dificuldade)` (a intensidade só no imprevisto, mais os dias perdidos), `custoComPiora(custo, pontosBase, semanas)` (piora composta, para cima ao centavo), `resumoDaOpcao(opcao, { dificuldade })` (os 6 meses nos eixos da dominância: custo na semana, custo total esperado com o risco pela chance, saúde, energia e bem-estar somados, com a energia acima de 20 na semana virando −1 de bem-estar a cada 10, e cada necessidade), `opcaoDeIgnorar(evento, eventos, { dificuldade })` (o leve ignorado como opção: espera, piora e, se vira urgente, paga a opção mais barata que resolve) e `dominanciasDoEvento(evento, eventos, { dificuldade })`, que separa os pares que contam dos que são lição. A necessidade conta como eixo próprio: uma não compensa a outra.

`eventosPossiveis(eventos, { dificuldade, bens, mes })` filtra pelo gatilho e pelo peso; `sortearEvento(eventos, { dificuldade, bens, mes, semente })` sorteia pelo peso (a mesma semente dá o mesmo evento). O núcleo (etapa 6) importa `regras/catalogo.js`, que lê os dois JSON, valida e exporta `CATALOGO_DE_BENS`, `CATALOGO_DE_EVENTOS` e essas funções; o gate, não.

O gate de conteúdo roda sobre os dois arquivos: `verificarBens(dados)` passa os nomes (também pelas marcas que são palavra comum) e as origens pela busca de marca e de dado pessoal; `verificarEventos(dados, bens)` barra o formato, a opção dominante na normal (`DIFICULDADE_DO_GATE`, fora os pares da lição, com a de ignorar dos leves), a marca e o dado pessoal em todo texto (com as justificativas das lições) e o sermão nos textos que o jogador lê. A lista de marcas ganhou as de carro, eletrodoméstico, material de construção, loja e aplicativo, e "Sombrite" (o catálogo diz tela de sombreamento).

**Robô dos eventos** (`robos/robo_dos_eventos.js`): joga cada opção (e a de ignorar dos leves) por 6 meses com as regras do núcleo (mês, imprevisto, cartão, reserva, bem-estar, coisa quebrada, energia das semanas e partidas de recuperação), em cada dificuldade com a intensidade dela, contra a mesma família sem o evento, em 30 sementes quando há risco. A família reage: paga primeiro o que vence na semana, corta a cesta até a parte mínima (70%) e usa a reserva antes do cartão. O robô acusa a opção que vence outra em dinheiro na semana, patrimônio no mês 6, saúde, energia, bem-estar e cada necessidade. O eval (`robos/eval.js`) devolve `eventos_opcoes_dominantes_tranquila`, `_normal` e `_apertada` (máximo 0 nas três), `eventos_jogados` (mínimo 24) e, só acompanhados, `eventos_pares_da_licao` e `eventos_opcoes_jogadas`. Na rodada da revisão: 0, 0 e 0 dominantes, com 1, 2 e 7 pares da lição.

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Etapas do conteúdo |
| `dados/produtos.json` | Os produtos do jogo: id, nome genérico, categoria, grupo NOVA e unidade |
| `dados/precos.json` | Preço de referência de cada produto (dezembro de 2026), com embalagem e origem |
| `dados/cesta_referencia.json` | Cesta de compras equilibrada de referência: produtos e quantidades de um mês |
| `dados/textos.json` | Textos educativos: dicas curtas por assunto, com o cadastro das fontes e o local de cada dica |
| `dados/bens.json` | Bens da casa em três níveis, com o preço de cada nível e os serviços (consertos e o custo do carro), com a origem |
| `dados/eventos.json` | Catálogo de eventos urgentes, leves e oportunidades, com o gatilho, os pesos por dificuldade, as opções completas, o que acontece se ignorar, as lições e as metas |
| `regras/produtos.js` | Formato dos produtos (categorias, grupos NOVA, unidades) e `validarProdutos`; é o que o jogo importa, sem a lista de marcas |
| `regras/precos.js` | Formato dos preços (origens, data de referência, arredondamento a R$ 0,10) e `validarPrecos`, ligado aos produtos |
| `regras/cesta.js` | `validarCesta`, `resumoDaCesta` (custo de uma lista de compras por grupo NOVA, categoria e origem do preço) e `avaliarCesta` (equilíbrio da cesta: custo, sobra, piso de frutas e legumes, teto de carnes) |
| `regras/textos.js` | Assuntos dos textos, mapas do que o jogo usa para o assunto, `validarTextos`, `textosDoAssunto` e `escolherTexto` (por semente) |
| `regras/bens.js` | Formato dos bens (grupos, níveis, aquisição, origem do custo em reais inteiros), `validarBens`, `bemPeloId`, `precoDoNivel`, `servicoDoBem` e `encaixesDoBem` (onde o bem aparece no mundo) |
| `regras/eventos.js` | Formato dos eventos (tipos, temas, necessidades e soluções, escala, se ignorado, opções, lições, metas), `validarEventos`, `CASA_INICIAL`, `bensIniciais`, `eventosPossiveis` e `sortearEvento` |
| `regras/resumo_dos_eventos.js` | Contas dos eventos: custo cobrado por dificuldade, dia de trabalho perdido, piora composta, `resumoDaOpcao`, `opcaoDeIgnorar` e `dominanciasDoEvento` (com as lições) |
| `regras/catalogo.js` | Leitura pura para o núcleo: os dois catálogos validados e congelados e as funções de leitura |
| `regras/tom.js` | Padrões de sermão e `procurarSermao`, para o gate dos textos |
| `regras/normalizar.js` | Normalização de texto (sem acento, minúsculo) para comparar nomes e procurar marcas |
| `regras/gate_conteudo.js` | Gate de conteúdo: `verificarConteudo` (produtos), `verificarPrecos` (preços), `verificarTextos` (textos educativos), `verificarBens` e `verificarEventos`, com formato, marca e dado pessoal, o tom nos textos e nos eventos e a opção dominante; importado só pelos testes |
| `regras/marcas_barradas.js` | Marcas barradas (as do conjunto de avaliação, as das notas de origem dos preços, os emitentes das notas de exemplo, as comuns de mercado e as de carro, eletrodoméstico, material de construção, loja e aplicativo) e a busca por palavra inteira |
| `regras/dados_pessoais.js` | Busca de CPF, CNPJ, e-mail, telefone, chave de acesso e número longo |
| `testes/` | Testes do módulo, descobertos sozinhos pelo `npm run teste`: formato e arquivo real (`produtos.test.js`), marca e dado pessoal (`gate_conteudo.test.js`), frases educativas que precisam passar (`frases_educativas.test.js`, com as frases em `frases_educativas.js`), gate fora do jogo (`separacao_gate.test.js`), preços e gate dos preços (`precos.test.js`), cesta de referência e coerência com o núcleo (`cesta_referencia.test.js`), textos educativos, cobertura dos assuntos, tom e escolha por semente (`textos.test.js`), bens e coerência com a renda (`bens.test.js`), formato dos eventos (`eventos.test.js`, com os exemplos em `exemplos_de_eventos.js`), contas e dominância (`resumo_dos_eventos.test.js`), catálogo real, casa inicial e leitura para o núcleo (`catalogo_de_eventos.test.js`) e robô dos eventos (`robo_dos_eventos.test.js`) |
| `robos/robo_dos_eventos.js` | Robô que joga cada opção de evento (e a de ignorar) por 6 meses com as regras do núcleo, nas três dificuldades com a família que reage, e acusa a opção dominante |
| `robos/eval.js` | Eval do módulo para `tools/evals.mjs`: opções dominantes por dificuldade, pares da lição e eventos jogados |
| `planos/` | Planos das etapas; os concluídos vão para `planos/concluidos/` |
