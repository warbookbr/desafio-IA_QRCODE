# Conteúdo

Os dados que todos os minijogos usam: produtos, preços, textos educativos e imprevistos, em JSON validado. Andamento em [`ROADMAP.md`](ROADMAP.md).

## Responsabilidade

| Faz | Não faz |
|---|---|
| Produtos com nome genérico, categoria e grupo NOVA | Nada de marca real nem dado pessoal |
| Preços de referência com data e textos com fonte | Não decide regra de jogo |

## Fontes

- Produtos e grupos NOVA: conjunto de avaliação do Monitor de NFC-e (`tests/fixtures/avaliacao_itens_reais.csv` na branch `main`), com o nome tornado genérico.
- Preços: notas reais anonimizadas da branch `main` (`tests/fixtures/`), a cesta básica do DIEESE/Conab de novembro de 2026 e, no que sobra, estimativas marcadas.
- Textos: Guia Alimentar para a População Brasileira e materiais de educação financeira do Banco Central.

## Produtos

`dados/produtos.json` tem 80 produtos com nome genérico. 79 vêm do conjunto de avaliação do Monitor de NFC-e: a categoria de gasto e o grupo NOVA são os de lá; o nome foi reescrito à mão, sem marca, tamanho nem código. A exceção é o feijão carioca, que o conjunto não tem: entrou na etapa 2, com o preço da cesta básica do DIEESE, por ser a base do prato junto com o arroz.

| Campo | Regra |
|---|---|
| `id` | `minusculas_com_sublinhado`, único e estável: os minijogos se referem ao produto por ele (os ids da versão 1 estão gravados no teste) |
| `nome` | Nome para a tela, de 2 a 40 caracteres, só letras, espaço e hífen; único sem diferença de maiúscula ou acento |
| `categoria` | `alimentacao_basica`, `carnes_proteinas`, `hortifruti`, `laticinios_padaria`, `bebidas`, `lanches_doces`, `limpeza_higiene` ou `utilidades_outros` (as do Monitor; rótulos em `CATEGORIAS`) |
| `grupoNova` | `in_natura`, `ingrediente_culinario`, `processado`, `ultraprocessado` ou `nao_alimento` (só em limpeza e utilidades, que só aceitam ele) |
| `unidade` | `kg`, `unidade`, `duzia`, `pacote`, `bandeja`, `caixa`, `lata`, `pote`, `garrafa` ou `litro` |

A validação reaproveita os validadores de `src/nucleo/contrato/validacao.js` (objeto com campos exatos, texto, cópia congelada); os testes daqui conferem só o caminho do campo nas mensagens que vêm de lá. Mudança na assinatura desses validadores precisa rodar também os testes do conteúdo.

**Gate de conteúdo** (`verificarConteudo` em `regras/gate_conteudo.js`, rodado por `testes/produtos.test.js` dentro do `npm run gates:rapido`; só os testes importam o gate, para a lista de marcas reais não ir para o jogo publicado): formato, marca e dado pessoal. As marcas barradas ficam em `regras/marcas_barradas.js`, em duas listas: `MARCAS_BARRADAS` vale para qualquer texto; `MARCAS_PALAVRA_COMUM` (palavras comuns, nomes de pessoa e lugares: "Veja", "Sadia", "Beatriz", "Santa Clara"...) só para o id e o nome do produto, para não barrar "veja o preço" ou uma personagem num texto educativo; as frases de `testes/frases_educativas.js` precisam passar no gate geral. A busca é por palavra inteira, sem acento e sem diferença de maiúscula, dentro da mesma frase; letra e número colados viram palavras separadas ("omo5kg") e a marca também é achada escrita junta ("cocacola", "McDonalds"). Marca nova encontrada numa fonte entra na lista antes do produto.

## Preços

`dados/precos.json` dá a cada produto um preço de referência de dezembro de 2026 (`dataReferencia: "2026-12"`), validado por `validarPrecos(dados, produtos)` em `regras/precos.js`. Fontes, prioridade e decisões no [plano da etapa 2](planos/2026-12-10_etapa-2_precos.md).

| Campo | Regra |
|---|---|
| `id` | Id de um produto de `dados/produtos.json`; todo produto tem exatamente um preço |
| `precoCentavos` | Preço de uma unidade de venda, inteiro em centavos, múltiplo de 10: o valor da fonte arredondado a R$ 0,10, meio para cima (`arredondarPreco`) |
| `unidade` | A mesma do produto |
| `embalagem` | O que a unidade de venda traz ("5 kg", "500 ml", "dúzia"), até 30 caracteres |
| `origem.tipo` | `nota_real` (nota fiscal real anonimizada), `dieese` (preço médio da cesta básica DIEESE/Conab de novembro de 2026) ou `estimativa` |
| `origem.descricao` | De onde veio o número; sem loja, marca, CNPJ nem consumidor |

São 80 preços: 20 de nota real, 12 do DIEESE, 4 da pesquisa Procon-SP/DIEESE e 44 estimativas. O teste guarda o valor da fonte de cada preço real e confere o arredondamento.

**Cesta de referência** (`dados/cesta_referencia.json`): as compras de comida de um mês da família do núcleo, com 35 produtos. Com os preços de referência custa R$ 1.269,50, perto das compras planejadas do núcleo (R$ 1.275,00; o teste aceita de 95% a 105%) e dentro da sobra do mês (R$ 1.405,00); 88% do custo em in natura e ingredientes culinários, 2% em ultraprocessados, 68% em preço de nota real ou do DIEESE. `resumoDaCesta(itens, precos, produtos)` em `regras/cesta.js` soma o custo por grupo NOVA, categoria e origem.

O gate de conteúdo também roda sobre os preços: `verificarPrecos(dados, produtos)` confere o formato e passa a fonte, a embalagem e a descrição da origem pela busca de marca (lista geral) e de dado pessoal.

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Etapas do conteúdo |
| `dados/produtos.json` | Os produtos do jogo: id, nome genérico, categoria, grupo NOVA e unidade |
| `dados/precos.json` | Preço de referência de cada produto (dezembro de 2026), com embalagem e origem |
| `dados/cesta_referencia.json` | Cesta de compras equilibrada de referência: produtos e quantidades de um mês |
| `regras/produtos.js` | Formato dos produtos (categorias, grupos NOVA, unidades) e `validarProdutos`; é o que o jogo importa, sem a lista de marcas |
| `regras/precos.js` | Formato dos preços (origens, data de referência, arredondamento a R$ 0,10) e `validarPrecos`, ligado aos produtos |
| `regras/cesta.js` | `validarCesta` e `resumoDaCesta`: custo de uma lista de compras por grupo NOVA, categoria e origem do preço |
| `regras/normalizar.js` | Normalização de texto (sem acento, minúsculo) para comparar nomes e procurar marcas |
| `regras/gate_conteudo.js` | Gate de conteúdo: `verificarConteudo` (produtos) e `verificarPrecos` (preços), com formato, marca e dado pessoal; importado só pelos testes |
| `regras/marcas_barradas.js` | Marcas barradas (as do conjunto de avaliação, os emitentes das notas de exemplo e as comuns de mercado) e a busca por palavra inteira |
| `regras/dados_pessoais.js` | Busca de CPF, CNPJ, e-mail, telefone e número longo |
| `testes/` | Testes do módulo, descobertos sozinhos pelo `npm run teste`: formato e arquivo real (`produtos.test.js`), marca e dado pessoal (`gate_conteudo.test.js`), frases educativas que precisam passar (`frases_educativas.test.js`, com as frases em `frases_educativas.js`), gate fora do jogo (`separacao_gate.test.js`), preços e gate dos preços (`precos.test.js`), cesta de referência e coerência com o núcleo (`cesta_referencia.test.js`) |
| `planos/` | Planos das etapas; os concluídos vão para `planos/concluidos/` |
