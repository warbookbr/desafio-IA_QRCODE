# Como a IA do projeto foi criada e como melhorá-la

Este guia explica, em linguagem simples, como funciona o modelo que classifica os itens da nota, como ele foi treinado e medido, e o que você pode fazer para ele acertar mais. Os detalhes técnicos ficam no fim, em "Detalhes técnicos".

## O que o modelo faz

Para cada item da nota ("REFRI COCA COLA 2L", "BANANA PRATA KG"), o modelo responde duas perguntas:

1. **Categoria de gasto:** Alimentação Básica, Hortifruti, Carnes e Proteínas, Laticínios e Padaria, Bebidas, Lanches e Doces, Limpeza e Higiene ou Utilidades e Outros.
2. **Grupo NOVA** (só para alimentos): in natura, ingrediente culinário, processado ou ultraprocessado. Não alimentos recebem "Não aplicável".

Junto com a resposta, ele diz quanta certeza tem. Quando a certeza fica abaixo do limite, o item aparece como **"Não identificado"**: o modelo prefere admitir a dúvida a dar um palpite.

O modelo roda dentro do app, sem chave e sem internet. O Gemini, quando configurado, só escreve o texto do diagnóstico; ele não classifica itens.

## Como ele foi criado

### 1. Os dados de treino

O modelo aprende com exemplos de nomes de produtos já rotulados. Eles vêm de três fontes:

| Fonte | O que traz | Exemplos no treino atual |
|---|---|---|
| [Open Food Facts](https://world.openfoodfacts.org) | Produtos industrializados vendidos no Brasil, com categoria e grupo NOVA | 72.008 |
| `scripts/treino/itens_granel.csv` | Lista própria de itens sem código de barras: frutas, verduras, carnes, frios, pães, grãos | 22.240 |
| `scripts/treino/nao_alimentos.csv` | Lista própria de limpeza, higiene e utilidades (o Open Food Facts só tem alimentos) | 26.262 |

O Open Food Facts é uma base aberta mantida por voluntários, sob a licença ODbL 1.0. O modelo e os exemplos gerados a partir dela seguem a mesma licença, e a fonte precisa ser citada.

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
2. Atualize os números neste guia ("A medição" e "Medição detalhada"); eles não aparecem em nenhum outro documento.
3. Rode os gates (`scripts/gates.py completo` e `lento`); o teste lento confere que os números gravados no modelo batem com a medição.
4. Faça o commit dos dois arquivos do modelo (`modules/ai_categorizer/modelo/`) junto com as listas.

## Detalhes técnicos

Para quem vai mexer no código do modelo ou no treino.

Desde o plano 004 (Fase 2), quem classifica os itens é um modelo pequeno treinado no projeto. Ele roda dentro do app, sem chave e sem internet.

**Ordem:** cache → modelo próprio → plano B por regras. As regras só entram quando o modelo não carrega (arquivo ausente ou corrompido) ou falha. O Gemini não classifica itens; com `GEMINI_API_KEY`, ele só redige o diagnóstico a partir dos números calculados pelo código.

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

## O que nunca fazer

- Colocar itens do conjunto de avaliação no treino, nem copiá-los para as listas próprias.
- Copiar para as listas, palavra por palavra, os itens da avaliação que o modelo errou: ele decora o item e a medição deixa de valer. Escreva o tipo de produto de forma genérica.
- Baixar o piso de 80% para que o modelo pareça mais cauteloso.
- Guardar CPF, nome, chave da nota ou valores ao incluir notas reais.
- Fazer o app baixar dados: o download é só do script de treino.
