# Relatório dos evals

Gerado por `npm run evals` (ou `npm run evals:relatorio`) a partir de `evals/historico.jsonl`; não edite à mão.
Cada coluna é uma rodada (commit, data e semente; `*` = rodada com mudanças sem commit), as últimas 10 de cada módulo.
Marcas: "(regressão)" piorou em relação à rodada anterior da mesma semente, pela direção da métrica; "(fora do limite)" saiu do limite declarado pelo módulo.

## Última rodada

`c44b553` 2026-12-10 s1, semente 1: todas as métricas dentro dos limites.

- métrica nova: nucleo · casa_apressado_juros_sobre_preco_minimo (0.718)
- métrica nova: nucleo · casa_paciente_sem_cartao_fracao (1)
- métrica nova: nucleo · casa_reserva_do_paciente_cobre_imprevisto_fracao (1)
- métrica nova: nucleo · casa_cesta_paciente_menos_apressado (24.49)
- métrica nova: nucleo · casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda (0.466)
- métrica nova: nucleo · casa_apressado_saude_mes12 (100)
- métrica nova: nucleo · casa_paciente_saude_mes12 (100)

## minijogos/compras-em-cartoes

| Métrica | Limite | Melhor | `d7c980b` 2026-12-10 s1 | `c44b553` 2026-12-10 s1 |
|---|---|---|---|---|
| `promocao_ate_1_estrela_fracao` | mínimo 1 | maior | 1 | 1 |
| `comparador_3_estrelas_fracao` | mínimo 1 | maior | 1 | 1 |
| `comparador_pega_promocao_fracao` | mínimo 0.9 | maior | 0.98 | 0.98 |
| `evita_promocao_abaixo_do_comparador` | mínimo 1 | maior | 1 | 1 |
| `aleatorio_no_meio` | mínimo 1 | maior | 1 | 1 |
| `promocao_acima_do_orcamento_fracao` | — | — | 1 | 1 |
| `promocao_estrelas_media` | — | — | 1 | 1 |
| `promocao_saude_media` | — | — | -5.22 | -5.22 |
| `comparador_estrelas_media` | — | — | 3 | 3 |
| `comparador_saude_media` | — | — | 10 | 10 |
| `evita_promocao_estrelas_media` | — | — | 2.92 | 2.92 |
| `evita_promocao_saude_media` | — | — | 7.54 | 7.54 |
| `aleatorio_estrelas_media` | — | — | 1.55 | 1.55 |
| `aleatorio_saude_media` | — | — | 0.41 | 0.41 |

- `promocao_ate_1_estrela_fracao`: Sementes em que o robô que pega toda promoção fica com no máximo uma estrela.
- `comparador_3_estrelas_fracao`: Sementes em que o robô que compara preço e escolhe o menos processado fica com três estrelas.
- `comparador_pega_promocao_fracao`: Sementes em que o comparador aproveita ao menos uma promoção boa (ela vence na conta pela quantidade da lista).
- `evita_promocao_abaixo_do_comparador`: 1 quando o robô que evita toda promoção nunca passa o comparador em estrelas e fica abaixo dele na média.
- `aleatorio_no_meio`: 1 quando o robô aleatório fica entre o da promoção e o comparador na média de estrelas e de saúde.
- `promocao_acima_do_orcamento_fracao`: Sementes em que o robô da promoção passa do orçamento.
- `promocao_estrelas_media`: Média de estrelas do robô promocao.
- `promocao_saude_media`: Média da variação de saúde do robô promocao.
- `comparador_estrelas_media`: Média de estrelas do robô comparador.
- `comparador_saude_media`: Média da variação de saúde do robô comparador.
- `evita_promocao_estrelas_media`: Média de estrelas do robô evitaPromocao.
- `evita_promocao_saude_media`: Média da variação de saúde do robô evitaPromocao.
- `aleatorio_estrelas_media`: Média de estrelas do robô aleatorio.
- `aleatorio_saude_media`: Média da variação de saúde do robô aleatorio.

## nucleo

| Métrica | Limite | Melhor | `97e2446` 2026-12-10 s1 | `d7c980b` 2026-12-10 s1 | `c44b553` 2026-12-10 s1 |
|---|---|---|---|---|---|
| `gastador_negativo_fracao` | mínimo 1 | maior | 1 | 1 | 1 |
| `equilibrado_nao_negativo_fracao` | mínimo 1 | maior | 1 | 1 | 1 |
| `poupador_patrimonio_positivo_fracao` | mínimo 1 | maior | 1 | 1 | 1 |
| `gastador_meses_sem_comprar_tudo` | máximo 0 | menor | 0 | 0 | 0 |
| `equilibrado_meses_acima_da_sobra` | máximo 0 | menor | 0 | 0 | 0 |
| `equilibrado_meses_sem_a_cesta_que_cabia` | máximo 0 | menor | 0 | 0 | 0 |
| `poupador_meses_acima_do_que_sobra_da_reserva` | máximo 0 | menor | 0 | 0 | 0 |
| `poupador_meses_sem_a_cesta_que_cabia` | máximo 0 | menor | 0 | 0 | 0 |
| `poupador_reserva_final_media_sobre_renda` | mínimo 0.3 | maior | 0.611 | 0.611 | 0.611 |
| `gastador_deficit_medio_sobre_renda` | mínimo 0.1 | maior | 0.14 | 0.14 | 0.14 |
| `poupador_menos_equilibrado_patrimonio_medio_sobre_renda` | mínimo 0.3 | maior | 0.585 | 0.585 | 0.585 |
| `equilibrado_menos_gastador_patrimonio_medio_sobre_renda` | mínimo 0.6 | maior | 1.23 | 1.23 | 1.23 |
| `poupador_menos_gastador_saude_media` | mínimo 25 | maior | 50.22 | 50.22 | 50.22 |
| `equilibrado_menos_gastador_saude_media` | mínimo 25 | maior | 50.82 | 50.82 | 50.82 |
| `sementes_com_resultado_distinto_fracao` | mínimo 0.8 | maior | 1 | 1 | 1 |
| `gastador_patrimonio_medio_centavos` | — | — | -361299 | -361299 | -361299 |
| `equilibrado_patrimonio_medio_centavos` | — | — | 7570 | 7570 | 7570 |
| `poupador_patrimonio_medio_centavos` | — | — | 183177 | 183177 | 183177 |
| `gastador_saude_media` | — | — | 49.18 | 49.18 | 49.18 |
| `equilibrado_saude_media` | — | — | 100 | 100 | 100 |
| `poupador_saude_media` | — | — | 99.4 | 99.4 | 99.4 |
| `casa_apressado_juros_sobre_preco_minimo` | mínimo 0.36 | maior | — | — | 0.718 |
| `casa_paciente_sem_cartao_fracao` | mínimo 1 | maior | — | — | 1 |
| `casa_reserva_do_paciente_cobre_imprevisto_fracao` | mínimo 1 | maior | — | — | 1 |
| `casa_cesta_paciente_menos_apressado` | mínimo 12 | maior | — | — | 24.49 |
| `casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda` | mínimo 0.23 | maior | — | — | 0.466 |
| `casa_apressado_saude_mes12` | — | — | — | — | 100 |
| `casa_paciente_saude_mes12` | — | — | — | — | 100 |

- `gastador_negativo_fracao`: Partidas (com e sem dívida) em que o gastador termina o sexto mês com saldo negativo.
- `equilibrado_nao_negativo_fracao`: Partidas (com e sem dívida) em que o equilibrado termina o sexto mês sem saldo negativo.
- `poupador_patrimonio_positivo_fracao`: Partidas (com e sem dívida) em que o poupador termina o sexto mês com patrimônio (saldo mais reserva menos cartão) positivo.
- `gastador_meses_sem_comprar_tudo`: Meses em que o gastador não comprou a cesta inteira, todos os lanches e o passeio sorteados.
- `equilibrado_meses_acima_da_sobra`: Meses em que o equilibrado gastou mais do que a sobra do mês.
- `equilibrado_meses_sem_a_cesta_que_cabia`: Meses em que o equilibrado comprou menos da cesta do que a sobra cobria.
- `poupador_meses_acima_do_que_sobra_da_reserva`: Meses em que o poupador gastou mais do que a sobra menos a reserva.
- `poupador_meses_sem_a_cesta_que_cabia`: Meses em que o poupador comprou menos da cesta do que cabia depois de guardar a reserva.
- `poupador_reserva_final_media_sobre_renda`: Reserva média do poupador no fim do sexto mês (sem dívida), em fração da renda.
- `gastador_deficit_medio_sobre_renda`: Quanto o gastador gasta por mês além da sobra (renda menos contas), na média, em fração da renda.
- `poupador_menos_equilibrado_patrimonio_medio_sobre_renda`: Patrimônio médio do poupador menos o do equilibrado no fim do sexto mês (sem dívida), em fração da renda.
- `equilibrado_menos_gastador_patrimonio_medio_sobre_renda`: Patrimônio médio do equilibrado menos o do gastador no fim do sexto mês (sem dívida), em fração da renda.
- `poupador_menos_gastador_saude_media`: Saúde final média do poupador menos a do gastador (sem dívida), em pontos (hoje perto de 50; o mínimo é a metade).
- `equilibrado_menos_gastador_saude_media`: Saúde final média do equilibrado menos a do gastador (sem dívida), em pontos (hoje perto de 50; o mínimo é a metade).
- `sementes_com_resultado_distinto_fracao`: Fração de sementes com patrimônio final do gastador diferente: o sorteio varia de verdade.
- `gastador_patrimonio_medio_centavos`: Patrimônio final médio do gastador (sem dívida), em centavos.
- `equilibrado_patrimonio_medio_centavos`: Patrimônio final médio do equilibrado (sem dívida), em centavos.
- `poupador_patrimonio_medio_centavos`: Patrimônio final médio do poupador (sem dívida), em centavos.
- `gastador_saude_media`: Saúde final média do gastador (sem dívida).
- `equilibrado_saude_media`: Saúde final média do equilibrado (sem dívida).
- `poupador_saude_media`: Saúde final média do poupador (sem dívida).
- `casa_apressado_juros_sobre_preco_minimo`: Menor razão, entre as sementes, entre os juros que o apressado paga em 24 meses e o preço das melhorias que parcelou.
- `casa_paciente_sem_cartao_fracao`: Partidas (sem e com o imprevisto do mês 6) em que o paciente nunca usa o cartão em 24 meses.
- `casa_reserva_do_paciente_cobre_imprevisto_fracao`: Partidas em que a reserva do paciente cobre o imprevisto de R$ 600,00 do mês 6 sem ir para o cartão.
- `casa_cesta_paciente_menos_apressado`: Parte média da cesta comprada no primeiro ano pelo paciente menos a do apressado, em pontos percentuais: a parcela come a comida.
- `casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda`: Patrimônio mais o valor da casa no mês 24, médio, do paciente menos o do apressado, em fração da renda.
- `casa_apressado_saude_mes12`: Saúde média do apressado no mês 12 (sem limite: satura em 100 com a recuperação).
- `casa_paciente_saude_mes12`: Saúde média do paciente no mês 12 (sem limite: satura em 100 com a recuperação).
