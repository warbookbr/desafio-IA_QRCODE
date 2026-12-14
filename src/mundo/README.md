# Mundo

A tela do jogo: o mundo em 2.5D (casa, pátio, rua e vizinhança), a câmera, o toque nos objetos e a interface por cima (barra do topo, balões e botões). Só mostra e orquestra; as regras do mês ficam no núcleo. Roadmap: [`ROADMAP.md`](ROADMAP.md).

## Pendente da etapa 2a

A 2a foi dividida ([plano da 2a.1](../../docs/frentes/planos/concluidos/2026-12-11_etapa-2a1_partida-e-rancho.md)). A 2a.1 entregou a partida do núcleo por trás da tela, a tela inicial, o rancho, a barra com quatro indicadores e a meta como régua, o cofrinho, "Melhorar este" e "Melhorar o conjunto" com os preços de `bens.json`, o resumo da semana, o balanço com "Começar o mês N", o save v2 e o "!" fora da barra. A 2a.2 ([plano](../../docs/frentes/planos/concluidos/2026-12-11_etapa-2a2_camera-grama-e-pacote.md)) trouxe o botão "Ver a rua" e "Ver a casa" com o atalho V e o corte com movimento reduzido, a tarefa provisória "Cortar a grama" no balão da grama e o pacote sem a cena inteira. A 2a.3 ([plano](../../docs/frentes/planos/concluidos/2026-12-12_etapa-2a3_micro-ondas-cerca-e-placa.md)) trouxe a compra do micro-ondas no balão do fogão, a cerca vendida só a frente ou toda, o texto da placa À venda com a entrada e o que falta, e a carga dos modelos que não trava a página. Fica para a 2a.4 o que o [guia de interface](../../docs/frentes/mundo-e-interface-guia.md) descreve e o código ainda não faz:

- **Câmera:** o botão de zoom (hoje o zoom é só pinça, roda e `+`/`-`), o toque duplo no chão vazio que aproxima e o marcador da plaquinha "À venda" quando a câmera está longe.
- **Resumo da semana:** a cena da geladeira e do armário e os rótulos embaixo de cada objeto (decisão 004, seção E).
- **Plaquinha "À venda":** o balão já diz a entrada e o que falta; a compra vem com o núcleo 7.
- **Tela do conjunto:** até quatro linhas de peças (decisão 004).
- **Reserva num objeto da casa.**
- **Micro-ondas, TV, cozinha e banheiro tocáveis** (o micro-ondas já se compra pelo balão do fogão).
- **Etapa 2b:** os eventos em balões (o urgente de exemplo não aparece mais ao avançar; o diálogo continua no código), o balão de oportunidade que expira no fim da semana, o botão de opção de evento em duas linhas com os ícones de necessidade e o "Ver detalhes", e o marcador sobre o telhado para objeto de dentro.

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Aponta para o roadmap da frente em `docs/frentes/` |
| `planos/` | Planos das etapas; os concluídos em `planos/concluidos/` |
| `dados/cena-referencia.json` | Cópia da cena de referência do Modelar (commit `63bcb6e`, com o interior aprovado e o micro-ondas): posição, giro e tamanho de cada peça, inclusive portas, janelas e móveis nas âncoras da casa, e os lotes do terreno n1 a n3 e da ala (única fonte das medidas) |
| `dados/cena-do-jogo.json` | Cópia enxuta de `cena-referencia.json` que o jogo leva no pacote: só a câmera e os itens da cena n1, sem os lotes n2 e n3, a ala e as notas; conferida por `testes/terrenos.test.js` |
| `dados/precos-dos-bens.json` | Cópia enxuta de `src/conteudo/dados/bens.json` (só os bens que o mundo usa, com o nome e o preço de cada nível, sem as origens), para o bundle; conferida por `testes/roteiro.test.js` |
| `dados/modelos.json` | Lista dos GLB de `public/modelos/` que o jogo pode pedir, no código (o manifesto, de 56 KB, não é baixado); gerada por `node tools/verificar_modelos.mjs --gerar-lista` e conferida pelo `verificar:modelos` |
| `dados/casa-interior.json` | Cores por nível da parede interna e do piso, as peças que só aparecem depois de compradas (o micro-ondas) e as peças que somem com a fachada |
| `regras/encaixes.js` | Encaixes do jogo (um por item da cena n1, de `cena-do-jogo.json`, com id estável entre terrenos: `carro`, `casa`, `garagem`, `placa-a-venda`), sem grama na pegada da casa, da ala ou da garagem, o terreno atual e a escolha do GLB por nível (`<peça>-n<nível>.glb`, depois `<peça>.glb`) |
| `regras/terrenos.js` | Terrenos n1 a n3 com ou sem a ala, montados da cena inteira (`cena-referencia.json`), as peças do pior caso e os GLB de cada cena; fica fora do pacote do jogo e serve aos testes e ao `verificar:modelos` |
| `regras/carga.js` | Ordem de carga dos GLB (a casa primeiro, depois por distância) e a fila com no máximo 4 pedidos ao mesmo tempo |
| `regras/luz.js` | Luz e cor das pranchas do Modelar: sRGB, ACES Filmic, ambiente, hemisfério e sol com sombra macia |
| `regras/objetos.js` | Objetos tocáveis de um terreno (`objetosDoTerreno`; o jogo usa o atual): alvos de cada um, grupos (cerca, janelas, portas), foco, ponto do balão e ordem da lista acessível |
| `regras/exemplos.js` | Textos dos balões e dados de exemplo que a partida ainda não traz: nomes e textos dos níveis (os preços daqui só valem sem bem no catálogo), balões (o do portão abre o rancho; o da placa À VENDA por terreno), lembrete e evento urgente (volta na 2b) |
| `regras/precos.js` | Preços da casa pelo catálogo do conteúdo (`bens.json`): objeto do mundo para bem, preço e nome de cada nível por alvo (paredes e piso, metade cada; a cerca, um módulo por metro) |
| `regras/roteiro.js` | Roteiro provisório do ano 1 (até o conteúdo 5): tarefa de cada semana, meta da vez e oferta de cada mês, do anexo da decisão 004; os três pratos e a ida ao Mercadão, com os preços do rascunho; as metas com preço de `bens.json`; a tabela de melhorias (preço por peça, nome com gênero, janelas só em conjunto) e a versão do roteiro, que entra no save |
| `regras/tela.js` | Estado da tela sobre a partida do núcleo (`nucleo/regras/partida.js`): tela inicial, números da barra, meta da vez, balão, foco, menu, lembretes, cofrinho, rancho, resumo da semana, cartão do balanço (com as linhas que somam o "Sobrou"), confirmação de "Recomeçar", recusas em reais e "Melhorar este" ou "Melhorar o conjunto" |
| `regras/camera.js` | Câmera: enquadramento pela barra medida (com a placa À VENDA e o alvo de 44 px dela na tela, fora do canto do botão de avançar), arrastar, aproximar, viajar até um objeto, limites, inércia, quando o interior aparece e a troca entre a vista da rua e a da casa |
| `regras/destaque.js` | Pulso do destaque do objeto em foco: poucos ciclos e para |
| `regras/qualidade.js` | Qualidade do desenho: sem placa de vídeo, menos pixels, sem antisserrilhado e sombra menor |
| `regras/balao.js` | Posição do balão ancorado, dentro da tela e abaixo da barra, e quanto o mundo desce para o balão caber acima do objeto |
| `regras/tema.js` | Cores da interface, todas da paleta v2, e os pares de texto e fundo que precisam de contraste 4,5:1 |
| `regras/paleta.js` | Cor e aspereza por nome da paleta v2 e o contraste entre duas cores |
| `regras/formato.js` | Dinheiro em texto (`R$ 3.240`) |
| `cena/materiais.js` | Materiais do guia v2 (MeshStandardMaterial, metal zero) e as cores de nível da parede interna e do piso |
| `cena/descarte.js` | Descarte de geometrias e materiais próprios (os da paleta e os do cache de GLB ficam) |
| `cena/pecas.js` | Peças de montar (caixa arredondada, cilindro com chanfro, esfera, tubo), fusão por material e ajuste ao tamanho do encaixe |
| `cena/formas.js` | Forma simples de cada encaixe, pelo nome da peça, ajustada ao tamanho |
| `cena/formas_casa.js` | Casa, tampa do vão da ala (parte baixa e alta), fachada, telhado, portas e janelas |
| `cena/formas_moveis.js` | Geladeira, fogão, mesa, cama e sofá, em três níveis |
| `cena/formas_patio.js` | Grama, cerca (três níveis), portão, canteiros, carro, árvore, arbusto, calçada e rua |
| `cena/formas_terreno.js` | Placa de grama, tufo de grama alta, terreno baldio, caminho com curva e portão de carro |
| `cena/formas_vizinhos.js` | Vizinha simples e os dois sobrados chiques |
| `cena/modelos.js` | Troca da forma simples pelo GLB do Modelar (lido por `compartilhado/visual/cena/carregar_modelo.js`), só no nível em uso; o cache lê cada arquivo uma vez, lembra a falha até a próxima troca de nível e solta o arquivo (geometria inclusive) quando nenhum encaixe o usa |
| `cena/montagem.js` | Montagem dos encaixes: a fila de carga no nível atual de cada um (pula o que já tem pedido em voo), as trocas de nível e o destruir que cancela a fila e descarta o cache |
| `cena/iluminacao.js` | Luz das pranchas aplicada: os nomes de `regras/luz.js` viram as constantes do Three.js no renderizador (saída, tom, exposição, sombra), o hemisfério, o sol e a intensidade do ambiente |
| `cena/mundo3d.js` | O mundo em Three.js: renderizador, luz e ambiente das pranchas (`regras/luz.js`), encaixes, carga aos poucos, destaque, telhado que some, toque e desenho sob demanda |
| `cena/controle_camera.js` | Arrastar, pinça, roda do mouse, setas do teclado e o atalho V (rua e casa) ligados à câmera de `regras/camera.js` |
| `iniciar.js` | Entrada do mundo: monta a interface por cima do mundo (ou da planta 2D), liga o estado de `regras/tela.js` à tela e salva a partida no `localStorage` a cada ação (save v2); o gancho de teste `window.__mundo.jogar(acao)` joga pela API da partida |
| `interface/dom.js` | Ajudantes de DOM: criar elemento, achar focáveis e prender o foco num diálogo |
| `interface/icones.js` | Ícones SVG próprios (dinheiro, saúde, energia, bem-estar, reserva, menu, sino e outros) |
| `interface/fontes.js` | Carrega a Nunito (OFL) da pasta `interface/fontes/nunito/` |
| `interface/fontes/nunito/` | Nunito 700 e 800, com `LICENSE` (OFL 1.1) e `terceiros.json` |
| `interface/barra.js` | Barra do topo: mês e semana, quatro indicadores (o chip do dinheiro, de largura fixa, com o cofrinho embaixo e que abre o cofrinho), a meta como régua, menu, som e lembretes (sem aria-live: a única região viva do mundo é o aviso rápido) |
| `interface/menu.js` | Painel do menu (som, a dificuldade da partida, recomeçar), o de lembretes e o do cofrinho (guardar e tirar) |
| `interface/balao.js` | Balão ancorado ao objeto: nível, "Melhorar este" e "Melhorar o conjunto", escolhas e fechar |
| `interface/dialogos.js` | Tela inicial (normal; tranquila e apertada em desenvolvimento), evento urgente (`alertdialog`, volta na 2b), resumo "O que mudou nesta semana" e cartão do balanço com "Começar o mês N" |
| `interface/rancho.js` | O rancho no Mercadão: o cartão da oferta, com "Deixar" e "Levar", uma pergunta por semana com os três pratos e o total, e no fim a lista das semanas com "Pagar R$ X"; tem botão de fechar e anuncia a troca de semana |
| `interface/objetos.js` | Botões invisíveis sobre os objetos do mundo, para o Tab e o leitor de tela (o da placa À VENDA recebe também o toque, com 44 px no mínimo), e o marcador de lembrete |
| `interface/planta.js` | Planta 2D sem WebGL: o lote visto de cima, as mesmas peças tocáveis e a lista de objetos |
| `interface/estilos/` | CSS da interface: `base.css` (medidas, botões, foco), `barra.css`, `balao.css`, `dialogos.css`, `planta.css` e `partida.css` (régua, cofrinho, tela inicial, rancho e resumo) |
| `testes/` | Testes do módulo; os de `testes/navegador/` rodam no projeto `navegador`, com Chromium (o mundo na página em quatro arquivos `mundo_*.test.js`, com as ajudas em `ajuda_mundo.js`) |
