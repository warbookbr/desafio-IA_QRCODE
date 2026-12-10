# Plano: Modelos 3D, etapa 1: estilo e gate dos modelos

**Status:** Pronto para revisão
**Frente:** Modelos 3D · **Etapa:** 1

## Objetivo

Definir o estilo visual das peças 3D e garantir, por gate, que todo modelo que entra no jogo segue o estilo e cabe no orçamento de peso. Nenhuma peça definitiva entra nesta etapa; os pedidos ao nos-modelar começam depois dela.

## Estilo (decisão do autor)

- **Cartoon low poly:** formas simples e arredondadas, cantos chanfrados, proporções levemente exageradas, clima calmo de fazendinha.
- **Cor só por material, sem textura**, sempre de uma paleta fixa de 16 cores em tons pastel quentes (14 iniciais mais branco quente #FBF7F0 e preto suave #2E2E2E). Ultraprocessados usam as cores mais saturadas da paleta, para serem reconhecidos pelo visual.
- **Sombreamento cartoon no jogo:** ao carregar, cada material vira `MeshToonMaterial` com a mesma cor, `flatShading` e um degradê de 3 faixas; que ignora as normais; por isso as peças saem sem o atributo `NORMAL`. O contorno fica para depois, se o peso permitir.
- **Escala em metros**, origem no chão, frente da peça no eixo +Z (o padrão do glTF e do `lookAt` do Three.js), medida real de mercado, com o exagero cartoon na espessura e nos arredondamentos.
- **Sem marcas, logotipos ou textos legíveis.**

## Orçamento

| Categoria | Triângulos | Tamanho do GLB |
|---|---|---|
| Produto (embalagem, fruta) | até 200 (fruta 150) | até 20 KB |
| Objeto (carrinho, prateleira, caixa, móvel) | até 2.000 | até 80 KB |
| Cenário (casa, barraca) | até 5.000 | até 200 KB |

Exceção por peça: o carrinho vai até 2.500 triângulos e 100 KB. Todos os modelos juntos: até 300 KB. A página com o carregador (`GLTFLoader`, cerca de 84 KB) fica perto de 630 KB; com 300 KB de modelos, perto de 930 KB do limite de 1 MB. Produtos repetidos são desenhados com instâncias (uma malha, várias cópias).

## Divisão com o nos-modelar

O jogo diz **o que** precisa (estilo, paleta, orçamento) e confere o que recebe. **Como** gerar as peças assim é capacidade do nos-modelar: o que faltar lá (por exemplo, cor lisa da paleta no lugar da textura gerada, nível low poly, contagem de triângulos na exportação) vira um plano no próprio nos-modelar, primeiro de forma provisória e depois homologada, conduzido pela sessão do modelador. O gate deste plano é a conferência de recebimento e não depende de como a peça foi feita.

**Âncoras:** nós vazios nomeados `ancora-<uso>-<n>` (gôndola com 3 prateleiras de 6 produtos; casa com geladeira, fogão, horta e porta; carrinho com cesto e alça), para o jogo posicionar produtos e melhorias sem medir.

## Critérios de aceite

1. **Guia de estilo.** Dado um agente que vai pedir uma peça, quando ele lê `docs/frentes/modelos-3d-estilo.md`, então encontra o estilo, a paleta com o nome e o código de cada cor, a tabela de orçamento e o comando de exportação do nos-modelar.
2. **Paleta única.** Dado o arquivo da paleta em `src/compartilhado/visual/paleta.json`, quando o jogo e o gate a usam, então os dois leem o mesmo arquivo, sem cores repetidas em outro lugar.
3. **Manifesto.** Dado um GLB em `public/modelos/`, quando os gates rodam, então ele precisa estar em `public/modelos/manifesto.json`, no formato de entrega do nos-modelar (peça, receita de origem, commit, triângulos, KB, cores, âncoras); um GLB fora do manifesto, ou uma entrada sem arquivo, reprova apontando o nome.
4. **Triângulos.** Dado um GLB acima do limite de triângulos da sua categoria (ou da exceção da peça), quando os gates rodam, então eles falham dizendo o modelo, a contagem e o limite.
5. **Tamanho.** Dado um GLB acima do limite de tamanho da categoria (ou da exceção da peça), ou o conjunto acima de 300 KB, quando os gates rodam, então eles falham dizendo o modelo, o tamanho e o limite.
6. **Cores da paleta.** Dado um GLB com uma cor de material ou de vértice fora da paleta (com tolerância pequena para a conversão entre sRGB e linear), quando os gates rodam, então eles falham dizendo o modelo e a cor.
7. **Sem textura.** Dado um GLB com imagem ou textura embutida, quando os gates rodam, então eles falham apontando o modelo.
8. **Carregamento cartoon.** Dado um GLB válido, quando o jogo o carrega com a função de carregamento de `src/compartilhado/`, então cada material vira `MeshToonMaterial` com a cor original, `flatShading` e o mesmo degradê de 3 faixas compartilhado entre os modelos.

## Ajustes decididos durante a etapa

Em 2026-12-10, pelo orquestrador: (1) o carregamento cartoon usa `flatShading: true` e o gate aceita GLB sem o atributo `NORMAL`, para o nos-modelar poder exportar sem normais e reduzir o tamanho; (2) o orçamento ganha exceção por peça, na tabela do gate (`src/compartilhado/visual/orcamento.json`), e o carrinho vai até 2.500 triângulos e 100 KB, com o total de 400 KB mantido.

Depois da revisão do PR #9, pelo orquestrador: (3) o total dos modelos passa a 300 KB, porque a conta "400 KB mantêm o build abaixo de 1 MB" não fechava com o carregador (a página com o `GLTFLoader` fica perto de 630 KB); (4) as peças saem sem `NORMAL` e o gate reprova quem o tiver, porque o `flatShading` as ignora (o pedido vai ao nos-modelar); (5) o gate também reprova buffer externo, arquivo da pasta que não seja GLB do manifesto, `manifesto.json` ou `.gitkeep`, extensão do glTF fora da lista permitida (hoje vazia), alfa menor que 1 e `alphaMode` diferente de `OPAQUE`, e confere que triângulos, KB (2 casas), cores e âncoras do manifesto batem com o arquivo; JSON do GLB fora do formato vira problema da peça, sem derrubar o gate.

Decisões de implementação: o manifesto da entrega não diz o arquivo nem a categoria da peça. O arquivo é o último pedaço do nome sem o prefixo `jogo-` (`jogo-produtos/caixa` é `caixa.glb`), ou o campo opcional `arquivo`; a categoria vem de `orcamento.json` (nome exato ou prefixo), para o manifesto ser copiado da entrega sem mudança. A cor gravada pelo nos-modelar é `baseColorFactor` em linear, sem `COLOR_0`; o gate cobre os dois.

## Como fazer

1. Ver o que o `npm run exportar:gltf` do nos-modelar (em `/home/user/warbookbr/nos-modelar`, só leitura) grava no GLB: cor no material (`baseColorFactor`) ou no vértice (`COLOR_0`). O gate precisa cobrir o formato real.
2. Escrever o guia e a paleta.
3. `tools/verificar_modelos.mjs` lendo o GLB direto (cabeçalho, bloco JSON e acessores), sem depender do navegador, e incluído em `npm run gates`.
4. Testes com GLBs mínimos gerados no próprio teste (um válido e um para cada falha), sem peça real.
5. Função de carregamento com `GLTFLoader` e troca para `MeshToonMaterial`, com teste em Node.
6. Atualizar o roadmap micro da frente, o `README` do módulo tocado e o `INDEX.md`.

## Critério e verificação

| Critério | Teste |
|---|---|
| 1. Guia de estilo | `src/compartilhado/visual/testes/paleta.test.js` ("guia de estilo") |
| 2. Paleta única | `src/compartilhado/visual/testes/paleta.test.js` ("paleta") |
| 3. Manifesto | `tests/unidade/verificar_modelos.test.js` (fora do manifesto, entrada sem arquivo, cada campo da entrega, arquivo repetido, manifesto que não bate com o arquivo, falta do manifesto, arquivo não permitido na pasta, buffer externo) |
| 4. Triângulos | `tests/unidade/verificar_modelos.test.js` (acima do limite, no limite, a exceção do carrinho, tiras, leques, linhas e instâncias) |
| 5. Tamanho | `tests/unidade/verificar_modelos.test.js` (por modelo e o conjunto de 300 KB) |
| 6. Cores da paleta | `tests/unidade/verificar_modelos.test.js` (material, vértice em float, byte e short, byteStride, fator vezes vértice, sRGB sem converter, alfa e alphaMode) |
| 7. Sem textura | `tests/unidade/verificar_modelos.test.js` (imagem, textura e referência no material, cada uma isolada; extensões do glTF; atributo NORMAL) |
| 8. Carregamento cartoon | `src/compartilhado/visual/testes/carregar_modelo.test.js` (GLB sem normais, material compartilhado, lista de materiais, cópia das propriedades e descarte do antigo) |

O gate roda em `npm run gates` (`npm run verificar:modelos`). Sobre a entrega real de `entregas/jogo/` do nos-modelar (9 GLB, 311 KB com normais), sem copiá-la, as 9 peças reprovam só pelo atributo `NORMAL` (98 KB do total) e o conjunto passa de 300 KB; o resto (paleta, orçamento por peça, manifesto, âncoras, sem textura nem extensão) passa. Sem as normais, o conjunto fica perto de 213 KB.

## Pronto quando

- [x] Cada critério de aceite tem teste ou verificação automática.
- [ ] Gates passando localmente e no CI.
