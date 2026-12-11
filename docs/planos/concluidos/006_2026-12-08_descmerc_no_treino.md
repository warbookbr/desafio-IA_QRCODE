# Plano 006: DESCMERC no Treino do Modelo (Experimento Medido)

**Status:** Concluído em 2026-12-08: a DESCMERC **não entrou** no modelo (ver "Resultado")
**Data:** 2026-12-08
**Fase do roadmap:** 3.5 · [ROADMAP](../../projeto/roadmap.md)
**Requisitos:** `REQ-03`
**Pesquisa:** [001 — Dados para treinar a IA](../../pesquisa/001_2026-12-08_dados_para_treinar_a_ia.md)

---

## Objetivo

Descobrir, com medição, se a DESCMERC melhora a categoria de gasto do modelo próprio. Ela só entra no modelo versionado se a categoria melhorar no conjunto de avaliação sem piorar o grupo NOVA.

## A base

- [DESCMERC](https://github.com/vinidiol/descmerc): 1.117.623 descrições de mercadorias tiradas de NF-e, com o código NCM e um rótulo de especialistas (auditores da Receita do Distrito Federal). Licença CC0 1.0 (domínio público), conferida em 2026-12-08.
- Arquivo: `BaseDESC_NCM.zip` (cerca de 9 MB), com as colunas `XPROD` (descrição), `NCM`, `rotulo` e `Item`.
- Rótulos de especialistas (`Item`): 30 cachaças e destilados; 31 vinhos e fermentados; 38 perfumaria, higiene pessoal e cosméticos; 39 limpeza; 40 alimentos; 41 material de construção; 42 material elétrico.
- Não traz a escala NOVA.

## Etapas

### Etapa 1 — Baixar e conhecer a base

- Script em `scripts/treino/` que baixa o zip para `dados_treino/` (fora do git), como o do Open Food Facts. O app nunca baixa nada.
- Medir: quantas linhas por rótulo, quantas parecem de supermercado, quantas descrições repetidas e quantas são iguais (depois da normalização) a itens do conjunto de avaliação. Registrar os números na pesquisa 001.

### Etapa 2 — Mapa para as categorias de gasto

- Rótulos que não dependem do NCM: 38 e 39 → Limpeza e Higiene; 30 e 31 → Bebidas; 41 e 42 → Utilidades e Outros.
- Alimentos (40): mapear pelo NCM **só nos capítulos ou posições sem ambiguidade** (ex.: carnes, laticínios, hortaliças e frutas frescas, bebidas não alcoólicas). Capítulos que misturam categorias (ex.: 19, pães, massas e biscoitos) ficam de fora ou só entram por posições específicas.
- O mapa fica num arquivo próprio, revisável, com o motivo de cada linha.
- A DESCMERC entra **só no ajuste da categoria**, nunca no do grupo NOVA.

### Etapa 3 — Experimento

- Treinar com e sem a DESCMERC, com a mesma semente e as mesmas outras fontes.
- Controlar o peso: amostra ou peso por fonte, para a DESCMERC não dominar as outras (hoje são cerca de 120 mil exemplos).
- Medir no conjunto de avaliação (categoria, NOVA e "Não identificado") e nos produtos separados do treino. Registrar a tabela de comparação.
- Itens iguais aos do conjunto de avaliação continuam fora do treino (o filtro já existe).

### Etapa 4 — Decisão

- **Entra** se a categoria melhorar e o grupo NOVA não piorar. Com 421 itens, 1 ponto percentual são cerca de 4 itens: diferença menor que isso é empate, e empate não entra.
- **Não entra** em qualquer outro caso. O script e o mapa ficam no repositório, com a medição documentada, para repetir o experimento quando o conjunto de avaliação crescer.

### Etapa 5 — Documentação

- `docs/guias/modelo_ia.md` (fontes, medição e, se entrar, atribuição), pesquisa 001 (resultado), `INDEX.md`, `AGENTS.md` (comando novo), `docs/projeto/contrato.md` (testes) e `scripts/gates.py` (testes novos).

## Resultado (2026-12-08)

- **Etapa 1, feita.** `scripts/treino/baixar_descmerc.py` baixa e descompacta a base em `dados_treino/descmerc/`. São 1.117.623 linhas; 63% são de produtos que um supermercado vende, e os alimentos são só industrializados (sem hortifruti nem carne fresca). 33 linhas são iguais a 14 itens do conjunto de avaliação e saem pelo filtro. Números na [pesquisa 001](../../pesquisa/001_2026-12-08_dados_para_treinar_a_ia.md#avaliação-da-descmerc-fase-35-plano-006).
- **Etapa 2, feita.** `scripts/treino/mapa_ncm.csv` tem 76 linhas, cada uma com o motivo: 9 dos rótulos que não dependem do NCM (três são exceções), a regra geral dos alimentos, 44 posições de alimentos aceitas e 22 deixadas de fora. Uma amostra de descrições de cada linha foi conferida (`experimento_descmerc.py --amostras`). Os exemplos da DESCMERC não têm grupo NOVA.
- **Etapa 3, feita.** `scripts/treino/experimento_descmerc.py` testou 1.000, 3.000 e 10.000 exemplos da DESCMERC por categoria e escolheu 10.000 nos produtos separados do treino. O conjunto de avaliação só mediu essa configuração.
- **Etapa 4, decisão: não entra.** Com o limite escolhido pela regra de sempre, a categoria foi de 395 para 398 acertos em 421 (0,7 ponto, abaixo do mínimo de 1 ponto), o grupo NOVA caiu de 271 para 269 em 331 e os "Não identificado" foram de 6 para 10. Os erros de categoria caíram de 20 para 13. O modelo versionado não mudou.
- **Etapa 5, feita.** Tabelas em [`MODELO_IA.md`](../../guias/modelo_ia.md#experimento-com-a-descmerc); pesquisa 001, `INDEX.md`, `AGENTS.md`, `BASE_CONTRACT.md` e `scripts/gates.py` atualizados.

Não chegaram notas novas durante o experimento: ele rodou com os 421 itens atuais. Para repetir depois de ampliar o conjunto de avaliação: `python scripts/treino/experimento_descmerc.py`.

## Fora do escopo

- Usar a DESCMERC para o grupo NOVA.
- Mudar a técnica do modelo.

## Depende de

- Mais notas reais no conjunto de avaliação, para medir ganhos pequenos com segurança. O experimento roda com os 421 itens atuais; se o usuário enviar notas novas, elas entram pelo `scripts/treino/adicionar_nota_avaliacao.py` e a medição é refeita.

---

## Pronto quando

- [x] A base foi baixada pelo script e descrita na pesquisa 001.
- [x] O mapa NCM → categoria está num arquivo revisável, com testes (`tests/test_descmerc.py`).
- [x] A comparação com e sem a DESCMERC está medida e documentada.
- [x] A decisão segue a regra da Etapa 4, e o modelo versionado só muda se ela entrar (não entrou; o modelo não mudou).
- [x] Gates 1, 2 e 3 passando.
