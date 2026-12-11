# Mundo

A tela do jogo: o mundo em 2.5D (casa, pátio, rua e vizinhança), a câmera, o toque nos objetos e a interface por cima (barra do topo, balões e botões). Só mostra e orquestra; as regras do mês ficam no núcleo. Roadmap: [`ROADMAP.md`](ROADMAP.md).

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Aponta para o roadmap da frente em `docs/frentes/` |
| `planos/` | Planos das etapas; os concluídos em `planos/concluidos/` |
| `dados/cena-referencia.json` | Cópia da cena de referência do Modelar: posição, giro e tamanho de cada peça (única fonte das medidas) |
| `dados/paleta-v2.json` | Cópia da paleta v2 do Modelar: 30 cores com a aspereza de cada uma |
| `dados/casa-interior.json` | Provisório até a casa nova do Modelar: peças de dentro e presas à casa (móveis, portas, janelas e rodapé) em coordenadas locais da casa, e as cores por nível da parede interna e do piso |
| `regras/encaixes.js` | Encaixes do mundo (um por peça dos dois arquivos de dados) e a escolha do GLB por nível (`<peça>-n<nível>.glb`, depois `<peça>.glb`) |
| `regras/objetos.js` | Objetos tocáveis: alvos de cada um, grupos (cerca, janelas, portas), ponto do balão e ordem da lista acessível |
| `regras/exemplos.js` | Dados de exemplo fixos: medidores, níveis e preços das melhorias, balões, lembrete, evento urgente e balanço |
| `regras/tela.js` | Estado da tela: balão, foco, menu, lembretes, urgente que pausa, cartão do balanço, semanas e melhorar este ou todos |
| `regras/camera.js` | Câmera: enquadramento pela barra medida, arrastar, aproximar, viajar até um objeto, limites, inércia e quando o interior aparece |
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
| `cena/formas_casa.js` | Casa, tampa do vão de trás, fachada, telhado, portas, janelas e rodapé |
| `cena/formas_moveis.js` | Geladeira, fogão, mesa, cama e sofá, em três níveis |
| `cena/formas_patio.js` | Grama, cerca (três níveis), portão, canteiros, carro, árvore, arbusto, calçada e rua |
| `cena/formas_terreno.js` | Placa de grama, tufo de grama alta, terreno baldio, caminho com curva e portão de carro |
| `cena/formas_vizinhos.js` | Vizinha simples e os dois sobrados chiques |
| `cena/modelos.js` | Troca da forma simples pelo GLB do Modelar, com os materiais do guia v2 |
| `cena/mundo3d.js` | O mundo em Three.js: renderizador, luz e ambiente do guia, encaixes, destaque, telhado que some, toque e desenho sob demanda |
| `cena/controle_camera.js` | Arrastar, pinça, roda do mouse e setas do teclado ligados à câmera de `regras/camera.js` |
| `iniciar.js` | Entrada do mundo: monta a interface por cima do mundo (ou da planta 2D) e liga o estado de `regras/tela.js` à tela |
| `interface/dom.js` | Ajudantes de DOM: criar elemento, achar focáveis e prender o foco num diálogo |
| `interface/icones.js` | Ícones SVG próprios (dinheiro, saúde, energia, bem-estar, reserva, menu, sino e outros) |
| `interface/fontes.js` | Carrega a Nunito (OFL) da pasta `interface/fontes/nunito/` |
| `interface/fontes/nunito/` | Nunito 700 e 800, com `LICENSE` (OFL 1.1) e `terceiros.json` |
| `interface/barra.js` | Barra do topo: mês e semana, medidores com aria-live, menu, som e lembretes |
| `interface/menu.js` | Painel do menu (som, dificuldade de exemplo, recomeçar) e o de lembretes |
| `interface/balao.js` | Balão ancorado ao objeto: nível, melhorar este ou todos, escolhas e fechar |
| `interface/dialogos.js` | Evento urgente (pausa o jogo) e cartão do balanço do mês |
| `interface/objetos.js` | Botões invisíveis sobre os objetos do mundo, para o Tab e o leitor de tela, e o marcador de lembrete |
| `interface/planta.js` | Planta 2D sem WebGL: o lote visto de cima, as mesmas peças tocáveis e a lista de objetos |
| `interface/estilos/` | CSS da interface: `base.css` (medidas, botões, foco), `barra.css`, `balao.css`, `dialogos.css` e `planta.css` |
| `testes/` | Testes do módulo; os de `testes/navegador/` rodam no projeto `navegador`, com Chromium |
