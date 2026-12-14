# Relatório dos evals

Gerado por `npm run evals` (ou `npm run evals:relatorio`) a partir de `evals/historico.jsonl`; não edite à mão.
Cada coluna é uma rodada (commit, data e semente; `*` = rodada com mudanças sem commit), as últimas 10 de cada módulo.
Marcas: "(regressão)" piorou em relação à rodada anterior da mesma semente, pela direção da métrica; "(fora do limite)" saiu do limite declarado pelo módulo.

## Última rodada

`690da22` 2026-12-14 s1, semente 1: todas as métricas dentro dos limites.

- Nada piorou em relação à rodada anterior da mesma semente.

## conteudo

| Métrica | Limite | Melhor | `ebbb4f3` 2026-12-11 s1 | `4b5b769` 2026-12-11 s1 | `16b2b3e` 2026-12-11 s1 | `6ed3283` 2026-12-11 s1 | `e73c585` 2026-12-11 s1 | `abab8b0` 2026-12-11 s1 | `152cb82` 2026-12-11 s1 | `3a54a01` 2026-12-12 s1 | `e517165` 2026-12-12 s1 | `690da22` 2026-12-14 s1 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `eventos_opcoes_dominantes_tranquila` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `eventos_opcoes_dominantes_normal` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `eventos_opcoes_dominantes_apertada` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `eventos_pares_da_licao` | — | — | 39 | 39 | 39 | 39 | 39 | 39 | 39 | 39 | 39 | 39 |
| `eventos_jogados` | mínimo 24 | maior | 29 | 29 | 29 | 29 | 29 | 29 | 29 | 29 | 29 | 29 |
| `eventos_opcoes_jogadas` | — | — | 80 | 80 | 80 | 80 | 80 | 80 | 80 | 80 | 80 | 80 |

- `eventos_opcoes_dominantes_tranquila`: Pares de opções do mesmo evento (com a de ignorar nos leves) em que uma vence a outra em tudo (dinheiro na semana, patrimônio no fim com e sem o piso da cesta, saúde, energia, bem-estar e meta aberta), jogando 6 meses com as regras do núcleo na dificuldade tranquila, com a intensidade dela; o maior número entre os 16 contextos (semanas 1 a 4 dos meses 1 e 3, as duas famílias); os pares que são a lição do evento ali não contam.
- `eventos_opcoes_dominantes_normal`: Pares de opções do mesmo evento (com a de ignorar nos leves) em que uma vence a outra em tudo (dinheiro na semana, patrimônio no fim com e sem o piso da cesta, saúde, energia, bem-estar e meta aberta), jogando 6 meses com as regras do núcleo na dificuldade normal, com a intensidade dela; o maior número entre os 16 contextos (semanas 1 a 4 dos meses 1 e 3, as duas famílias); os pares que são a lição do evento ali não contam.
- `eventos_opcoes_dominantes_apertada`: Pares de opções do mesmo evento (com a de ignorar nos leves) em que uma vence a outra em tudo (dinheiro na semana, patrimônio no fim com e sem o piso da cesta, saúde, energia, bem-estar e meta aberta), jogando 6 meses com as regras do núcleo na dificuldade apertada, com a intensidade dela; o maior número entre os 16 contextos (semanas 1 a 4 dos meses 1 e 3, as duas famílias); os pares que são a lição do evento ali não contam.
- `eventos_pares_da_licao`: Pares dominantes marcados como a lição do evento, distintos por dificuldade e família, somados nas três dificuldades (só acompanhada).
- `eventos_jogados`: Eventos do catálogo jogados pelo robô dos eventos.
- `eventos_opcoes_jogadas`: Opções dos eventos jogadas pelo robô em cada contexto, com a de ignorar nos leves (só acompanhada).

## minijogos/compras-em-cartoes

| Métrica | Limite | Melhor | `ebbb4f3` 2026-12-11 s1 | `4b5b769` 2026-12-11 s1 | `16b2b3e` 2026-12-11 s1 | `6ed3283` 2026-12-11 s1 | `e73c585` 2026-12-11 s1 | `abab8b0` 2026-12-11 s1 | `152cb82` 2026-12-11 s1 | `3a54a01` 2026-12-12 s1 | `e517165` 2026-12-12 s1 | `690da22` 2026-12-14 s1 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `promocao_ate_1_estrela_fracao` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `comparador_3_estrelas_fracao` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `comparador_pega_promocao_fracao` | mínimo 0.9 | maior | 0.98 | 0.98 | 0.98 | 0.98 | 0.98 | 0.98 | 0.98 | 0.98 | 0.98 | 0.98 |
| `evita_promocao_abaixo_do_comparador` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `aleatorio_no_meio` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `promocao_acima_do_orcamento_fracao` | — | — | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `promocao_estrelas_media` | — | — | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `promocao_saude_media` | — | — | -5.22 | -5.22 | -5.22 | -5.22 | -5.22 | -5.22 | -5.22 | -5.22 | -5.22 | -5.22 |
| `comparador_estrelas_media` | — | — | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| `comparador_saude_media` | — | — | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 |
| `evita_promocao_estrelas_media` | — | — | 2.92 | 2.92 | 2.92 | 2.92 | 2.92 | 2.92 | 2.92 | 2.92 | 2.92 | 2.92 |
| `evita_promocao_saude_media` | — | — | 7.54 | 7.54 | 7.54 | 7.54 | 7.54 | 7.54 | 7.54 | 7.54 | 7.54 | 7.54 |
| `aleatorio_estrelas_media` | — | — | 1.55 | 1.55 | 1.55 | 1.55 | 1.55 | 1.55 | 1.55 | 1.55 | 1.55 | 1.55 |
| `aleatorio_saude_media` | — | — | 0.41 | 0.41 | 0.41 | 0.41 | 0.41 | 0.41 | 0.41 | 0.41 | 0.41 | 0.41 |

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

| Métrica | Limite | Melhor | `ebbb4f3` 2026-12-11 s1 | `4b5b769` 2026-12-11 s1 | `16b2b3e` 2026-12-11 s1 | `6ed3283` 2026-12-11 s1 | `e73c585` 2026-12-11 s1 | `abab8b0` 2026-12-11 s1 | `152cb82` 2026-12-11 s1 | `3a54a01` 2026-12-12 s1 | `e517165` 2026-12-12 s1 | `690da22` 2026-12-14 s1 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `gastador_negativo_fracao` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `equilibrado_nao_negativo_fracao` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `poupador_patrimonio_positivo_fracao` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `gastador_meses_sem_comprar_tudo` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `equilibrado_meses_acima_da_sobra` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `equilibrado_meses_sem_a_cesta_que_cabia` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `poupador_meses_acima_do_que_sobra_da_reserva` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `poupador_meses_sem_a_cesta_que_cabia` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `poupador_reserva_final_media_sobre_renda` | mínimo 0.3 | maior | 0.611 | 0.611 | 0.611 | 0.611 | 0.611 | 0.611 | 0.611 | 0.611 | 0.611 | 0.611 |
| `gastador_deficit_medio_sobre_renda` | mínimo 0.1 | maior | 0.14 | 0.14 | 0.14 | 0.14 | 0.14 | 0.14 | 0.14 | 0.14 | 0.14 | 0.14 |
| `poupador_menos_equilibrado_patrimonio_medio_sobre_renda` | mínimo 0.3 | maior | 0.585 | 0.585 | 0.585 | 0.585 | 0.585 | 0.585 | 0.585 | 0.585 | 0.585 | 0.585 |
| `equilibrado_menos_gastador_patrimonio_medio_sobre_renda` | mínimo 0.6 | maior | 1.23 | 1.23 | 1.23 | 1.23 | 1.23 | 1.23 | 1.23 | 1.23 | 1.23 | 1.23 |
| `poupador_menos_gastador_saude_media` | mínimo 12 | maior | 23.66 | 23.66 | 23.66 | 23.66 | 23.66 | 23.66 | 23.66 | 23.66 | 23.66 | 23.66 |
| `equilibrado_menos_gastador_saude_media` | mínimo 15 | maior | 30 | 30 | 30 | 30 | 30 | 30 | 30 | 30 | 30 | 30 |
| `sementes_com_resultado_distinto_fracao` | mínimo 0.8 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `gastador_patrimonio_medio_centavos` | — | — | -361299 | -361299 | -361299 | -361299 | -361299 | -361299 | -361299 | -361299 | -361299 | -361299 |
| `equilibrado_patrimonio_medio_centavos` | — | — | 7570 | 7570 | 7570 | 7570 | 7570 | 7570 | 7570 | 7570 | 7570 | 7570 |
| `poupador_patrimonio_medio_centavos` | — | — | 183177 | 183177 | 183177 | 183177 | 183177 | 183177 | 183177 | 183177 | 183177 | 183177 |
| `gastador_saude_media` | — | — | 47.3 | 47.3 | 47.3 | 47.3 | 47.3 | 47.3 | 47.3 | 47.3 | 47.3 | 47.3 |
| `equilibrado_saude_media` | — | — | 77.3 | 77.3 | 77.3 | 77.3 | 77.3 | 77.3 | 77.3 | 77.3 | 77.3 | 77.3 |
| `poupador_saude_media` | — | — | 70.96 | 70.96 | 70.96 | 70.96 | 70.96 | 70.96 | 70.96 | 70.96 | 70.96 | 70.96 |
| `casa_apressado_juros_sobre_preco_minimo` | mínimo 0.36 | maior | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 |
| `casa_paciente_sem_cartao_fracao` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `casa_reserva_do_paciente_cobre_imprevisto_fracao` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `casa_cesta_paciente_menos_apressado` | mínimo 12 | maior | 24.49 | 24.49 | 24.49 | 24.49 | 24.49 | 24.49 | 24.49 | 24.49 | 24.49 | 24.49 |
| `casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda` | mínimo 0.23 | maior | 0.466 | 0.466 | 0.466 | 0.466 | 0.466 | 0.466 | 0.466 | 0.466 | 0.466 | 0.466 |
| `casa_paciente_menos_apressado_saude_mes12` | mínimo 13 | maior | 26.86 | 26.86 | 26.86 | 26.86 | 26.86 | 26.86 | 26.86 | 26.86 | 26.86 | 26.86 |
| `casa_paciente_bonus_de_saude_da_casa_24m` | mínimo 7 | maior | 14.48 | 14.48 | 14.48 | 14.48 | 14.48 | 14.48 | 14.48 | 14.48 | 14.48 | 14.48 |
| `casa_apressado_saude_perdida_pela_cesta_24m` | mínimo 11 | maior | 23.48 | 23.48 | 23.48 | 23.48 | 23.48 | 23.48 | 23.48 | 23.48 | 23.48 | 23.48 |
| `casa_apressado_saude_mes12` | — | — | 65.66 | 65.66 | 65.66 | 65.66 | 65.66 | 65.66 | 65.66 | 65.66 | 65.66 | 65.66 |
| `casa_paciente_saude_mes12` | — | — | 92.52 | 92.52 | 92.52 | 92.52 | 92.52 | 92.52 | 92.52 | 92.52 | 92.52 | 92.52 |
| `dificuldade_tranquila_poupador_menos_gastador_patrimonio_sobre_renda` | mínimo 0.35 | maior | 0.714 | 0.714 | 0.714 | 0.714 | 0.714 | 0.714 | 0.714 | 0.714 | 0.714 | 0.714 |
| `dificuldade_tranquila_planejadores_meses_negativos` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `dificuldade_tranquila_planejadores_meses_sem_guardar_10_por_cento_da_renda` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `dificuldade_tranquila_casa_paciente_sem_cartao_fracao` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `dificuldade_tranquila_casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda` | mínimo 0.22 | maior | 0.451 | 0.451 | 0.451 | 0.451 | 0.451 | 0.451 | 0.451 | 0.451 | 0.451 | 0.451 |
| `dificuldade_tranquila_casa_patrimonio_com_casa_mes24_com_imprevisto_paciente_menos_apressado_sobre_renda` | mínimo 0.22 | maior | 0.451 | 0.451 | 0.451 | 0.451 | 0.451 | 0.451 | 0.451 | 0.451 | 0.451 | 0.451 |
| `dificuldade_tranquila_casa_apressado_juros_sobre_preco_minimo` | mínimo 0.36 | maior | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 |
| `dificuldade_tranquila_casa_paciente_bem_estar_mes24_acima_de_60` | 10 a 30 | maior | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 |
| `dificuldade_tranquila_casa_paciente_menos_apressado_bem_estar_mes12` | mínimo 2.5 | maior | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 |
| `dificuldade_tranquila_equilibrado_menos_poupador_bem_estar_mes6` | mínimo 5.5 | maior | 11 | 11 | 11 | 11 | 11 | 11 | 11 | 11 | 11 | 11 |
| `dificuldade_tranquila_casa_paciente_menos_apressado_saude_mes12` | — | — | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `dificuldade_tranquila_gastador_meses_negativos` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `dificuldade_tranquila_equilibrado_cesta_completa_fracao` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `dificuldade_tranquila_casa_paciente_primeira_compra_mes_maximo` | máximo 1 | menor | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `dificuldade_tranquila_casa_paciente_valor_da_casa_mes1_sobre_renda` | mínimo 0.47 | maior | 0.942 | 0.942 | 0.942 | 0.942 | 0.942 | 0.942 | 0.942 | 0.942 | 0.942 | 0.942 |
| `dificuldade_tranquila_casa_apressado_limite_que_sobra_mes1_sobre_renda` | mínimo 0.83 | maior | 1.663 | 1.663 | 1.663 | 1.663 | 1.663 | 1.663 | 1.663 | 1.663 | 1.663 | 1.663 |
| `dificuldade_normal_poupador_menos_gastador_patrimonio_sobre_renda` | mínimo 0.9 | maior | 1.815 | 1.815 | 1.815 | 1.815 | 1.815 | 1.815 | 1.815 | 1.815 | 1.815 | 1.815 |
| `dificuldade_normal_planejadores_meses_negativos` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `dificuldade_normal_planejadores_meses_sem_guardar_10_por_cento_da_renda` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `dificuldade_normal_casa_paciente_sem_cartao_fracao` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `dificuldade_normal_casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda` | mínimo 0.23 | maior | 0.466 | 0.466 | 0.466 | 0.466 | 0.466 | 0.466 | 0.466 | 0.466 | 0.466 | 0.466 |
| `dificuldade_normal_casa_patrimonio_com_casa_mes24_com_imprevisto_paciente_menos_apressado_sobre_renda` | mínimo 0.12 | maior | 0.258 | 0.258 | 0.258 | 0.258 | 0.258 | 0.258 | 0.258 | 0.258 | 0.258 | 0.258 |
| `dificuldade_normal_casa_apressado_juros_sobre_preco_minimo` | mínimo 0.36 | maior | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 |
| `dificuldade_normal_casa_paciente_bem_estar_mes24_acima_de_60` | 10 a 30 | maior | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 |
| `dificuldade_normal_casa_paciente_menos_apressado_bem_estar_mes12` | mínimo 4 | maior | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 |
| `dificuldade_normal_equilibrado_menos_poupador_bem_estar_mes6` | mínimo 1.86 | maior | 3.72 | 3.72 | 3.72 | 3.72 | 3.72 | 3.72 | 3.72 | 3.72 | 3.72 | 3.72 |
| `dificuldade_normal_casa_paciente_menos_apressado_saude_mes12` | — | — | 26.86 | 26.86 | 26.86 | 26.86 | 26.86 | 26.86 | 26.86 | 26.86 | 26.86 | 26.86 |
| `dificuldade_apertada_poupador_menos_gastador_patrimonio_sobre_renda` | mínimo 1.6 | maior | 3.218 | 3.218 | 3.218 | 3.218 | 3.218 | 3.218 | 3.218 | 3.218 | 3.218 | 3.218 |
| `dificuldade_apertada_planejadores_meses_negativos` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `dificuldade_apertada_planejadores_meses_sem_guardar_10_por_cento_da_renda` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `dificuldade_apertada_casa_paciente_sem_cartao_fracao` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `dificuldade_apertada_casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda` | mínimo 0.74 | maior | 1.487 | 1.487 | 1.487 | 1.487 | 1.487 | 1.487 | 1.487 | 1.487 | 1.487 | 1.487 |
| `dificuldade_apertada_casa_patrimonio_com_casa_mes24_com_imprevisto_paciente_menos_apressado_sobre_renda` | mínimo 0.62 | maior | 1.258 | 1.258 | 1.258 | 1.258 | 1.258 | 1.258 | 1.258 | 1.258 | 1.258 | 1.258 |
| `dificuldade_apertada_casa_apressado_juros_sobre_preco_minimo` | mínimo 0.36 | maior | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 | 0.718 |
| `dificuldade_apertada_casa_paciente_bem_estar_mes24_acima_de_60` | 10 a 30 | maior | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 |
| `dificuldade_apertada_casa_paciente_menos_apressado_bem_estar_mes12` | — | — | -4 | -4 | -4 | -4 | -4 | -4 | -4 | -4 | -4 | -4 |
| `dificuldade_apertada_casa_paciente_menos_apressado_saude_mes12` | — | — | -11.14 | -11.14 | -11.14 | -11.14 | -11.14 | -11.14 | -11.14 | -11.14 | -11.14 | -11.14 |
| `dificuldade_apertada_gastador_negativo_fracao` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `dificuldade_apertada_casa_apressado_atras_do_paciente_mes24_fracao` | mínimo 1 | maior | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `dificuldade_apertada_casa_apressado_casa_toda_no_mes1_fracao` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `dificuldade_apertada_casa_apressado_cesta_primeiro_ano` | máximo 70 | menor | 58.48 | 58.48 | 58.48 | 58.48 | 58.48 | 58.48 | 58.48 | 58.48 | 58.48 | 58.48 |
| `dificuldade_apertada_equilibrado_cesta_media` | máximo 80 | menor | 78.82 | 78.82 | 78.82 | 78.82 | 78.82 | 78.82 | 78.82 | 78.82 | 78.82 | 78.82 |
| `limite_dificuldades_com_parcelado_acima_do_limite` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `limite_compras_recusadas_na_apertada` | mínimo 1 | maior | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| `semanas_meses_sem_chegar_a_semana_4` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `energia_meses_fora_da_conta` | máximo 0 | menor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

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
- `poupador_menos_gastador_saude_media`: Saúde final média do poupador menos a do gastador (sem dívida), em pontos (hoje perto de 23,7; o mínimo é a metade).
- `equilibrado_menos_gastador_saude_media`: Saúde final média do equilibrado menos a do gastador (sem dívida), em pontos (hoje perto de 30; o mínimo é a metade; até o núcleo 4, perto de 50).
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
- `casa_paciente_menos_apressado_saude_mes12`: Saúde média do paciente menos a do apressado no mês 12, em pontos: a recuperação só devolve o que o mês tirou e a cesta abaixo de 70% tira saúde.
- `casa_paciente_bonus_de_saude_da_casa_24m`: Bônus de saúde da casa (fogão e mesa) aplicado de fato ao paciente em 24 meses, na média: a casa não é anulada pela saturação.
- `casa_apressado_saude_perdida_pela_cesta_24m`: Saúde que a cesta abaixo de 70% da referência tira do apressado em 24 meses, na média: a parcela que come a comida pesa na saúde.
- `casa_apressado_saude_mes12`: Saúde média do apressado no mês 12 (só acompanhada).
- `casa_paciente_saude_mes12`: Saúde média do paciente no mês 12 (só acompanhada).
- `dificuldade_tranquila_poupador_menos_gastador_patrimonio_sobre_renda`: Patrimônio médio do poupador menos o do gastador no sexto mês, em fração da renda, na dificuldade tranquila (hoje perto de 0.714).
- `dificuldade_tranquila_planejadores_meses_negativos`: Meses em que o equilibrado ou o poupador fecharam no negativo, na dificuldade tranquila: quem planeja fica no azul.
- `dificuldade_tranquila_planejadores_meses_sem_guardar_10_por_cento_da_renda`: Meses em que o poupador ou o paciente não guardaram 10% da renda da dificuldade tranquila ("pague-se primeiro").
- `dificuldade_tranquila_casa_paciente_sem_cartao_fracao`: Partidas (sem e com o imprevisto do mês 6) em que o paciente nunca usa o cartão em 24 meses, na dificuldade tranquila.
- `dificuldade_tranquila_casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda`: Patrimônio mais a casa no mês 24, médio, do paciente menos o do apressado, em fração da renda, na dificuldade tranquila (hoje perto de 0.451).
- `dificuldade_tranquila_casa_patrimonio_com_casa_mes24_com_imprevisto_paciente_menos_apressado_sobre_renda`: O mesmo, com o imprevisto de R$ 600,00 no mês 6, na dificuldade tranquila (hoje perto de 0.451).
- `dificuldade_tranquila_casa_apressado_juros_sobre_preco_minimo`: Menor razão, entre as sementes, entre os juros do apressado em 24 meses e o preço que parcelou, na dificuldade tranquila (hoje perto de 0,72).
- `dificuldade_tranquila_casa_paciente_bem_estar_mes24_acima_de_60`: Bem-estar médio do paciente no mês 24 menos o inicial (60), na dificuldade tranquila: a mesa, sem dívida, sobe o medidor, que para antes de 90 (hoje perto de 20).
- `dificuldade_tranquila_casa_paciente_menos_apressado_bem_estar_mes12`: Bem-estar médio do paciente menos o do apressado no mês 12, na dificuldade tranquila: a dívida pesa (hoje perto de 5).
- `dificuldade_tranquila_equilibrado_menos_poupador_bem_estar_mes6`: Bem-estar médio do equilibrado (que passeia quando cabe) menos o do poupador (que não passeia) no sexto mês, na dificuldade tranquila (hoje perto de 11).
- `dificuldade_tranquila_casa_paciente_menos_apressado_saude_mes12`: Saúde média do paciente menos a do apressado no mês 12, na dificuldade tranquila (só acompanhada).
- `dificuldade_tranquila_gastador_meses_negativos`: Meses em que o gastador fecha no negativo, na tranquila: há folga.
- `dificuldade_tranquila_equilibrado_cesta_completa_fracao`: Meses em que o equilibrado compra a cesta sorteada inteira, na tranquila: há folga.
- `dificuldade_tranquila_casa_paciente_primeira_compra_mes_maximo`: Último mês, entre as sementes, em que o paciente faz a primeira compra da casa, na tranquila: o dinheiro e a reserva iniciais deixam comprar no mês 1.
- `dificuldade_tranquila_casa_paciente_valor_da_casa_mes1_sobre_renda`: Valor médio das melhorias do paciente no fim do mês 1, em fração da renda, na tranquila: a casa começa com geladeira e fogão (hoje perto de 0.942).
- `dificuldade_tranquila_casa_apressado_limite_que_sobra_mes1_sobre_renda`: Limite do cartão que sobra ao apressado no fim do mês 1, médio, em fração da renda, na tranquila: depois da casa parcelada, ainda há folga (hoje perto de 1.663).
- `dificuldade_normal_poupador_menos_gastador_patrimonio_sobre_renda`: Patrimônio médio do poupador menos o do gastador no sexto mês, em fração da renda, na dificuldade normal (hoje perto de 1.815).
- `dificuldade_normal_planejadores_meses_negativos`: Meses em que o equilibrado ou o poupador fecharam no negativo, na dificuldade normal: quem planeja fica no azul.
- `dificuldade_normal_planejadores_meses_sem_guardar_10_por_cento_da_renda`: Meses em que o poupador ou o paciente não guardaram 10% da renda da dificuldade normal ("pague-se primeiro").
- `dificuldade_normal_casa_paciente_sem_cartao_fracao`: Partidas (sem e com o imprevisto do mês 6) em que o paciente nunca usa o cartão em 24 meses, na dificuldade normal.
- `dificuldade_normal_casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda`: Patrimônio mais a casa no mês 24, médio, do paciente menos o do apressado, em fração da renda, na dificuldade normal (hoje perto de 0.466).
- `dificuldade_normal_casa_patrimonio_com_casa_mes24_com_imprevisto_paciente_menos_apressado_sobre_renda`: O mesmo, com o imprevisto de R$ 600,00 no mês 6, na dificuldade normal (hoje perto de 0.258).
- `dificuldade_normal_casa_apressado_juros_sobre_preco_minimo`: Menor razão, entre as sementes, entre os juros do apressado em 24 meses e o preço que parcelou, na dificuldade normal (hoje perto de 0,72).
- `dificuldade_normal_casa_paciente_bem_estar_mes24_acima_de_60`: Bem-estar médio do paciente no mês 24 menos o inicial (60), na dificuldade normal: a mesa, sem dívida, sobe o medidor, que para antes de 90 (hoje perto de 20).
- `dificuldade_normal_casa_paciente_menos_apressado_bem_estar_mes12`: Bem-estar médio do paciente menos o do apressado no mês 12, na dificuldade normal: a dívida pesa (hoje perto de 8).
- `dificuldade_normal_equilibrado_menos_poupador_bem_estar_mes6`: Bem-estar médio do equilibrado (que passeia quando cabe) menos o do poupador (que não passeia) no sexto mês, na dificuldade normal (hoje perto de 3.72).
- `dificuldade_normal_casa_paciente_menos_apressado_saude_mes12`: Saúde média do paciente menos a do apressado no mês 12, na dificuldade normal (só acompanhada).
- `dificuldade_apertada_poupador_menos_gastador_patrimonio_sobre_renda`: Patrimônio médio do poupador menos o do gastador no sexto mês, em fração da renda, na dificuldade apertada (hoje perto de 3.218).
- `dificuldade_apertada_planejadores_meses_negativos`: Meses em que o equilibrado ou o poupador fecharam no negativo, na dificuldade apertada: quem planeja fica no azul.
- `dificuldade_apertada_planejadores_meses_sem_guardar_10_por_cento_da_renda`: Meses em que o poupador ou o paciente não guardaram 10% da renda da dificuldade apertada ("pague-se primeiro").
- `dificuldade_apertada_casa_paciente_sem_cartao_fracao`: Partidas (sem e com o imprevisto do mês 6) em que o paciente nunca usa o cartão em 24 meses, na dificuldade apertada.
- `dificuldade_apertada_casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda`: Patrimônio mais a casa no mês 24, médio, do paciente menos o do apressado, em fração da renda, na dificuldade apertada (hoje perto de 1.487).
- `dificuldade_apertada_casa_patrimonio_com_casa_mes24_com_imprevisto_paciente_menos_apressado_sobre_renda`: O mesmo, com o imprevisto de R$ 600,00 no mês 6, na dificuldade apertada (hoje perto de 1.258).
- `dificuldade_apertada_casa_apressado_juros_sobre_preco_minimo`: Menor razão, entre as sementes, entre os juros do apressado em 24 meses e o preço que parcelou, na dificuldade apertada (hoje perto de 0,72).
- `dificuldade_apertada_casa_paciente_bem_estar_mes24_acima_de_60`: Bem-estar médio do paciente no mês 24 menos o inicial (60), na dificuldade apertada: a mesa, sem dívida, sobe o medidor, que para antes de 90 (hoje perto de 20).
- `dificuldade_apertada_casa_paciente_menos_apressado_bem_estar_mes12`: Bem-estar médio do paciente menos o do apressado no mês 12, na dificuldade apertada (só acompanhada: o limite só deixa parcelar parte da casa e a parcela pesa pouco).
- `dificuldade_apertada_casa_paciente_menos_apressado_saude_mes12`: Saúde média do paciente menos a do apressado no mês 12, na dificuldade apertada (só acompanhada).
- `dificuldade_apertada_gastador_negativo_fracao`: Partidas em que o gastador fecha o sexto mês no negativo, na apertada.
- `dificuldade_apertada_casa_apressado_atras_do_paciente_mes24_fracao`: Sementes em que o apressado termina o mês 24 com menos patrimônio mais casa que o paciente, sem e com o imprevisto, na apertada: os juros cobram.
- `dificuldade_apertada_casa_apressado_casa_toda_no_mes1_fracao`: Sementes em que o apressado parcela a casa toda no mês 1, na apertada: o limite do cartão segura.
- `dificuldade_apertada_casa_apressado_cesta_primeiro_ano`: Parte média da cesta de referência que o apressado compra no primeiro ano, na apertada, pela medida da regra (cestaDoMes): abaixo de 70% a saúde cai.
- `dificuldade_apertada_equilibrado_cesta_media`: Parte média da cesta de referência que o equilibrado compra, na apertada (cestaDoMes): a sobra do mês não cobre a cesta (hoje perto de 78,8, com o salário de R$ 2.600,00).
- `limite_dificuldades_com_parcelado_acima_do_limite`: Dificuldades em que parcelar a casa toda no mês 1, sem olhar o limite, deixa no cartão mais do que o limite: a compra que passa é recusada.
- `limite_compras_recusadas_na_apertada`: Compras parceladas recusadas pelo limite quando se tenta parcelar a casa toda no mês 1 da apertada (limite de R$ 2.000,00).
- `semanas_meses_sem_chegar_a_semana_4`: Meses, de todos os robôs nas três dificuldades, que fecharam antes da semana 4: os robôs avançam as semanas.
- `energia_meses_fora_da_conta`: Meses em que a energia gasta não é a das partidas que a energia do mês permite (a sobra passa de semana, nada passa de mês), em todos os robôs e dificuldades.
