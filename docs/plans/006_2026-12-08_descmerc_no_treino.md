# Plano 006: DESCMERC no Treino do Modelo (Experimento Medido)

**Status:** Em andamento
**Data:** 2026-12-08
**Fase do roadmap:** 3.5 · [ROADMAP](../ROADMAP.md)
**Requisitos:** `REQ-03`
**Pesquisa:** [001 — Dados para treinar a IA](../pesquisa/001_dados_para_treinar_a_ia.md)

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

- `docs/MODELO_IA.md` (fontes, medição e, se entrar, atribuição), pesquisa 001 (resultado), `INDEX.md`, `AGENTS.md` (comando novo), `docs/BASE_CONTRACT.md` (testes) e `scripts/gates.py` (testes novos).

## Fora do escopo

- Usar a DESCMERC para o grupo NOVA.
- Mudar a técnica do modelo.

## Depende de

- Mais notas reais no conjunto de avaliação, para medir ganhos pequenos com segurança. O experimento roda com os 421 itens atuais; se o usuário enviar notas novas, elas entram pelo `scripts/treino/adicionar_nota_avaliacao.py` e a medição é refeita.

---

## Pronto quando

- [ ] A base foi baixada pelo script e descrita na pesquisa 001.
- [ ] O mapa NCM → categoria está num arquivo revisável, com testes.
- [ ] A comparação com e sem a DESCMERC está medida e documentada.
- [ ] A decisão segue a regra da Etapa 4, e o modelo versionado só muda se ela entrar.
- [ ] Gates 1, 2 e 3 passando.
