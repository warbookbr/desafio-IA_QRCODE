# Frente: Modelos 3D

Peças geradas com o [nos-modelar](https://github.com/warbookbr/nos-modelar) e exportadas em GLB para `public/modelos/`. Estilo, paleta, orçamento e recebimento: [guia de estilo](modelos-3d-estilo.md).

| Etapa | Entrega | Depende de | Status | Plano |
|---|---|---|---|---|
| 1 | Estilo cartoon, paleta, orçamento de peso e gate que confere cada GLB | Base técnica, Núcleo 1 | Concluída | [plano](planos/concluidos/2026-12-10_etapa-1_estilo-e-gate-dos-modelos.md) |
| 2 | Guia de estilo v2 (ícone 3D adulto, paleta de 34 cores, sombreamento suave, normais calculadas na carga) e a casa e a vizinhança: casa com telhado removível, móveis, eletrodomésticos, janelas, paredes, cerca e portão em três níveis (`<peca>-n1` a `-n3`, mesma pegada), pátio, horta, carro, árvores, rua e três casas vizinhas; orçamento dos modelos separado do código (até 1,5 MB no pior caso de uma cena e 4 MB guardados, carregados aos poucos) | Etapa 1, Mundo e interface 1 | Concluída | [plano](planos/concluidos/2026-12-11_etapa-2_casa-e-vizinhanca.md) |
| 3 | Cômodos novos, melhorias novas (máquina de lavar, cortador), as peças novas da [decisão 004](../decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md) (temperos na janela, a cerca da frente separada, a fachada e o telhado em dois estados) e peças dos minijogos de cortar a grama e de férias | Etapa 2, Núcleo 7 | A fazer | — |
| 4 | Mercado (carrinho no estilo v2, prateleiras, caixa, embalagens e vilões) | Etapa 2, Corrida do carrinho 2 | A fazer | — |
| 5 | Corredor da feira: barracas, pista e alimentos | Etapa 2, Corredor da feira 2 | A fazer | — |

**Pronta quando:** cada modelo passou pelo crítico visual e o jogo segue dentro do limite de peso.

**Pendências da arrumação** (registradas na Arrumação 1, para a etapa 3): a expansão n3 na cena de referência do Modelar (`src/mundo/dados/cena-referencia.json`), que ainda não traz a horta e o fundo do terreno 3 como o jogo os monta.

**Pendência do micro-ondas** (aprovado pela autora em 2026-12-11): o bem `micro_ondas` já está em `bens.json` (R$ 300, na cozinha, nos três níveis), marcado sem modelo no mapa de encaixes. Falta trazer `micro-ondas.glb` do rascunho/jogo do Modelar (commit `09ee2f969`) e a âncora `ancora-micro-ondas` em (1,10; 1,12; -2,21), rotY 0, nos três níveis da cena de referência.

**Pendência da parede translúcida** (vista na etapa 2a.2 do mundo): as casas `casa-jogador-n1`, `-n2` e `-n3` do interior aprovado (commit `dff48fe5` do Modelar, e `63bcb6e4e` com a âncora do micro-ondas) usam o material `parede-translucida` (cor `#E9E0CE`, opacidade 0,3) nas divisórias do banheiro, a terceira exceção do guia v2 do Modelar. O gate dos modelos do jogo aceita só `tela-sombreamento` e `plastico-estufa`, e uma peça translúcida só numa peça. Para o interior n1 e o micro-ondas entrarem (etapa 2a.3 do mundo), a usuária precisa decidir: aceitar a terceira exceção no guia do jogo e no gate (com a entrada na paleta e as três casas em `transparentes.pecas`), ou pedir ao Modelar divisórias opacas.

**Interior da casa** (pedido do autor ao Modelar, para a etapa 3):

- na cozinha, a pia embaixo da janela, a geladeira à esquerda e o fogão à direita;
- o sofá encostado na parede onde estava a pia, e a TV com o rack mais perto e de frente para ele;
- a geladeira n1 com quinas mais retas;
- as paredes do banheiro mais finas, até o teto e quase transparentes, com o material novo `parede-translucida` (alfa em torno de 0,3). A exceção de transparência vale só para as peças do banheiro e entra no gate dos modelos quando as peças chegarem.
