# Plano: Conteúdo, etapa 2: preços

**Status:** Em andamento
**Frente:** Conteúdo · **Etapa:** 2

## Objetivo

Dar a cada produto de `dados/produtos.json` um preço de referência de dezembro de 2026, em centavos inteiros e arredondado, com a origem de cada número: as notas fiscais reais anonimizadas da branch `main` primeiro, a cesta básica do DIEESE/Conab de novembro de 2026 onde a nota não tem o produto e, só no que sobra, uma estimativa marcada como estimativa. Junto vem uma cesta de compras equilibrada de referência que, com esses preços, cabe perto das compras planejadas do núcleo (R$ 1.275,00, 1,5 cesta do DIEESE), para os minijogos de compras partirem de números coerentes com o mês.

## Critérios de aceite

1. **Formato validado.** Dado o arquivo de preços, quando a validação roda, então ele tem exatamente `versao`, `dataReferencia`, `fonte` e `precos`, e cada preço tem exatamente `id`, `precoCentavos`, `unidade`, `embalagem` e `origem` (com `tipo` e `descricao`); campo faltando, campo desconhecido, tipo errado, preço em fração ou `tipo` fora da lista são recusados com uma mensagem em português que diz o preço e o campo.
2. **Ligado aos produtos.** Dados o arquivo de preços e o de produtos, quando a validação roda, então todo produto tem exatamente um preço, todo preço é de um produto que existe e a `unidade` do preço é a mesma do produto; id repetido, id desconhecido, produto sem preço e unidade diferente são recusados dizendo o id.
3. **Arredondado e com data.** Dado um preço, quando a validação roda, então `precoCentavos` é inteiro, positivo e múltiplo de 10 (arredondado a R$ 0,10) e `dataReferencia` é `"2026-12"`; um preço como `1129` ou `0` é recusado.
4. **Origem de cada preço.** Dado o arquivo real, quando o teste de origem roda, então cada preço tem `origem.tipo` igual a `nota_real`, `dieese` ou `estimativa` e uma descrição que diz de onde veio o número; o preço de nota real e do DIEESE é o valor da fonte para a unidade de venda arredondado pela regra deste plano (o teste guarda o valor da fonte de cada um, e um preço sem valor de fonte no teste, ou com outro arredondamento, derruba o gate), e na cesta de referência a maior parte do custo vem de preço de nota real ou do DIEESE, não de estimativa.
5. **Sem marca nem dado pessoal na origem.** Dado o arquivo de preços, quando o gate de conteúdo (`regras/gate_conteudo.js`) roda, então a `fonte`, a `embalagem` e a `descricao` de cada origem passam pela busca de marcas (lista geral) e de dado pessoal; um texto com marca, nome de loja, CNPJ ou CPF faz o gate falhar dizendo o preço e o campo, e o arquivo real passa sem nenhum problema.
6. **Cesta coerente com o núcleo.** Dada a cesta de referência (`dados/cesta_referencia.json`) com os preços desta etapa, quando o teste de coerência roda, então o custo dela fica entre 95% e 105% de `COMPRAS_PLANEJADAS_CENTAVOS` do núcleo (R$ 1.211,25 a R$ 1.338,75) e cabe na sobra do mês (R$ 1.405,00); ela só tem alimentos, cobre hortifrúti, carnes e proteínas, alimentação básica e laticínios, tem pelo menos 70% do custo em alimentos in natura e ingredientes culinários e no máximo 10% em ultraprocessados.

## Como fazer

1. Teste primeiro: `testes/precos.test.js` (critérios 1 a 5) e `testes/cesta_referencia.test.js` (critério 6), com casos inválidos feitos à mão e a conferência dos arquivos reais; falham porque nem a validação nem os arquivos existem.
2. `regras/precos.js`: `validarPrecos(dados, produtos)`, no estilo de `regras/produtos.js`, reaproveitando os validadores de `src/nucleo/contrato/validacao.js`. Os produtos entram já validados; a ligação (critério 2) é conferida depois do formato.
3. `regras/cesta.js`: `validarCesta(dados, produtos)` e `custoDaCestaCentavos(itens, precos)`, soma em centavos inteiros, sem arredondar de novo.
4. `regras/gate_conteudo.js`: `verificarPrecos(dados, produtos)`, com a validação e a busca de marca e de dado pessoal em `fonte`, `embalagem` e `origem.descricao`. A lista de marcas continua fora do jogo publicado (teste de separação estendido a `precos.js` e `cesta.js`).
5. `dados/precos.json` e `dados/cesta_referencia.json`, a partir das fontes abaixo.
6. Atualizar o `README.md` do módulo (seção de preços e "Arquivos") e o `ROADMAP.md`.

### Formato do JSON

```json
{
  "versao": 1,
  "dataReferencia": "2026-12",
  "fonte": "Preços de referência de dezembro de 2026, arredondados a R$ 0,10: ...",
  "precos": [
    {
      "id": "laranja",
      "precoCentavos": 510,
      "unidade": "kg",
      "embalagem": "1 kg",
      "origem": { "tipo": "nota_real", "descricao": "Nota fiscal real do RS, novembro de 2026: R$ 5,14 o kg." }
    }
  ]
}
```

| Campo | Regra |
|---|---|
| `id` | Id de um produto de `dados/produtos.json` |
| `precoCentavos` | Inteiro, positivo, múltiplo de 10: preço de uma unidade de venda, arredondado a R$ 0,10 |
| `unidade` | A mesma do produto |
| `embalagem` | O que a unidade de venda traz ("5 kg", "500 ml", "dúzia", "12 rolos"), até 30 caracteres |
| `origem.tipo` | `nota_real`, `dieese` ou `estimativa` |
| `origem.descricao` | De onde veio o número, até 300 caracteres: a nota (estado e data), a média do DIEESE usada ou o motivo da estimativa; nunca loja, marca, CNPJ ou consumidor |

Cesta de referência (`dados/cesta_referencia.json`): `{ versao, descricao, itens: [{ id, quantidade }] }`, quantidade inteira a partir de 1 na unidade de venda do produto, sem id repetido.

### Fontes e prioridade

| Ordem | Fonte | Data | O que tem |
|---|---|---|---|
| 1 | Notas reais da SEFAZ-RS anonimizadas (`tests/fixtures/nfce_rs_6_itens.html` e `nfce_rs_15_itens.html` na `main`) | Novembro e dezembro de 2026 | Preço unitário de 21 itens |
| 2 | Cesta básica DIEESE/Conab, preço médio de novembro de 2026 por capital (banco de dados do DIEESE, consulta "Preço médio"; análise em `dieese.org.br/analisecestabasica/2026/202611cestabasica.pdf`) | Novembro de 2026 | 13 produtos; média simples das 27 capitais, como o núcleo (total R$ 849,43). Batata e farinha de trigo: média das 11 capitais do Centro-Sul, onde são pesquisadas; farinha de mandioca: média das 16 do Norte e do Nordeste |
| 3 | Nota real da SEFAZ-GO anonimizada (`tests/fixtures/nfce_go_render.xml`, MIT) | Desconhecida: a data foi trocada na anonimização | Preço unitário de 29 itens |
| 4 | Estimativa marcada | Dezembro de 2026 | O que nenhuma fonte tem |

`nfce_exemplo.html` não entra: é uma nota sintética (INDEX.md da `main`), não preço real. O CSV do conjunto de avaliação só tem descrições, sem preço. A nota de Goiás vem depois do DIEESE porque a data dela é desconhecida: onde as duas têm o produto (manteiga, tomate, batata), vale o DIEESE de novembro de 2026.

**Arredondamento:** o preço da unidade de venda (preço por kg vezes o peso da embalagem, quando a fonte dá o preço por kg) é arredondado ao múltiplo de R$ 0,10 mais próximo; meio para cima.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Formato validado | `testes/precos.test.js`, "validarPrecos: formato" (arquivo correto aceito e congelado; campo faltando, desconhecido, tipo errado, preço em fração, origem fora da lista e texto longo recusados com o preço e o campo) |
| 2. Ligado aos produtos | `testes/precos.test.js`, "ligação com os produtos" (produto sem preço, id repetido, id desconhecido, unidade diferente da do produto) |
| 3. Arredondado e com data | `testes/precos.test.js`, "arredondado e com data" (1129, 0, -10 e 5 centavos recusados; outra data recusada; `arredondarPreco` meio para cima) |
| 4. Origem de cada preço | `testes/precos.test.js`, "origem de cada preço" (o arquivo real passa na validação; cada preço de nota real e do DIEESE é o valor da fonte guardado no teste, arredondado; a descrição começa pela fonte); `testes/cesta_referencia.test.js`, "a maior parte do custo vem de preço de nota real ou do DIEESE" |
| 5. Sem marca nem dado pessoal na origem | `testes/precos.test.js`, "gate de conteúdo dos preços" (marca, nome de loja, CNPJ e CPF na origem, marca na embalagem e na fonte; palavra comum passa; o arquivo real passa); `testes/separacao_gate.test.js` (`precos.js` e `cesta.js` não carregam a lista de marcas) |
| 6. Cesta coerente com o núcleo | `testes/cesta_referencia.test.js`, "cesta de referência" (custo entre 95% e 105% de `COMPRAS_PLANEJADAS_CENTAVOS`, dentro da sobra calculada de `VALORES_DO_MES`, só alimentos, categorias do prato, 70% ou mais em in natura e ingredientes culinários, 10% ou menos em ultraprocessados) |

## Decisões

- **79 preços:** 20 de nota real (13 das notas do RS, 7 da nota de Goiás), 11 do DIEESE e 48 estimativas. As estimativas são produtos que não aparecem com preço em nenhuma fonte (frutas e legumes fora da cesta do DIEESE, cortes de carne, industrializados e limpeza); cada uma diz na descrição que é estimativa e, quando há, a âncora usada (por exemplo, a carne moída abaixo da carne de primeira do DIEESE).
- **Média das 27 capitais, como o núcleo.** O DIEESE dá o preço por capital; a média simples das 27 é a mesma base das compras planejadas do núcleo (R$ 849,43 a cesta). Consulta feita em 10/12/2026 no banco de dados da cesta básica do DIEESE (preço médio, novembro de 2026).
- **Banana por quilo é estimativa.** O DIEESE dá a dúzia (R$ 9,37 na média); o jogo vende banana por quilo, e a conversão (cerca de 1,8 kg por dúzia) é uma suposição, por isso o preço fica como estimativa, com a conta na descrição.
- **DIEESE antes da nota de Goiás.** Onde as duas fontes têm o produto, vale o DIEESE de novembro de 2026: a data da nota de Goiás foi trocada na anonimização, e o tomate de lá (R$ 9,99 o kg) fica longe do preço médio de novembro de 2026 (R$ 16,61), mês de alta forte do tomate.
- **Mesma unidade do produto.** O preço é da unidade de venda do produto de `produtos.json`; quando a fonte dá o preço por kg (DIEESE) ou por uma embalagem diferente (muçarela de 150 g), o preço é convertido para a unidade de venda antes de arredondar, e a `embalagem` diz o tamanho.
- **Sem feijão.** O conjunto de avaliação não tem feijão, então `produtos.json` também não; a cesta de referência usa lentilha no lugar. Acrescentar o feijão (com o preço do DIEESE, R$ 8,84 o kg na média) fica para uma etapa que mexa nos produtos.
- **Cesta de referência:** 35 produtos, R$ 1.269,50 (99,6% das compras planejadas): base de arroz, lentilha, carnes, ovos, leite, frutas e legumes, como pede o Guia Alimentar, com um pouco de pão, queijo, biscoito salgado e iogurte. A margem do teste (95% a 105%) deixa trocar um item sem refazer a cesta.
- **Arredondamento a R$ 0,10:** fino o bastante para o preço da nota continuar reconhecível (R$ 11,29 vira R$ 11,30) e grosso o bastante para não parecer etiqueta de uma loja.
