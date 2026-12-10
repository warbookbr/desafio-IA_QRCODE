# AGENTS.md: guia para agentes de IA

Leia antes de alterar qualquer coisa. Vale para agentes de IA e para pessoas.

## O projeto

Jogo 3D no navegador (Three.js e Vite), publicado no GitHub Pages a partir desta branch. Detalhes do jogo em `docs/JOGO.md`; fases em `docs/ROADMAP.md`.

## Pastas

| Pasta | Faz | Não faz |
|---|---|---|
| `src/regras/` | Regras da partida: lista, orçamento, saúde, tempo, pontuação e nota final. JavaScript puro | Não importa Three.js, DOM nem áudio |
| `src/cena/` | Cena 3D, carrinho, câmera e colisões | Não decide pontuação nem preço |
| `src/interface/` | Placar, menus, nota final e controles por toque | Não contém regra de jogo |
| `src/som/` | Runtime do nos-sonorizar e as receitas de som | Não decide quando um evento acontece |
| `src/dados/` | Produtos, preços, grupos NOVA e o mapa do mercado, em JSON validado | Nada de dado pessoal |
| `public/modelos/` | Modelos 3D exportados do nos-modelar (GLB) | Não guarda a receita do modelo |
| `tests/` | Testes de unidade e de navegador | |
| `evals/` | Robôs jogadores, tarefas de manutenção e conferências visuais | |
| `tools/` | Harness: jogar uma partida sem tela, screenshots, erros do console | Não faz parte do jogo publicado |

## Regras

1. **Especificação antes do código:** toda fase tem plano em `docs/plans/` com critérios de aceite "dado, quando, então", e cada critério tem teste ou eval.
2. **Regras separadas da cena:** tudo que decide o resultado da partida fica em `src/regras/` e é testado sem navegador.
3. **Nomes em português**, como no projeto principal.
4. **Sem dado pessoal e sem marca real:** só descrições genéricas de produtos.
5. **Peso limitado:** a página publicada tem limite de tamanho, conferido no gate.
6. **Semente fixa** para tudo que é sorteado.
7. **Fluxo de cada fase** em `docs/FLUXO.md`: teste que falha primeiro, PR, revisão independente e registro em `docs/USO_DA_IA.md`.
8. **Nunca** pule o gate com `--no-verify` nem afrouxe um eval para ele passar.

## Comandos

Ainda não existem; entram na Fase 0b (ver `docs/ROADMAP.md`).
