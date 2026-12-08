# Como a IA do projeto foi criada e como melhorá-la

Este guia explica, em linguagem simples, como funciona o modelo que classifica os itens da nota, como ele foi treinado e medido, e o que você pode fazer para ele acertar mais. Os detalhes técnicos ficam em [`ARCHITECTURE.md`](ARCHITECTURE.md#modelo-próprio-de-classificação).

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
2. Atualize os números em `docs/ARCHITECTURE.md` e neste guia.
3. Rode os gates (`scripts/gates.py completo` e `lento`); o teste lento confere que os números gravados no modelo batem com a medição.
4. Faça o commit dos dois arquivos do modelo (`modules/ai_categorizer/modelo/`) junto com as listas.

## O que nunca fazer

- Colocar itens do conjunto de avaliação no treino, nem copiá-los para as listas próprias.
- Copiar para as listas, palavra por palavra, os itens da avaliação que o modelo errou: ele decora o item e a medição deixa de valer. Escreva o tipo de produto de forma genérica.
- Baixar o piso de 80% para que o modelo pareça mais cauteloso.
- Guardar CPF, nome, chave da nota ou valores ao incluir notas reais.
- Fazer o app baixar dados: o download é só do script de treino.
