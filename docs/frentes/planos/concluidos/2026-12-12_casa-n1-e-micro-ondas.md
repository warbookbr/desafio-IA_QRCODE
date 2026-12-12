# Plano: Modelos 3D, interior da casa n1 e micro-ondas

**Status:** Concluído
**Frente:** Modelos 3D (pendências da etapa 2a.2 do mundo) · **Etapa:** 2a.3, parte dos modelos

## Objetivo

Trazer do `rascunho/jogo` do Modelar o interior aprovado da casa (commits `03c08aa7`, `b34c4ac6`, `dff48fe5`; as casas exportadas de novo em `09ee2f96` e a geladeira n1 em `03c08aa7`: pia sob a janela, geladeira e fogão ao lado, sofá na mureta, TV mais perto, mesa girada 90 graus em (-0,2; 0,1; -0,6) da casa, geladeira n1 com quinas retas e divisórias do banheiro finas e translúcidas), as casas n2 e n3 do mesmo pacote e o micro-ondas (commits `09ee2f969` e `63bcb6e4e`, âncora em (1,10; 1,12; -2,21), rotY 0). A pessoa usuária decidiu aceitar a terceira exceção de transparência: o material `parede-translucida` (`#E9E0CE`, opacidade 0,3), só nas divisórias do banheiro das casas `jogo-casa-jogador-n1` a `-n3`.

## Critérios de aceite

1. **Exceção estreita no gate.** Dado o orçamento com `parede-translucida` em `transparentes.pecas` só nas três casas do jogador, quando o gate confere uma casa com o material em BLEND, dos dois lados e alfa 0,3, então passa; dada a mesma parede numa janela, ou opaca, ou com outro alfa numa casa, quando o gate confere, então reprova dizendo o modelo e o motivo.
2. **Paleta.** Dada a paleta, quando lida, então tem as três entradas translúcidas (`tela-sombreamento` 0,55, `plastico-estufa` 0,6 e `parede-translucida` 0,3), e uma cor opaca creme continua reconhecida como `creme`.
3. **Peças novas.** Dada a pasta `public/modelos/`, quando o `verificar:modelos` roda, então passa com as casas n1 a n3, a geladeira n1 e o micro-ondas novos, dentro do teto da casa (4.000 triângulos e 110 KB) e do móvel, e com o pior caso da cena até 1.536 KB.
4. **Cena.** Dada a `cena-referencia.json` do Modelar, quando o jogo monta a cena n1, então a mesa fica girada 90 graus no lugar novo e há o encaixe `movel-micro-ondas` em cima da bancada da cozinha.
5. **Micro-ondas só comprado.** Dado o começo da partida, quando a casa é montada, então o micro-ondas não aparece nem é baixado; dado o nível 1 do `movel-micro-ondas` (o bem comprado), quando os níveis são aplicados, então ele aparece; e o bem `micro_ondas` passa a ter o encaixe `micro-ondas` no mapa dos bens.

6. **Só nas divisórias.** Dada a parede translúcida numa malha da casa que não é divisória, na fachada, no telhado, sem `doubleSided` ou em `MASK`, ou outro material translúcido na casa, quando o gate confere, então reprova (revisão do PR #44).
7. **Toque e cor.** Dado um toque numa divisória do banheiro, quando o mundo acha o material, então abre "Paredes de dentro"; dado qualquer nível da parede interna, quando a cor é aplicada, então a divisória continua translúcida.
8. **Gramado liso.** Dado o gramado do terreno, quando o jogo monta a cena, então as placas usam a forma simples de uma cor, rente (2 cm), sem GLB com mancha clara (pedido da pessoa usuária).
9. **Caminhos novos.** Dados os caminhos n1 a n3 do commit `94930b61` do Modelar, quando o gate confere, então passam no orçamento, e o n3 tem 0,15 m de altura, sem as balizas de LED (nada do jogo dependia delas).

## Como fazer

1. Testes que falham primeiro (gate, paleta, encaixes, bens, montagem).
2. Copiar as peças e a cena do Modelar, ajustar paleta, orçamento, gate e a forma simples do micro-ondas.
3. Guia de estilo, guia do mundo, frente dos modelos e README do mundo.
4. Fotos da casa e da rua no celular e no computador.

## Fora deste plano

- O botão de compra do micro-ondas (de nível 0 para 1) fica para a etapa 2a.3 do mundo; até lá ele só aparece se o nível 1 do `movel-micro-ondas` chegar pela partida.
- O piso n1 do jogo é `pedra` (recolorido por nível em `casa-interior.json`), e a prancha do Modelar mostra o piso bege; a pessoa usuária aprovou a casa com o piso cinza.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [x] Gates passando localmente e no CI.
