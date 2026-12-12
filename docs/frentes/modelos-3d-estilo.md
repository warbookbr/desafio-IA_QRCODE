# Modelos 3D: guia de estilo (v2)

Para quem vai pedir uma peça ao [nos-modelar](https://github.com/warbookbr/nos-modelar) ou recebê-la no jogo. O jogo diz **o que** precisa (estilo, paleta, orçamento) e confere o que recebe com o gate `npm run verificar:modelos` (`tools/verificar_modelos.mjs`). **Como** gerar a peça é com o nos-modelar, que mantém o guia completo (`rascunho-jogo/GUIA-DE-ESTILO-V2.md` do ramo `rascunho/jogo`). Planos: [etapa 1](planos/concluidos/2026-12-10_etapa-1_estilo-e-gate-dos-modelos.md) (estilo e gate) e [etapa 2](planos/concluidos/2026-12-11_etapa-2_casa-e-vizinhanca.md) (guia v2, casa e vizinhança).

## Estilo

- **Ícone 3D adulto:** objeto sólido e limpo, formas simples legíveis de longe pela câmera alta (45° de elevação e 45° de azimute), sem rostos nem cores de brinquedo, nenhuma quina viva à vista. O topo da peça é a face que mais aparece.
- **Cor só por material, sem textura e sem extensões do glTF**, sempre da paleta abaixo. **O nome do material é o nome da cor** (`azul`, `madeira-clara`), exceto `parede-interna` e `piso`, que o jogo recolore por nível.
- **Opaco**, menos as três entradas translúcidas da paleta: `tela-sombreamento` (`#111111`, opacidade 0,55) e `plastico-estufa` (`#EDEFEA`, opacidade 0,6), para as hortas n2 e n3 (mudança do guia em 2026-12-11), e `parede-translucida` (`#E9E0CE`, opacidade 0,3), só nas divisórias do banheiro da casa do jogador ([decisão 005](../decisoes/005_2026-12-12_parede_translucida_do_banheiro.md)). Sempre com `alphaMode` `BLEND`, alfa menor que 1 e dos dois lados. O jogo os desenha depois dos opacos, sem escrever profundidade e sem projetar sombra.
- **Sombreamento suave no jogo:** ao carregar (`src/compartilhado/visual/cena/carregar_modelo.js`), cada material vira `MeshStandardMaterial` com a cor do GLB, metal zero e a aspereza da paleta pelo nome, sem `flatShading`. As peças saem **sem o atributo `NORMAL`** (`--sem-normais=quebras`: as faces lisas compartilham vértices, as quebras têm vértices próprios) e o jogo calcula as normais na carga com `computeVertexNormals`.
- **Luz e cor iguais às pranchas do Modelar** (`src/mundo/regras/luz.js`): saída sRGB, tom ACES Filmic com exposição 1,0, ambiente `RoomEnvironment` (PMREM, 0,04) com intensidade 0,6, hemisfério `#ffffff`/`#cfc6b4` a 0,5 e sol `#fff6ea` a 2,2, de cima e da esquerda, com sombra macia.
- **Escala em metros**, y para cima, origem no chão, frente da peça em +Z. Pé-direito de 2,6 m, porta de 1,0 por 2,1 m.
- **Níveis:** o que o jogador melhora sai em `<peça>-n1`, `-n2` e `-n3`, com a mesma pegada, a mesma origem e a mesma frente; a diferença lê pela silhueta, não só pela cor. Exceções: a horta cresce por nível de propósito (n1 4 por 3 m, n2 5 por 3,5, n3 8 por 5), com a origem no centro da borda da frente; o sofá n1 é de dois lugares (1,92 por 1,02 m) e só o n2 e o n3 (2,40 por 1,08 m) têm a mesma pegada.
- **Âncoras:** nós vazios `ancora-<uso>` ou `ancora-<uso>-<n>` (casa: `ancora-geladeira`, `ancora-sofa`, `ancora-porta-entrada`, `ancora-janela-1`, `ancora-telhado`...; fachada: `ancora-janela-3`). O jogo põe móveis, portas e janelas por elas, com o giro delas.
- **Sem marcas, logotipos ou textos legíveis**, exceto o "À VENDA" da placa das expansões do terreno (decisão 003).

## Exceção de transparência

A [decisão 003](../decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md) (parte F) permite transparência na tela de sombreamento e no plástico da estufa, e deixa para esta frente a exceção no guia e no gate. Em 2026-12-12 a pessoa usuária aceitou ([decisão 005](../decisoes/005_2026-12-12_parede_translucida_do_banheiro.md)) a terceira exceção do guia v2 do Modelar, a parede translúcida do banheiro, para o vaso, a pia e o box aparecerem de cima. Fica assim:

- Só três materiais podem ser translúcidos: `tela-sombreamento` (`#111111`, opacidade 0,55), só na horta n2 (5 por 3,5 m); `plastico-estufa` (`#EDEFEA`, opacidade 0,6), só na horta n3 (8 por 5 m); e `parede-translucida` (`#E9E0CE`, a cor do creme, opacidade 0,3), só nas divisórias do banheiro das casas `jogo-casa-jogador-n1`, `-n2` e `-n3` (100 mm de espessura, até o teto), e só nas malhas `divisoriaLeste`, `divisoriaSulA` e `divisoriaSulB` (`transparentes.malhas` no orçamento). Tocar nelas abre "Paredes de dentro"; a cor delas não acompanha o nível da parede interna. São entradas da paleta, com a cor própria; a tela é descrita pelo tipo, sem nome de marca. Nenhuma outra peça, nem outra parede da casa, pode ser translúcida.
- No GLB: `alphaMode` `BLEND`, o alfa no `baseColorFactor` (menor que 1) e `doubleSided`.
- O gate (`npm run verificar:modelos`, lista em `transparentes` de `src/compartilhado/visual/orcamento.json`, com as peças de cada um em `transparentes.pecas`) reprova alfa menor que 1 ou `alphaMode` diferente de `OPAQUE` em qualquer outro material; a tela fora de `jogo-horta-n2`, o plástico fora de `jogo-horta-n3` e a parede translúcida fora das três casas do jogador ou fora das malhas das divisórias, mesmo opacos; e, nessas peças, `MASK`, opaco, alfa diferente do da paleta (tolerância de 0,01), sem `doubleSided` ou com a cor de outra entrada.
- Em qualquer material, o gate também reprova emissivo diferente de zero (a carga não o zera, e a peça apareceria acesa) e extensão escrita dentro do material, nó ou malha, mesmo fora de `extensionsUsed`. Nomes de nó, malha, material e cena passam pela lista de marcas barradas do conteúdo (`src/conteudo/regras/marcas_barradas.js`).
- No jogo (`src/compartilhado/visual/cena/carregar_modelo.js`): transparentes, sem escrever profundidade, dos dois lados, desenhados depois dos opacos e sem projetar sombra.

## Paleta v2

São 37 cores: 34 opacas, as duas translúcidas das hortas e a parede translúcida do banheiro (com a mesma cor do creme; pela cor, o gate reconhece o creme, e o nome do material diz qual é). Fonte única: `src/compartilhado/visual/paleta.json` (o mesmo conteúdo de `tools/fixtures/jogo/paleta-v2.json` do nos-modelar, com a tela já no nome `tela-sombreamento`, sem marca), lida pelo jogo (`src/mundo/regras/paleta.js`, `src/compartilhado/visual/regras/cores.js`) e pelo gate. Cores em sRGB; no GLB elas vão em linear (`baseColorFactor`), e o gate aceita uma diferença de até 2 em 255 por canal, da conversão.

| Nome | Cor | Aspereza | Mistura |
|---|---|---|---|
| branco-quente | `#F5F2EB` | 0,55 | opaca |
| creme | `#E9E0CE` | 0,6 | opaca |
| bege | `#D3C2A3` | 0,65 | opaca |
| madeira-clara | `#C49A72` | 0,7 | opaca |
| madeira | `#966A4A` | 0,7 | opaca |
| madeira-escura | `#634632` | 0,7 | opaca |
| terra | `#76583F` | 0,9 | opaca |
| telha | `#B05E48` | 0,75 | opaca |
| telha-escura | `#86453A` | 0,75 | opaca |
| grama-clara | `#9DBB78` | 0,85 | opaca |
| grama | `#73985A` | 0,85 | opaca |
| folha | `#4E7A47` | 0,8 | opaca |
| folha-escura | `#3A5A38` | 0,8 | opaca |
| agua-clara | `#A7CFD8` | 0,15 | opaca |
| agua | `#5A9DB8` | 0,15 | opaca |
| azul | `#3D6FC4` | 0,5 | opaca |
| azul-escuro | `#2E4C80` | 0,5 | opaca |
| amarelo | `#DDB04E` | 0,5 | opaca |
| laranja | `#CE8250` | 0,5 | opaca |
| vermelho | `#BE544F` | 0,5 | opaca |
| rosa | `#CF9CA6` | 0,55 | opaca |
| lilas | `#9387B5` | 0,55 | opaca |
| eletro-novo | `#EEF1F3` | 0,4 | opaca |
| eletro-novo-sombra | `#BEC7CF` | 0,4 | opaca |
| eletro-velho | `#DDD2B4` | 0,55 | opaca |
| eletro-velho-sombra | `#AE9F80` | 0,55 | opaca |
| pedra-clara | `#CFCAC1` | 0,85 | opaca |
| pedra | `#9A948A` | 0,85 | opaca |
| asfalto | `#4D5055` | 0,95 | opaca |
| carvao | `#2C2B2D` | 0,8 | opaca |
| azul-vivo | `#2F6BEA` | 0,35 | opaca |
| branco-vivo | `#FAFAFA` | 0,35 | opaca |
| cinza-cubo | `#B8BCC2` | 0,35 | opaca |
| preto-vivo | `#1E1E22` | 0,45 | opaca |
| tela-sombreamento | `#111111` | 0,9 | translúcida, opacidade 0,55 |
| plastico-estufa | `#EDEFEA` | 0,3 | translúcida, opacidade 0,6 |
| parede-translucida | `#E9E0CE` | 0,6 | translúcida, opacidade 0,3 |

## Orçamento

Fonte única: `src/compartilhado/visual/orcamento.json` (tipo de cada peça, limites, exceções, grupos e níveis), tirada da tabela do guia v2. KB = bytes/1024, como no nos-modelar. Os números são tetos.

| Tipo | Triângulos | KB |
|---|---|---|
| Casa do jogador, por nível (corpo, fachada e telhado juntos) | 4.000 | 110 |
| Tampa do vão da ala, parte baixa e parte alta (cada uma; corte em 0,6 m, como corpo e fachada da casa; no corte só a alta some) | 200 | 8 |
| Ala de expansão n1 (n2: 500 e 18; n3: 800 e 28) | 1.500 | 55 |
| Vizinha simples | 1.000 | 35 |
| Vizinha chique | 2.000 | 60 |
| Móvel ou eletrodoméstico (geladeira, fogão, cama, mesa, sofá) | 700 | 25 |
| Janela, grande ou pequena | 250 | 12 |
| Porta de entrada | 200 | 10 |
| TV com rack | 300 | 12 |
| Cozinha | 400 | 15 |
| Banheiro em grupo | 600 | 22 |
| Carrinho de mercado | 2.500 | 70 |
| Carro | 4.500 | 110 |
| Árvore | 400 | 15 |
| Árvore em níveis | 700 | 25 |
| Arbusto | 150 | 7 |
| Módulo de cerca ou portão | 200 | 10 |
| Módulo de rua ou calçada | 100 | 6 |
| Canteiro | 400 | 15 |
| Caminho de pedra | 650 | 18 |
| Portão de carro de 3 m | 400 | 21 |
| Placa de chão (grama, lisa, terreno baldio) e entrada de carro | 100 | 6 |
| Tufo de grama alta | 150 | 7 |
| Garagem | 900 | 35 |
| Placa À VENDA na estaca (1,0 por 0,7 m, 1,4 m de altura), ponto de toque da compra de uma expansão | 150 | 8 |
| Horta n2 (5 por 3,5 m, tela de sombreamento) e n3 (túnel de 8 por 5 m, plástico de estufa); n1 (4 por 3 m): 700 e 25 | 700 | 22 |
| Produto (embalagem), do guia v1, até a etapa do mercado | 200 | 20 |
| Produto (fruta), do guia v1, até a etapa do mercado | 150 | 20 |

A casa do jogador vale pelo total de cada nível: o guia reparte em corpo 1.500/900/1.000, fachada 800/300/500 e telhado 600/150/400 triângulos, mas o gate soma as três peças contra 4.000 triângulos e 110 KB.

**Peso por cena, não pelo total guardado** (decisão do orquestrador em 2026-12-11): os modelos ficam fora do limite de 1 MB do código (`verificar:peso` não conta `modelos/`) e são baixados aos poucos, só o nível em uso, a casa primeiro. O que vale é o que uma cena baixa: o gate calcula o **pior caso** (a casa e a vizinhança com o terreno n3, a ala e cada peça no nível mais pesado que existe, incluindo um carro, o mais pesado) e exige no máximo **1.536 KB** (1,5 MB). Tudo o que fica guardado em `public/modelos/` tem limite próprio de **4.096 KB** (4 MB), só para pegar exageros. O gate também informa quanto a cena n1 baixa de fato.

## Exportação no nos-modelar

Uma peça por vez, com o teto do tipo dela, gravando na entrega do jogo:

```sh
npm run exportar:gltf -- procedural/pecas/jogo-sofa-n1/receita.js --saida entregas/jogo/sofa-n1.glb --sem-normais=quebras --paleta=tools/fixtures/jogo/paleta-v2.json --orcamento=700,25 --frente=+z --origem=chao --manifesto=entregas/jogo/manifesto.json
```

## Recebimento no jogo

1. Copiar de `entregas/jogo/` do nos-modelar para `public/modelos/` os GLB, o `LICENSE` e o `manifesto.json` só com as entradas das peças copiadas (cada entrada sem mudança). O arquivo de cada peça é o último pedaço do nome sem o prefixo `jogo-` (`jogo-sofa-n1` é `sofa-n1.glb`); se não for, a entrada leva o campo `arquivo`.
2. Atualizar o `public/modelos/terceiros.json` (origem, commit do nos-modelar, licença MIT e o sha256 de cada arquivo) e rodar `npm run licencas:gerar`. O `verificar:licencas` reprova arquivo trocado sem atualizar o sha256 e arquivo fora da lista.
3. Peça nova sem tipo: acrescentar em `pecas` ou `prefixos` de `src/compartilhado/visual/orcamento.json`. Regravar a lista dos modelos que o jogo leva no código (`src/mundo/dados/modelos.json`) com `node tools/verificar_modelos.mjs --gerar-lista`: o jogo não baixa o manifesto.
4. Rodar `npm run verificar:modelos`. Ele reprova, dizendo o modelo: arquivo que não seja GLB do manifesto, `manifesto.json`, `terceiros.json` ou `LICENSE` (nem `.gitkeep`: todo byte da pasta entra no total guardado); a lista do jogo diferente dos GLB da pasta; GLB fora do manifesto ou entrada sem arquivo; manifesto que não bate com o arquivo (triângulos, KB com 2 casas, cores e âncoras); triângulos ou tamanho acima do teto, ou a casa de um nível acima de 4.000 triângulos e 110 KB; nome de material que não é cor da paleta, ou com a cor de outra entrada; transparência fora da tela de sombreamento da horta n2, do plástico de estufa da horta n3 e da parede translúcida das casas do jogador, um deles opaco, com outro alfa ou de um lado só; emissivo; marca num nome de nó, malha, material ou cena; atributo `NORMAL`; extensão do glTF (também dentro do material), buffer externo, imagem ou textura; níveis com pegada ou centro diferentes, ou com a base fora do chão; o pior caso da cena acima de 1.536 KB e o total guardado acima de 4.096 KB. Para conferir a entrega antes de copiar: `node tools/verificar_modelos.mjs <pasta da entrega>`.
