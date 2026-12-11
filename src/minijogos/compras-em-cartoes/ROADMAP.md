# Minijogo: Compras em cartões

As compras do mês em 2D: a lista, as opções de cada item em cartões e o orçamento. É o primeiro minijogo, para fechar o ciclo do mês cedo. Depois da corrida do carrinho, continua como modo simples, útil em celular fraco e para quem prefere jogar sem 3D.

| Etapa | Entrega | Depende de | Status | Plano |
|---|---|---|---|---|
| 1 | Regras: lista sorteada com semente, opções por item, orçamento, saúde da compra e estrelas; robôs jogadores | Núcleo 1, Conteúdo 1 e 2 | Concluído | [etapa 1](planos/concluidos/2026-12-10_etapa-1_regras.md) |
| 2 | A tela nova da [decisão 004](../../../docs/decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md), no guia de interface, com teclado e toque: o rancho no Mercadão, sem o cartão de escolha (Marco 1): o cartão da oferta do mês com "Levar" e "Deixar" e as quatro perguntas ("Semana 1: o que a família vai comer?"), cada uma com "Prato simples", "Prato colorido" e "Comida prática"; regras novas dos pratos e da oferta (boa ou ruim), sem as estrelas | Etapa 1, Mundo e interface 2a, Conteúdo 5 | A fazer | — |
| 3 | Ligação ao núcleo pelo contrato, com os campos opcionais `semana`, `perecivel` e `praticidade`; no Marco 1, a compra pesa como hoje (gasto e cobertura da cesta) | Etapa 2 | A fazer | — |
| 4 | O cartão do começo do mês, "Mercadão" ou "Mercadinho da esquina", com as etiquetas da decisão 004 (Marco 2) | Etapa 3, Núcleo 6 (escolha do mês, mercadinho automático e despensa semanal) | A fazer | — |

**Pronta quando:** o rancho no Mercadão cabe em até seis toques e o robô que leva toda oferta paga mais que o que compara (Marco 1); e, com a etapa 4 e o núcleo 6, nenhum plano de compra domina os outros entre Mercadão e Mercadinho da esquina (o robô do mês joga pelo menos seis meses). As estrelas da etapa 1 saem com a etapa 2 (decisão 004).
