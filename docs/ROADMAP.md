# Roadmap macro

Visão geral do jogo inteiro, dividida em **frentes**. Cada frente tem o seu próprio roadmap micro, com as etapas detalhadas, e anda em paralelo com as outras quando as dependências permitem.

## Frentes

| Frente | O que entrega | Depende de | Progresso | Roadmap micro |
|---|---|---|---|---|
| Base técnica | Vite, Three.js, gates, CI, harness e publicação no Pages | — | Concluída | [plano 001](plans/done/001_2026-12-10_base_e_gates.md) |
| Núcleo: o mês e a casa | Rodada mensal, renda, contas, balanço, consequências, melhorias da casa e o contrato dos minijogos | Base técnica | 2 de 6 etapas | [`src/nucleo/ROADMAP.md`](../src/nucleo/ROADMAP.md) |
| Conteúdo | Produtos genéricos com categoria e NOVA, preços de referência, textos educativos com fonte e imprevistos do mês | Base técnica | 1 de 4 etapas | [`src/conteudo/ROADMAP.md`](../src/conteudo/ROADMAP.md) |
| Minijogo: Compras em cartões | Compras do mês em 2D, simples, para fechar o primeiro ciclo jogável | Núcleo (etapa 1), Conteúdo (etapas 1 e 2) | 0 de 3 etapas | [`ROADMAP.md`](../src/minijogos/compras-em-cartoes/ROADMAP.md) |
| Minijogo: Corrida do carrinho | Compras do mês em 3D, pilotando o carrinho, com os vilões das promoções | Núcleo (etapa 1), Conteúdo (etapas 1 e 2) | 0 de 6 etapas | [`ROADMAP.md`](../src/minijogos/corrida-do-carrinho/ROADMAP.md) |
| Minijogo: Corredor da feira | Corrida sem fim pela feira, pegando in natura e desviando de ultraprocessados; recupera saúde | Núcleo (etapa 1), Conteúdo (etapa 1) | 0 de 3 etapas | [`ROADMAP.md`](../src/minijogos/corredor-da-feira/ROADMAP.md) |
| Minijogo: Jogo da memória | Pares de produto e grupo NOVA ou preço por quilo; recupera saúde ou dá desconto | Núcleo (etapa 1), Conteúdo (etapas 1 e 2) | 0 de 3 etapas | [`ROADMAP.md`](../src/minijogos/jogo-da-memoria/ROADMAP.md) |
| Minijogo: Tabuleiro de finanças | Dados, contas, imprevistos e investimentos; ensina reserva e juros e recupera dinheiro | Núcleo (etapa 1), Conteúdo (etapas 3 e 4) | 0 de 3 etapas | [`ROADMAP.md`](../src/minijogos/tabuleiro-de-financas/ROADMAP.md) |
| Modelos 3D | Peças geradas com o nos-modelar e exportadas em GLB | Base técnica | 0 de 4 etapas | [`docs/frentes/modelos-3d.md`](frentes/modelos-3d.md) |
| Sons | Receitas do nos-sonorizar tocadas no jogo, em `src/compartilhado/som/` | Base técnica | 0 de 3 etapas | [`docs/frentes/sons.md`](frentes/sons.md) |
| Evals e manutenção | Tarefas de manutenção para agentes, crítico visual, desempenho e histórico dos evals | Núcleo (etapa 2) | 0 de 4 etapas | [`docs/frentes/evals.md`](frentes/evals.md) |
| Vitrine | GIF, botão no README do projeto principal, revisão final e tags | Marco 1 | 0 de 3 etapas | [`docs/frentes/vitrine.md`](frentes/vitrine.md) |

## Marcos

Cada marco é um ponto em que o jogo pode ser mostrado.

| Marco | O que fica jogável | Frentes envolvidas |
|---|---|---|
| 1. Mês jogável | Um mês completo: renda, contas, compras em cartões e balanço com consequências | Núcleo (1 a 5), Conteúdo (1 e 2), Compras em cartões |
| 2. Mercado em 3D | A corrida do carrinho substitui as compras em cartões, que ficam como modo simples | Corrida do carrinho (1 a 3) |
| 3. Recuperação | Corredor da feira e jogo da memória recuperam saúde e dinheiro | Corredor da feira, Jogo da memória |
| 4. Finanças | Tabuleiro de finanças, com reserva e juros | Tabuleiro de finanças, Conteúdo (3 e 4) |
| 5. Acabamento | Modelos e sons em todos os minijogos, evals de manutenção e vitrine | Modelos 3D, Sons, Evals, Vitrine |

## Regras

- Cada frente mantém o seu roadmap micro; o progresso desta tabela é atualizado no merge de cada etapa.
- **Paralelismo:** até três frentes ativas ao mesmo tempo, cada uma com um plano ativo, numa worktree e branch próprias, com o seu PR e a sua revisão (ver [`FLUXO.md`](FLUXO.md)). Uma frente só começa uma etapa quando as dependências dela estão concluídas.
- **Minijogos são independentes:** um minijogo não importa outro; todos falam com o núcleo só pelo contrato definido na etapa 1 do núcleo.
- Mudou escopo ou ordem? Altere aqui e no roadmap micro e registre o motivo em `docs/decisoes/`.
