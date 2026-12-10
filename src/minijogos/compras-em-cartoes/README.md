# Minijogo: Compras em cartões

As compras do mês em 2D: a lista, as opções de cada item em cartões e o orçamento. É o primeiro minijogo, para fechar o ciclo do mês cedo. Depois da corrida do carrinho, continua como modo simples, útil em celular fraco e para quem prefere jogar sem 3D.

Andamento em [`ROADMAP.md`](ROADMAP.md).

## Estrutura do módulo

| Pasta | O que guarda |
|---|---|
| `regras/` | Regras do minijogo em JavaScript puro, testadas sem navegador |
| `cena/` ou `interface/` | O que o jogador vê e os controles |
| `robos/` | Robôs jogadores com estratégias fixas (eval de equilíbrio) |
| `testes/` | Testes do módulo |
| `planos/` | Planos das etapas; os concluídos em `planos/concluidos/` |

Fala com o núcleo só pelo contrato (ver [`src/nucleo/README.md`](../../nucleo/README.md)); não importa outro minijogo.

## Regras

Regras puras em `regras/`, valores e motivos no [plano da etapa 1](planos/2026-12-10_etapa-1_regras.md). Dinheiro em centavos inteiros; tudo o que as regras devolvem é congelado.

1. `criarPartida(estadoDoMes, { orcamentoCentavos })`: valida o estado pelo contrato e monta a lista com a `semente` dele. Devolve `{ ok: true, partida }` ou `{ ok: false, erros }`. Sem orçamento, usa o sugerido: o custo da lista planejada (em cada item, o cartão menos processado e mais barato) com 10% de folga, arredondado para cima ao real.
2. A lista tem de 6 a 8 das 11 necessidades de `regras/necessidades.js`, cada uma com 3 cartões (produto, grupo NOVA e preço de referência do conteúdo) e um em destaque. Toda lista tem de 2 a 4 promoções nos destaques: os dois de maior custo têm "leve 3 pague 2" (leva o triplo da lista e paga o dobro); as outras são "leve 3 pague 2" ou desconto de 20% ou 30%.
3. `escolher(partida, item, cartao)`: registra o cartão (ou `null` para pular). Nada é bloqueado pelo orçamento.
4. `avaliarPartida(partida)`: gasto, orçamento e estouro, gasto em comida e em ultraprocessados, saúde, estrelas e uma explicação curta por item (para a interface).
5. `resultadoDaPartida(partida)`: o resultado do contrato (`minijogo: "compras-em-cartoes"`), validado. O "leve 3 pague 2" vira duas linhas, as pagas e as levadas de graça (preço 0), para a soma fechar.

**Saúde:** cada item de comida vale +1 (in natura ou ingrediente culinário), 0 (processado) ou -1 (ultraprocessado ou pulado); a limpeza não conta; a variação é `round(10 × soma / itens de comida)`, de -10 a +10. **Estrelas:** lista completa, gasto dentro do orçamento e ultraprocessados até 20% do gasto em comida (exige ter comprado comida).

**Robôs** (`robos/robos_compras.js`): o da promoção pega toda promoção (sem promoção, o destaque); o comparador pega o menos processado e mais barato; o aleatório sorteia. Em 200 sementes, o da promoção fica com 1 estrela em todas e o comparador com 3 em todas; o aleatório fica no meio. `robos/eval.js` segue a convenção da frente de Evals.

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Etapas do minijogo |
| `regras/necessidades.js` | Catálogo das 11 necessidades: 3 cartões (produto e quantidade) e o destaque de cada uma; nível de processamento por grupo NOVA |
| `regras/lista.js` | Lista sorteada com a semente (itens, cartões com preço e custo, destaque e promoções), lista planejada e orçamento sugerido |
| `regras/partida.js` | Partida: cria pelo estado do mês, registra escolhas, avalia (gasto, estouro, saúde, estrelas) e monta o resultado do contrato |
| `regras/explicacoes.js` | Frase curta de cada escolha (grupo NOVA, conta da promoção, cartão mais barato) e formato em reais |
| `robos/robos_compras.js` | Robôs jogadores (promoção, comparador e aleatório) e `jogarComRobo` |
| `robos/eval.js` | Eval do minijogo para o executor dos evals: `avaliar({ semente })` com as métricas dos robôs em 200 sementes |
| `testes/apoio.js` | Estado do mês de exemplo e sementes dos testes |
| `testes/lista.test.js` | Mesma semente, mesma lista; cartões coerentes com o conteúdo; orçamento sugerido |
| `testes/promocao.test.js` | Promoções nos destaques e conta em centavos, também no resultado |
| `testes/partida.test.js` | Resultado válido pelo contrato, saúde, estrelas, estouro do orçamento e regras puras |
| `testes/explicacoes.test.js` | Explicação de cada escolha e formato em reais |
| `testes/robos.test.js` | Eval dos robôs (estrelas e saúde em 200 sementes) e formato do `robos/eval.js` |
| `planos/` | Planos das etapas; os concluídos vão para `planos/concluidos/` |
