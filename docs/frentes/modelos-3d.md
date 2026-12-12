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

**Micro-ondas e parede translúcida** (resolvidas no [plano do interior n1 e do micro-ondas](planos/concluidos/2026-12-12_casa-n1-e-micro-ondas.md)): a pessoa usuária aceitou a terceira exceção ([decisão 005](../decisoes/005_2026-12-12_parede_translucida_do_banheiro.md)) de transparência, `parede-translucida` (`#E9E0CE`, opacidade 0,3), só nas divisórias do banheiro das casas `jogo-casa-jogador-n1` a `-n3`, no guia e no gate. Entraram as casas n1 a n3 e a geladeira n1 do interior aprovado (commit `dff48fe5` do Modelar) e o `micro-ondas.glb` com a âncora `ancora-micro-ondas` (commits `09ee2f969` e `63bcb6e4e`). O micro-ondas só aparece, e só é baixado, com o bem comprado; o botão de compra dele fica para a etapa 2a.3 do mundo. A geladeira n1 vem do commit `03c08aa7` e as casas do `09ee2f96`.

**Gramado sem manchas** (pedido da pessoa usuária em 2026-12-12): a placa `patio-placa.glb` tinha uma mancha clara que, repetida a cada 2 m, virava estampa. O jogo troca a peça da cena pela placa lisa (`PECAS_TROCADAS` em `src/mundo/regras/encaixes.js`). Como a `patio-placa-lisa.glb` do Modelar também tem a parte "mancha", as duas saíram da pasta e o gramado fica na forma simples, de uma cor só (`grama`) e rente (2 cm, para as pedras do caminho ficarem à vista). Se o gramado precisar de GLB de novo, o pedido ao Modelar é uma placa sem a mancha.

**Caminhos refeitos** (aprovados pela pessoa usuária em 2026-12-12, commit `94930b61` do Modelar): n1 com pedras soltas sobre grama, n2 com lajotas e junta de grama, n3 com piso contínuo e borda, 0,15 m de altura e sem as balizas de LED.

**Interior da casa** (pedido do autor ao Modelar; entregue no rascunho/jogo e trazido ao jogo no plano do interior n1):

- na cozinha, a pia embaixo da janela, a geladeira à esquerda e o fogão à direita;
- o sofá encostado na parede onde estava a pia, e a TV com o rack mais perto e de frente para ele;
- a geladeira n1 com quinas mais retas;
- as paredes do banheiro mais finas, até o teto e quase transparentes, com o material novo `parede-translucida` (alfa em torno de 0,3). A exceção de transparência vale só para as peças do banheiro e entra no gate dos modelos quando as peças chegarem.
