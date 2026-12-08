# Plano 009: Corrigir o Viés de Marca no Grupo NOVA

**Status:** Em andamento
**Data:** 2026-12-08
**Fase do roadmap:** 3.7 · [ROADMAP](../ROADMAP.md)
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

Se não cumprir, o modelo atual fica, o experimento é documentado em `docs/MODELO_IA.md` e a fase fecha como "não entrou", como na 3.5.

## Pronto quando

- [ ] Números antes e depois documentados em `docs/MODELO_IA.md`.
- [ ] A decisão seguiu a regra acima.
- [ ] Teste de regressão do viés de marca em `tests/test_modelo_proprio.py` (só se o modelo novo entrar).
- [ ] Gate 2 passa.
