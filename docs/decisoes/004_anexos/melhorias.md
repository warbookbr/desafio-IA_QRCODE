# Melhorias do ano 1: em grupo, individuais ou as duas

Anexo da [decisão 004](../004_2026-12-11_compras_roteiro_e_melhorias.md): a proposta de melhorias do ano 1 (dificuldade normal, terreno 1). Onde diverge, vale a decisão: três categorias sem sobreposição (só conjunto, peça com conjunto, só individual) e os botões "Melhorar este" e "Melhorar o conjunto".
Preços de `src/conteudo/dados/bens.json` (branch `jogo`); o que não existe lá está marcado **[novo]** ou **[est]** (estimado).

## A regra em uma frase

Cada balão de melhoria tem **no máximo dois botões de compra**: "Melhorar este" e, quando faz sentido, "Melhorar o conjunto". Nunca uma lista de peças.

## Regra simples do "melhorar o conjunto"

1. O botão "Melhorar o conjunto" só aparece se **duas ou mais peças** do conjunto estão abaixo do próximo nível. Se só falta uma, o balão mostra só "Melhorar este".
2. O conjunto leva **todas as peças ao mesmo nível seguinte** e cobra **só as que faltam** (quem já comprou a geladeira nova não paga de novo).
3. **Desconto de 5% só quando o conjunto é uma obra só**, feita por uma equipe (pedreiro ou pintor): casa por fora, cerca inteira, paredes e piso. Faz sentido de verdade: uma visita, um orçamento.
4. **Sem desconto em loja** (cozinha, sala). Em troca, completar o conjunto dá uma **conquista visual** ("Cozinha completa", "Sala completa") e +2 de bem-estar uma vez. Isso evita ensinar que comprar mais é sempre economizar.
5. **Grupo fechado** quando as peças sozinhas não têm graça nem decisão (banheiro, janelas): só existe "Melhorar o banheiro".
6. O conjunto aparece como sugestão só se cabe no dinheiro mais o cofrinho; se não cabe, o botão fica cinza com o valor que falta (vira meta, não tentação).

## Tabela das melhorias do ano 1

Efeito: um ícone por item. Conta = economia por mês; Saúde, Energia, Bem-estar = pontos; "Para de quebrar" = tira eventos do roteiro; "Abre" = libera algo.

| Melhoria | Como se compra | Preço por nível (n1 / n2 / n3) | Abre | Efeito | Por que é divertido e leve |
|---|---|---|---|---|---|
| Temperos na janela **[novo]** | Individual | R$ 180 / R$ 350 [est] / R$ 700 [est] | - | Conta: R$ 20 a menos por mês | Primeira conquista do mês 1, barata e visível na janela da cozinha |
| Cortador de grama | Individual | R$ 450 (n1) | Grama dos vizinhos (renda extra) | Tarefa da grama cai de 10 para 5 de energia | Ferramenta que paga a si mesma; ensina investimento |
| Cerca | **Os dois**: "Cerca da frente" (8 m) ou "Cerca toda" (48 m) | R$ 60/m n2, R$ 120/m n3. Frente n2 R$ 480; toda n2 R$ 2.880, com 5% R$ 2.736 | Evento "elogio da vizinha" | Bem-estar +1 | A frente é barata e todo mundo vê; o resto pode esperar |
| Caminho de cimento | Grupo fechado (um caminho) | R$ 600 n2 | - | Bem-estar +1 | Muda o quintal de uma vez |
| Porta da entrada **[novo, sai de "portas"]** | Individual | R$ 500 n2 | - | Bem-estar +1 | Fachada fica mais bonita sem obra grande |
| Janelas | Grupo fechado (3 janelas) | 3 × R$ 700 = R$ 2.100 n2 | - | Energia +5 (casa fresca) [est] | Trocar uma janela só não se nota; as três juntas sim |
| Banheiro (vaso, pia, suportes, lixeira e porta do banheiro) | Grupo fechado | R$ 1.800 + porta R$ 500 = R$ 2.300 n2 (box simples); R$ 3.500 n3 (box de vidro) | - | Saúde +1 | Um clique, uma reforma inteira; o box é o "uau" do nível |
| Cozinha: armário e pia | **Os dois** | R$ 2.200 n2 / R$ 6.000 n3 | - | Cozinhar gasta 2 de energia a menos por semana | Base da cozinha |
| Cozinha: fogão | **Os dois** | R$ 899 n2 | Tarefa "cozinhar junto" mais barata [est] | Saúde +1 | Barato, logo no começo |
| Cozinha: geladeira | **Os dois** | R$ 2.499 n2 | - | Conta: R$ 30 a menos; **para de quebrar** | O evento "geladeira estragou" dá motivo real |
| Cozinha completa (as três) | Conjunto, sem desconto | R$ 5.598 n2 | Conquista "Cozinha completa" | +2 bem-estar uma vez | Fecha um capítulo do ano |
| Mesa com 4 cadeiras | Individual | R$ 650 n2 | - | Saúde +1 e bem-estar da mesa (+2) | Família comendo junto, cena bonita |
| Colchão (cama) | Individual | R$ 850 n2 (R$ 595 na promoção) | - | Energia +20 | Promoção do mês 6 vira decisão boa |
| Tanquinho (máquina) | Individual | R$ 600 n1 (R$ 480 na oferta boa) | - | Lavar roupa cai de 10 para 5 de energia | Par da oferta relâmpago ruim |
| Sala: sofá e TV | **Os dois**, sem desconto | Sofá R$ 1.500, TV R$ 2.000 n2; juntos R$ 3.500 | Conquista "Sala completa" | Bem-estar +2 cada [est] | Desejo clássico; o robô impulsivo cai aqui |
| Casa por fora: pintura da fachada **[novo]** | **Os dois** | R$ 5.000 n2 [est] | - | Bem-estar +2 | A casa muda de cor: o maior "antes e depois" do ano 2 |
| Casa por fora: telhado novo **[novo]** | **Os dois** | R$ 9.000 n2 [est] | - | **Para de quebrar** (goteira) e saúde +1 | Resolve a goteira de vez |
| Casa por fora completa | Conjunto com 5% | R$ 14.000, com 5% R$ 13.300 | **Casa n2** (automática) | Soma dos dois | Pintura + telhado viram a "casa nível 2" sem um preço de R$ 20.000 assustador |
| Paredes e piso (de dentro) | **Os dois**: pintura de dentro R$ 2.000 [est] e piso R$ 7.000 [est] | Juntos R$ 9.000, com 5% R$ 8.550 (n2 atual R$ 9.000; n3 R$ 15.000) | - | Bem-estar +2 / saúde +1 | Pintura de dentro barata vem antes do piso |
| Terreno 2 (expansão) | Individual | R$ 18.000 n2. Acordo com o vizinho: entrada R$ 4.500 + 18 × R$ 750 sem juros (total R$ 18.000) | Garagem, horta, cerca do terreno 2 | - | Placa "À venda" no mês 9, com barra de quanto falta |

Não entra no ano 1: portão do carro (no terreno 1 vira só cerca; volta com o terreno 2), garagem, ala nova, horta (terreno 3).

## Por que não 20 botões

- O jogador vê no máximo **um balão por cômodo** e **dois botões** por balão.
- O grupo fechado esconde peças sem decisão (vaso e pia não são escolhas interessantes).
- O "os dois" fica só onde a escolha ensina algo: fazer a parte barata agora (frente da cerca, pintura de dentro, fogão) ou juntar para o conjunto.
- A meta do mês (`roteiro_ano1.md`) sugere sempre uma única melhoria, então o jogador raramente precisa abrir a lista.

## Casa nível 2 dividida

Hoje `casa` n2 custa R$ 20.000 ("telhado revisado, fachada rebocada e pintada, calhas e instalação elétrica nova"). Proposta: dividir em **pintura da fachada R$ 5.000** e **telhado novo (com calhas) R$ 9.000**; a instalação elétrica (R$ 6.000) sai do nível 2 e vai para o nível 3 ou um evento futuro. A casa n2 passa a ser consequência: quando as duas peças estão no n2, a casa sobe sozinha. Casa n3 (R$ 35.000) dividida do mesmo jeito: fachada R$ 12.000 e telhado com varanda R$ 23.000 [est].

## O que muda em `bens.json`

1. **Bens novos:** `fachada`, `telhado`, `cerca_da_frente` (ou um campo `trecho` na cerca), `temperos_na_janela` (n1 180, n2 350, n3 700), `porta_da_entrada`.
2. **`casa` vira automático:** sem preço próprio; campo `sobeQuando: ["fachada", "telhado"]`.
3. **`portas` sai:** a porta da entrada vira bem próprio e a porta do banheiro entra no conjunto `banheiro`.
4. **`paredes_e_piso` se divide** em `paredes` (pintura de dentro) e `piso`.
5. **Campo `efeito` por nível** (economia, saúde, energia, bem-estar, paraDeQuebrar, abre), trazendo para o conteúdo o que hoje está em `valores_da_casa` do núcleo. O núcleo continua aplicando os tetos (economia R$ 50, saúde +2, energia +20) e ganha o teto de conforto +4 de bem-estar.
6. **Campo `conjunto`** em cada bem (`cozinha`, `sala`, `banheiro`, `cerca`, `casa_por_fora`, `paredes_e_piso`, `janelas`) e uma lista `conjuntos` no topo com `tipo` (`fechado`, `os_dois`) e `descontoPontosBase` (500 para obra, 0 para loja).
7. **`portao_do_carro`** marcado `terreno: 2`.
