# Visual

O estilo visual dos modelos 3D: a paleta v2, o orçamento de peso e o carregamento dos GLB do nos-modelar. Guia para quem pede ou recebe uma peça: [`docs/frentes/modelos-3d-estilo.md`](../../../docs/frentes/modelos-3d-estilo.md). Frente: [Modelos 3D](../../../docs/frentes/modelos-3d.md).

## Responsabilidade

| Faz | Não faz |
|---|---|
| Paleta e orçamento, lidos pelo jogo e pelo gate `npm run verificar:modelos` | Não guarda modelos (ficam em `public/modelos/`) nem receitas (ficam no nos-modelar) |
| Carrega um GLB com os materiais do guia v2 (`MeshStandardMaterial`) | Não posiciona peças numa cena de minijogo |

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `paleta.json` | As 37 cores da paleta v2 (nome, código sRGB e aspereza; 34 opacas e 3 translúcidas), fonte única do jogo e do gate; igual a `tools/fixtures/jogo/paleta-v2.json` do nos-modelar |
| `orcamento.json` | Orçamento do guia v2: triângulos e KB por tipo, tipo de cada peça, exceções, a casa por nível, regras dos níveis, materiais transparentes, o pior caso da cena (1.536 KB) e o total guardado (4.096 KB) |
| `regras/cores.js` | Conversão sRGB e linear, cor e aspereza pelo nome e as perguntas "esta cor é da paleta?" e "é a cor deste nome?", com a tolerância; JavaScript puro |
| `cena/carregar_modelo.js` | Carrega um GLB no guia v2: `MeshStandardMaterial` com a cor do GLB, metal zero e a aspereza da paleta, normais calculadas quando faltam, sem `flatShading`; tela de sombreamento, plástico de estufa e parede translúcida do banheiro transparentes, desenhados depois dos opacos e sem sombra |
| `testes/` | Testes do módulo (`paleta.test.js`, `carregar_modelo.test.js`) e o gerador de GLB mínimo dos testes (`glb_minimo.js`) |
