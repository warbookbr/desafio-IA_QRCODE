# Frente: Mundo e interface

A tela do jogo: o mundo em 2.5D (casa, pátio, rua e vizinhança), a câmera, o toque nos objetos e a interface por cima (barra do topo, balões e botões). As regras ficam no núcleo; esta frente só mostra e orquestra. Decisões de origem: [decisão 002](../decisoes/002_2026-12-10_fazendinha_2_5d.md) e, para a divisão da etapa 2, a câmera e o loop da semana, [decisão 003](../decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md).

| Etapa | Entrega | Depende de | Status | Plano |
|---|---|---|---|---|
| 1 | Protótipo jogável com formas simples: cena com os encaixes nas medidas do Modelar, luz e cores do guia v2, câmera, toque nos objetos, barra do topo, balões e "Avançar semana"; guia de interface (tipografia, ícones, botões, balões) | Núcleo 4 | Concluído (PR #21) | [plano](../../src/mundo/planos/concluidos/2026-12-10_etapa-1_prototipo.md) |
| 2a | Fatia mínima do Marco 1, sem eventos: o módulo puro de partida no núcleo (`src/nucleo/regras/partida.js`, máquina de estados da semana e registro de ações); a barra com os números reais; as compras do mês abertas pelo portão; as melhorias pelo adaptador de bens (as do núcleo 4 no formato `{ id: nivel }`); a reserva num objeto da casa; a tarefa provisória "Cortar a grama"; "Avançar semana"; o balanço como cartão e "Começar o mês 2"; o save com registro de ações (`casa-em-dia.progresso.v2`, gravado a cada ação); a dificuldade normal fixa, com tranquila e apertada "em desenvolvimento" na tela inicial; a barra com quatro indicadores e o cofrinho dentro do dinheiro; o balão de melhoria com "Melhorar este" e "Melhorar o conjunto" ([decisão 004](../decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md)); a meta da vez; a câmera de rua e casa; o retorno visual mínimo; um teste de navegador que joga um mês inteiro pela API da partida | Etapa 1, Núcleo 5 | 2a.1 e 2a.2 concluídas (PR #27 e #43), 2a.3 a fazer. Dividida em 2a.1 (partida, rancho, barra de quatro com a régua, cofrinho, melhorar este e o conjunto, resumo, balanço, save v2, tela inicial), 2a.2 (câmera de rua e casa, tarefa "Cortar a grama", teste de navegador em partes e pacote sem a cena inteira) e 2a.3 (plaquinha À venda com o marcador de longe e a tela do conjunto, cerca vendida só a frente ou toda, cena da geladeira e do armário no resumo, reserva num objeto da casa, lentidão depois de "pronta", toque duplo e botão de zoom, interior n1 e micro-ondas, cujas peças já entraram com a parede translúcida aceita (falta o botão de compra do micro-ondas), e o resto das pendências da arrumação) | [plano da 2a.1](planos/concluidos/2026-12-11_etapa-2a1_partida-e-rancho.md), [plano da 2a.2](planos/concluidos/2026-12-11_etapa-2a2_camera-grama-e-pacote.md) |
| 2b | Eventos em balões nos três tipos (urgente, leve e oportunidade), com o botão de opção em duas linhas e os ícones de necessidade, e o marcador no telhado | Etapa 2a, Núcleo 6 | A fazer | — |
| 3 | Menu, começo do jogo com dificuldade, metas e tutorial do primeiro mês (com o roteiro fixo do ano 1, do núcleo 6) | Etapa 2b, Núcleo 7 | A fazer | — |
| 4 | Animações e efeitos (peça nova aparecendo, mês virando); as peças finais do Modelar já entraram nos encaixes pelos Modelos 3D 2 | Etapa 2a | A fazer | — |

**Guia de interface:** [mundo-e-interface-guia.md](mundo-e-interface-guia.md) (tipografia, cores, botões, balões, câmera e toque e ícones; os minijogos seguem o mesmo guia).

**Pronta quando:** o jogador entende o que fazer sem ler instrução longa, tudo cabe na tela sem rolagem no celular e no computador, e trocar a forma simples pela peça final não muda nada além do visual.

**A etapa 2a toca o núcleo:** o módulo de partida fica em `src/nucleo/regras/`, porque é regra pura. Por isso a 2a não roda junto com uma etapa do núcleo, e a etapa 6 do núcleo começa depois dela.

**Pendência da cerca (revisão do PR da 2a.1):** a decisão 004 (seção H) vende a cerca "só a frente, 8 m, ou toda, 48 m"; o jogo vende módulo a módulo (R$ 60 cada) e o conjunto tem 52 módulos (R$ 3.120, contra R$ 2.880 dos 48 m). A meta do mês 3, "Cerca da frente" (R$ 480), não tem compra que a cumpra. Fica para a 2a.3, com a tela do conjunto.

**Pendência de desempenho (revisão do PR #33, Evals 7):** a página marca `data-estado="pronta"` antes de os GLB entrarem e, numa máquina lenta, responde devagar por alguns segundos (com a CPU reduzida em 6 e 12 vezes, o clique em "Normal" e a primeira leitura levaram 4,6 s e 7,3 s). Os testes de navegador esperam `window.__mundo.modelosProntos()`, então nenhum vigia essa demora. Fica para a 2a.3. Falta decidir se o "pronta" espera os modelos ou se a carga dos GLB sai da thread principal, com um teste que meça a resposta logo depois de "pronta".

**Pendências da arrumação** (registradas na Arrumação 1, para a etapa 2a; o que o guia descreve e o código ainda não faz está no [README do mundo](../../src/mundo/README.md#pendente-da-etapa-2a)):

- **Mapa encaixe para bem no mundo:** hoje a tabela de encaixes por bem está no conteúdo (`ENCAIXES_DO_MUNDO`, `encaixesDoBem`); a decisão 003 pede uma tabela só, no mundo, conferida por um teste entre módulos.
- **Paleta duplicada:** `src/mundo/regras/paleta.js` refaz a busca de cor por nome que já existe em `src/compartilhado/visual/regras/cores.js` (`corPorNome`); fica uma só, no compartilhado.
- **`cena-referencia.json` enxuta no build:** feito na 2a.2 (`cena-do-jogo.json` no pacote; os terrenos n2 e n3 em `terrenos.js`, fora dele).
- **TV, cozinha e banheiro tocáveis:** têm peça e nível, mas ainda não abrem balão.
- **Tarefas da decisão 004 para a 2a:** a meta como régua (a meta da vez é o item, barra fina de 13 px afastada dos indicadores, "Meta ·" com o ícone e o nome à esquerda e "R$ X de R$ preço" à direita, o chip do dinheiro de largura fixa); a plaquinha "À venda" com o que falta; o resumo "O que mudou nesta semana", com a cena da geladeira e do armário e os rótulos embaixo de cada objeto.
- **Defeitos vistos no jogo:** o marcador "!" aparece por cima do chip do bem-estar na barra, e a barra ainda mostra cinco indicadores.
- **Teste de um mês inteiro no navegador**, jogado pela API da partida (decisão 003, K).
- **Testes da câmera de rua e casa:** o botão, o atalho e o corte com movimento reduzido entraram na 2a.2; falta o toque duplo no chão vazio (2a.3).
