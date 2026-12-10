# Visual

O estilo visual dos modelos 3D: a paleta fixa, o orçamento de peso e o carregamento cartoon dos GLB do nos-modelar. Guia para quem pede ou recebe uma peça: [`docs/frentes/modelos-3d-estilo.md`](../../../docs/frentes/modelos-3d-estilo.md). Frente: [Modelos 3D](../../../docs/frentes/modelos-3d.md).

## Responsabilidade

| Faz | Não faz |
|---|---|
| Paleta e orçamento, lidos pelo jogo e pelo gate `npm run verificar:modelos` | Não guarda modelos (ficam em `public/modelos/`) nem receitas (ficam no nos-modelar) |
| Carrega um GLB e troca os materiais por `MeshToonMaterial` | Não posiciona peças numa cena de minijogo |

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `paleta.json` | As 16 cores (nome e código sRGB), fonte única; igual à paleta do nos-modelar |
| `orcamento.json` | Limites de triângulos e KB por categoria, categoria de cada peça, exceções e o total |
| `regras/cores.js` | Conversão sRGB e linear e a pergunta "esta cor é da paleta?", com a tolerância; JavaScript puro |
| `cena/carregar_modelo.js` | Carrega um GLB e aplica o cartoon: `MeshToonMaterial` com a cor original, `flatShading` e o degradê de 3 faixas compartilhado |
| `testes/` | Testes do módulo (`paleta.test.js`, `carregar_modelo.test.js`) e o gerador de GLB mínimo dos testes (`glb_minimo.js`) |
