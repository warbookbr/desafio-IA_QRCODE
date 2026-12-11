# Como a IA do projeto foi criada e como melhorá-la

Este guia explica, em linguagem simples, como funciona o modelo que classifica os itens da nota, como ele foi treinado e medido, e o que você pode fazer para ele acertar mais. Os detalhes técnicos ficam no fim, em "Detalhes técnicos".

## O que o modelo faz

Para cada item da nota ("REFRI COCA COLA 2L", "BANANA PRATA KG"), o modelo responde duas perguntas:

1. **Categoria de gasto:** Alimentação Básica, Hortifruti, Carnes e Proteínas, Laticínios e Padaria, Bebidas, Lanches e Doces, Limpeza e Higiene ou Utilidades e Outros.
2. **Grupo NOVA** (só para alimentos): in natura, ingrediente culinário, processado ou ultraprocessado. Não alimentos recebem "Não aplicável".

Junto com a resposta, ele diz quanta certeza tem. Quando a certeza fica abaixo do limite, o item aparece como **"Não identificado"**: o modelo prefere admitir a dúvida a dar um palpite.

O modelo roda dentro do app, sem chave e sem internet. A IA externa (opcional, qualquer serviço compatível com a OpenAI, como o Gemini), quando configurada, só escreve o texto do diagnóstico; ela não classifica itens.

## Como ele foi criado

### 1. Os dados de treino

O modelo aprende com exemplos de nomes de produtos já rotulados. Eles vêm de três fontes:

| Fonte | O que traz | Exemplos no treino atual |
|---|---|---|
| [Open Food Facts](https://world.openfoodfacts.org) | Produtos industrializados vendidos no Brasil, com categoria e grupo NOVA | 72.008 |
| `scripts/treino/itens_granel.csv` | Lista própria de itens sem código de barras: frutas, verduras, carnes, frios, pães, grãos | 22.240 |
| `scripts/treino/nao_alimentos.csv` | Lista própria de limpeza, higiene e utilidades (o Open Food Facts só tem alimentos) | 26.262 |

O Open Food Facts é uma base aberta mantida por voluntários, sob a licença ODbL 1.0. O modelo e os exemplos gerados a partir dela seguem a mesma licença, e a fonte precisa ser citada.

Uma quarta fonte foi testada e **não entrou**: a [DESCMERC](https://github.com/vinidiol/descmerc), com 1,1 milhão de descrições reais de notas fiscais (domínio público). Ela diminuiu os erros de categoria, mas o ganho de acertos ficou abaixo do mínimo combinado e o grupo NOVA piorou um pouco. Os números estão em "[Experimento com a DESCMERC](#experimento-com-a-descmerc)". Também não entrou a ampliação da lista a granel com cortes frescos de marcas que vendem ultraprocessados, testada para corrigir o viés de marca no grupo NOVA: ver "[Experimento do viés de marca no grupo NOVA](#experimento-do-viés-de-marca-no-grupo-nova)".

A nota fiscal não escreve "Refrigerante Coca-Cola 2 litros", e sim "REFRI COCA COLA 2L 7894900". Por isso o treino transforma cada nome em várias versões no estilo da NFC-e: maiúsculas, sem acento, palavras abreviadas ou cortadas, peso, "KG" e código do produto no fim.

### 2. O modelo

É um modelo clássico e pequeno (cerca de 400 KB), não uma rede neural:

- O texto é quebrado em pedaços de 2 a 4 letras e em palavras inteiras. Pedaços de letras funcionam bem com abreviações: "REFRI" e "REFRIGERANTE" têm pedaços em comum.
- Duas regressões logísticas aprendem o peso de cada pedaço: uma para a categoria e outra para o grupo NOVA.
- O arquivo é salvo em JSON e NPZ, sem `pickle`, e ganha uma versão nova a cada treino.

### 3. A medição

Medir o modelo nos próprios dados de treino dá um número bonito e enganoso. Por isso existe um **conjunto de avaliação** separado: `tests/fixtures/avaliacao_itens_reais.csv`, com 421 descrições reais tiradas de oito notas da SEFAZ-RS. Só as descrições foram guardadas, sem CPF, nome, chave ou valores. Esses itens **nunca** entram no treino; um teste confere isso.

Os rótulos desse conjunto foram feitos por um agente de IA, revisados por um segundo agente, e os casos ambíguos (café solúvel, creme de leite, margarina, achocolatado, massas frescas) foram decididos pelo autor do projeto.

Resultado do modelo atual (`2026-12-08-69ed9bef`), com limite de certeza 0,40:

| Medida | Resultado |
|---|---|
| Categoria certa | 395 de 421 (94%) |
| Grupo NOVA certo (331 alimentos) | 271 de 331 (82%) |
| "Não identificado" | 6 de 421 (1%) |

O limite de certeza (0,40, ver abaixo) foi escolhido nesse mesmo conjunto de avaliação que gera estes números, por isso eles ficam um pouco otimistas: num conjunto de notas novas, que o treino nunca usou para nada, o acerto tende a ser um pouco menor.

### 4. O limite de certeza

O limite é escolhido automaticamente no treino, olhando o conjunto de avaliação. A regra é:

- Para cada limite candidato (0,00 a 0,90), contar os **acertos menos os erros** de categoria. Um item "Não identificado" não conta como acerto nem como erro.
- Ficar com o limite de maior saldo, **desde que o acerto da categoria não caia abaixo de 80%** (`PISO_ACERTO_CATEGORIA`).

Assim o modelo só deixa um item como "Não identificado" quando isso evita mais erros do que custa acertos, e nunca fica pior que o piso.

## Como melhorar a IA

O caminho mais curto para o modelo acertar mais é dar a ele exemplos melhores e medir com notas mais variadas.

### Ampliar as listas próprias

Se o modelo erra um tipo de item (uma fruta, um corte de carne, um utensílio), acrescente uma linha na lista certa:

- **`scripts/treino/itens_granel.csv`:** `nomes;categoria;nova;complementos`. Nomes alternativos separados por `|`; `nova` de 1 (in natura) a 4 (ultraprocessado); `complementos` opcionais, com palavras que a nota costuma juntar ("Resfriado", "Bandeja", uma marca).
  ```
  Mirtilo|Blueberry;Hortifruti;1;Bandeja|Cumbuca
  ```
- **`scripts/treino/nao_alimentos.csv`:** `tipos;categoria;marcas;tamanhos`. Cada tipo é combinado com cada marca e um tamanho sorteado; uma marca vazia no fim (`|;`) gera também a versão sem marca.
  ```
  Fio Dental|Fita Dental;Limpeza e Higiene;Colgate|Oral B|;50 m|100 m
  ```

Escreva os nomes de forma genérica. **Não copie a descrição de um item do conjunto de avaliação**, senão a medição passa a contar como acerto algo que o modelo já viu. Se precisar mudar como as categorias do Open Food Facts viram categorias de gasto, o mapa fica em `MAPA_CATEGORIAS` (`scripts/treino/dados_treino.py`).

### Acrescentar notas reais ao conjunto de avaliação

Quanto mais notas diferentes, mais confiável a medição. O script `adicionar_nota_avaliacao.py` faz isso em duas etapas:

1. **Ler a nota** (precisa de internet para consultar a SEFAZ):
   ```
   python scripts/treino/adicionar_nota_avaliacao.py --link "https://www.sefaz.rs.gov.br/..."
   python scripts/treino/adicionar_nota_avaliacao.py --foto caminho/da/foto.jpg
   ```
   Os itens novos vão para `dados_treino/avaliacao_pendente.csv` (fora do git), com o rótulo sugerido pelo modelo e a observação `REVISAR:`.
2. **Revisar e incorporar:** abra o arquivo pendente, corrija a categoria e o grupo NOVA de cada linha e troque a observação `REVISAR:` por uma nota sua (ou deixe vazia). Depois rode:
   ```
   python scripts/treino/adicionar_nota_avaliacao.py --incorporar
   ```
   O script confere os rótulos e só grava se todas as linhas estiverem válidas. Linhas ainda com `REVISAR:`, com "Não identificado" ou com não alimento fora de "Não aplicável" são recusadas.

Revise com calma: o rótulo sugerido é o palpite do próprio modelo, e aceitá-lo sem olhar faz a medição concordar com os erros dele.

### Retreinar e medir

```
python scripts/treino/baixar_open_food_facts.py   # só na primeira vez (~2 min)
python scripts/treino/treinar_modelo.py           # ~1 min: treina, escolhe o limite e grava o modelo
python scripts/treino/avaliar_modelo.py           # tabela por limite e o resultado de cada item
```

O `avaliar_modelo.py` mostra cada item com `ok` ou o erro, o que ajuda a descobrir o que falta nas listas. Depois de retreinar:

1. Compare os números com os da tabela acima. Se caíram, desfaça a mudança nas listas.
2. Atualize os números neste guia ("A medição" e "Medição detalhada") e o resumo do `REQ-03` em `docs/projeto/contrato.md`. A Fase 2 do `docs/projeto/roadmap.md` também cita os números, como registro da fase.
3. Rode os gates (`scripts/gates.py completo` e `lento`); o teste lento confere que os números gravados no modelo batem com a medição.
4. Faça o commit dos dois arquivos do modelo (`modules/ai_categorizer/modelo/`) junto com as listas.

## Detalhes técnicos

Para quem vai mexer no código do modelo ou no treino.

Desde o plano 004 (Fase 2), quem classifica os itens é um modelo pequeno treinado no projeto. Ele roda dentro do app, sem chave e sem internet.

**Ordem:** cache → modelo próprio → plano B por regras. As regras só entram quando o modelo não carrega (arquivo ausente ou corrompido) ou falha. A IA externa não classifica itens; configurada (`IA_BASE_URL`, `IA_API_KEY`, `IA_MODELO`), ela só redige o diagnóstico a partir dos números calculados pelo código.

**Cache com origem e versão:** cada entrada de `cache_classificacao` guarda `origem` (`regras`, `modelo_proprio`, `ia_externa`, `agente`) e `versao`. A entrada só é reaproveitada se veio de uma origem de prioridade maior que a do classificador atual, ou da mesma origem e da mesma versão. Bancos antigos são migrados na inicialização: as entradas ganham origem `regras` e versão desconhecida, e por isso são refeitas. O schema do banco é conferido uma vez por processo, não a cada conexão.

**Modelo:** n-gramas de caracteres (2 a 4, com borda de palavra) e palavras inteiras, transformados por `HashingVectorizer` (16.384 + 4.096 posições), e duas regressões logísticas: uma para a categoria de gasto (8 classes) e outra para o grupo NOVA dos alimentos (4 classes). O texto é normalizado igual no treino e na execução: maiúsculas, sem acento, sem códigos de produto e com os números trocados por `0`. Limpeza e Utilidades recebem "Não aplicável (Não alimento)".

**Formato:** `modules/ai_categorizer/modelo/modelo_itens.json` (versão, configuração, classes, limite e medições) e `modelo_itens.npz` (pesos em `float16`, lidos sem `pickle`), cerca de 400 KB no total. Como o `HashingVectorizer` não guarda estado, o arquivo não depende da versão do scikit-learn. A versão é a data do treino mais o início do SHA-256 dos pesos.

**Limite de certeza:** abaixo dele, categoria e NOVA viram "Não identificado"; se só a certeza do grupo NOVA ficar abaixo, só a NOVA vira "Não identificado". O treino escolhe o limite no conjunto de avaliação: entre os candidatos (0,00 a 0,90), o de **maior saldo** (acertos menos erros de categoria; "Não identificado" não conta nem como um nem como outro), desde que o acerto da categoria fique em pelo menos **80%** (`PISO_ACERTO_CATEGORIA` em `scripts/treino/avaliar_modelo.py`). Em empate, vale o limite mais alto. Com os 421 itens de avaliação, o limite ficou em **0,40**. Decisão de 2026-12-08: só o maior saldo, com o modelo da primeira rodada, levava o limite a 0,70 e a 72% de acerto; só o piso (o maior limite acima de 80%), com o modelo atual, levava a 0,75 e deixava 19% dos itens sem classificação. A combinação evita os dois problemas.

### Dados de treino em detalhe

| Fonte | O que entra | Exemplos |
|---|---|---|
| Open Food Facts, produtos com `en:brazil` em `countries_tags` | Nome do produto e marca; categorias do Open Food Facts mapeadas para as categorias de gasto (`MAPA_CATEGORIAS` em `scripts/treino/dados_treino.py`) e `nova_group` como grupo NOVA | 72.008 |
| `scripts/treino/itens_granel.csv` (lista própria) | Hortifruti, cortes de carne, miúdos, peixes, frios, laticínios, padaria, grãos, farinhas, massas, ingredientes, temperos e conservas, com o grupo NOVA de cada linha; a coluna opcional `complementos` junta ao nome o que a nota costuma trazer ("Resfriado", "Bandeja", uma marca) | 22.240 |
| `scripts/treino/nao_alimentos.csv` (lista própria) | Limpeza, higiene e utilidades por família: cozinha, mesa, casa, jardim, pesca, vestuário, calçados, ferramentas, papelaria, pet (o Open Food Facts só tem alimentos) | 26.262 |

- O recorte de 2026-12-08 tem 37.208 produtos do Brasil com nome (de 4.954.788 na base). Só 11.459 têm alguma categoria e 7.733 têm grupo NOVA; entram no treino os 11.438 que têm categoria mapeada ou grupo NOVA. Uma parte dos produtos marcados como vendidos no Brasil tem nome em espanhol.
- **Volume pequeno no Open Food Facts:** Hortifruti (74 produtos, muitos processados, como coco ralado, leite de coco e polpas) e Carnes (495, a maioria industrializada: empanados, embutidos, hambúrgueres). Também são poucos os não alimentos de Utilidades (só da lista própria). Por isso a lista própria de itens a granel. Os itens de Hortifruti do conjunto de avaliação são, na prática, medidos contra essa lista.
- Cada nome gera variações no formato da NFC-e: maiúsculas, sem acento, palavras abreviadas ("REFRIGERANTE" → "REFRI"), cortadas ou sem vogais, peso ("2L", "500 G"), "KG" e código do produto no fim. No total, 120.510 exemplos.
- Exemplos iguais (depois da normalização) a um item do conjunto de avaliação são retirados do treino; no treino atual, 5 saíram.
- **Rodada 2 do treino (2026-12-08):** as listas próprias foram ampliadas (granel de 326 para 2.015 nomes; não alimentos de 122 para 1.230 tipos), escritas de memória pelo agente, sem consultar as descrições do conjunto de avaliação. Com elas, o acerto da categoria no conjunto de avaliação subiu de 81% para 94%, e o do grupo NOVA, de 68% para 82%.
- **Mapa de categorias revisto:** tapioca, amidos, granola e coco ralado saem do Hortifruti (o Open Food Facts os marca como "vegetais" ou "frutas") e vão para Alimentação Básica; frutas secas e castanhas vão para Lanches e Doces; categorias em espanhol (sobremesas, sorvetes, molhos, pães, cereais) ganham categoria de gasto, e os suplementos em espanhol são descartados.
- **Pesos no ajuste** (`scripts/treino/treinar_modelo.py`): os exemplos da lista a granel pesam 2 (`PESO_POR_FONTE`), porque descrevem o que mais aparece nas notas e são poucos perto do Open Food Facts. Na categoria, as classes pesam o mesmo (`EQUILIBRIO_CATEGORIA = 1`). No grupo NOVA, a compensação das classes pequenas é parcial (`EQUILIBRIO_NOVA = 0,5`): com compensação total, o modelo trocava mais ultraprocessados por processados do que ganhava nas classes pequenas. Os valores foram escolhidos nos produtos separados do treino, não no conjunto de avaliação.
- **Validação interna por tipo:** nos não alimentos, todas as marcas e materiais de um mesmo tipo ("Frigideira") ficam do mesmo lado da divisão entre treino e validação, para a medição não contar como acerto um tipo já visto com outra marca.
- O download (`scripts/treino/baixar_open_food_facts.py`) lê o CSV completo em streaming e grava só o recorte em `dados_treino/`, fora do git. O app nunca baixa nada.

**Atribuição:** os dados de produtos vêm do [Open Food Facts](https://world.openfoodfacts.org), disponibilizados sob a [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). O recorte e os exemplos gerados a partir dele são obras derivadas sob a mesma licença; o recorte bruto não é versionado e pode ser refeito pelo script.

### Medição detalhada

Medido em 2026-12-08, modelo `2026-12-08-69ed9bef`, com `scripts/treino/avaliar_modelo.py` e `scripts/treino/treinar_modelo.py`.

**Conjunto de avaliação (itens reais de NFC-e):** **421 descrições distintas** em `tests/fixtures/avaliacao_itens_reais.csv`, de oito notas reais da SEFAZ-RS: as duas anonimizadas das fixtures e mais seis lidas em 2026-12-08, das quais só as descrições dos itens foram guardadas (sem CPF, nome, chave ou valores). Os rótulos foram feitos pelo agente de IA e revisados por um segundo agente; os casos ambíguos (café solúvel, creme de leite, margarina, achocolatado e massas frescas) foram decididos pelo usuário. Os duvidosos têm observação. Esses itens nunca entram no treino.

| Limite | Acerto da categoria | Acerto do grupo NOVA (331 alimentos) | "Não identificado" | Erros de categoria |
|---|---|---|---|---|
| 0,00 | 396 de 421 (94%) | 273 de 331 (82%) | 0% | 25 |
| **0,40 (atual)** | **395 de 421 (94%)** | **271 de 331 (82%)** | **1% (6 itens)** | **20** |
| 0,50 | 387 de 421 (92%) | 264 de 331 (80%) | 4% | 18 |
| 0,60 | 373 de 421 (89%) | 245 de 331 (74%) | 9% | 12 |
| 0,75 | 340 de 421 (81%) | 219 de 331 (66%) | 19% | 3 |

- Com 19 itens o acerto parecia 89%; com 421 ficou em 81% na primeira rodada e em 94% depois da ampliação das listas.
- Erros que sobram: confusão entre processado e ultraprocessado no grupo NOVA, e alguns itens de mercearia que ficam entre Alimentação Básica e Lanches e Doces.

**Produtos separados do treino (15% dos produtos, com todas as variações):** medida maior, mas em texto gerado a partir do Open Food Facts e das listas, não em texto real de nota.

| Medida | Sem limite | Limite 0,40 |
|---|---|---|
| Acerto da categoria (16.737 exemplos) | 88,2% | 87,5% |
| Itens como "Não identificado" | 0% | 2,1% |
| Acerto do grupo NOVA (10.670 exemplos) | 78,3% | 76,5% |

### Experimento com a DESCMERC

Feito em 2026-12-08 (plano 006). Pergunta: as descrições reais de notas fiscais da [DESCMERC](https://github.com/vinidiol/descmerc) melhoram a categoria de gasto? **Resultado: não entrou no modelo.** O modelo versionado continua o `2026-12-08-69ed9bef`. O código do experimento (`baixar_descmerc.py`, `dados_descmerc.py`, `experimento_descmerc.py` e `mapa_ncm.csv`, em `scripts/treino/`) foi removido na Fase 5g; ele continua no histórico do git, e os números ficam registrados aqui.

**A base** (licença CC0 1.0, baixada em 2026-12-08):

- 1.117.623 linhas, com descrição (`XPROD`), código NCM e um rótulo de especialistas (`Item`). São 1.071.512 descrições distintas (46.111 repetidas) e 771.252 depois da normalização do modelo.
- Linhas por rótulo: material de construção 325.301; alimentos 296.539; perfumaria e higiene 260.359; material elétrico 89.637; limpeza 84.110; vinhos e outras bebidas alcoólicas 58.422; cachaças 3.255.
- Cerca de 63% das linhas (702.685) são de produtos que um supermercado vende; os outros 37% são material de construção e elétrico.
- Os alimentos são só industrializados (a base vem da fiscalização da substituição tributária): biscoitos, chocolates, laticínios, molhos, conservas, massas, sucos. Não há hortifruti nem carne fresca, e quase não há arroz e feijão.
- 158 linhas têm NCM inválido, e os NCM que começam com zero vêm com 7 dígitos.
- 33 linhas são iguais (depois da normalização) a 14 itens do conjunto de avaliação. O filtro de sempre as tira do treino.

**O mapa** (uma linha por rótulo e prefixo de NCM, com o motivo):

| Rótulo da DESCMERC | Categoria de gasto | Fica de fora |
|---|---|---|
| Cachaças; vinhos e outras alcoólicas | Bebidas | — |
| Perfumaria, higiene e cosméticos | Limpeza e Higiene; utilidades de plástico (NCM 3924) vão para Utilidades e Outros | — |
| Limpeza | Limpeza e Higiene | Vassouras, rodos e escovas (9603) e sacos plásticos (3923), que as listas do projeto dividem entre duas categorias |
| Material de construção; material elétrico | Utilidades e Outros | — |
| Alimentos | Pela posição do NCM, em 44 posições: laticínios (0401 a 0406), embutidos e conservas de carne e peixe (1601, 1602, 1604), balas e chocolates, biscoitos, doces e geleias, amendoim, café, chá, mate, sucos, refrigerantes, refresco em pó, óleos, azeite, massas, conservas, molhos, vinagre, pão de forma, panetone, ração | 24% das linhas: margarina e achocolatado (a categoria diverge entre as fontes do projeto), cereais e barras (1904), bolos e pães doces, alimentação infantil (1901), frutas em calda e polpas, caldos, suplementos e adoçantes (2106), bebidas lácteas prontas, posições com poucos exemplos e NCM inválido |

Depois do mapa sobram 709.604 exemplos distintos: Utilidades e Outros 259.719; Limpeza e Higiene 236.113; Bebidas 72.998; Lanches e Doces 62.931; Alimentação Básica 46.576; Laticínios e Padaria 21.399; Carnes e Proteínas 9.868; Hortifruti, nenhum. Esses exemplos **não têm grupo NOVA** e só entram no ajuste da categoria (`nova=None`; a regressão do grupo NOVA recebe os mesmos exemplos com ou sem a DESCMERC).

**Como foi medido:** mesma semente e mesmas fontes atuais, mais uma amostra da DESCMERC com um teto de exemplos por categoria. Dentro da categoria, a cota de cada linha do mapa é proporcional à raiz quadrada do seu tamanho, para os 50 mil vinhos não tomarem o lugar dos sucos em Bebidas. Três tamanhos foram testados, e o tamanho foi escolhido **só nos produtos separados do treino**, por uma regra fixada antes de rodar: entre os tamanhos que não perdem mais de 0,5 ponto nos produtos separados das fontes atuais, o de maior acerto nos exemplos separados da DESCMERC (15% dos grupos de produtos, 13.384 exemplos).

| Exemplos da DESCMERC por categoria | Total da DESCMERC no treino | Categoria, fontes atuais (16.737) | NOVA, fontes atuais (10.670) | Categoria, DESCMERC separada (13.384) |
|---|---|---|---|---|
| 0 (sem) | 0 | 88,2% | 78,3% | 77,5% |
| 1.000 | 7.000 | 88,7% | 78,2% | 89,0% |
| 3.000 | 21.000 | 88,5% | 78,1% | 92,0% |
| **10.000 (escolhido)** | 68.484 | 88,4% | 77,9% | 94,4% |

Todos sem limite de certeza; "Não identificado" é 0% nas quatro linhas. O treino sem a DESCMERC acerta 77,5% das descrições reais de nota da DESCMERC, bem menos que os 94% do conjunto de avaliação: a DESCMERC tem muito material de construção e produtos de atacado.

Só depois da escolha, o tamanho 10.000 foi treinado com todos os exemplos (69.868 da DESCMERC, mais os 120.510 atuais) e medido **uma vez** no conjunto de avaliação:

| Modelo | Limite | Categoria certa (421) | Grupo NOVA certo (331) | "Não identificado" | Erros de categoria |
|---|---|---|---|---|---|
| **Sem a DESCMERC (modelo atual)** | **0,40 (pela regra)** | **395 (93,8%)** | **271 (81,9%)** | **6 (1,4%)** | **20** |
| **Com a DESCMERC** | **0,45 (pela regra)** | **398 (94,5%)** | **269 (81,3%)** | **10 (2,4%)** | **13** |
| Com a DESCMERC | 0,40 | 398 (94,5%) | 271 (81,9%) | 9 (2,1%) | 14 |
| Sem a DESCMERC | 0,00 | 396 (94,1%) | 273 (82,5%) | 0 | 25 |
| Com a DESCMERC | 0,00 | 402 (95,5%) | 274 (82,8%) | 0 | 19 |

**Decisão: não entra.** A regra do plano 006 pede pelo menos 1 ponto percentual a mais na categoria (cerca de 4 itens em 421) sem piorar o grupo NOVA. O que vale é a linha com o limite escolhido pela regra de sempre, porque é assim que o `treinar_modelo.py` gravaria o modelo: 3 itens a mais na categoria (0,7 ponto, empate), 2 a menos no grupo NOVA e 4 itens a mais como "Não identificado".

O que o experimento mostra, para a próxima rodada:

- A DESCMERC **diminui os erros** de categoria (de 20 para 13), principalmente em Utilidades e Outros (de 7 para 2) e Limpeza e Higiene (de 2 para 0). Com ela o modelo erra menos e deixa mais itens sem resposta.
- Sem limite de certeza o ganho seria de 6 itens (1,4 ponto) sem piorar a NOVA. Escolher o limite que mais favorece a DESCMERC seria ajustar o modelo ao conjunto de avaliação, e por isso não foi feito.
- As diferenças são de poucos itens. Com mais notas reais no conjunto de avaliação o experimento pode dar outro resultado; para repeti-lo, recupere o código do histórico do git (plano 006) e faça o `treinar_modelo.py` somar a amostra aos exemplos atuais.

### Experimento do viés de marca no grupo NOVA

Feito em 2026-12-08 (plano 009). Problema: cortes frescos saem como ultraprocessados quando a descrição traz uma marca que também vende ultraprocessados ("Frango Sadia Supreme" saía ultraprocessado com 95% de certeza). No Open Food Facts, quase todos os produtos dessas marcas são empanados, salsichas e presuntos, e o modelo aprendeu a marca em vez do produto. **Resultado: não entrou no modelo.** O modelo versionado continua o `2026-12-08-69ed9bef`, e `scripts/treino/itens_granel.csv` ficou como estava.

**O que foi testado:** cinco linhas novas no fim de `itens_granel.csv` (no fim desta seção), todas com NOVA 1 e categoria Carnes e Proteínas, escritas pelo agente sem consultar o conjunto de avaliação: 12 nomes de peito e filé de frango, 18 de coxa, asa, frango inteiro e miúdos, 24 cortes bovinos, 17 cortes suínos e 4 de peru e pato. Os `complementos` trazem as marcas (Sadia, Seara, Perdigão, Aurora, Copacol, Pif Paf, Frimesa, Languiru, Lar, C Vale, Korin, Friboi, Swift, Maturatta, Minerva, Alibem, Pamplona e outras), além de "Resfriado", "Congelado" e "Bandeja". Temperados, Chester, Fiesta e peito de peru ficaram de fora, porque podem ser processados ou ultraprocessados. Antes de treinar, cada nome e cada combinação nome + complemento foi conferida com a normalização do modelo (`normalizar_texto_item`): três combinações com "Kg" ("Costela Suina Kg" e semelhantes) coincidiam com itens de avaliação, e o "Kg" saiu dos complementos da linha suína. As variações com o sufixo "KG" que o gerador acrescenta são retiradas pelo filtro de sempre do treino.

**Como foi medido:** primeiro, o retreino com as listas atuais reproduziu exatamente o modelo versionado (`2026-12-08-69ed9bef`), para garantir que a diferença vem só das linhas novas. Depois, `treinar_modelo.py` com as linhas novas (modelo `2026-12-08-d12ade44`, 946 exemplos a mais, todos in natura) e `avaliar_modelo.py`, com o limite escolhido pela regra de sempre (maior saldo, piso de 80%). A regra de decisão foi fixada no plano antes de rodar: o grupo NOVA precisa ganhar acertos sem ganhar erros, e a categoria não pode perder acertos nem ganhar erros.

| Modelo | Limite | Categoria certa (421) | Erros de categoria | "Não identificado" | Grupo NOVA certo (331) | Erros do grupo NOVA |
|---|---|---|---|---|---|---|
| **Atual (`69ed9bef`)** | **0,40 (pela regra)** | **395 (93,8%)** | **20** | **6 (1,4%)** | **271 (81,9%)** | **54** |
| **Com as linhas novas (`d12ade44`)** | **0,40 (pela regra)** | **393 (93,3%)** | **20** | **8 (1,9%)** | **274 (82,8%)** | **52** |
| Atual | 0,00 | 396 (94,1%) | 25 | 0 | 273 (82,5%) | — |
| Com as linhas novas | 0,00 | 395 (93,8%) | 26 | 0 | 276 (83,4%) | — |

Os erros do grupo NOVA contam as respostas erradas, sem os alimentos que ficaram "Não identificado" (6 antes, 5 depois). Nos produtos separados do treino, sem limite, a categoria foi de 88,2% para 87,7% e o grupo NOVA de 78,3% para 78,5%.

Descrições escritas para o teste (não tiradas do conjunto de avaliação), com o grupo NOVA e a certeza:

| Descrição | Atual | Com as linhas novas |
|---|---|---|
| Peito Frango Sadia Kg | ultraprocessado (0,52) | in natura (0,73) |
| Frango Sadia Supreme | ultraprocessado (0,95) | ultraprocessado (0,73) |
| Coxa Sobrecoxa Seara Resfriada | in natura (0,99) | in natura (0,99) |
| Lombo Suino Perdigao Kg | in natura (0,93) | in natura (0,99) |
| Picanha Friboi Kg | in natura (0,99) | in natura (0,99) |
| Salsicha Hot Dog Sadia | ultraprocessado (1,00) | ultraprocessado (1,00) |
| Empanado Frango Seara | ultraprocessado (0,99) | ultraprocessado (0,99) |
| Nuggets Frango Sadia 300g | ultraprocessado (1,00) | ultraprocessado (0,99) |

**Decisão: não entra.** O grupo NOVA cumpriu a regra (3 acertos a mais e 2 erros a menos), mas a categoria perdeu 2 acertos (de 395 para 393), com os mesmos 20 erros. A regra pede que a categoria não perca acertos.

O que o experimento mostra, para a próxima rodada:

- As linhas novas corrigem o viés quando a marca vem depois do corte ("Peito Frango Sadia Kg"), mas só baixam a certeza quando a marca fica no meio ("Frango Sadia Supreme"). No conjunto de avaliação, dois cortes de frango passaram a sair in natura, como esperado.
- A perda na categoria não está nas carnes: dois não alimentos (um aparelho de barbear e um anzol) caíram logo abaixo do limite e viraram "Não identificado", e uma forma de pizza passou a sair como Lanches e Doces; um corte de frango saiu do erro, por isso os erros ficaram iguais. São poucos itens, perto do limite de certeza.
- Trocar as linhas até passar na regra seria ajustar o modelo ao conjunto de avaliação, e por isso não foi feito. Com mais notas reais no conjunto de avaliação, o experimento pode ser repetido: acrescente as linhas abaixo ao fim de `itens_granel.csv`, rode `treinar_modelo.py` e compare com a tabela acima.

```
Peito Frango|Peito de Frango Resfriado|File Peito Frango|File de Frango|Filezinho de Frango|Sassami|Peito Frango Desossado|Peito Frango Congelado Iqf|File Peito Frango Congelado|Peito de Frango em Cubos|Tiras de Frango|Frango em Cubos Congelado;Carnes e Proteínas;1;Sadia|Seara|Perdigao|Aurora|Copacol|Pif Paf|Frimesa|Languiru|Lar|Coasul|C Vale|Jaguafrangos|Korin|Dalia|Seara Resfriado|Sadia Congelado|Perdigao Kg|Aurora Bandeja
Coxa Sobrecoxa Frango|Coxa Frango Congelada|Sobrecoxa Frango Desossada|Asa Frango Congelada|Coxinha Asa Frango Congelada|Meio Asa Frango Congelado|Frango Inteiro Congelado|Frango Congelado|Frango Resfriado Inteiro|Frango Supreme|Frango Passarinho Congelado|Galinha Inteira|Galeto Congelado|Coracao Frango Congelado|Moela Frango Congelada|Figado Frango Congelado|Pe de Frango|Dorso de Frango;Carnes e Proteínas;1;Sadia|Seara|Perdigao|Aurora|Copacol|Pif Paf|Frimesa|Languiru|Lar|Coasul|C Vale|Jaguafrangos|Korin|Dalia|Bello Alimentos|Kg|Bandeja|Pacote 1kg
Picanha Bovina|Alcatra Bovina|Contra File Bovino|File Mignon Bovino|Maminha Bovina|Fraldinha Bovina|Cupim Bovino|Patinho Bovino|Coxao Mole Bovino|Coxao Duro Bovino|Acem Bovino|Musculo Bovino Resfriado|Costela Bovina Resfriada|Carne Moida Bovina|Carne Bovina Moida Congelada|Bife Bovino|Bife de Contra File|Ancho Bovino|Chorizo Bovino|Prime Rib|Short Rib|Denver Steak|Flat Iron|Ponta de Peito Bovina;Carnes e Proteínas;1;Friboi|Swift|Maturatta|Minerva|Marfrig|JBS|1953 Friboi|Bassi|Estancia 92|VPJ|Angus|Novilho|Kg|a Vacuo|Resfriado|Congelado|Peca
Lombo Suino|Bisteca Suina|Pernil Suino|Costela Suina|Costelinha Suina Congelada|Paleta Suina|File Mignon Suino|Copa Lombo Suina|Panceta Suina|Carre Suino|Picanha Suina|Barriga Suina|Suino em Cubos|Carne Suina Moida|Pe Suino|Joelho Suino|Orelha Suina Fresca;Carnes e Proteínas;1;Sadia|Seara|Perdigao|Aurora|Frimesa|Alibem|Pamplona|Pif Paf|Languiru|Majestade|Dalia|Friella|Swift|Resfriado|Congelado|Bandeja|a Vacuo
Peru Inteiro Congelado|Coxa de Peru|Sobrecoxa de Peru|Pato Congelado;Carnes e Proteínas;1;Sadia|Perdigao|Seara|Aurora|Kg|Congelado|Resfriado
```

## Como usar a IA externa também nos itens incertos

Hoje a IA externa só reescreve o texto do resumo do mês. Este guia descreve como estendê-la aos itens que o modelo próprio deixa como "Não identificado". Nada disso está implementado; é o caminho para uma fase futura.

1. **Onde entra.** Em `categorizar_itens` (`modules/ai_categorizer/classifier.py`), depois do modelo próprio, só para os itens em que `_tem_nao_identificado` é verdadeiro (abaixo do limite de certeza na categoria ou no grupo NOVA). A ordem passa a ser cache → modelo próprio → IA externa → "Não identificado"; o plano B por regras continua só para quando o modelo não carrega. Sem a IA configurada (`config_ia()` devolve `None`, ou seja, falta `IA_BASE_URL`, `IA_API_KEY` ou `IA_MODELO`), nada é chamado e o item segue "Não identificado", como hoje. Mande as descrições únicas pendentes num pedido só por nota, não um pedido por item.
2. **O cliente.** Reaproveite o mesmo cliente do texto, em `modules/ai_categorizer/feedback.py`: `config_ia()` (URL, chave e modelo), `_abrir_cliente()` (o `httpx.Client` com `TEMPO_LIMITE_IA`, que os testes trocam por `httpx.MockTransport`) e o padrão de `_chamar_ia()` (`POST {IA_BASE_URL}/chat/completions` e envelope validado por `RespostaChatIA`). Generalize `_corpo_requisicao` e `_chamar_ia` para receber o schema Pydantic esperado e mova-os para um arquivo próprio do cliente (por exemplo, `modules/ai_categorizer/ia_externa.py`), usado pelo feedback e pelo classificador; inclua-o no `INDEX.md` e no mapa de `scripts/gates.py`. Qualquer falha (rede, status, JSON fora do schema) deixa os itens como "Não identificado".
3. **Saída estruturada.** Um schema novo em `schemas.py`, por exemplo `ClassificacaoItensIA` com uma lista de itens, cada um com `descricao`, `categoria_financeira: CategoriaFinanceira` e `classificacao_nutricional: ClassificacaoNOVA` (os enums que já existem). O pedido usa `response_format` do tipo `json_schema` com `ClassificacaoItensIA.model_json_schema()`, e a resposta é validada com `model_validate_json`; nunca com `split` ou regex. Valide item por item: categoria ou grupo fora do enum, descrição que não estava no pedido ou item ausente viram "Não identificado". Não alimentos recebem "Não aplicável (Não alimento)", como no modelo.
4. **Prompt.** Em `prompts.py`, com versão própria (por exemplo, `VERSAO_PROMPT_CLASSIFICACAO`), separada de `VERSAO_PROMPT_REESCRITA`. O prompt leva a lista de categorias e de grupos NOVA e só as descrições dos itens. Nunca envie CPF, nome do consumidor, chave da nota, estabelecimento, valores ou renda.
5. **Cache.** Grave com `salvar_cache_item` usando origem `ia_externa` e versão = `IA_MODELO` + versão do prompt (por exemplo, `gemini-2.5-flash/classificacao-2027-01-10`). A regra de prioridade que já existe (`PRIORIDADE_ORIGEM` e `cache_serve`) faz o resto: uma entrada `ia_externa` serve ao modelo próprio de qualquer versão, e só é refeita por uma origem maior (`agente`). Itens que continuarem "Não identificado" não vão para o cache, como hoje; por isso a IA externa seria chamada de novo para eles na nota seguinte, o que pede um limite de pedidos por nota.
6. **Medição antes de ligar.** O `scripts/treino/avaliar_modelo.py` mede só o modelo (`medir` chama `modelo.prever`). Para medir a IA externa, ele precisa de uma opção (por exemplo, `--com-ia-externa`) que, com o limite já gravado no modelo, mande à IA só os itens que ficaram "Não identificado" e troque a previsão pela resposta validada, contando acertos e erros da mesma forma. O limite de certeza continua escolhido só com o modelo; não o ajuste para favorecer a IA. Fixe a regra antes de rodar, como nas fases 3.5 e 3.7: a IA externa só é ligada se, no conjunto de avaliação, os acertos da categoria aumentarem e os erros da categoria não aumentarem, e se os acertos do grupo NOVA não diminuírem e os erros do grupo NOVA não aumentarem. Documente os números antes e depois neste guia. A medição chama o serviço de verdade, então roda fora dos gates, como os scripts de treino.
7. **O que mudar junto.** As regras de IA 1 (quem classifica) e 3 (funciona sem chave) do `AGENTS.md`; uma fase nova no `docs/projeto/roadmap.md`, com plano próprio em `docs/planos/`; linhas novas no `docs/projeto/contrato.md`, cada uma com teste sem internet (`httpx.MockTransport`, banco temporário e chave removida com `monkeypatch`): sem configuração nada é chamado; só os itens incertos são enviados; resposta fora do enum vira "Não identificado"; falha mantém "Não identificado"; o cache grava origem `ia_externa` com a versão certa; o prompt não leva dados pessoais. O teste `test_com_ia_externa_configurada_os_itens_nao_vao_para_ela` deixa de valer e é trocado por esses. Atualize também `README.md`, `docs/projeto/arquitetura.md` e a seção "Detalhes técnicos" deste guia.

## O que nunca fazer

- Colocar itens do conjunto de avaliação no treino, nem copiá-los para as listas próprias.
- Copiar para as listas, palavra por palavra, os itens da avaliação que o modelo errou: ele decora o item e a medição deixa de valer. Escreva o tipo de produto de forma genérica.
- Baixar o piso de 80% para que o modelo pareça mais cauteloso.
- Guardar CPF, nome, chave da nota ou valores ao incluir notas reais.
- Fazer o app baixar dados: o download é só do script de treino.
