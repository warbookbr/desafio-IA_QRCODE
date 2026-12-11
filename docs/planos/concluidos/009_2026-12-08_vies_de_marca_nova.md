# Plano 009: Corrigir o Viés de Marca no Grupo NOVA

**Status:** Concluído em 2026-12-08: o modelo novo **não entrou** (ver "Resultado")
**Data:** 2026-12-08
**Fase do roadmap:** 3.7 · [ROADMAP](../../projeto/roadmap.md)
**Requisitos:** `REQ-03`

---

## Problema

Cortes frescos saem como ultraprocessados quando a descrição traz uma marca que também vende ultraprocessados. Exemplo: "Frango Sadia Supreme" sai ultraprocessado com 97% de certeza. No Open Food Facts, a maioria dos produtos dessas marcas é empanado, salsicha ou presunto, e o modelo aprendeu a marca em vez do produto.

## Como corrigir

1. Medir o modelo atual (`avaliar_modelo.py`) e guardar os números de partida.
2. Ampliar `scripts/treino/itens_granel.csv` com cortes frescos de frango, carne bovina e porco combinados com as marcas Sadia, Seara, Perdigão, Aurora e outras do mesmo tipo (pelo campo `complementos`), com NOVA 1.
3. Nenhuma linha nova copia um item do conjunto de avaliação: conferir pela descrição normalizada antes de treinar.
4. Retreinar (`treinar_modelo.py`) e medir de novo, com o limite escolhido pela regra de sempre.
5. Teste de regressão com descrições novas, escritas para o teste (não tiradas do conjunto de avaliação): corte fresco com marca sai NOVA 1, e produto ultraprocessado da mesma marca continua NOVA 4.

## Regra de decisão (fixada antes de rodar)

O modelo novo só entra se, no conjunto de avaliação, com o limite escolhido pela regra:
- os acertos do grupo NOVA **aumentam** e os erros do grupo NOVA não aumentam;
- os acertos da categoria **não diminuem** e os erros da categoria não aumentam.

Se não cumprir, o modelo atual fica, o experimento é documentado em `docs/guias/modelo_ia.md` e a fase fecha como "não entrou", como na 3.5.

## Pronto quando

- [x] Números antes e depois documentados em `docs/guias/modelo_ia.md`.
- [x] A decisão seguiu a regra acima.
- [x] Teste de regressão do viés de marca em `tests/test_modelo_proprio.py` (só se o modelo novo entrar). Não se aplica: o modelo novo não entrou (ver "Resultado").
- [x] Gate 2 passa.

## Resultado

**Não entrou.** Com as linhas novas, o grupo NOVA ganhou 3 acertos (271 para 274 de 331) e perdeu 2 erros (54 para 52), mas a categoria perdeu 2 acertos (395 para 393 de 421, com os mesmos 20 erros), e a regra pede que ela não perca acertos. O modelo `2026-12-08-69ed9bef` e `scripts/treino/itens_granel.csv` ficaram como estavam. Números e linhas testadas em [MODELO_IA.md](../../guias/modelo_ia.md#experimento-do-viés-de-marca-no-grupo-nova).
