# Plano: Mundo e interface, etapa 1: protótipo com formas simples

**Status:** Concluído (PR #21)
**Frente:** Mundo e interface · **Etapa:** 1 · **Roadmap:** [`docs/frentes/mundo-e-interface.md`](../../../../docs/frentes/mundo-e-interface.md)

## Objetivo

A tela do jogo vira a "fazendinha" vista de cima em 2.5D: o mundo ocupa a tela inteira e a interface fica dentro dele (barra fina no topo, balões sobre os objetos e poucos botões grandes). Tudo com formas simples feitas em código, nas medidas do Modelar, para o autor julgar a tela antes das peças finais. Os números e os textos são exemplos fixos; as regras de verdade entram na etapa 2.

## O que entra

- **Cena:** uma forma simples por peça de `dados/cena-referencia.json` (cópia do arquivo do Modelar, única fonte das medidas), no lugar, no giro e no tamanho do arquivo, com as cores e a aspereza da paleta v2 (`dados/paleta-v2.json`), `MeshStandardMaterial`, RoomEnvironment, luz principal de cima e da esquerda, sombra macia, metal zero e sem contorno. A casa tem telhado e fachada, que somem quando a câmera mostra o interior.
- **Interior provisório:** o arquivo do Modelar ainda não traz as âncoras da casa nova. Ficam em `dados/casa-interior.json`, em coordenadas locais da casa, marcadas como provisórias: geladeira, fogão, mesa, cama, sofá, portas, janelas e rodapé.
- **Encaixes e níveis:** cada peça é um encaixe com `id` e `nivel` (1, 2 ou 3). A troca pelo GLB procura `<peça>-n<nível>.glb`, depois `<peça>.glb`, entre os arquivos do `public/modelos/manifesto.json`; sem nenhum dos dois, fica a forma simples. A forma simples mostra o nível com uma variação visível (a cerca 1 com tábuas tortas e cor gasta, a 2 reta e pintada, a 3 com acabamento melhor). A parede interna e o piso são materiais da casa (`parede-interna` e `piso`): o nível troca só a cor, dentro da paleta v2.
- **Câmera:** alta e inclinada (elevação de 45°, azimute de 45°, campo de 30°), arrastar para mover e pinça ou roda para aproximar, com limites; sem girar. Enquadramento pela proporção da tela, com a casa como foco.
- **Toque nos objetos:** balão ancorado ao objeto com título, nível, uma ou duas linhas, até três botões e fechar; destaque leve no objeto em foco. Nos itens melhoráveis, "Melhorar este (R$ X)" e, nos grupos (cerca, janelas, portas), "Melhorar todos (R$ Y)".
- **Interface por cima:** barra do topo (dinheiro, saúde, energia, bem-estar, reserva, mês e semana), "Avançar semana", menu (som, recomeçar, dificuldade só visual), lembretes, evento urgente de exemplo e cartão do balanço do mês.
- **Guia de interface** em `docs/frentes/mundo-e-interface-guia.md`, para os outros minijogos seguirem.

## Critérios de aceite

1. **Peças nos lugares do arquivo.** Dado o `cena-referencia.json` copiado no módulo, quando o mundo é montado, então existe um encaixe por item do arquivo (mais os do interior provisório), com o mesmo `id`, e a forma simples de cada um tem a caixa envolvente igual ao `tamanho` (tolerância de 1 cm), a base no `pos` e o giro `rotY`; e o interior fica dentro da casa.
2. **Troca pelo GLB e níveis.** Dado um manifesto com `cerca-n2.glb` e `carro.glb` e um GLB falso, quando os modelos são aplicados, então a cerca de nível 2 e o carro trocam a forma simples pelo GLB no mesmo lugar e giro, com `MeshStandardMaterial`, metal zero, a aspereza da paleta e as normais calculadas; a cerca de nível 1 e as peças sem arquivo ficam com a forma simples; e dado um encaixe que muda de nível, quando ele é remontado, então a forma simples muda de aparência (cor ou forma) sem mudar a caixa envolvente.
3. **Melhorar este e melhorar todos.** Dado o balão de um item melhorável, quando o jogador escolhe "Melhorar este", então só aquele encaixe sobe um nível e o dinheiro de exemplo cai pelo preço; dado um grupo (a cerca), quando escolhe "Melhorar todos (R$ X)", então todos os módulos abaixo do próximo nível sobem, e X é a soma dos que mudam; e no nível 3 não há botão de melhorar; e sem dinheiro o botão fica desligado, com o quanto falta.
4. **Balão ancorado.** Dado um objeto tocado (ou aberto pelo teclado), quando o balão abre, então ele mostra título, nível, texto, até três botões e fechar, a seta aponta para o objeto e, quando a câmera se move, o balão acompanha o objeto na tela sem sair dela; e o objeto em foco ganha um destaque leve.
5. **Urgente pausa.** Dado o primeiro "Avançar semana", quando é apertado, então abre o evento urgente "O carro quebrou" no centro, com três escolhas e o custo de cada uma; enquanto ele está aberto, tocar no mundo, avançar a semana e abrir balões não fazem nada, o foco fica dentro dele e Esc não o fecha; e depois da escolha a semana avança.
6. **Cartão do balanço.** Dado o jogo na semana 4, quando o jogador avança, então o cartão do balanço do mês aparece por cima do mundo, com números de exemplo, e ao fechar começa o mês seguinte, semana 1.
7. **Sem rolagem.** Dados os tamanhos 360x640, 390x844, 1280x720 e 1920x1080, quando a tela abre e quando o balão, o menu, o urgente e o cartão estão abertos, então a página não rola em nenhuma direção e todo botão está dentro da tela.
8. **Teclado e leitor de tela.** Dada a página pronta, quando o jogador usa Tab, então percorre o botão de som, o menu, os lembretes, os objetos do mundo (lista acessível que espelha os encaixes interativos) e "Avançar semana"; Enter abre o balão do objeto e Esc fecha e devolve o foco; o foco visível tem contraste de pelo menos 4,5:1; todo alvo tem pelo menos 44 px; e os números da barra ficam numa região `aria-live`.
9. **Sem WebGL.** Dado um navegador sem WebGL, quando a página abre, então aparece uma planta 2D simples com os mesmos objetos tocáveis (sem canvas), o aviso em português cita o WebGL, a barra e os botões funcionam, tocar num objeto abre o balão, e nada quebra no console.
10. **Movimento reduzido.** Dado `prefers-reduced-motion: reduce`, quando o jogador arrasta e solta, então a câmera para na hora (sem inércia), e o telhado some e volta sem animação; e sem a preferência, a câmera tem inércia curta.
11. **Câmera com limites e enquadramento.** Dada qualquer posição, quando o jogador arrasta ou aproxima além do limite, então o alvo e a distância ficam dentro dos limites; e dados o computador em paisagem e o celular em retrato (360 a 430 px), quando a tela abre, então a casa inteira aparece na tela, abaixo da barra do topo.
12. **Peso.** Dado o build, quando o gate `verificar:peso` roda, então o total fica abaixo de 1 MB; e a inspeção (`npm run inspecionar`) passa sem erros no computador, no celular e sem WebGL.

## Teste de cada critério

| Critério | Teste |
|---|---|
| 1 | `testes/encaixes.test.js` |
| 2 | `testes/modelos.test.js`, `testes/formas.test.js` |
| 3 | `testes/tela.test.js` (regras), `testes/navegador/mundo.test.js` |
| 4 | `testes/balao.test.js` (posição), `testes/navegador/mundo.test.js` |
| 5 e 6 | `testes/tela.test.js`, `testes/navegador/mundo.test.js` |
| 7 | `testes/navegador/mundo.test.js` |
| 8 | `testes/navegador/mundo.test.js`, `testes/cores.test.js` (contraste) |
| 9 | `testes/navegador/sem_webgl.test.js` e a inspeção |
| 10 e 11 | `testes/camera.test.js`, `testes/navegador/mundo.test.js` |
| 12 | `npm run verificar:peso` e `npm run inspecionar` (em `npm run gates`) |

## Revisão do PR #21

Os achados da revisão (itens 1 a 26 e 29) foram corrigidos com teste antes, em commits pequenos. Peso dos GLB (item 28): decidido, orçamento próprio de 1,5 MB carregados sob demanda, fora do limite de 1 MB do código, na etapa 2 da frente de Modelos 3D (registro no guia de interface).

## Fora desta etapa

Ligação ao núcleo (semanas, eventos, compras e balanço de verdade), progresso salvo, girar a câmera, personagem andando e as peças finais do Modelar.

## Cena do Modelar (rascunho/jogo 36e5dfe)

A cena passou a ter lotes por nível (`lotes.jogador.n1/n2/n3`) e a casa em três níveis. Nesta etapa o mundo usa só o terreno n1 (x -10 a 2, z -6 a 8) e a casa n1; os níveis 2 e 3 do terreno ficam para a etapa do patrimônio. A janela lateral direita (janela-4) saiu, a árvore seca saiu, a cerca ganhou ids pela posição (ex.: `cerca-frente-m1p5`) e entrou a tampa do vão da parede de trás (`casa-tampa`), que sai quando o cômodo de expansão existir.
