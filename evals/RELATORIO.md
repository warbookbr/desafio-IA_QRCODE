# Relatório dos evals

Gerado por `npm run evals` (ou `npm run evals:relatorio`) a partir de `evals/historico.jsonl`; não edite à mão.
Cada coluna é uma rodada (commit, data e semente; `*` = rodada com mudanças sem commit), as últimas 10 de cada módulo.
Marcas: "(regressão)" piorou em relação à rodada anterior da mesma semente, pela direção da métrica; "(fora do limite)" saiu do limite declarado pelo módulo.

## Última rodada

`bd8036f` 2026-12-10 s1, semente 1: todas as métricas dentro dos limites.

- Primeira rodada com esta semente.

## nucleo

| Métrica | Limite | Melhor | `bd8036f` 2026-12-10 s1 |
|---|---|---|---|
| `gastador_negativo_fracao` | mínimo 1 | maior | 1 |
| `equilibrado_nao_negativo_fracao` | mínimo 1 | maior | 1 |
| `poupador_positivo_fracao` | mínimo 1 | maior | 1 |
| `equilibrado_meses_acima_da_sobra` | máximo 0 | menor | 0 |
| `poupador_menos_equilibrado_saldo_medio_centavos` | mínimo 1 | maior | 50359 |
| `equilibrado_menos_gastador_saldo_medio_centavos` | mínimo 1 | maior | 259365 |
| `poupador_menos_gastador_saude_media` | mínimo 0.01 | maior | 52.04 |
| `equilibrado_menos_gastador_saude_media` | mínimo 0.01 | maior | 53.1 |
| `gastador_saldo_medio_centavos` | — | — | -251795 |
| `equilibrado_saldo_medio_centavos` | — | — | 7570 |
| `poupador_saldo_medio_centavos` | — | — | 57929 |
| `gastador_saude_media` | — | — | 24.2 |
| `equilibrado_saude_media` | — | — | 77.3 |
| `poupador_saude_media` | — | — | 76.24 |

- `gastador_negativo_fracao`: Partidas (com e sem dívida) em que o gastador termina o sexto mês negativo.
- `equilibrado_nao_negativo_fracao`: Partidas (com e sem dívida) em que o equilibrado termina o sexto mês sem saldo negativo.
- `poupador_positivo_fracao`: Partidas (com e sem dívida) em que o poupador termina o sexto mês positivo.
- `equilibrado_meses_acima_da_sobra`: Meses em que o equilibrado gastou mais do que a sobra do mês.
- `poupador_menos_equilibrado_saldo_medio_centavos`: Saldo final médio do poupador menos o do equilibrado (sem dívida), em centavos.
- `equilibrado_menos_gastador_saldo_medio_centavos`: Saldo final médio do equilibrado menos o do gastador (sem dívida), em centavos.
- `poupador_menos_gastador_saude_media`: Saúde final média do poupador menos a do gastador (sem dívida).
- `equilibrado_menos_gastador_saude_media`: Saúde final média do equilibrado menos a do gastador (sem dívida).
- `gastador_saldo_medio_centavos`: Saldo final médio do gastador (sem dívida), em centavos.
- `equilibrado_saldo_medio_centavos`: Saldo final médio do equilibrado (sem dívida), em centavos.
- `poupador_saldo_medio_centavos`: Saldo final médio do poupador (sem dívida), em centavos.
- `gastador_saude_media`: Saúde final média do gastador (sem dívida).
- `equilibrado_saude_media`: Saúde final média do equilibrado (sem dívida).
- `poupador_saude_media`: Saúde final média do poupador (sem dívida).
