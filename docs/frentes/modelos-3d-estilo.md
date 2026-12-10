# Modelos 3D: guia de estilo

Para quem vai pedir uma peça ao [nos-modelar](https://github.com/warbookbr/nos-modelar) ou recebê-la no jogo. O jogo diz **o que** precisa (estilo, paleta, orçamento) e confere o que recebe com o gate `npm run verificar:modelos` (`tools/verificar_modelos.mjs`). **Como** gerar a peça é com o nos-modelar. Plano de origem: [etapa 1](planos/concluidos/2026-12-10_etapa-1_estilo-e-gate-dos-modelos.md).

## Estilo

- **Cartoon low poly:** formas simples e arredondadas, cantos chanfrados, proporções levemente exageradas, clima calmo de fazendinha.
- **Cor só por material, sem textura, opaca e sem extensões do glTF** (nada de compressão Draco ou meshopt, luzes ou variantes), sempre da paleta abaixo. Ultraprocessados usam as cores mais saturadas da paleta, para serem reconhecidos pelo visual.
- **Sombreamento cartoon no jogo:** ao carregar (`src/compartilhado/visual/cena/carregar_modelo.js`), cada material vira `MeshToonMaterial` com a mesma cor, `flatShading` e um degradê de 3 faixas compartilhado. O `flatShading` ignora as normais, por isso as peças saem **sem o atributo `NORMAL`** (o gate reprova quem o tiver; na entrega de 2026-12-10 as normais eram 98 KB dos 311 KB). O contorno fica para depois, se o peso permitir.
- **Escala em metros**, origem no chão, frente da peça no eixo +Z (o padrão do glTF e do `lookAt` do Three.js), medida real de mercado (alça do carrinho a 1,0 m), com o exagero cartoon na espessura e nos arredondamentos.
- **Âncoras:** nós vazios `ancora-<uso>` ou `ancora-<uso>-<n>`, com dois dígitos onde houver série (gôndola: `ancora-prateleira-1-01` a `ancora-prateleira-3-06`; carrinho: `ancora-cesto` e `ancora-alca`; casa: `ancora-geladeira`, `ancora-fogao`, `ancora-horta`, `ancora-porta`...). O jogo posiciona produtos e melhorias por elas, sem medir.
- **Sem marcas, logotipos ou textos legíveis.**

## Paleta

Fonte única: `src/compartilhado/visual/paleta.json` (o mesmo conteúdo de `tools/fixtures/jogo/paleta.json` do nos-modelar). Cores em sRGB; no GLB elas vão em linear (`baseColorFactor`), e o gate aceita uma diferença de até 2 em 255 por canal, da conversão.

| Nome | Cor |
|---|---|
| creme | `#F4E9D8` |
| areia | `#E8C9A0` |
| madeira clara | `#C99A6B` |
| madeira escura | `#8A5A3B` |
| verde folha | `#7FB77E` |
| verde escuro | `#4E8B5A` |
| azul céu | `#8EC5E8` |
| azul | `#4F7CAC` |
| amarelo | `#F2D06B` |
| laranja | `#F2A65A` |
| vermelho tomate | `#E06C5A` |
| rosa | `#F2A7B5` |
| cinza claro | `#D9D9D9` |
| grafite | `#4A4A4A` |
| branco quente | `#FBF7F0` |
| preto suave | `#2E2E2E` |

## Orçamento

Fonte única: `src/compartilhado/visual/orcamento.json` (categoria de cada peça, limites e exceções). KB = bytes/1024, como no nos-modelar.

| Categoria | Triângulos | Tamanho do GLB |
|---|---|---|
| Produto (embalagem) | até 200 | até 20 KB |
| Produto (fruta) | até 150 | até 20 KB |
| Objeto (carrinho, prateleira, caixa, móvel) | até 2.000 | até 80 KB |
| Cenário (casa, barraca) | até 5.000 | até 200 KB |

Exceção por peça: o carrinho (`jogo-carrinho`) vai até 2.500 triângulos e 100 KB. Todos os modelos juntos: até 300 KB. A conta: a página com o carregador (`GLTFLoader`, cerca de 84 KB) fica perto de 630 KB, e com 300 KB de modelos perto de 930 KB do limite de 1 MB (`peso.config.json`), com folga para o resto do jogo e os sons. Produtos repetidos são desenhados com instâncias (uma malha, várias cópias). Os triângulos contam cada nó que usa uma malha.

## Exportação no nos-modelar

Uma peça por vez, com o orçamento da categoria dela, gravando na entrega do jogo. A exportação sem normais é um pedido feito ao nos-modelar; até ela existir, as peças reprovam no gate só por causa do `NORMAL`.

```sh
npm run exportar:gltf -- procedural/pecas/jogo-produtos/fruta/receita.js --saida entregas/jogo/fruta.glb --paleta=tools/fixtures/jogo/paleta.json --orcamento=150,20 --frente=+z --origem=chao --manifesto=entregas/jogo/manifesto.json
```

## Recebimento no jogo

1. Copiar os GLB e o `manifesto.json` de `entregas/jogo/` do nos-modelar para `public/modelos/`, sem mudar o manifesto. O arquivo de cada peça é o último pedaço do nome sem o prefixo `jogo-` (`jogo-produtos/caixa` é `caixa.glb`, `jogo-carrinho` é `carrinho.glb`); se não for, a entrada leva o campo `arquivo`.
2. Peça nova sem categoria: acrescentar em `pecas` ou `prefixos` de `src/compartilhado/visual/orcamento.json`.
3. Rodar `npm run verificar:modelos`. Ele reprova, dizendo o modelo: arquivo que não seja GLB do manifesto, `manifesto.json` ou `.gitkeep` (em qualquer nível da pasta), GLB fora do manifesto, entrada sem arquivo ou sem os campos da entrega (peça, receita, commit, triângulos, KB, cores, âncoras), manifesto que não bate com o arquivo (triângulos, KB com 2 casas, conjunto de cores e de nós `ancora-*`), triângulos ou tamanho acima do limite, o conjunto acima de 300 KB, cor de material ou de vértice (`COLOR_0`) fora da paleta, alfa menor que 1 ou `alphaMode` diferente de `OPAQUE`, atributo `NORMAL`, extensão do glTF, buffer externo, imagem ou textura embutida, e JSON do GLB fora do formato. Para conferir a entrega antes de copiar: `node tools/verificar_modelos.mjs <pasta da entrega>`.
