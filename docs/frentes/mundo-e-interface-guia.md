# Guia de interface do jogo

Como a interface do jogo se parece e se comporta. Vale para a tela do mundo (`src/mundo/`) e para os minijogos, que seguem este guia para parecerem o mesmo jogo. As cores saem todas da paleta v2 do Modelar (`src/compartilhado/visual/paleta.json`); os valores vivem em código, num lugar só: `src/mundo/regras/tema.js` (cores) e `src/mundo/interface/estilos/base.css` (medidas). Se mudar algo aqui, mude lá também, e o contrário.

Regra geral: **o mundo ocupa a tela inteira e a interface fica por cima dele, pequena e arredondada**. Nada de página com rolagem: tudo cabe na tela de 360x640 até 1920x1080.

## Tipografia

- Fonte: **Nunito** 700 e 800 (SIL Open Font License 1.1), copiada em `src/mundo/interface/fontes/nunito/` com `LICENSE` e `terceiros.json` (regra 10 do AGENTS). Se ela não carregar, a pilha cai em `ui-rounded, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
- Pesos: 800 em títulos, números e botões; 700 no texto corrido. Não use peso abaixo de 700 por cima do mundo (fica fino sobre a cena).

| Uso | Variável | Tamanho |
|---|---|---|
| Detalhe de botão, legenda, aviso pequeno | `--t-pequeno` | 13 px |
| Texto de balão e de botão | `--t-base` | 15 px |
| Números da barra no celular | `--t-medio` | 17 px |
| Título de balão e de cartão | `--t-titulo` | 20 px |
| Título de diálogo grande | `--t-grande` | 24 px |

## Cores

Todas da paleta v2, menos o branco puro (`#FFFFFF`) do texto sobre azul e do anel de foco. Texto sobre fundo tem contraste de pelo menos 4,5:1; o teste `src/mundo/testes/cores.test.js` confere cada par.

| Papel | Variável CSS | Cor da paleta | Hex |
|---|---|---|---|
| Fundo de balão, barra e cartão | `--cor-superficie` | branco-quente | `#F5F2EB` |
| Fundo de botão secundário, faixas | `--cor-superficie-suave` | creme | `#E9E0CE` |
| Borda | `--cor-borda` | bege | `#D3C2A3` |
| Texto | `--cor-texto` | carvao | `#2C2B2D` |
| Texto de apoio (nível, detalhe) | `--cor-texto-suave` | madeira-escura | `#634632` |
| Botão primário | `--cor-primario` / `--cor-primario-escuro` | azul / azul-escuro | `#3D6FC4` / `#2E4C80` |
| Urgente | `--cor-urgente` | telha-escura | `#86453A` |
| Destaque (objeto em foco, lembrete) | `--cor-destaque` | amarelo | `#DDB04E` |
| Ganho / perda | `--cor-positivo` / `--cor-negativo` | folha-escura / vermelho | `#3A5A38` / `#BE544F` |
| Indicadores: dinheiro (com o cofrinho), saúde, energia, bem-estar | `--cor-dinheiro` ... | folha, vermelho, amarelo, lilas, azul | |

Nunca use cor fora da paleta. Para um tom mais claro, use a cor clara vizinha da paleta (creme, agua-clara, grama-clara), não uma transparência inventada; na interface, a única transparência é o vidro da barra (`--vidro`, branco-quente a 92%). No mundo, só a tela de sombreamento e o plástico da estufa da horta ([decisão 003](../decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md)) e as divisórias do banheiro da casa (`parede-translucida`, [decisão 005](../decisoes/005_2026-12-12_parede_translucida_do_banheiro.md)) são transparentes.

## Cantos, sombras e espaços

- Cantos: `--raio-p` 12 px (chips, alvos da planta), `--raio-m` 16 px (botões, caixas internas), `--raio-g` 22 px (balões, barra, diálogos). Pílula (`999px`) só em chip e contador.
- Sombras: `--sombra-1` (barra, botões flutuantes, chips) e `--sombra-2` (balão, diálogo). Sombra sempre para baixo, em carvão com pouca opacidade.
- Espaços: passos de 4 px (`--esp-1` 4, `--esp-2` 8, `--esp-3` 12, `--esp-4` 16, `--esp-5` 24). Margem da tela: 12 px no celular, 16 px no computador.
- Alvo de toque: no mínimo **44 x 44 px** (`--alvo`), inclusive ícones e o marcador "!".

## Botões

- **Primário**: fundo azul, texto branco, sombra interna azul-escuro embaixo (parece apertável). Um por balão ou diálogo, para a ação principal ("Melhorar", "Começar o mês 2").
- **Secundário**: fundo creme, texto carvão, borda bege. Para as outras escolhas e "Fechar".
- **Desligado** (ex.: "Faltam R$ 1.757"): fundo creme, texto carvão e borda bege tracejada, sem transparência, para o que falta continuar legível (4,5:1).
- **Ícone**: 44 px, fundo transparente ou creme; sempre com `aria-label`.
- **Avançar semana**: o maior botão da tela, embaixo à direita, primário, com uma linha de detalhe ("Para a semana 3"). Desligado enquanto o jogo está pausado.
- Texto do botão: verbo + objeto e, se custa, o preço entre parênteses: "Melhorar o conjunto (R$ 900)". A segunda linha explica o que acontece ("Nível 2: Reta e pintada") ou o que falta ("Faltam R$ 1.200").
- Foco do teclado: anel duplo (branco 3 px + carvão 3 px, `--anel-foco`), visível sobre qualquer fundo.

## Balões

- **Balão de objeto**: preso ao objeto, com a seta apontando para ele, e segue o objeto quando a câmera anda. Abre acima do objeto; se não couber, o mundo desce o necessário (na hora, sem animação com movimento reduzido). Tem título, uma ou duas linhas, até três botões e o "x" de fechar. Objetos melhoráveis mostram o nível ("Nível 1 de 3 · Velha", com três tracinhos) e no máximo dois botões de compra, "Melhorar este" e "Melhorar o conjunto" ([decisão 004](../decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md)): o do conjunto aparece com duas ou mais peças atrasadas e abre a tela do conjunto, que lista as peças em até quatro linhas.
- **Urgente**: no centro, por cima de um véu escuro, com a etiqueta "Urgente · o jogo está pausado" em telha-escura. É um `alertdialog`, e o foco vai para o título quando ele abre. Não fecha com Esc nem tocando fora: só escolhendo. O jogo para enquanto ele está aberto. Só eventos de saúde, quebra grave e segurança são urgentes.
- **Oportunidade**: balão de objeto que não pausa o jogo e some no fim da semana, com o aviso de que expira.
- **Opção de evento**: cada opção é um botão de duas linhas, a primeira com o que acontece hoje e a segunda com o que acontece ao longo do tempo. Ao lado, os ícones das necessidades (trabalho, comida, sono) mostram se cada uma fica melhor, igual ou pior. Um "Ver detalhes" abre as contas completas.
- **Cartão** (balanço do mês): no centro, com as linhas de dinheiro, três medidores, uma frase curta e o gancho para o mês seguinte; um botão primário para seguir ("Começar o mês 2").
- Esc fecha balão, menu e cartão; o foco volta para quem abriu. Sem nada aberto, ou com o urgente, Esc não mexe no foco.
- Pelo teclado, se o objeto focado está fora da tela, a câmera vai até ele antes de o balão abrir.

## Câmera e toque

Uma câmera só, alta e inclinada, sem girar, com zoom ([decisão 003](../decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md)).

- **De longe (ver a rua):** mostra a casa inteira com o telhado, a rua e os vizinhos.
- **De perto (ver a casa):** sobre a casa, o telhado some e as paredes da frente baixam, para mostrar os cômodos.
- **Zoom:** pinça no celular e roda do mouse no computador. O toque duplo aproxima só quando cai no chão vazio; num objeto, vale o toque simples.
- **Toque simples num objeto:** abre o balão na hora, sem esperar um possível segundo toque.
- **Botão "Ver a casa" e "Ver a rua":** alterna entre as duas vistas; o mesmo vale por um atalho de teclado. O zoom tem atalho e botão, para quem não usa pinça nem roda.
- **Movimento reduzido:** a troca entre as vistas é um corte, sem animação.
- **Marcador no telhado:** de longe, um objeto de dentro que pede atenção (um evento, um lembrete) mostra o marcador sobre o telhado. Tocar nele aproxima a câmera e abre o balão do objeto.
- **Plaquinha "À venda":** fica sempre visível nas áreas de expansão e abre a compra; de longe, ganha um marcador.

## Ícones

Ícones próprios em SVG (`src/mundo/interface/icones.js`), traço de 2 px arredondado, 24 px, na cor do texto ou branco sobre um círculo da cor do medidor. Um ícone por indicador (cifrão, coração, raio, rosto), o cofrinho dentro do dinheiro, mais calendário, menu, sino, som, fechar, avançar e melhorar. Ícone sozinho sempre tem nome acessível.

## Barra do topo

Uma faixa fina e arredondada: à esquerda "Mês 1 · Semana 2" com quatro pontinhos das semanas, no meio os quatro indicadores (ícone + número, com barrinha nos de 0 a 100): Dinheiro, com o cofrinho (a reserva) em letra menor embaixo do saldo e largura fixa, para os outros não se mexerem quando o saldo muda; Saúde; Energia; e Bem-estar ([decisão 004](../decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md)); à direita menu e som. No celular vira duas linhas (tempo e botões em cima, medidores embaixo); até 420 px o botão de som sai da barra (fica no menu, "Som do jogo") e os medidores ficam compactos, para tudo caber em 360 px. **A meta como régua:** a meta da vez é o próprio item. Embaixo dos indicadores, um pouco afastada deles, uma barra fina de 13 px, sem número dentro; embaixo dela, uma linha com "Meta ·", o ícone e o nome do item à esquerda e "R$ X de R$ preço" à direita. O valor guardado é o cofrinho. Nomes de meta curtos, que caibam numa linha (referência em `docs/referencias/meta-regua.png`). Os números da barra não ficam em `aria-live`: a única região `aria-live` anuncia o resumo da semana, ao avançar, para o leitor de tela não ouvir cada mudança. O sino dos lembretes fica logo abaixo, à esquerda, com o contador.

## Sem placa de vídeo

Com WebGL 2 mas sem placa de vídeo (renderizador de software, como SwiftShader ou llvmpipe), o mundo desenha com 3/4 dos pixels, sem antisserrilhado e com sombra de 1024 em vez de 2048, para cada quadro custar menos e o toque continuar respondendo (`src/mundo/regras/qualidade.js`).

## Sem WebGL

O mundo vira uma planta vista de cima, com as mesmas peças e os mesmos objetos tocáveis, e uma lista de objetos (ao lado no computador, embaixo no celular). A barra, os balões e os diálogos são os mesmos. Uma faixa avisa "Sem gráficos 3D (WebGL)". A planta também entra quando o navegador só tem WebGL 1 (o Three.js pede WebGL 2), quando o renderizador falha e quando o contexto do WebGL se perde no meio do jogo; nesses casos o Three.js nem chega a ser baixado, ou é desmontado. A lista diz o nível de cada objeto ("Cerca, nível 2 de 3").

## Peso dos modelos

Os GLB do Modelar ficam fora do limite de 1 MB do código, com orçamento próprio: até 1,5 MB no pior caso do que uma cena baixa e 4 MB guardados em `public/modelos/` (regra no [guia de estilo dos modelos](modelos-3d-estilo.md#orçamento)). O mundo abre com as formas simples e troca cada uma quando o arquivo chega: só o nível em uso, a casa primeiro e o resto aos poucos, com no máximo 4 pedidos ao mesmo tempo (`src/mundo/regras/carga.js`).

## Exemplos

Capturas em 2x, fora do git (geradas na etapa 1 do mundo, na pasta de rascunho da sessão): visão geral, balão da geladeira, balão da cerca, urgente, balanço e menu, no computador (1280x720) e no celular (390x844), e as mesmas telas sem WebGL. Para gerar de novo, suba o build (`npm run build` e `npx vite preview`) e abra nos dois tamanhos.
