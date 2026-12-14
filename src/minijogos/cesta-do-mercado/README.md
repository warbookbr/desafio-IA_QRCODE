# Minijogo: Cesta do mercado

A cesta fica embaixo da tela e o jogador a arrasta para os lados (dedo no celular, mouse no computador) para pegar os itens da lista que caem do alto e desviar das tentações de compra. Ideia da pessoa usuária, registrada na [decisão 006](../../../docs/decisoes/006_2026-12-14_minijogo_cesta_do_mercado.md).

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

Ainda sem código.
