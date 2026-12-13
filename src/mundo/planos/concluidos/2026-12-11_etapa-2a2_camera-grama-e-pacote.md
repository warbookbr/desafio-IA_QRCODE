# Plano: Mundo e interface, etapa 2a.2: a câmera de rua e casa, a grama e o pacote mais leve

**Status:** Concluído (PR #43)
**Frente:** Mundo e interface · **Etapa:** 2a.2 (segunda parte da 2a)

## Objetivo

Dar ao jogador as duas vistas da [decisão 003](../../../../docs/decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md) (seção G), ver a rua e ver a casa, com um botão e um atalho; trazer a tarefa provisória "Cortar a grama", que gasta energia e dá bem-estar; e arrumar a casa por dentro do projeto: o teste de navegador mais lento dividido em partes e o pacote do jogo sem a cena inteira do Modelar.

## Divisão do resto da 2a

O pedido para a 2a.2 tinha também a plaquinha "À venda" com a tela do conjunto, a cena da geladeira no resumo, a reserva num objeto da casa, as pendências da cerca e da lentidão depois de "pronta", e o interior n1 aprovado com o micro-ondas. Tudo junto não cabe num PR revisável. Fica assim:

- **2a.2 (este plano):** a câmera de rua e casa (botão, atalho V, corte com movimento reduzido e os testes dela); a tarefa provisória "Cortar a grama" (botão no balão da grama, sem minijogo); o `mundo.test.js` dividido em quatro arquivos; o pacote sem a cena inteira do Modelar (`cena-referencia.json` sai do pacote, entra a cópia enxuta `cena-do-jogo.json`).
- **2a.3 (plano seguinte):** a plaquinha "À venda" nas expansões com o marcador de longe e a tela do conjunto, até quatro linhas de peças; a cerca vendida como na decisão 004 (só a frente ou toda) e a meta "Cerca da frente" com compra; a cena da geladeira e do armário no resumo, com os rótulos; a reserva num objeto da casa; a lentidão depois de "pronta"; o toque duplo no chão vazio e o botão de zoom; o interior n1 aprovado e o micro-ondas; e as outras pendências da arrumação (mapa encaixe para bem, paleta duplicada, TV, cozinha e banheiro tocáveis).

**Por que o interior n1 e o micro-ondas ficaram para a 2a.3:** as casas n1 a n3 do commit aprovado do Modelar (`dff48fe5`, e o micro-ondas em `09ee2f969` e `63bcb6e4e`) têm o material `parede-translucida` nas divisórias do banheiro. O gate dos modelos (`npm run verificar:modelos`) só aceita a tela de sombreamento e o plástico da estufa como translúcidos. Mudar o gate é mudança de estilo e precisa da decisão da usuária; sem a casa nova, a mesa, a cozinha e o micro-ondas novos ficam desencontrados das janelas e das âncoras da casa antiga (o teste das âncoras em `encaixes.test.js` reprova). Pendência registrada na frente Modelos 3D.

## Critérios de aceite

1. **Vista da rua e da casa.** Dada a partida aberta no celular ou no computador, quando a página fica pronta, então a câmera está na vista da casa (o telhado some e o interior aparece), e o botão "Ver a rua" fica no canto de baixo à esquerda, com 44 px ou mais e sem encostar no "Avançar semana"; quando a pessoa toca o botão (ou aperta V com o foco no mundo), então a câmera se afasta para a vista da rua (o telhado volta, a casa inteira continua na tela) e o botão vira "Ver a casa"; e quando toca de novo, então volta ao enquadramento da casa, mesmo depois de arrastar o mundo.
2. **Corte com movimento reduzido.** Dado o movimento reduzido ligado, quando a vista troca, então a câmera chega ao destino no quadro seguinte, sem animação; e dado o movimento normal, então ela anda aos poucos até parar no destino.
3. **Atalho só no mundo.** Dado o foco num botão da barra (o menu, por exemplo), quando a pessoa aperta V, então a câmera não se mexe.
4. **Cortar a grama.** Dada a etapa da semana (depois do rancho e antes do balanço), quando a pessoa toca "Cortar a grama" no balão da grama, então a partida gasta 8 de energia, dá até 3 de bem-estar (o que o teto do mês deixar), não mexe no dinheiro nem conta como minijogo, fecha o balão com o aviso "Grama cortada: energia −8, bem-estar +3." e põe as duas linhas no resumo da semana; e dada a grama já cortada na semana, o bem-estar do mês no teto, o rancho por fazer, o mês fechado, energia que não cobre ou um roteiro sem a tarefa, então a ação é recusada sem mudar nada, com um texto claro.
5. **Registro.** Dada uma partida com a grama cortada, quando ela é gravada e lida de novo, então a leitura refaz a mesma partida.
6. **Teste de navegador em partes.** Dado o antigo `src/mundo/testes/navegador/mundo.test.js`, quando ele é dividido, então ficam quatro arquivos (`mundo_enquadramento`, `mundo_balao`, `mundo_teclado` e `mundo_glb`) com as ajudas comuns em `ajuda_mundo.js`, nenhum teste se perde e as três partes do CI distribuem todos os arquivos, cada um numa parte só.
7. **Pacote sem a cena inteira.** Dado o build do jogo, quando ele é feito, então o pacote leva só `cena-do-jogo.json` (a câmera e os itens da cena n1, igual à cena de referência), nenhum arquivo do jogo importa `cena-referencia.json` nem `terrenos.js`, e o arquivo principal do pacote cai de 249,2 KB para cerca de 165 KB.

## Decisões

- **A vista da casa é o enquadramento inicial.** A câmera já começa perto, com o interior à mostra (o enquadramento da 2a.1). A vista da rua afasta 1,7 vez dessa distância, passando da folga em que o telhado volta (1,25). O alvo das duas é o do enquadramento (`alvoBase`), por isso voltar para a casa desfaz o arrasto.
- **O botão diz para onde vai** ("Ver a rua" na casa, "Ver a casa" na rua), como no guia. Ele acompanha também o zoom pela pinça ou pela roda: passou da folga, vira "Ver a casa".
- **O atalho é V e vale só com o foco no mundo**, como as setas e o `+` e `-`: assim não pega a letra digitada no campo do cofrinho.
- **A grama é uma ação da partida (`cortarGrama`)**, aplicada no núcleo como um resultado de recuperação sem dinheiro e sem comida, com o custo e o ganho no roteiro (`cortarGrama: { nome, energia, bemEstar }`). Uma vez por semana, para não virar um botão de bem-estar infinito. Os números (8 de energia e 3 de bem-estar) são provisórios, dentro da faixa pedida (5 a 10 de energia).
- **Os terrenos n2 e n3 e a ala** saem de `encaixes.js` para `terrenos.js`, que lê a cena inteira e fica fora do pacote; `objetosDoTerreno` recebe a lista de encaixes em vez do número do terreno.

## Como fazer

1. Testes que falham primeiro: `src/nucleo/testes/partida.test.js` (grama), `src/mundo/testes/tela.test.js` (grama na tela), `src/mundo/testes/camera.test.js` (vistas) e `src/mundo/testes/terrenos.test.js` (cena enxuta).
2. `partida.js` com `cortarGrama`; o roteiro e o balão da grama; `camera.js` com as vistas; `mundo3d.js`, `controle_camera.js` e `iniciar.js` com o botão e o atalho.
3. `terrenos.js` e `cena-do-jogo.json`; `verificar_modelos.mjs` lê o pior caso de `terrenos.js`.
4. Divisão do `mundo.test.js` e os testes de navegador da vista.
5. `npm run foto` da rua e da casa no celular e no computador.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [x] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1 a 3 | `src/mundo/testes/camera.test.js` e `src/mundo/testes/navegador/mundo_teclado.test.js` |
| 4 e 5 | `src/nucleo/testes/partida.test.js` e `src/mundo/testes/tela.test.js` |
| 6 | `tests/unidade/ci.test.js` (as três partes cobrem todos os arquivos de navegador) |
| 7 | `src/mundo/testes/terrenos.test.js` e o build |

## Avaliação dos textos (sem leitor independente)

| Texto | O que um leigo entende | Problema | Ficou |
|---|---|---|---|
| "Ver a rua" / "Ver a casa" | Afastar para ver a rua / voltar para dentro de casa | Nenhum | Novo |
| "Cortar a grama" | Cortar a grama agora | O antigo "Cortar a grama no sábado" prometia um dia que o jogo não tem | Novo, no balão da grama |
| "Cortar gasta 8 de energia e dá 3 de bem-estar, uma vez por semana." | Quanto custa e quanto rende | Nenhum | Novo |
| "Grama cortada: energia −8, bem-estar +3." | O que mudou | Nenhum | Novo, no aviso rápido |
| "A grama já foi cortada nesta semana." | Só dá uma vez por semana | Nenhum | Novo |

## Ajustes da revisão do PR #43

- **Vista guardada na câmera:** a câmera guarda a vista escolhida (`vista: "casa" | "rua"`) em vez de deduzir pela distância. Em celular deitado a rua bate no limite de 110 antes da folga do interior; com a vista guardada, o telhado volta e o botão troca mesmo assim. O zoom pela pinça ou pela roda ainda troca a vista pela folga. Telas deitadas (568x320, 640x360, 667x375 e 740x360) entraram em `camera.test.js`, e a de 640x360 no teste de navegador.
- **Testes da vista em um ou dois quadros:** o corte com movimento reduzido e o V fora do mundo são conferidos pela vista, pelo texto do botão e pelo telhado depois de um ou dois quadros, sem espera longa.
- **V no botão da vista e tecla segurada:** o botão da vista conta como foco no mundo, e o V repetido (`evento.repeat`) não troca de novo.
- **A grama é tarefa da casa, não minijogo:** entra no mês por `aplicarTarefa` (núcleo), em `mes.tarefas`, sem lançamento de dinheiro nem resultado de minijogo. Com o bem-estar do mês no teto é recusada sem gastar energia ("A grama já está em dia: o bem-estar deste mês chegou ao máximo."); com ganho parcial, o aviso mostra o valor real, e o balão diz "até 3 de bem-estar". Sem energia, a tela diz "Falta energia para cortar a grama: custa X e você tem Y."
- **Registro:** o teste compara a partida refeita inteira e passa por `gravarPartida` e `lerPartida`.
- **Pacote:** a varredura de imports cobre todo o `src/` fora dos testes, e o `verificar:peso` limita o arquivo principal sem 3D a 200 KB (`limitePrincipalBytes` em `peso.config.json`).
