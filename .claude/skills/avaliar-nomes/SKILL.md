---
name: avaliar-nomes
description: Avalia nomes e textos curtos de tela (itens, opções, botões, etiquetas e eventos) do jogo Casa em Dia (por exemplo "Prato simples", "Melhorar o conjunto", "Mercadinho da esquina") com um checklist de clareza e um leitor sem contexto. Use antes de fixar um nome numa tela, numa decisão ou no conteúdo, ou quando alguém perguntar se um nome está bom.
---

# Avaliar nomes do jogo

Vale para nomes e também para textos curtos de tela (etiquetas, descrições de cartão, linhas da barra). Um nome bom é entendido por quem nunca jogou, na hora, sem ler explicação. Esta skill confere cada nome contra o checklist abaixo e com um leitor sem contexto, e devolve uma tabela com o problema e a sugestão.

## Entrada

A lista de nomes a avaliar e, para cada um, onde aparece: a tela (ou o balão), o ícone ao lado, se é botão, e os outros nomes da mesma tela. Se faltar a tela ou o ícone, leia a decisão ou o plano que cria o nome (`docs/decisoes/`, os planos da frente) e a referência visual (`docs/referencias/`), quando houver.

## Checklist

Para cada nome:

1. **Entendível por quem nunca jogou**, sem ler explicação: a pessoa sabe o que acontece se tocar.
2. **Curto:** até 3 palavras no botão; o detalhe vai na segunda linha do botão, não no nome.
3. **Descreve o que é, não um conceito:** "Prato colorido" (salada e fruta) e não "Alimentação equilibrada"; "Mercadinho da esquina" e não "Compra fracionada".
4. **Sem marca e sem julgamento moral:** nenhum nome de empresa, produto ou loja real; nada de "comida ruim", "gasto errado" ou "escolha certa". A consequência aparece no número e no ícone, não no adjetivo.
5. **Consistente com o ícone:** o ícone ao lado mostra a mesma coisa que o nome (coração é saúde, raio é energia, cifrão é dinheiro, cofrinho é a reserva).
6. **Não se confunde com outro nome da mesma tela:** dois botões não começam igual nem dizem quase a mesma coisa ("Melhorar este" e "Melhorar o conjunto" diferem na palavra que importa; "Melhorar" e "Melhorar tudo" não).
7. **Sem frase de efeito nem "cara de IA":** nada de slogan ou rima solta ("Cansa na ida"); diga a coisa como uma pessoa diria.
8. **Palavras e ícones dos indicadores do jogo:** Dinheiro, Saúde, Energia e Bem-estar, com os ícones deles, em vez de sinônimos ("cansaço", "grana", "disposição"): o efeito de energia se escreve "Gasta energia" ou "energia para cozinhar", nunca "cansa".
9. **Etiqueta objetiva, descrição com a história:** a etiqueta de efeito diz o fato ("Mais barato", "Gasta energia", "Pouca verdura"); a frase da descrição conta a situação ("Perto e sem planejar. Você compra quando faltar.").
10. **Uma etiqueta, um indicador:** cada etiqueta fala de um indicador só; nada de misturar energia e dinheiro na mesma etiqueta ("Gasta energia", e o custo em dinheiro vai em outra).
11. **Sem "Hoje:", "No mês:", ponto e vírgula nem setas ambíguas** (uma seta que pode ser "sobe" ou "é melhor").
12. **Resumo com uma linha por efeito:** ícone do indicador, causa curta e a variação alinhada à direita, em verde ou vermelho; só entra o que teve efeito (nada de "nada mudou" nem linha de valor zero).
13. **Teste com um leitor sem contexto:** um subagente que só vê o nome (e, no máximo, o título da tela), sem esta conversa e sem os documentos do jogo, diz em uma frase o que entende e o que acha que acontece ao tocar. Se a resposta não bate com o que o nome faz, o nome falha.

## Como rodar o leitor sem contexto

Chame um subagente por lote de nomes, com um pedido como este, sem mais nada:

> Você vê estes botões num jogo de celular sobre cuidar da casa e do dinheiro de uma família. Para cada um, diga em uma frase o que você acha que acontece se tocar nele. Não explique o jogo; responda só pelo que está escrito.
> 1. Prato simples
> 2. ...

Sem ferramenta para chamar um subagente, o próprio agente faz o papel do leigo: lê só o nome, responde a frase antes de abrir qualquer documento e marca a avaliação como "sem leitor independente" na tabela de saída.

Não mostre a decisão, o plano, o preço nem o ícone ao leitor: o teste é do nome sozinho. Compare a resposta com o que o nome faz de verdade.

## Saída

Uma tabela, uma linha por nome:

| Nome | O que um leigo entende | Problema | Sugestão |
|---|---|---|---|
| Prato simples | Comida básica e barata, sem enfeite | Nenhum | Manter |
| Melhorar todos | Melhorar tudo da casa de uma vez | Parece valer para a casa inteira, não só para o grupo (item 1) | "Melhorar o conjunto" |

- "O que um leigo entende" é a frase do leitor sem contexto, resumida.
- "Problema" cita o item do checklist que falhou; "Nenhum" quando passa em todos.
- "Sugestão" é um nome que passa no checklist (e no leitor, quando der para rodar de novo), ou "Manter".

Depois da tabela, uma linha por nome trocado com o lugar onde ele precisa mudar (decisão, plano, conteúdo ou código). Não troque nomes em decisões aprovadas sem o autor aprovar a troca.
