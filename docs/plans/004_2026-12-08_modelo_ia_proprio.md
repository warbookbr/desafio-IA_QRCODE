# Plano 004: Modelo de IA Próprio

**Status:** Em andamento
**Data:** 2026-12-08
**Fase do roadmap:** 2 · [ROADMAP](../ROADMAP.md)
**Requisitos:** `REQ-03`, `REQ-05`

---

## Objetivo

Trocar a classificação principal por um modelo pequeno, treinado no projeto, que roda sem chave e sem internet. Ele classifica cada item em categoria de gasto e escala NOVA, informa a própria certeza e marca como "Não identificado" o que não souber.

Antes disso, corrigir os problemas encontrados na revisão de 2026-12-08 que afetam a classificação e o painel.

## Depende de

- Decisões da seção "Decisões a confirmar", antes da Etapa 2.
- Uma lista de itens reais de notas, rotulados à mão, para medir o acerto (Etapa 3). As duas fixtures reais já dão 21 itens; o ideal é chegar a pelo menos 150.

---

## Etapas

### Etapa 0 — Correções da revisão de 2026-12-08

Feitas antes do modelo, porque ele herda o mesmo fluxo:

- [x] **Injeção de HTML no painel:** `app.js` montava as tabelas com `innerHTML` usando o nome do produto, o estabelecimento e o diagnóstico. Passou a usar `textContent`.
- [x] **Servidor travado durante a IA:** as rotas `async` chamavam a classificação e o diagnóstico de forma síncrona, parando o servidor enquanto o Gemini respondia. Agora esse trabalho roda em uma thread separada.
- [x] **Padrão "Não identificado" no plano B:** o plano B por regras classificava como "Alimentação Básica / In natura" tudo o que não reconhecia (refrigerante abreviado, chope, pizza, bala, doce de leite). Agora o padrão é "Não identificado", que aparece separado nos gráficos, e o feedback informa quanto do valor ficou sem classificação. Itens não identificados não vão para o cache, para serem classificados de novo quando houver IA.

### Etapa 1 — Cache com origem e versão

Problema encontrado na revisão: o cache guarda para sempre qualquer classificação, inclusive as do plano B. Quem roda sem chave e depois configura uma nunca vê os itens reclassificados, e o modelo novo ficaria escondido atrás de classificações antigas.

- Acrescentar ao `cache_classificacao` as colunas `origem` (`regras`, `modelo_proprio`, `ia_externa`, `agente`) e `versao` (versão do modelo ou das regras).
- O cache só é reaproveitado quando a origem tem prioridade igual ou maior que a do classificador atual e, para o modelo próprio, quando a versão é a mesma.
- Migração simples na inicialização do banco, sem perder os dados existentes.

### Etapa 2 — Dados de treino

- Fonte principal sugerida: Open Food Facts, que traz nome do produto, categorias e o grupo NOVA de produtos vendidos no Brasil. O download acontece só no script de treino, nunca na execução do app.
- Os nomes do Open Food Facts são completos ("Refrigerante Sprite Limão 2 L"), enquanto a nota traz abreviações ("REFRI SPRITE LIMAO 2L"). O script de treino gera variações abreviadas, em maiúsculas, sem acento e com códigos, como aparecem na NFC-e.
- Mapear as categorias do Open Food Facts para as categorias de gasto do projeto.
- Itens que não são alimento (limpeza, higiene, utilidades) vêm de uma lista própria.

### Etapa 3 — Conjunto de avaliação

- Itens reais de notas, rotulados à mão, que **não** entram no treino.
- Medir: acerto da categoria de gasto, acerto do grupo NOVA e quantos itens caem em "Não identificado".
- O número fica documentado em `docs/ARCHITECTURE.md`, com a data e o tamanho do conjunto.

### Etapa 4 — Modelo e integração

- Modelo sugerido: n-gramas de caracteres com regressão logística, bom para textos curtos e abreviados e rápido para rodar no CPU.
- O modelo treinado fica dentro do projeto (arquivo pequeno), com a versão registrada.
- Abaixo de um limite de certeza, o item vira "Não identificado". O limite é escolhido no conjunto de avaliação.
- Ordem na classificação: cache → modelo próprio → plano B por regras. O Gemini deixa de classificar itens; a IA externa passa a servir só para o texto do feedback (Fase 4).
- O treino roda por um script em `scripts/`, e o teste de acerto é marcado como `lento` (Gate 3).

### Etapa 5 — Documentação

- `README.md`, `INDEX.md`, `docs/ARCHITECTURE.md`, `docs/BASE_CONTRACT.md` e `AGENTS.md` (as regras de IA citam o Gemini como classificador).

---

## Decisões a confirmar

| Decisão | Sugestão | Motivo |
|---|---|---|
| Biblioteca do modelo | `scikit-learn` | Modelo clássico, pequeno e conhecido; a alternativa sem dependência seria escrever um classificador à mão, com mais código para manter |
| Fonte de treino | Open Food Facts | Única base aberta com grupo NOVA de produtos brasileiros |
| Conjunto de avaliação | Itens reais de notas do autor, anonimizados | Mede o modelo no texto real da NFC-e, não no texto do treino |

## Pendências da revisão de 2026-12-08 (fora desta fase)

| Pendência | Onde resolver |
|---|---|
| `/api/scan-html` aceita qualquer HTML e grava no banco; deveria ficar só para testes e demonstração | Fase 3 |
| O redirecionamento da SEFAZ só é validado no destino final, não nos saltos intermediários | Fase 3 |
| O Gemini devolve os itens casados pelo texto exato da descrição, e os erros da chamada não geram log | Fase 4 |
| No `/api/analytics`, o gasto total soma o valor pago das notas e as categorias somam o valor dos itens; os números podem não fechar | Fase 3 |
| `init_db` recria o schema a cada conexão aberta | Etapa 1 deste plano |

---

## Pronto quando

- [x] As correções da Etapa 0 estão feitas e testadas.
- [ ] O cache registra origem e versão, e classificações antigas do plano B são refeitas.
- [ ] O acerto do modelo é medido em itens que ele nunca viu, e o número está documentado.
- [ ] Itens com baixa certeza aparecem como "Não identificado".
- [ ] O app classifica sem chave e sem internet usando o modelo próprio.
- [ ] Gates 1, 2 e 3 passando.
