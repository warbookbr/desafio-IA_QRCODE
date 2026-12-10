# Plano: Conteúdo, etapa 2: preços

**Status:** Concluído (PR #10)
**Frente:** Conteúdo · **Etapa:** 2

## Objetivo

Dar a cada produto de `dados/produtos.json` um preço de referência de dezembro de 2026, em centavos inteiros e arredondado, com a origem de cada número: as notas fiscais reais anonimizadas da branch `main` primeiro, a cesta básica do DIEESE/Conab de novembro de 2026 onde a nota não tem o produto, a pesquisa Procon-SP/DIEESE de outubro de 2026 onde ela serve de âncora e, só no que sobra, uma estimativa marcada como estimativa. Junto vem uma cesta de compras equilibrada de referência que, com esses preços, cabe perto das compras planejadas do núcleo (R$ 1.275,00, 1,5 cesta do DIEESE), para os minijogos de compras partirem de números coerentes com o mês.

## Critérios de aceite

1. **Formato validado.** Dado o arquivo de preços, quando a validação roda, então ele tem exatamente `versao`, `dataReferencia`, `fonte` e `precos`, e cada preço tem exatamente `id`, `precoCentavos`, `unidade`, `embalagem` e `origem` (com `tipo` e `descricao`); campo faltando, campo desconhecido, tipo errado, preço em fração ou `tipo` fora da lista são recusados com uma mensagem em português que diz o preço e o campo.
2. **Ligado aos produtos.** Dados o arquivo de preços e o de produtos, quando a validação roda, então todo produto tem exatamente um preço, todo preço é de um produto que existe e a `unidade` do preço é a mesma do produto; id repetido, id desconhecido, produto sem preço e unidade diferente são recusados dizendo o id.
3. **Arredondado e com data.** Dado um preço, quando a validação roda, então `precoCentavos` é inteiro, positivo e múltiplo de 10 (arredondado a R$ 0,10) e `dataReferencia` é `"2026-12"`; um preço como `1129` ou `0` é recusado.
4. **Origem de cada preço.** Dado o arquivo real, quando o teste de origem roda, então cada preço tem `origem.tipo` igual a `nota_real`, `dieese`, `pesquisa` ou `estimativa` e uma descrição que diz de onde veio o número; o preço de nota real, do DIEESE e da pesquisa é o valor da fonte para a unidade de venda arredondado pela regra deste plano, e a descrição traz esse valor em reais (o teste guarda o valor da fonte de cada um; um preço sem valor de fonte no teste, com outro arredondamento ou com a descrição desatualizada derruba o gate); a origem de nota real diz só mês e ano; e na cesta de referência a maior parte do custo vem de preço com fonte, não de estimativa.
5. **Sem marca nem dado pessoal na origem.** Dado o arquivo de preços, quando o gate de conteúdo (`regras/gate_conteudo.js`) roda, então a `fonte`, a `embalagem` e a `descricao` de cada origem passam pela busca de marcas (as duas listas, com as marcas das três notas de origem) e de dado pessoal (com a chave de acesso em grupos de 4 dígitos), e a origem não pode ter data com dia; um texto com marca, nome de loja, CNPJ, CPF, chave de acesso ou data exata faz o gate falhar dizendo o preço e o campo, e o arquivo real passa sem nenhum problema.
6. **Cesta coerente com o núcleo.** Dada a cesta de referência (`dados/cesta_referencia.json`) com os preços desta etapa, quando o teste de coerência roda, então o custo dela fica entre 95% e 105% de `COMPRAS_PLANEJADAS_CENTAVOS` do núcleo e cabe na sobra do mês (R$ 1.405,00) mesmo com os preços 10% mais altos (o que, hoje, limita a cesta a R$ 1.277,27); ela só tem alimentos, cobre hortifrúti, carnes e proteínas, alimentação básica e laticínios, tem pelo menos 25 itens distintos e 3 grupos NOVA, pelo menos 400 g de frutas e legumes por pessoa por dia (OMS; 36 kg no mês para os 3 da família, sem batata nem batata-doce), no máximo 40% do custo em carnes e proteínas, pelo menos 70% em alimentos in natura e ingredientes culinários e no máximo 10% em ultraprocessados; uma cesta adversária (24 kg de patinho, 1 kg de tomate, 1 pacote de arroz e 1 litro de leite) é recusada.

## Como fazer

1. Teste primeiro: `testes/precos.test.js` (critérios 1 a 5) e `testes/cesta_referencia.test.js` (critério 6), com casos inválidos feitos à mão e a conferência dos arquivos reais; falham porque nem a validação nem os arquivos existem.
2. `regras/precos.js`: `validarPrecos(dados, produtos)`, no estilo de `regras/produtos.js`, reaproveitando os validadores de `src/nucleo/contrato/validacao.js`. Os produtos entram já validados; a ligação (critério 2) é conferida depois do formato.
3. `regras/cesta.js`: `validarCesta(dados, produtos)`, `resumoDaCesta(itens, precos, produtos)` (soma em centavos inteiros, sem arredondar de novo) e `avaliarCesta(itens, precos, produtos, { comprasPlanejadasCentavos, sobraCentavos })`, que devolve os problemas de equilíbrio.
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
| `origem.tipo` | `nota_real`, `dieese`, `pesquisa` ou `estimativa` |
| `origem.descricao` | De onde veio o número, até 300 caracteres: a nota (estado, mês e ano), a média do DIEESE usada, a pesquisa ou o motivo da estimativa, com o valor da fonte em reais; nunca loja, marca, CNPJ, chave, data exata ou consumidor |

Cesta de referência (`dados/cesta_referencia.json`): `{ versao, descricao, itens: [{ id, quantidade }] }`, quantidade inteira a partir de 1 na unidade de venda do produto, sem id repetido.

### Fontes e prioridade

| Ordem | Fonte | Data | O que tem |
|---|---|---|---|
| 1 | Notas reais da SEFAZ-RS anonimizadas (`tests/fixtures/nfce_rs_6_itens.html` e `nfce_rs_15_itens.html` na `main`) | Novembro e dezembro de 2026 | Preço unitário de 21 itens |
| 2 | Cesta básica DIEESE/Conab, preço médio de novembro de 2026 por capital (banco de dados do DIEESE, consulta "Preço médio"; análise em `dieese.org.br/analisecestabasica/2026/202611cestabasica.pdf`) | Novembro de 2026 | 13 produtos; média simples das 27 capitais, como o núcleo (total R$ 849,43). Batata e farinha de trigo: média das 11 capitais do Centro-Sul, onde são pesquisadas; farinha de mandioca: média das 16 do Norte e do Nordeste. Também o feijão (R$ 8,84 o kg) |
| 3 | Nota real da SEFAZ-GO anonimizada (`tests/fixtures/nfce_go_render.xml`, MIT) | Desconhecida: a data foi trocada na anonimização | Preço unitário de 29 itens |
| 4 | Pesquisa Procon-SP/DIEESE da cesta básica de São Paulo, preço médio de outubro de 2026 (`procon.sp.gov.br/wp-content/uploads/2026/11/CB-outubro-2026-com-comparativo-anual.pdf`); tipo `pesquisa` | Outubro de 2026 | Cebola, macarrão com ovos, biscoito de água e sal e amaciante, que estavam a mais de 30% dela como estimativa (revisão do PR #10, achado 3) |
| 5 | Estimativa marcada | Dezembro de 2026 | O que nenhuma fonte tem |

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
| 4. Origem de cada preço | `testes/precos.test.js`, "origem de cada preço" (o arquivo real passa na validação; cada preço com fonte é o valor guardado no teste vezes o fator da unidade de venda, arredondado, e a descrição traz o valor em reais; o cenário da revisão, preço mudado sem mudar a descrição, é pego; a descrição começa pela fonte); "barra data exata na origem"; `testes/cesta_referencia.test.js`, "a maior parte do custo vem de preço de nota real, do DIEESE ou da pesquisa" |
| 5. Sem marca nem dado pessoal na origem | `testes/precos.test.js`, "gate de conteúdo dos preços" (loja, CNPJ, CPF e chave de acesso fictícios na origem; marca das três notas de origem, também as que são palavra comum, na origem, na embalagem e na fonte; data exata; o arquivo real passa); `testes/gate_conteudo.test.js` (chave de acesso em grupos de 4 dígitos); `testes/separacao_gate.test.js` (`precos.js` e `cesta.js` não carregam a lista de marcas) |
| 6. Cesta coerente com o núcleo | `testes/cesta_referencia.test.js`, "avaliarCesta" (quilos de frutas e legumes sem raízes; caso adversário da revisão recusado; cesta dentro de 105% que não aguenta 10% de alta recusada só pela sobra; barata demais, com não alimento ou com ultraprocessados demais recusada) e "cesta de referência" (passa em todos os limites com `COMPRAS_PLANEJADAS_CENTAVOS` e a sobra de `VALORES_DO_MES`; 36 kg de frutas e legumes e 6 kg ou mais de feijão) |

## Decisões

- **80 preços:** 20 de nota real (13 das notas do RS, 7 da nota de Goiás), 12 do DIEESE, 4 da pesquisa Procon-SP/DIEESE e 44 estimativas. As estimativas são produtos que não aparecem com preço em nenhuma fonte (frutas e legumes fora da cesta do DIEESE, cortes de carne, industrializados e limpeza); cada uma diz na descrição que é estimativa e, quando há, a âncora usada (por exemplo, a carne moída abaixo da carne de primeira do DIEESE).
- **Média das 27 capitais, como o núcleo.** O DIEESE dá o preço por capital; a média simples das 27 é a mesma base das compras planejadas do núcleo (R$ 849,43 a cesta). Consulta feita em 10/12/2026 no banco de dados da cesta básica do DIEESE (preço médio, novembro de 2026).
- **Tipo `pesquisa`** (revisão do PR #10, achado 3): preço médio publicado por órgão público que não é a cesta do DIEESE nem nota fiscal. Hoje só a pesquisa Procon-SP/DIEESE de outubro de 2026, que é de São Paulo e de um mês antes: por isso vem depois do DIEESE e da nota de Goiás na prioridade, e só substituiu as quatro estimativas que estavam a mais de 30% dela. As outras estimativas que ela cobre ficaram a menos de 30% e não mudaram.
- **Banana por quilo é estimativa.** O DIEESE dá a dúzia (R$ 9,37 na média); o jogo vende banana por quilo, e a conversão (cerca de 1,8 kg por dúzia) é uma suposição, por isso o preço fica como estimativa, com a conta na descrição (conferida pelo teste).
- **DIEESE antes da nota de Goiás.** Onde as duas fontes têm o produto, vale o DIEESE de novembro de 2026: a data da nota de Goiás foi trocada na anonimização, e o tomate de lá (R$ 9,99 o kg) fica longe do preço médio de novembro de 2026 (R$ 16,61), mês de alta forte do tomate.
- **Mesma unidade do produto.** O preço é da unidade de venda do produto de `produtos.json`; quando a fonte dá o preço por kg (DIEESE) ou por uma embalagem diferente (muçarela de 150 g), o preço é convertido para a unidade de venda antes de arredondar, e a `embalagem` diz o tamanho.
- **Origem sem dia** (revisão do PR #10, achado 9): a origem de nota real diz o estado e o mês, nunca o dia; com o preço exato, o dia apontaria uma nota específica. O gate barra data com dia na origem.
- **Gate dos preços com as duas listas de marcas** (revisão do PR #10, achado 2): a origem é copiada de nota fiscal, onde a marca vem colada ao produto, e não precisa de "veja" nem de personagem. As marcas da nota de Goiás entraram na lista ("Clara" e "Da Vovó" como palavra comum). Uma palavra comum que só aparece dentro de outra marca achada ("Clara" em "Santa Clara") não é contada de novo.
- **Feijão nos produtos** (revisão do PR #10, achado 5): exceção à regra "produtos vêm do conjunto de avaliação", que não tem feijão. Arroz e feijão são a base do prato no Guia Alimentar e o minijogo de compras em cartões parte desta etapa. Pacote de 1 kg, in natura, com o preço do DIEESE (média das 27 capitais, que mistura o carioca e o preto do Sul); o nome é "Feijão carioca", o mais comum no país.
- **Cesta de referência** (revisão do PR #10, achados 4 e 10): 36 produtos, R$ 1.253,10 (98,3% das compras planejadas; com 10% de alta, R$ 1.378,41, ainda dentro da sobra). Para os 3 da família: 10 kg de arroz, 7 kg de feijão, 14 kg de carnes, 4 dúzias de ovos, 16 litros de leite, 5 kg de pão e 36 kg de frutas e legumes, o piso da OMS. Carnes e proteínas são 35% do custo; in natura e ingredientes culinários, 86%; ultraprocessados, 1%; preço com fonte, 74%. É um orçamento apertado, como diz a descrição.
- **A sobra decide com 10% de alta.** A faixa de 95% a 105% das compras planejadas fica sempre abaixo da sobra (R$ 1.338,75 contra R$ 1.405,00); exigir que a cesta aguente uma alta de 10% nos preços faz a sobra limitar a cesta (a R$ 1.277,27 hoje) e é o colchão para a variação de preço do mês.
- **Compras planejadas importadas do núcleo, sem fixar o valor** (revisão do PR #10, achado 6): o teste usa `COMPRAS_PLANEJADAS_CENTAVOS` de `src/nucleo/robos/robos_do_mes.js`; quando o núcleo mover a constante para `src/nucleo/regras/valores_do_mes.js`, o import troca para lá.
- **Arredondamento a R$ 0,10:** fino o bastante para o preço da nota continuar reconhecível (R$ 11,29 vira R$ 11,30) e grosso o bastante para não parecer etiqueta de uma loja.
