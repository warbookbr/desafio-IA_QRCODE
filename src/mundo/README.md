# Mundo

A tela do jogo: o mundo em 2.5D (casa, pátio, rua e vizinhança), a câmera, o toque nos objetos e a interface por cima (barra do topo, balões e botões). Só mostra e orquestra; as regras do mês ficam no núcleo. Roadmap: [`ROADMAP.md`](ROADMAP.md).

## Pendente da etapa 2a

O [guia de interface](../../docs/frentes/mundo-e-interface-guia.md) já descreve, e o código ainda não faz (etapa 2a, salvo onde diz outra):

- **Câmera de rua e casa:** o botão "Ver a casa" e "Ver a rua" com o atalho de teclado, o botão de zoom (hoje o zoom é só pinça, roda e `+`/`-`), o toque duplo no chão vazio que aproxima, as paredes da frente que baixam de perto e a troca de vista como corte com movimento reduzido; o marcador da plaquinha "À venda" quando a câmera está longe.
- **Barra do topo:** os quatro indicadores da [decisão 004](../../docs/decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md), com o cofrinho dentro do dinheiro e o chip do dinheiro de largura fixa (hoje a barra ainda mostra cinco, com a reserva à parte); a meta como régua (barra fina de 13 px, "Meta ·" com o ícone e o item, e "R$ X de R$ preço"); os números reais da partida no lugar dos de exemplo.
- **Defeito visto no jogo:** o marcador "!" dos lembretes aparece por cima do chip do bem-estar na barra.
- **Resumo da semana:** o cartão "O que mudou nesta semana", com a cena da geladeira e do armário e os rótulos embaixo de cada objeto (decisão 004, seção E); a região viva única anuncia hoje os avisos curtos, e o resumo de verdade, ao avançar a semana, vem com o módulo de partida.
- **Plaquinha "À venda":** abre a compra com o que falta (com o núcleo 7).
- **Balão de melhoria:** no máximo dois botões, "Melhorar este" e "Melhorar o conjunto", e a tela do conjunto com até quatro linhas de peças (decisão 004); hoje o balão diz "Melhorar todos".
- **Etapa 2b:** o balão de oportunidade que expira no fim da semana, o botão de opção de evento em duas linhas com os ícones de necessidade e o "Ver detalhes", e o marcador sobre o telhado para objeto de dentro.

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Aponta para o roadmap da frente em `docs/frentes/` |
| `planos/` | Planos das etapas; os concluídos em `planos/concluidos/` |
| `dados/cena-referencia.json` | Cópia da cena de referência do Modelar (commit `18aa62c`): posição, giro e tamanho de cada peça, inclusive portas, janelas e móveis nas âncoras da casa, e os lotes do terreno n1 a n3 e da ala (única fonte das medidas) |
| `dados/modelos.json` | Lista dos GLB de `public/modelos/` que o jogo pode pedir, no código (o manifesto, de 56 KB, não é baixado); gerada por `node tools/verificar_modelos.mjs --gerar-lista` e conferida pelo `verificar:modelos` |
| `dados/casa-interior.json` | Cores por nível da parede interna e do piso, e as peças que somem com a fachada |
| `regras/encaixes.js` | Encaixes do mundo (um por item da cena, com id estável entre terrenos: `carro`, `casa`, `garagem`, `placa-a-venda`), terrenos n1 a n3 com ou sem a ala (no lugar da tampa do vão), sem grama na pegada da casa, da ala ou da garagem, o terreno atual, a escolha do GLB por nível (`<peça>-n<nível>.glb`, depois `<peça>.glb`) e as peças do pior caso da cena |
| `regras/carga.js` | Ordem de carga dos GLB (a casa primeiro, depois por distância) e a fila com no máximo 4 pedidos ao mesmo tempo |
| `regras/luz.js` | Luz e cor das pranchas do Modelar: sRGB, ACES Filmic, ambiente, hemisfério e sol com sombra macia |
| `regras/objetos.js` | Objetos tocáveis de um terreno (`objetosDoTerreno`; o jogo usa o atual): alvos de cada um, grupos (cerca, janelas, portas), foco, ponto do balão e ordem da lista acessível |
| `regras/exemplos.js` | Dados de exemplo fixos: medidores, níveis e preços das melhorias, balões (o da placa À VENDA por terreno), lembrete, evento urgente e balanço |
| `regras/tela.js` | Estado da tela: balão, foco, menu, lembretes, urgente que pausa, cartão do balanço, semanas e melhorar este ou todos |
| `regras/camera.js` | Câmera: enquadramento pela barra medida (com a placa À VENDA e o alvo de 44 px dela na tela, fora do canto do botão de avançar), arrastar, aproximar, viajar até um objeto, limites, inércia e quando o interior aparece |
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
| `cena/controle_camera.js` | Arrastar, pinça, roda do mouse e setas do teclado ligados à câmera de `regras/camera.js` |
| `iniciar.js` | Entrada do mundo: monta a interface por cima do mundo (ou da planta 2D) e liga o estado de `regras/tela.js` à tela |
| `interface/dom.js` | Ajudantes de DOM: criar elemento, achar focáveis e prender o foco num diálogo |
| `interface/icones.js` | Ícones SVG próprios (dinheiro, saúde, energia, bem-estar, reserva, menu, sino e outros) |
| `interface/fontes.js` | Carrega a Nunito (OFL) da pasta `interface/fontes/nunito/` |
| `interface/fontes/nunito/` | Nunito 700 e 800, com `LICENSE` (OFL 1.1) e `terceiros.json` |
| `interface/barra.js` | Barra do topo: mês e semana, medidores (sem aria-live: a única região viva do mundo é o aviso rápido), menu, som e lembretes |
| `interface/menu.js` | Painel do menu (som, dificuldade de exemplo, recomeçar) e o de lembretes |
| `interface/balao.js` | Balão ancorado ao objeto: nível, melhorar este ou todos, escolhas e fechar |
| `interface/dialogos.js` | Evento urgente (pausa o jogo; `alertdialog` com o foco no título) e cartão do balanço do mês |
| `interface/objetos.js` | Botões invisíveis sobre os objetos do mundo, para o Tab e o leitor de tela (o da placa À VENDA recebe também o toque, com 44 px no mínimo), e o marcador de lembrete |
| `interface/planta.js` | Planta 2D sem WebGL: o lote visto de cima, as mesmas peças tocáveis e a lista de objetos |
| `interface/estilos/` | CSS da interface: `base.css` (medidas, botões, foco), `barra.css`, `balao.css`, `dialogos.css` e `planta.css` |
| `testes/` | Testes do módulo; os de `testes/navegador/` rodam no projeto `navegador`, com Chromium |
