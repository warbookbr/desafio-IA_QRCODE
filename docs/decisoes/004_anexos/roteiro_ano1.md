# Roteiro do ano 1 (dificuldade normal)

Anexo da [decisão 004](../004_2026-12-11_compras_roteiro_e_melhorias.md). Tabela completa, semana a semana: [`roteiro_ano1.csv`](roteiro_ano1.csv) (48 linhas), gerada pelo mesmo script de rascunho que fez o [balanço](balanco_ano1.md). Os nomes de tela finais (pratos, "Mercadão", "Mercadinho da esquina") são os da decisão 004; aqui ficam os do rascunho.

Colunas: mês, semana, eventos (id do catálogo `eventos.json` ou **novo**), tipo, condição do gatilho, tarefa da semana, meta da vez, melhoria sugerida e compras do mês (oferta boa, ruim ou nenhuma, só na semana 1).

## Regras do roteiro

- **Linear e fixo**: sem sorteio. Todo jogador vê o mesmo ano; o que muda são as condições (ex.: a geladeira só quebra se o barulho foi ignorado).
- **No máximo um urgente por semana.** Só o mês 6 tem dois (gripe na semana 2, remédio na semana 4, com a semana 3 sem susto). Contagem conferida no CSV: 8 urgentes possíveis no ano, nenhum nos meses 1, 2, 3, 5 e 11.
- **Semana 1 de todo mês** = compras do mês (rancho no mercadão ou ir comprando no mercadinho), com no máximo uma oferta (boa ou ruim) antes da pergunta.
- **Semanas calmas**: 7 sem evento nenhum (mês 1 semanas 1, 2 e 4; mês 2 semanas 1 e 4; mês 10 semana 1; mês 12 semana 1). Nas outras, muitas vezes o único evento é uma oportunidade que pode ser recusada.
- **Hora extra como válvula**: aparece nas semanas 2 e 4 só para quem está no rotativo ou com dívida renegociada (no mês 5 semana 4 aparece para todos, como apresentação).
- **Grama dos vizinhos** toda semana 3 a partir do mês 4, só para quem tem o cortador: é a renda extra "boa" do ano.
- **Tarefas** giram em ciclo: compras, cortar a grama, cozinhar junto (ou lavar a roupa), arrumar a casa.

## Mês a mês

| Mês | O que acontece | Meta da vez | Por quê |
|---|---|---|---|
| 1 | Tutorial de compras com oferta boa (fardo de feijão); xepa da feira | Fechar no azul e guardar R$ 100 (temperos na janela, R$ 180) | Primeira melhoria logo no mês 1; mês sem susto |
| 2 | Oferta ruim (pizza 3 pague 2); geladeira fazendo barulho; aniversário da criança | Cortador de grama | O barulho planta a semente do mês 4 |
| 3 | Curso técnico (R$ 40/mês por 6 meses); **oferta relâmpago na rede social**: fritadeira em 12 x R$ 39,90 "só hoje" (R$ 478,80; em outra loja R$ 299); passeio | Cerca da frente | Primeira tentação de parcela pequena |
| 4 | Elogio da vizinha (se fez a cerca); **geladeira estragou** (só se ignorou o barulho); grama dos vizinhos; visita da tia | Mesa com 4 cadeiras | Consequência adiada de uma escolha do mês 2 |
| 5 | Oferta ruim (tomate 3 kg); **conta de luz alta** (novo); hora extra para todos; passeio | Cofrinho de R$ 300 | Mês de respirar e guardar |
| 6 | Colchão em promoção (R$ 595); **gripe forte**; remédio da criança | Colchão novo | Saúde e energia entram em jogo |
| 7 | Renegociar a dívida (só para quem está há 2 meses no rotativo com mais de R$ 2.000); **pneu furado**; reunião da escola | Caminho de cimento | Saída para quem afundou |
| 8 | **Oferta relâmpago boa**: o tanquinho da meta por R$ 480 (só se ainda falta); dor de dente; ajuda da família (R$ 500 sem juros, só para quem está no rotativo) | Tanquinho | A mesma mecânica do mês 3, agora a favor |
| 9 | **Terreno à venda**: aparece a plaquinha "À venda" no lote do lado; cano estourou; promoção no trabalho (só quem fez o curso, +15% de renda) | Entrada do terreno (R$ 4.500) | A expansão aparece à venda no ano 1 |
| 10 | Oferta boa (feijão); **geladeira estragou** (para quem ainda tem a velha) | Entrada do terreno | Segunda chance do evento clássico |
| 11 | Leve 3 pague 2; goteira; **13º salário, 1ª parcela** (R$ 1.500: cofrinho, dívida ou presente) | Entrada do terreno | Dinheiro grande e uma escolha |
| 12 | Oferta ruim (pizza); **carro quebrou**; 13º, 2ª parcela; ceia de fim de ano | Entrada do terreno ou pintura da fachada | Fecha o ano com festa e um susto |

## Eventos novos (não estão em `eventos.json`)

| id | Tipo | Opções (efeito) |
|---|---|---|
| promocao_relampago (versão ruim, na rede social) | oportunidade | 12 x R$ 39,90 (+2 bem-estar); ver outra loja R$ 299 (−5 energia, +1); deixar passar |
| promocao_relampago (versão boa) | oportunidade | Tanquinho R$ 480 à vista; 12 x R$ 40; deixar passar |
| conta_de_luz_alta | leve | Pagar R$ 90 e caçar desperdício (−10 energia, conta cai depois); só pagar (R$ 45 a mais por 2 meses); pagar com atraso (multa) |
| elogio_da_vizinha | neutro | +2 bem-estar (recompensa visível da cerca) |
| terreno_a_venda | neutro | Saber o preço (abre a meta do terreno) ou agora não |
| promocao_no_trabalho | neutro | Aceitar (+15% de renda, +3 bem-estar) ou ficar |
| decimo_terceiro | neutro | R$ 1.500 no cofrinho; pagar a dívida; presente (R$ 300) e o resto no cofrinho |
| ceia_de_fim_de_ano | oportunidade | Simples R$ 60; caprichada R$ 150; com tudo no cartão R$ 400 |
| renegociar_divida | neutro | 24 parcelas a 3% ao mês ou seguir no cartão |
| passeio_no_parque | oportunidade | Lanche de casa R$ 10 (+4); comer fora R$ 60 (+5); ficar em casa |
| ajuda_da_familia | neutro | R$ 500 agora e devolver R$ 100 por 5 meses (−1 bem-estar) ou recusar |

Eventos do catálogo usados: xepa_da_feira, geladeira_barulho, geladeira_quebrou, aniversario_crianca, curso_tecnico, hora_extra, visita_da_tia, grama_dos_vizinhos, colchao_em_promocao, gripe_forte, remedio_crianca, pneu_furado, reuniao_escola, dor_de_dente, cano_estourou, leve_tres_pague_dois, goteira, carro_quebrou.

## Curva de melhorias (decisão 003) com o robô cuidadoso

Algo visível nos meses 1, 3, 6, 9, 10, 11 e 12 e o terreno 2 no mês 16; do 12 ao 16 há 4 meses sem nada, a preencher no conteúdo. Detalhes em [`balanco_ano1.md`](balanco_ano1.md).

## Meses 13 a 36 (projeção, só para o balanço)

Compras todo mês, um evento leve por mês girando entre revisão atrasada, chuveiro queimado, aniversário, freio chiando, mofo na parede e remédio, mais grama dos vizinhos e hora extra como válvula. Não é roteiro fechado: serve para ver a expansão e a saída da dívida.
