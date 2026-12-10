# Conteúdo

Os dados que todos os minijogos usam: produtos, preços, textos educativos e imprevistos, em JSON validado. Andamento em [`ROADMAP.md`](ROADMAP.md).

## Responsabilidade

| Faz | Não faz |
|---|---|
| Produtos com nome genérico, categoria e grupo NOVA | Nada de marca real nem dado pessoal |
| Preços de referência com data e textos com fonte | Não decide regra de jogo |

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

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Etapas do conteúdo |
| `dados/produtos.json` | Os produtos do jogo: id, nome genérico, categoria, grupo NOVA e unidade |
| `dados/precos.json` | Preço de referência de cada produto (dezembro de 2026), com embalagem e origem |
| `dados/cesta_referencia.json` | Cesta de compras equilibrada de referência: produtos e quantidades de um mês |
| `dados/textos.json` | Textos educativos: dicas curtas por assunto, com o cadastro das fontes e o local de cada dica |
| `regras/produtos.js` | Formato dos produtos (categorias, grupos NOVA, unidades) e `validarProdutos`; é o que o jogo importa, sem a lista de marcas |
| `regras/precos.js` | Formato dos preços (origens, data de referência, arredondamento a R$ 0,10) e `validarPrecos`, ligado aos produtos |
| `regras/cesta.js` | `validarCesta`, `resumoDaCesta` (custo de uma lista de compras por grupo NOVA, categoria e origem do preço) e `avaliarCesta` (equilíbrio da cesta: custo, sobra, piso de frutas e legumes, teto de carnes) |
| `regras/textos.js` | Assuntos dos textos, mapas do que o jogo usa para o assunto, `validarTextos`, `textosDoAssunto` e `escolherTexto` (por semente) |
| `regras/tom.js` | Padrões de sermão e `procurarSermao`, para o gate dos textos |
| `regras/normalizar.js` | Normalização de texto (sem acento, minúsculo) para comparar nomes e procurar marcas |
| `regras/gate_conteudo.js` | Gate de conteúdo: `verificarConteudo` (produtos), `verificarPrecos` (preços) e `verificarTextos` (textos educativos), com formato, marca e dado pessoal, e o tom nos textos; importado só pelos testes |
| `regras/marcas_barradas.js` | Marcas barradas (as do conjunto de avaliação, as das notas de origem dos preços, os emitentes das notas de exemplo e as comuns de mercado) e a busca por palavra inteira |
| `regras/dados_pessoais.js` | Busca de CPF, CNPJ, e-mail, telefone, chave de acesso e número longo |
| `testes/` | Testes do módulo, descobertos sozinhos pelo `npm run teste`: formato e arquivo real (`produtos.test.js`), marca e dado pessoal (`gate_conteudo.test.js`), frases educativas que precisam passar (`frases_educativas.test.js`, com as frases em `frases_educativas.js`), gate fora do jogo (`separacao_gate.test.js`), preços e gate dos preços (`precos.test.js`), cesta de referência e coerência com o núcleo (`cesta_referencia.test.js`), textos educativos, cobertura dos assuntos, tom e escolha por semente (`textos.test.js`) |
| `planos/` | Planos das etapas; os concluídos vão para `planos/concluidos/` |
