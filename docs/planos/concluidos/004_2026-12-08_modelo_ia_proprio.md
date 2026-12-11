# Plano 004: Modelo de IA Próprio

**Status:** Concluído em 2026-12-08
**Data:** 2026-12-08
**Fase do roadmap:** 2 · [ROADMAP](../../projeto/roadmap.md)
**Requisitos:** `REQ-03`, `REQ-05`

---

## Objetivo

Trocar a classificação principal por um modelo pequeno, treinado no projeto, que roda sem chave e sem internet. Ele classifica cada item em categoria de gasto e escala NOVA, informa a própria certeza e marca como "Não identificado" o que não souber.

Antes disso, corrigir os problemas encontrados na revisão de 2026-12-08 que afetam a classificação e o painel.

## Depende de

- Decisões da seção "Decisões", antes da Etapa 2 (confirmadas pelo usuário em 2026-12-08).
- Uma lista de itens reais de notas, rotulados à mão, para medir o acerto (Etapa 3). As duas fixtures reais já dão 21 itens; o ideal é chegar a pelo menos 150.

---

## Etapas

### Etapa 0 — Correções da revisão de 2026-12-08

Feitas antes do modelo, porque ele herda o mesmo fluxo:

- [x] **Injeção de HTML no painel:** `app.js` montava as tabelas com `innerHTML` usando o nome do produto, o estabelecimento e o diagnóstico. Passou a usar `textContent`.
- [x] **Servidor travado durante a IA:** as rotas `async` chamavam a classificação e o diagnóstico de forma síncrona, parando o servidor enquanto o Gemini respondia. Agora esse trabalho roda em uma thread separada.
- [x] **Padrão "Não identificado" no plano B:** o plano B por regras classificava como "Alimentação Básica / In natura" tudo o que não reconhecia (refrigerante abreviado, chope, pizza, bala, doce de leite). Agora o padrão é "Não identificado", que aparece separado nos gráficos, e o feedback informa quanto do valor ficou sem classificação. Itens não identificados não vão para o cache, para serem classificados de novo quando houver IA.

### Etapa 1 — Cache com origem e versão ✔

Problema encontrado na revisão: o cache guarda para sempre qualquer classificação, inclusive as do plano B. Quem roda sem chave e depois configura uma nunca vê os itens reclassificados, e o modelo novo ficaria escondido atrás de classificações antigas.

- Acrescentar ao `cache_classificacao` as colunas `origem` (`regras`, `modelo_proprio`, `ia_externa`, `agente`) e `versao` (versão do modelo ou das regras).
- O cache só é reaproveitado quando a origem tem prioridade igual ou maior que a do classificador atual e, para o modelo próprio, quando a versão é a mesma.
- Migração simples na inicialização do banco, sem perder os dados existentes.

Feito: colunas `origem` e `versao`; entradas de bancos antigos viram origem `regras`, versão desconhecida, e são refeitas. A regra de reaproveitamento fica em `cache_serve` (`classifier.py`). O schema passou a ser conferido uma vez por banco por processo, não a cada conexão.

### Etapa 2 — Dados de treino ✔

- Fonte principal sugerida: Open Food Facts, que traz nome do produto, categorias e o grupo NOVA de produtos vendidos no Brasil. O download acontece só no script de treino, nunca na execução do app.
- Os nomes do Open Food Facts são completos ("Refrigerante Sprite Limão 2 L"), enquanto a nota traz abreviações ("REFRI SPRITE LIMAO 2L"). O script de treino gera variações abreviadas, em maiúsculas, sem acento e com códigos, como aparecem na NFC-e.
- Mapear as categorias do Open Food Facts para as categorias de gasto do projeto.
- Itens que não são alimento (limpeza, higiene, utilidades) vêm de uma lista própria.

Feito: `scripts/treino/` baixa o recorte do Brasil em streaming (37.208 produtos com nome; 11.438 com categoria mapeada ou grupo NOVA) e gera 74.623 exemplos. Hortifruti e carnes frescas quase não existem no Open Food Facts; por isso também há uma lista própria de itens a granel (`itens_granel.csv`), além da de não alimentos (`nao_alimentos.csv`). Detalhes em `docs/projeto/arquitetura.md`.

### Etapa 3 — Conjunto de avaliação ✔

- Itens reais de notas, rotulados à mão, que **não** entram no treino.
- Medir: acerto da categoria de gasto, acerto do grupo NOVA e quantos itens caem em "Não identificado".
- O número fica documentado em `docs/projeto/arquitetura.md`, com a data e o tamanho do conjunto.

Feito: `tests/fixtures/avaliacao_itens_reais.csv` tem 421 descrições distintas de oito notas reais, rotuladas pelo agente de IA e revisadas por um segundo agente; os casos ambíguos (café solúvel, creme de leite, margarina, achocolatado e massas frescas) foram decididos pelo usuário. Medição final de 2026-12-08, modelo `2026-12-08-69ed9bef`, limite 0,40: 395/421 categorias (94%), 271/331 grupos NOVA (82%), 6/421 "Não identificado" (1%). Notas novas entram pelo `scripts/treino/adicionar_nota_avaliacao.py`, em duas etapas (sugestão do modelo e incorporação dos rótulos revisados).

### Etapa 4 — Modelo e integração ✔

- Modelo sugerido: n-gramas de caracteres com regressão logística, bom para textos curtos e abreviados e rápido para rodar no CPU.
- O modelo treinado fica dentro do projeto (arquivo pequeno), com a versão registrada.
- Abaixo de um limite de certeza, o item vira "Não identificado". O limite é escolhido no conjunto de avaliação.
- Ordem na classificação: cache → modelo próprio → plano B por regras. O Gemini deixa de classificar itens; a IA externa passa a servir só para o texto do feedback (Fase 4).
- O treino roda por um script em `scripts/`, e o teste de acerto é marcado como `lento` (Gate 3).

Feito: modelo `2026-12-08-69ed9bef` (JSON + NPZ, cerca de 400 KB, sem `pickle`), limite de certeza 0,40: o de maior saldo (acertos menos erros) com piso de 80% de acerto da categoria (decisão do usuário em 2026-12-08). **Rodada 2 do treino:** listas próprias ampliadas (utilidades, granel, carnes, mercearia básica), mapa de categorias do Open Food Facts revisto, peso 2 para a lista a granel e compensação parcial das classes no grupo NOVA; o acerto da categoria subiu de 81% para 94%. O Gemini não classifica mais itens.

### Etapa 5 — Documentação ✔

- `README.md`, `INDEX.md`, `docs/projeto/arquitetura.md`, `docs/projeto/contrato.md` e `AGENTS.md` (as regras de IA citam o Gemini como classificador).
- Guia em linguagem simples, `docs/guias/modelo_ia.md`: como a IA foi criada e medida, e como o usuário pode melhorá-la.

---

## Decisões

Confirmadas pelo usuário em 2026-12-08.

| Decisão | Escolha | Motivo |
|---|---|---|
| Biblioteca do modelo | `scikit-learn` | Modelo clássico, pequeno e conhecido; a alternativa sem dependência seria escrever um classificador à mão, com mais código para manter |
| Fonte de treino | Open Food Facts | Única base aberta com grupo NOVA de produtos brasileiros |
| Conjunto de avaliação | Itens reais de notas do autor, anonimizados | Mede o modelo no texto real da NFC-e, não no texto do treino |

## Pendências da revisão de 2026-12-08 (fora desta fase)

| Pendência | Onde resolver |
|---|---|
| `/api/scan-html` aceita qualquer HTML e grava no banco; deveria ficar só para testes e demonstração | Fase 3 |
| O redirecionamento da SEFAZ só é validado no destino final, não nos saltos intermediários | Fase 3 |
| ~~O Gemini devolve os itens casados pelo texto exato da descrição~~ | Resolvida na Etapa 4: o Gemini não classifica mais itens |
| Os erros da chamada ao Gemini (diagnóstico) não geram log | Fase 4 |
| No `/api/analytics`, o gasto total soma o valor pago das notas e as categorias somam o valor dos itens; os números podem não fechar | Fase 3 |
| ~~`init_db` recria o schema a cada conexão aberta~~ | Resolvida na Etapa 1 |

---

## Pronto quando

- [x] As correções da Etapa 0 estão feitas e testadas.
- [x] O cache registra origem e versão, e classificações antigas do plano B são refeitas.
- [x] O acerto do modelo é medido em itens que ele nunca viu, e o número está documentado (421 itens reais; 94% de categoria e 82% de NOVA).
- [x] Itens com baixa certeza aparecem como "Não identificado".
- [x] O app classifica sem chave e sem internet usando o modelo próprio.
- [x] Gates 1, 2 e 3 passando.

## Ao concluir

- O conjunto de avaliação passou de 150 descrições (421, de oito notas reais).
- Rótulos: feitos e revisados por agentes de IA; o usuário decidiu os casos ambíguos, mas não revisou item por item. Uma revisão completa pode mudar a medição em alguns pontos.
- Pontos fracos que sobram: confusão entre processado e ultraprocessado no grupo NOVA e itens de mercearia entre Alimentação Básica e Lanches e Doces. O caminho para melhorar está em `docs/guias/modelo_ia.md`.
