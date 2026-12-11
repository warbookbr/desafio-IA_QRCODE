# Frente: Mundo e interface

A tela do jogo: o mundo em 2.5D (casa, pátio, rua e vizinhança), a câmera, o toque nos objetos e a interface por cima (barra do topo, balões e botões). As regras ficam no núcleo; esta frente só mostra e orquestra. Decisões de origem: [decisão 002](../decisoes/002_2026-12-10_fazendinha_2_5d.md) e, para a divisão da etapa 2, a câmera e o loop da semana, [decisão 003](../decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md).

| Etapa | Entrega | Depende de | Status | Plano |
|---|---|---|---|---|
| 1 | Protótipo jogável com formas simples: cena com os encaixes nas medidas do Modelar, luz e cores do guia v2, câmera, toque nos objetos, barra do topo, balões e "Avançar semana"; guia de interface (tipografia, ícones, botões, balões) | Núcleo 4 | Concluído (PR #21) | [plano](../../src/mundo/planos/concluidos/2026-12-10_etapa-1_prototipo.md) |
| 2a | Fatia mínima do Marco 1, sem eventos: o módulo puro de partida no núcleo (`src/nucleo/regras/partida.js`, máquina de estados da semana e registro de ações); a barra com os números reais; as compras do mês abertas pelo portão; as melhorias pelo adaptador de bens (as do núcleo 4 no formato `{ id: nivel }`); a reserva num objeto da casa; a tarefa provisória "Cortar a grama"; "Avançar semana"; o balanço como cartão e "Começar o mês 2"; o save com registro de ações (`casa-em-dia.progresso.v2`, gravado a cada ação); a dificuldade normal fixa; a meta da vez; a câmera de rua e casa; o retorno visual mínimo; um teste de navegador que joga um mês inteiro pela API da partida | Etapa 1, Núcleo 5 | A fazer | — |
| 2b | Eventos em balões nos três tipos (urgente, leve e oportunidade), com o botão de opção em duas linhas e os ícones de necessidade, e o marcador no telhado | Etapa 2a, Núcleo 6 | A fazer | — |
| 3 | Menu, começo do jogo com dificuldade, metas e tutorial do primeiro mês (com a agenda roteirizada do núcleo 6) | Etapa 2b, Núcleo 7 | A fazer | — |
| 4 | Animações e efeitos (peça nova aparecendo, mês virando); as peças finais do Modelar já entraram nos encaixes pelos Modelos 3D 2 | Etapa 2a | A fazer | — |

**Guia de interface:** [mundo-e-interface-guia.md](mundo-e-interface-guia.md) (tipografia, cores, botões, balões, câmera e toque e ícones; os minijogos seguem o mesmo guia).

**Pronta quando:** o jogador entende o que fazer sem ler instrução longa, tudo cabe na tela sem rolagem no celular e no computador, e trocar a forma simples pela peça final não muda nada além do visual.

**A etapa 2a toca o núcleo:** o módulo de partida fica em `src/nucleo/regras/`, porque é regra pura. Por isso a 2a não roda junto com uma etapa do núcleo, e a etapa 6 do núcleo começa depois dela.
