# Plano: Modelos 3D, etapa 1: estilo e gate dos modelos

**Status:** Aprovado, aguardando a Núcleo etapa 1
**Frente:** Modelos 3D · **Etapa:** 1

## Objetivo

Definir o estilo visual das peças 3D e garantir, por gate, que todo modelo que entra no jogo segue o estilo e cabe no orçamento de peso. Nenhuma peça definitiva entra nesta etapa; os pedidos ao nos-modelar começam depois dela.

## Estilo (decisão do autor)

- **Cartoon low poly:** formas simples e arredondadas, cantos chanfrados, proporções levemente exageradas, clima calmo de fazendinha.
- **Cor só por material, sem textura**, sempre de uma paleta fixa de 16 cores em tons pastel quentes (14 iniciais mais branco quente #FBF7F0 e preto suave #2E2E2E). Ultraprocessados usam as cores mais saturadas da paleta, para serem reconhecidos pelo visual.
- **Sombreamento cartoon no jogo:** ao carregar, cada material vira `MeshToonMaterial` com a mesma cor e um degradê de 3 faixas. O contorno fica para depois, se o peso permitir.
- **Escala em metros**, origem no chão, frente da peça no eixo +Z (o padrão do glTF e do `lookAt` do Three.js), medida real de mercado, com o exagero cartoon na espessura e nos arredondamentos.
- **Sem marcas, logotipos ou textos legíveis.**

## Orçamento

| Categoria | Triângulos | Tamanho do GLB |
|---|---|---|
| Produto (embalagem, fruta) | até 200 (fruta 150) | até 20 KB |
| Objeto (carrinho, prateleira, caixa, móvel) | até 2.000 | até 80 KB |
| Cenário (casa, barraca) | até 5.000 | até 200 KB |

Todos os modelos juntos: até 400 KB, para o build seguir abaixo de 1 MB. Produtos repetidos são desenhados com instâncias (uma malha, várias cópias).

## Divisão com o nos-modelar

O jogo diz **o que** precisa (estilo, paleta, orçamento) e confere o que recebe. **Como** gerar as peças assim é capacidade do nos-modelar: o que faltar lá (por exemplo, cor lisa da paleta no lugar da textura gerada, nível low poly, contagem de triângulos na exportação) vira um plano no próprio nos-modelar, primeiro de forma provisória e depois homologada, conduzido pela sessão do modelador. O gate deste plano é a conferência de recebimento e não depende de como a peça foi feita.

**Âncoras:** nós vazios nomeados `ancora-<uso>-<n>` (gôndola com 3 prateleiras de 6 produtos; casa com geladeira, fogão, horta e porta; carrinho com cesto e alça), para o jogo posicionar produtos e melhorias sem medir.

## Critérios de aceite

1. **Guia de estilo.** Dado um agente que vai pedir uma peça, quando ele lê `docs/frentes/modelos-3d-estilo.md`, então encontra o estilo, a paleta com o nome e o código de cada cor, a tabela de orçamento e o comando de exportação do nos-modelar.
2. **Paleta única.** Dado o arquivo da paleta em `src/compartilhado/visual/paleta.json`, quando o jogo e o gate a usam, então os dois leem o mesmo arquivo, sem cores repetidas em outro lugar.
3. **Manifesto.** Dado um GLB em `public/modelos/`, quando os gates rodam, então ele precisa estar em `public/modelos/manifesto.json`, no formato de entrega do nos-modelar (peça, receita de origem, commit, triângulos, KB, cores, âncoras); um GLB fora do manifesto, ou uma entrada sem arquivo, reprova apontando o nome.
4. **Triângulos.** Dado um GLB acima do limite de triângulos da sua categoria, quando os gates rodam, então eles falham dizendo o modelo, a contagem e o limite.
5. **Tamanho.** Dado um GLB acima do limite de tamanho da categoria, ou o conjunto acima de 400 KB, quando os gates rodam, então eles falham dizendo o modelo, o tamanho e o limite.
6. **Cores da paleta.** Dado um GLB com uma cor de material ou de vértice fora da paleta (com tolerância pequena para a conversão entre sRGB e linear), quando os gates rodam, então eles falham dizendo o modelo e a cor.
7. **Sem textura.** Dado um GLB com imagem ou textura embutida, quando os gates rodam, então eles falham apontando o modelo.
8. **Carregamento cartoon.** Dado um GLB válido, quando o jogo o carrega com a função de carregamento de `src/compartilhado/`, então cada material vira `MeshToonMaterial` com a cor original e o mesmo degradê de 3 faixas compartilhado entre os modelos.

## Como fazer

1. Ver o que o `npm run exportar:gltf` do nos-modelar (em `/home/user/warbookbr/nos-modelar`, só leitura) grava no GLB: cor no material (`baseColorFactor`) ou no vértice (`COLOR_0`). O gate precisa cobrir o formato real.
2. Escrever o guia e a paleta.
3. `tools/verificar_modelos.mjs` lendo o GLB direto (cabeçalho, bloco JSON e acessores), sem depender do navegador, e incluído em `npm run gates`.
4. Testes com GLBs mínimos gerados no próprio teste (um válido e um para cada falha), sem peça real.
5. Função de carregamento com `GLTFLoader` e troca para `MeshToonMaterial`, com teste em Node.
6. Atualizar o roadmap micro da frente, o `README` do módulo tocado e o `INDEX.md`.

## Pronto quando

- [ ] Cada critério de aceite tem teste ou verificação automática.
- [ ] Gates passando localmente e no CI.
