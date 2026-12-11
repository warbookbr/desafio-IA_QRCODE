# Plano: Modelos 3D, etapa 2: casa e vizinhança

**Status:** Em andamento
**Frente:** Modelos 3D · **Etapa:** 2 · **Roadmap:** [`docs/frentes/modelos-3d.md`](../../modelos-3d.md)

## Objetivo

Trocar as formas simples do mundo pelas peças do guia de estilo v2 do Modelar (casa do jogador em três níveis, móveis, eletrodomésticos, janelas, portas, cerca, portões, caminho, garagem, árvore, horta, grama alta, placas, terreno baldio, carros, vizinhas e rua), com o gate de recebimento no guia v2 e o peso dos modelos separado do peso do código.

## Fonte

- Peças: `entregas/jogo/` do nos-modelar, ramo `rascunho/jogo`, commit `18aa62c`, fonte final desta etapa (a rodada aprovada pelo usuário em `cdd7a83`, a horta-n2 com `tela-sombreamento` e a placa À VENDA em `ce35f57`, e as mudanças de `4653976` e `18aa62c`). O manifesto é o da entrega, só com as entradas das peças copiadas (cada entrada sem mudança).
- Guia: `rascunho-jogo/GUIA-DE-ESTILO-V2.md`; paleta: `tools/fixtures/jogo/paleta-v2.json` (34 cores com aspereza); cena: `rascunho-jogo/cena-referencia.json`; prancha de comparação: `rascunho-jogo/pranchas/cena-terreno-n1.png`.
- Licença: o nos-modelar é do mesmo dono, sob MIT. Os GLB ficam com `terceiros.json` (origem, commit, licença e sha256 de cada arquivo) e o `LICENSE` ao lado, como o runtime do nos-sonorizar, e entram no `THIRD-PARTY-NOTICES.md`.

## Decisões (aprovadas pelo orquestrador em 2026-12-11)

- **Peso por cena, não pelo total guardado.** O limite de 1,5 MB (1.536 KB) vale para o que uma cena baixa no pior caso: a casa e a vizinhança com o terreno n3, a ala e cada item no nível mais pesado que existe, incluindo um carro, o mais pesado. O total guardado em `public/modelos/` tem limite próprio de 4 MB (4.096 KB), só para pegar exageros. O gate informa os dois números e também o que a cena n1 baixa de fato. A regra está no guia de estilo (`docs/frentes/modelos-3d-estilo.md`).
- Entram os GLB pedidos (95), inclusive `carro-n2` e `carro-n3`, as seis peças reexportadas dentro do teto (`vizinha-chique-2`, `cama-n3`, `mesa-n3`, `portao-n3`, `fachada-n1` e `fachada-n2`) e a rodada aprovada pelo usuário em `cdd7a83`: móveis 1,2 vez maiores com âncoras novas, cama girada, banheiro com divisórias de 1,1 m e sem porta (o objeto Porta fica só com a porta de entrada), sofá n1 novo de dois lugares e as hortas refeitas (n2 5 por 3,5 m com tela de sombreamento, n3 8 por 5 m com plástico de estufa).
- O material da tela chama `tela-sombreamento` (o nome anterior era uma marca; decisão do orquestrador em 2026-12-11). A `horta-n2` reexportada com o nome novo entrou em `ce35f57`, e a paleta do jogo é igual à do Modelar.
- A placa À VENDA (`placa-a-venda.glb`, 150 triângulos e 8 KB no guia) entra nas posições da cena: no terreno n1 marca a expansão da direita, no n2 a de trás, e sai no n3. É ponto de toque (objeto "Terreno à venda", sem nível); o balão só diz que a compra vem depois.
- A paleta passa a 36 cores: a tela de sombreamento (`#111111`, opacidade 0,55) e o plástico de estufa (`#EDEFEA`, 0,6) são entradas translúcidas dela, com a cor própria, sempre `BLEND`.
- Exceções de pegada do guia: a horta cresce por nível (n1 4 por 3 m, n2 5 por 3,5, n3 8 por 5) e o sofá n1 (1,92 por 1,02 m) é diferente do n2 e do n3 (2,40 por 1,08 m). Teto da horta n1: 700 triângulos e 25 KB.
- Em `4653976` e `18aa62c`: a tampa do vão da ala virou parte baixa (y 0 a 0,6) e parte alta (0,6 a 2,2), com teto de 200 triângulos e 8 KB cada; no corte só a alta some com a fachada. O guia ganhou tetos de janela (250 e 12 KB) e de porta (200 e 10 KB), que o gate usa. O telhado n2 e a ala n2 ganharam calha e o caminho n1 ficou mais largo. O terreno n3 é o lote completo de `lotes.jogador.n3.itens` com a vizinhança de fora dele, sem derivar do n2. A placa À VENDA do n2 fica em (7,0; 0,03; -7,0).
- A casa é conferida pelo total do nível (corpo, fachada e telhado juntos: 4.000 triângulos e 110 KB).
- Transparência só em `tela-sombreamento` e `plastico-estufa` (`alphaMode` `BLEND`, dos dois lados), para as hortas n2 e n3, refeitas pelo Modelar com esses materiais.
- Nenhuma placa de grama ou tufo dentro da pegada da casa, da ala ou da garagem: o jogo filtra por pegada ao montar o terreno, e um teste confere a cena nova.
- Pegada livre por nível, com exceção registrada no orçamento: árvore, carro e caminho (o caminho n1 ficou mais largo em `4653976`). As exceções de 0,2 m do telhado e da ala saíram: com a calha do n2 (`4653976`), a pegada bate nos três níveis.

## Critérios de aceite

1. **Peças com origem e licença.** Dada a pasta `public/modelos/`, quando os gates rodam, então cada GLB está no `manifesto.json` com a entrada da entrega do Modelar (peça, receita, commit, triângulos, KB, cores, âncoras), o `terceiros.json` traz o nos-modelar, o commit, a licença MIT e o sha256 de cada arquivo, o `LICENSE` está ao lado e o `THIRD-PARTY-NOTICES.md` cita as peças; e dado um GLB trocado ou fora do `terceiros.json`, quando `verificar:licencas` roda, então ele reprova dizendo o arquivo.
2. **Paleta v2 pelo nome.** Dado um GLB, quando o gate confere as cores, então cada material tem o nome de uma cor da paleta v2 e a cor dessa mesma entrada (tolerância de 2 em 255), exceto `parede-interna` e `piso`, que o jogo recolore e só precisam ter uma cor da paleta; e dado um material com nome fora da paleta, ou com a cor de outra entrada, então o gate reprova dizendo o modelo, o material e a cor. Dado um material transparente (alfa menor que 1 ou `alphaMode` diferente de `OPAQUE`), quando o gate confere, então ele só passa se for a `tela-sombreamento` da `jogo-horta-n2` ou o `plastico-estufa` da `jogo-horta-n3` (mudança do guia em 2026-12-11), com `alphaMode` `BLEND`, `doubleSided`, o alfa da paleta (0,55 e 0,6) e a cor da entrada dele (as duas são entradas translúcidas da paleta v2); em qualquer outro nome ou peça, um dos dois opaco, com outro alfa ou de um lado só, reprova. Dado um material com emissivo diferente de zero ou com extensão escrita dentro dele, ou um nome de nó, malha, material ou cena com uma marca da lista do conteúdo, então o gate reprova (revisão do PR #24).
3. **Orçamento por peça do guia v2.** Dada uma peça, quando o gate confere triângulos e KB, então vale o teto do tipo dela no guia (móvel 700/25, carro 4.500/110, caminho 650/18, portão de carro 400/21, placa 100/6, tufo 150/7, ala n1 1.500/55, n2 500/18, n3 800/28 e os demais da tabela do guia), e a casa do jogador soma corpo, fachada e telhado de cada nível contra 4.000 triângulos e 110 KB; e acima do teto o gate reprova dizendo o modelo, a medida e o limite.
4. **Níveis com a mesma pegada.** Dadas as peças `<peça>-n1` a `-n3` que estão na pasta, quando o gate as compara, então todas têm a origem no chão e a mesma pegada no chão (largura e fundo, tolerância de 0,15 m) e o mesmo centro; a horta cresce por nível de propósito (n1 4 por 3 m, n2 5 por 3,5, n3 8 por 5), com a mesma origem no centro da borda da frente, e o sofá n1 é exceção do guia (só o n2 e o n3 comparados); e dado um nível com pegada diferente sem exceção registrada no orçamento, então o gate reprova dizendo as medidas.
5. **Peso dos modelos separado do código.** Dados os modelos e o build, quando os gates rodam, então `verificar:modelos` exige o pior caso da cena até 1.536 KB e o total guardado até 4.096 KB (todo byte de `public/modelos/`: GLB, manifesto e origem; outro arquivo reprova) e informa quanto a cena n1 baixa (só os arquivos dos níveis em uso, mais a lista dos modelos que o jogo leva no código no lugar do manifesto, conferida contra a pasta), e `verificar:peso` soma só o código (o `dist/` sem `modelos/`) contra o limite de 1 MB.
6. **Carga aos poucos, só o nível em uso.** Dado o mundo no nível 1, quando os modelos entram, então só arquivos `-n1` (ou sem nível) são pedidos, os da casa vêm primeiro e o resto entra aos poucos, com no máximo 4 pedidos ao mesmo tempo; cada material vira `MeshStandardMaterial` com metal zero, a aspereza da paleta, normais calculadas quando faltam e sem `flatShading`; os materiais `BLEND` (tela de sombreamento e plástico de estufa) ficam transparentes, sem escrever profundidade, dos dois lados, desenhados depois dos opacos e sem projetar sombra; e ao subir um encaixe para o nível 2, só então o arquivo `-n2` dele é pedido.
7. **Cor igual às pranchas.** Dado o renderizador do mundo, quando ele é criado, então usa saída sRGB, tom ACES Filmic com exposição 1,0, ambiente RoomEnvironment pelo PMREMGenerator (0,04) com intensidade 0,6, luz de hemisfério `#ffffff`/`#cfc6b4` a 0,5 e luz direcional `#fff6ea` a 2,2 com sombra macia (PCF com raio, que é o que o Three.js 0.185 em diante usa no lugar do PCFSoft); o modo sem placa de vídeo continua (menos pixels, sem antisserrilhado, sombra de 1024); e uma captura lado a lado com a prancha `cena-terreno-n1.png`, na mesma câmera, mostra as mesmas cores.
8. **Cena n1 do Modelar.** Dada a `cena-referencia.json` nova, quando o mundo é montado, então há um encaixe por item da cena, com o giro `rotY`, a porta de entrada, as janelas e os móveis (inclusive TV, cozinha, banheiro e o sofá de verdade, `sofa-n1.glb`) nas posições das âncoras de `casa-jogador-n1.glb` (tolerância de 2 cm), nenhuma placa de grama nem tufo de grama alta dentro da pegada da casa, da ala ou da garagem, e os objetos tocáveis (portas, janelas, geladeira, fogão, mesa, sofá, cama, cerca, portões, grama, carro e a placa À VENDA) apontam para encaixes que existem; a placa À VENDA fica nas posições da cena, uma por terreno com expansão, com o id estável `placa-a-venda` (critério 8, `src/mundo/testes/tela.test.js` e `encaixes.test.js`); e o enquadramento inicial mostra a placa com um alvo de toque de pelo menos 44 por 44 px, dentro da tela e fora do canto do botão "Avançar semana", e um toque no centro desse alvo abre o balão dela (360 por 640, 390 por 844 e 1280 por 720; revisão do PR #24).
9. **Terrenos n2 e n3 prontos.** Dados os níveis 2 e 3 do terreno em `lotes.jogador`, quando são montados em teste, então cada um soma os módulos extras e tira os removidos do nível anterior, sem id repetido, todo tufo de grama fica fora das construções, toda peça dentro do lote do nível, e toda peça tem GLB no manifesto ou forma simples; e a ala de expansão n1 a n3 também monta. Não há botão no jogo para eles ainda.

## Como fazer

1. Copiar os 95 GLB, o manifesto filtrado, o `LICENSE` e um `terceiros.json` gerado com o sha256 de cada arquivo; `tools/licencas.mjs` passa a ler também as pastas de ativos copiados (`public/modelos/`).
2. Paleta v2 em `src/compartilhado/visual/paleta.json` (fonte única do jogo e do gate; o mundo deixa a cópia própria), orçamento v2 em `orcamento.json` (tipos, peças, grupos da casa, exceções de nível, total).
3. `tools/verificar_modelos.mjs` no guia v2, com a leitura do GLB (caixa por nó, triângulos) em `tools/glb.mjs`; `tools/verificar_peso.mjs` sem `modelos/`.
4. Carregamento v2 em `src/compartilhado/visual/cena/carregar_modelo.js` (o cartoon da etapa 1 sai) e fila de carga em `src/mundo/regras/carga.js` (casa primeiro, até 4 ao mesmo tempo).
5. Luz e cor das pranchas em `src/mundo/regras/luz.js`, lidas pelo `cena/mundo3d.js`.
6. `dados/cena-referencia.json` nova; `casa-interior.json` fica só com as cores de nível; terrenos n2 e n3 e a ala em `regras/encaixes.js`.
7. Screenshots (computador e celular, 2x) e lado a lado com a prancha, fora do git.

## Teste de cada critério

| Critério | Teste |
|---|---|
| 1 | `tests/unidade/licencas.test.js` (ativos copiados), `tests/unidade/verificar_modelos.test.js` ("pasta do repositório") |
| 2 | `tests/unidade/verificar_modelos_v2.test.js` (paleta pelo nome, transparência) |
| 3 | `tests/unidade/verificar_modelos_v2.test.js` (orçamento por tipo, casa por nível) |
| 4 | `tests/unidade/verificar_modelos_v2.test.js` (níveis) |
| 5 | `tests/unidade/verificar_modelos_v2.test.js` (pior caso, total e cena n1), `tests/unidade/verificar_peso.test.js` |
| 6 | `src/mundo/testes/carga.test.js`, `src/mundo/testes/montagem.test.js` (fila contra a troca de nível, cache, falha lembrada, destruir), `src/compartilhado/visual/testes/carregar_modelo.test.js`, `src/mundo/testes/modelos.test.js` |
| 7 | `src/mundo/testes/luz.test.js`; captura lado a lado (verificação visual) |
| 8 | `src/mundo/testes/encaixes.test.js` ("cena n1"), `src/mundo/testes/camera.test.js` (placa no enquadramento), `src/mundo/testes/navegador/mundo.test.js` (toque no alvo da placa) |
| 9 | `src/mundo/testes/encaixes.test.js` ("terrenos n2 e n3") |

## Pronto quando

- [ ] Cada critério de aceite tem teste ou verificação.
- [ ] Gates passando localmente e no CI.
