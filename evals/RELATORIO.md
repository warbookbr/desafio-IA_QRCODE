# Relatório dos evals

Gerado por `npm run evals` (ou `npm run evals:relatorio`) a partir de `evals/historico.jsonl`; não edite à mão.
Cada coluna é uma rodada (commit, data e semente; `*` = rodada com mudanças sem commit), as últimas 10 de cada módulo.
Marcas: "(regressão)" piorou em relação à rodada anterior da mesma semente, pela direção da métrica; "(fora do limite)" saiu do limite declarado pelo módulo.

## Última rodada

`97e2446` 2026-12-10 s1, semente 1: todas as métricas dentro dos limites.

- Primeira rodada com esta semente.

## nucleo

| Métrica | Limite | Melhor | `97e2446` 2026-12-10 s1 |
|---|---|---|---|
| `gastador_negativo_fracao` | mínimo 1 | maior | 1 |
| `equilibrado_nao_negativo_fracao` | mínimo 1 | maior | 1 |
| `poupador_patrimonio_positivo_fracao` | mínimo 1 | maior | 1 |
| `gastador_meses_sem_comprar_tudo` | máximo 0 | menor | 0 |
| `equilibrado_meses_acima_da_sobra` | máximo 0 | menor | 0 |
| `equilibrado_meses_sem_a_cesta_que_cabia` | máximo 0 | menor | 0 |
| `poupador_meses_acima_do_que_sobra_da_reserva` | máximo 0 | menor | 0 |
| `poupador_meses_sem_a_cesta_que_cabia` | máximo 0 | menor | 0 |
| `poupador_reserva_final_media_sobre_renda` | mínimo 0.3 | maior | 0.611 |
| `gastador_deficit_medio_sobre_renda` | mínimo 0.1 | maior | 0.14 |
| `poupador_menos_equilibrado_patrimonio_medio_sobre_renda` | mínimo 0.3 | maior | 0.585 |
| `equilibrado_menos_gastador_patrimonio_medio_sobre_renda` | mínimo 0.6 | maior | 1.23 |
| `poupador_menos_gastador_saude_media` | mínimo 25 | maior | 50.22 |
| `equilibrado_menos_gastador_saude_media` | mínimo 25 | maior | 50.82 |
| `sementes_com_resultado_distinto_fracao` | mínimo 0.8 | maior | 1 |
| `gastador_patrimonio_medio_centavos` | — | — | -361299 |
| `equilibrado_patrimonio_medio_centavos` | — | — | 7570 |
| `poupador_patrimonio_medio_centavos` | — | — | 183177 |
| `gastador_saude_media` | — | — | 49.18 |
| `equilibrado_saude_media` | — | — | 100 |
| `poupador_saude_media` | — | — | 99.4 |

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
