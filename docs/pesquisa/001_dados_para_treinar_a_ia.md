# 001 — Dados para treinar a IA de categorização

**Fase do roadmap:** 2 — Modelo de IA próprio
**Status:** Concluída (2026-12-08); a DESCMERC ficou como oportunidade, ver "Resultado"

## Pergunta

De onde tirar **milhares de descrições de produtos de mercado já rotuladas** (categoria de gasto e escala NOVA) para treinar um modelo pequeno, que roda sem internet?

## Fontes

| Fonte | O que é | Licença | Consultado em |
|---|---|---|---|
| [DESCMERC](https://github.com/vinidiol/descmerc) | 1,1 milhão de descrições de produtos tiradas de notas fiscais eletrônicas, com o código NCM, classificadas por auditores fiscais (Receita do DF) | CC0 (domínio público) | 2026-12-07 |
| [Open Food Facts](https://world.openfoodfacts.org/data) | Base colaborativa mundial de alimentos, com o grupo NOVA (1 a 4) de cada produto e o país de venda | ODbL (base) + DbCL (conteúdo) | 2026-12-07 |
| [Open Food Facts no Hugging Face](https://huggingface.co/datasets/openfoodfacts/product-database) | A mesma base em formato Parquet (colunas separadas) | ODbL | 2026-12-07 |
| [Guia Alimentar para a População Brasileira](https://idec.org.br/dicas-e-direitos/guia-alimentar-alimentacao-saudavel) (Ministério da Saúde, 2014) | Define os 4 grupos da escala NOVA usados no feedback nutricional | Documento público | 2026-12-07 |
| Notas reais do autor (`tests/fixtures/nfce_rs_*.html`) | 21 itens reais da SEFAZ-RS, anonimizados | Do autor | 2026-12-07 |

## Achados

### 1. DESCMERC: o jeito que a nota fiscal escreve
- Os textos têm exatamente o estilo das notas: abreviações, marcas e tamanhos ("SH ELSE EXTRA 400", "SAB HIDRAMAIS BLUEBERRY 500ML").
- Cada descrição tem o **código NCM**, a classificação fiscal oficial do produto. O capítulo do NCM já separa os tipos de produto: 02 carnes, 04 laticínios e ovos, 07 legumes, 08 frutas, 09 café e erva-mate, 19 pães, massas e biscoitos, 22 bebidas, 33 cosméticos, 34 sabões e limpeza, 48 papel.
- Rótulos dos especialistas: bebidas alcoólicas, cosméticos e higiene, limpeza, alimentos, material de construção e material elétrico.
- Tamanho: amostra de 740 KB e base completa de 9,4 MB compactada.
- Licença CC0: pode usar, adaptar e redistribuir sem restrição.
- **Limite:** não traz a escala NOVA, e "alimentos" é um rótulo só. A categoria de gasto sai do NCM. A NOVA sai do NCM apenas em parte (fruta in natura é clara; pão e biscoito variam).

### 2. Open Food Facts: a escala NOVA de verdade
- Cada produto tem `nova_group` de 1 a 4, a mesma escala do Guia Alimentar.
- Dá para filtrar produtos vendidos no Brasil (`countries_tags = en:brazil`).
- **A busca pela API agora exige conta:** testado em 2026-12-07, ela devolve a página "accessible to users with an Open Food Facts account". O acesso aberto é pelos arquivos completos: CSV de cerca de 1 GB compactado, ou Parquet no Hugging Face, de onde dá para ler só as colunas necessárias.
- Licença ODbL: exige citar a fonte. Se publicarmos uma base derivada, ela também precisa ser ODbL.
- **Limite:** os nomes são de embalagem ("Biscoito Recheado Chocolate"), não de nota fiscal ("BISC REC CHOC"). Ajuda a aprender a NOVA, mas não o jeito abreviado.

### 3. Escala NOVA (Guia Alimentar, 2014)
| Grupo | Exemplos | No projeto |
|---|---|---|
| 1. In natura ou minimamente processados | frutas, legumes, arroz, feijão, ovos, carne fresca, leite | `In natura / Minimamente processado` |
| 2. Ingredientes culinários processados | óleo, sal, açúcar, manteiga | `Ingrediente culinário processado` |
| 3. Processados | conservas, queijos, pão de farinha, fermento, água e sal | `Alimento processado` |
| 4. Ultraprocessados | refrigerantes, biscoitos, salgadinhos, embutidos, macarrão instantâneo | `Alimento ultraprocessado` |
| (não é alimento) | limpeza, higiene | `Não aplicável (Não alimento)` |

A recomendação central do Guia é **evitar ultraprocessados** e dar preferência aos in natura. Essa é a base do feedback nutricional da Fase 3.

### 4. Nossas notas reais
- São 21 itens. Poucos para treinar, mas são **o teste mais honesto**, porque o modelo nunca os vê no treino.

### Outras fontes vistas e não verificadas
- "Classificação Produtos Varejo CPG PTBR" (Kaggle), citado em [artigo no arXiv](https://arxiv.org/pdf/2403.01638v1.pdf): licença e conteúdo não conferidos.
- Estudo com notas do programa Nota Fiscal Gaúcha (supermercados): não encontramos base pública.

## Decisão (proposta em 2026-12-07)

Combinar as fontes, cada uma no que faz melhor:

| Fonte | Ensina |
|---|---|
| DESCMERC | o jeito abreviado da nota e a categoria de gasto (pelo NCM); separa alimento de não alimento |
| Open Food Facts (Brasil) | a escala NOVA dos alimentos |
| Lista revisada à mão | casos que faltarem (hortifrúti vendido por kg, padaria, produtos regionais como erva-mate) |
| Notas reais | **só para medir** o acerto, nunca para treinar |

## Resultado (Fase 2, plano [004](../plans/done/004_2026-12-08_modelo_ia_proprio.md))

O que foi feito difere da proposta em três pontos:

- **DESCMERC não foi usada.** O jeito abreviado da nota foi ensinado gerando variações dos nomes do Open Food Facts e das listas próprias (maiúsculas, sem acento, abreviações, peso e código). A DESCMERC continua sendo a fonte mais próxima do texto real da nota e pode melhorar o modelo, principalmente em não alimentos e marcas.
- **Open Food Facts pelo CSV completo, não pelo Parquet:** o script lê o CSV em streaming e grava só o recorte do Brasil (37.208 produtos com nome; 7.733 com grupo NOVA).
- **Listas próprias maiores que o previsto:** itens a granel e não alimentos viraram as listas `scripts/treino/itens_granel.csv` e `nao_alimentos.csv`, porque o Open Food Facts quase não tem hortifruti, carne fresca nem não alimentos.

As notas reais ficaram só para medir, como proposto: 421 descrições de oito notas. Números atuais e como melhorar em [`MODELO_IA.md`](../MODELO_IA.md).

## Pendências

- [ ] Avaliar a DESCMERC no treino (registrado como Fase 3.5 no [roadmap](../ROADMAP.md)): baixar a base, medir quantos itens são de supermercado, montar o mapa NCM → categoria de gasto e comparar o acerto no conjunto de avaliação com e sem ela.
- [x] Confirmar o Open Food Facts filtrando o Brasil, e quantos produtos têm NOVA (feito com o CSV, não com o Parquet).
- [x] Rotular os itens reais (gabarito do teste): 421 descrições, rotuladas e revisadas por agentes de IA, com os casos ambíguos decididos pelo autor.
- [x] ~~Montar a tabela NCM → categoria → NOVA~~: só faz sentido junto com a DESCMERC (primeiro item).
