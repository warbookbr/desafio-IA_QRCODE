# Roadmap macro

Visão geral do jogo inteiro, dividida em **frentes**. Cada frente tem o seu próprio roadmap micro, com as etapas detalhadas, e anda em paralelo com as outras quando as dependências permitem.

## Frentes

| Frente | O que entrega | Depende de | Progresso | Roadmap micro |
|---|---|---|---|---|
| Base técnica | Vite, Three.js, gates, CI, harness e publicação no Pages | — | 1 de 1 etapas | [plano 001](plans/done/001_2026-12-10_base_e_gates.md) |
| Núcleo: o mês e a casa | Rodada mensal em semanas, renda, contas, balanço, consequências, bens em níveis, eventos, desgaste, dificuldade, bem-estar, metas, progressão e o contrato dos minijogos | Base técnica | 5 de 8 etapas | [`src/nucleo/ROADMAP.md`](../src/nucleo/ROADMAP.md) |
| Conteúdo | Produtos genéricos com categoria e NOVA, preços de referência, textos educativos com fonte, catálogo de eventos e preços dos bens, e os dados da decisão 004 (roteiro do ano 1, pratos, ofertas, conjuntos) | Base técnica | 4 de 5 etapas | [`src/conteudo/ROADMAP.md`](../src/conteudo/ROADMAP.md) |
| Mundo e interface | A tela do jogo em 2.5D: mundo, câmera de rua e casa, toque nos objetos, barra do topo, balões, o loop da semana, menu, dificuldade e tutorial | Núcleo (etapa 4) | 1 de 5 etapas | [`docs/frentes/mundo-e-interface.md`](frentes/mundo-e-interface.md) |
| Minijogo: Compras em cartões | Compras do mês em 2D, simples, para fechar o primeiro ciclo jogável: o rancho no Mercadão (a oferta do mês e uma pergunta por semana) e, no Marco 2, a escolha entre Mercadão e Mercadinho da esquina | Núcleo (etapa 1; etapa 6 para a escolha), Conteúdo (etapas 1, 2 e 5), Mundo e interface (etapa 2a) | 1 de 4 etapas | [`ROADMAP.md`](../src/minijogos/compras-em-cartoes/ROADMAP.md) |
| Minijogo: Corrida do carrinho | Compras do mês em 3D, pilotando o carrinho, com os vilões das promoções | Núcleo (etapa 1), Conteúdo (etapas 1 e 2) | 0 de 6 etapas | [`ROADMAP.md`](../src/minijogos/corrida-do-carrinho/ROADMAP.md) |
| Minijogo: Cesta do mercado | Compras no Mercadão arrastando a cesta para pegar a lista e desviar das tentações; começa depois da Mundo 2a.4 ([decisão 006](decisoes/006_2026-12-14_minijogo_cesta_do_mercado.md)) | Núcleo (etapa 1), Conteúdo (etapas 1 e 5), Compras em cartões | 0 de 3 etapas | [`ROADMAP.md`](../src/minijogos/cesta-do-mercado/ROADMAP.md) |
| Minijogo: Corredor da feira | Corrida sem fim pela feira, pegando in natura e desviando de ultraprocessados; recupera saúde | Núcleo (etapa 1), Conteúdo (etapa 1) | 0 de 3 etapas | [`ROADMAP.md`](../src/minijogos/corredor-da-feira/ROADMAP.md) |
| Minijogo: Jogo da memória | Pares de produto e grupo NOVA ou preço por quilo; recupera saúde ou dá desconto | Núcleo (etapa 1), Conteúdo (etapas 1 e 2) | 0 de 3 etapas | [`ROADMAP.md`](../src/minijogos/jogo-da-memoria/ROADMAP.md) |
| Minijogo: Cortar a grama | Grama de casa (bem-estar) e dos vizinhos com cortador (renda extra) | Núcleo (etapa 5; etapa 7 para os vizinhos) | 0 de 4 etapas | [`ROADMAP.md`](../src/minijogos/cortar-grama/ROADMAP.md) |
| Minijogo: Férias | Viagem da família conforme o dinheiro juntado; dá bem-estar | Núcleo (etapa 5), Conteúdo (etapa 4) | 0 de 3 etapas | [`ROADMAP.md`](../src/minijogos/ferias/ROADMAP.md) |
| Minijogo: Tabuleiro de finanças | Dados, contas, imprevistos e investimentos; ensina reserva e juros e recupera dinheiro | Núcleo (etapa 1), Conteúdo (etapas 3 e 4) | 0 de 3 etapas | [`ROADMAP.md`](../src/minijogos/tabuleiro-de-financas/ROADMAP.md) |
| Modelos 3D | Peças geradas com o nos-modelar e exportadas em GLB, no guia de estilo v2 | Base técnica | 2 de 5 etapas | [`docs/frentes/modelos-3d.md`](frentes/modelos-3d.md) |
| Sons | Receitas do nos-sonorizar tocadas no jogo, em `src/compartilhado/som/`; opcionais: o jogo funciona igual sem som | Base técnica | 1 de 3 etapas | [`docs/frentes/sons.md`](frentes/sons.md) |
| Evals e manutenção | Tarefas de manutenção para agentes, crítico visual, desempenho e histórico dos evals | Núcleo (etapa 2) | 4 de 7 etapas | [`docs/frentes/evals.md`](frentes/evals.md) |
| Vitrine | GIF, botão no README do projeto principal, revisão final e tags | Marco 1 | 0 de 3 etapas | [`docs/frentes/vitrine.md`](frentes/vitrine.md) |
| Arrumação | Links e documentos em dia, nome do jogo, gate de documentos, decisões em rascunho e pendências levadas às frentes donas | Modelos 3D 2 | 1 de 1 etapas | [`docs/frentes/arrumacao.md`](frentes/arrumacao.md) |

## Marcos

Cada marco é um ponto em que o jogo pode ser mostrado.

| Marco | O que fica jogável | Frentes envolvidas |
|---|---|---|
| 1. A casa jogável | A casa em 2.5D com formas simples e câmera de rua e casa; só a dificuldade normal (tranquila e apertada "em desenvolvimento"), com o roteiro fixo do ano 1 dando a meta da vez, a tarefa e a oferta de cada semana: "Avançar semana", o rancho no Mercadão aberto pelo portão (a única forma de comprar no Marco 1, sem o cartão de escolha; a compra pesa como hoje, no gasto e na cobertura da cesta), melhorias por peça ou conjunto, cofrinho, barra de quatro indicadores com a meta como régua e balanço do mês, com progresso salvo a cada ação; sem eventos em balões e sem os efeitos da comida na saúde e na energia | Núcleo (1 a 5), Mundo e interface (1 e 2a), Conteúdo (1 a 3 e 5), Compras em cartões (2 e 3: o rancho no Mercadão, sem o cartão de escolha) |
| 2. A vida acontece | Casa inicial em níveis, os eventos do roteiro do ano 1 em balões nos três tipos (o saco sorteado a partir do ano 2), bens em níveis com conjuntos, a escolha entre Mercadão e Mercadinho da esquina com o mercadinho automático e a despensa semanal (os efeitos da comida na saúde e na energia), desgaste, cortar a grama e renda extra, terreno 2 por acordo, saídas da dívida, curva de progressão, metas e tutorial | Núcleo (6 e 7), Mundo e interface (2b e 3), Conteúdo (4), Compras em cartões (4), Cortar a grama |
| 3. O visual final | Peças do Modelar no estilo v2 na casa e na vizinhança (entraram com os Modelos 3D 2), mais as peças novas, e as animações e efeitos do mundo (peça nova aparecendo, mês virando) | Modelos 3D (2 e 3), Mundo e interface (4) |
| 4. Mercado em 3D | A corrida do carrinho, com as compras em cartões como modo simples | Corrida do carrinho, Modelos 3D (4) |
| 5. Lazer e recuperação | Férias, corredor da feira e jogo da memória | Férias, Corredor da feira, Jogo da memória, Modelos 3D (5) |
| 6. Finanças e acabamento | Tabuleiro de finanças, sons, evals de manutenção e vitrine | Tabuleiro de finanças, Sons, Evals, Vitrine |

Mudança de visão em 2026-12-10: [decisão 002](decisoes/002_2026-12-10_fazendinha_2_5d.md). Loop da semana, bens em níveis, casa inicial e nova ordem das etapas em 2026-12-11: [decisão 003](decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md). Compras do mês, só a dificuldade normal, roteiro fixo do ano 1 e melhorias em conjunto, no mesmo dia: [decisão 004](decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md). Minijogo da cesta do mercado em 2026-12-14: [decisão 006](decisoes/006_2026-12-14_minijogo_cesta_do_mercado.md).

## Regras

- Cada frente mantém o seu roadmap micro; o progresso desta tabela é atualizado no merge de cada etapa.
- **Paralelismo:** até três frentes ativas ao mesmo tempo, cada uma com um plano ativo, numa worktree e branch próprias, com o seu PR e a sua revisão (ver [`FLUXO.md`](FLUXO.md)). Uma frente só começa uma etapa quando as dependências dela estão concluídas.
- **Minijogos são independentes:** um minijogo não importa outro; todos falam com o núcleo só pelo contrato definido na etapa 1 do núcleo.
- Mudou escopo ou ordem? Altere aqui e no roadmap micro e registre o motivo em `docs/decisoes/`.
