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

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Etapas do minijogo |
| `planos/` | Planos das etapas; os concluídos vão para `planos/concluidos/` |
