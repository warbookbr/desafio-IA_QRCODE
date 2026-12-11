# Plano 005: Feedback Financeiro e Nutricional e Monitoramento

**Status:** Concluído em 2026-12-08
**Data:** 2026-12-08
**Fase do roadmap:** 3 · [ROADMAP](../../projeto/roadmap.md)
**Requisitos:** `REQ-04`, `REQ-05`
**Pesquisa:** [002 — Referências para o feedback](../../pesquisa/002_2026-12-08_referencias_feedback.md)

---

## Objetivo

Transformar as notas classificadas em um feedback útil, calculado pelo código:

- **Financeiro:** para onde vai o dinheiro, se o gasto está subindo e, com o perfil da casa preenchido, quanto da meta e da renda já foi usado.
- **Nutricional:** como a base das compras se divide na escala NOVA, se a parte de ultraprocessados está subindo ou caindo e quais itens mais pesam.
- **Monitoramento:** evolução por mês, gráficos que funcionam sem internet e dados de exemplo quando o banco está vazio.

A pessoa pode informar, de forma opcional, um **perfil da casa** (renda, pessoas e meta de gasto), com um botão para simular sem salvar.

## Depende de

- Decisões aprovadas pelo usuário em 2026-12-08.
- Os números de referência do IBGE (Etapa 2) conferidos nas tabelas oficiais da POF 2017-2018 antes de entrarem no código.

---

## Etapas

### Etapa 0 — Pendências herdadas da Fase 2

- [x] **Total que não fecha:** no `/api/analytics`, o gasto total soma o valor pago das notas, e as categorias somam o valor dos itens (desconto e acréscimo ficam de fora). Definir uma base única para os indicadores, mostrar a diferença como "Descontos e acréscimos" quando houver e testar que os números fecham.
- [x] **`/api/scan-html`:** aceita qualquer HTML e grava no banco. Passa a existir só quando uma variável de ambiente de demonstração estiver ligada (o servidor de demonstração liga).
- [x] **Redirecionamento da SEFAZ:** validar cada salto, não só o destino final, contra a lista de domínios aceitos.

### Etapa 1 — Módulo de indicadores ✔

**Feito (2026-12-08):** `modules/indicadores/` (cálculos), `modules/storage/agregados.py` (consultas). Testes em `tests/test_indicadores.py`.

Novo módulo `modules/indicadores/`: recebe os dados já agregados pelo `storage` e o perfil da casa, devolve os indicadores em schemas Pydantic. Só Python puro, sem banco, rede ou IA, o que deixa os cálculos fáceis de testar com números conhecidos.

- O `storage` continua fazendo as consultas (agregados por mês, categoria, grupo NOVA e item).
- O `ai_categorizer` continua classificando e redigindo o texto, mas recebe os indicadores prontos.
- O `api_ui` só orquestra.

### Etapa 2 — Indicadores financeiros ✔

**Feito (2026-12-08):** todos os indicadores da tabela. A parte da renda usa a referência da POF por classe de rendimento (até 2 salários mínimos, média nacional, mais de 25 salários mínimos), com a renda convertida pelo salário mínimo de referência (`SALARIO_MINIMO_REFERENCIA`); números e fontes em `docs/pesquisa/002_2026-12-08_referencias_feedback.md`.

| Indicador | Precisa de | Cálculo |
|---|---|---|
| Para onde vai o dinheiro | Nada | Gasto por categoria e a parte em itens essenciais e em itens dispensáveis (grupos na seção "Decisões") |
| Tendência | Pelo menos 2 meses de notas | Gasto do mês atual contra a média dos meses anteriores (até 3), no total e por categoria; destaca as maiores altas |
| Maiores gastos | Nada | Itens e categorias de maior valor no período |
| Gasto por pessoa | Pessoas na casa | Gasto do mês dividido pelas pessoas (com peso menor para crianças, se detalhado) |
| Uso da meta | Meta mensal | Parte da meta já usada e projeção até o fim do mês, pelo ritmo dos dias já passados |
| Parte da renda | Renda mensal | Gasto do mês dividido pela renda, comparado com a referência da POF para a faixa de renda |

**Referência para a renda:** a POF 2017-2018 do IBGE mede quanto as famílias gastam com alimentação por faixa de renda. Na média, a alimentação foi 17,5% da despesa de consumo; nas famílias de renda mais alta, cerca de 7,6% da despesa total. A tabela por faixa será tirada das tabelas oficiais da POF e citada com a fonte. Cuidado ao comparar: a POF inclui refeições fora de casa, e a nota só mostra o mercado.

### Etapa 3 — Indicadores nutricionais ✔

**Feito (2026-12-08):** todos os indicadores da tabela, mais o valor deixado de fora por "Não identificado".

Base: valor gasto em alimentos, sem os itens "Não identificado" (o painel informa quanto ficou de fora).

| Indicador | Cálculo |
|---|---|
| Base das compras | Parte do valor em cada grupo NOVA |
| Faixa de ultraprocessados | Até 20%: bom; de 20% a 40%: atenção; acima de 40%: alto (escolha do projeto, ver "Decisões") |
| Tendência | Parte de ultraprocessados no mês atual contra os meses anteriores |
| O que mais pesa | Os ultraprocessados com maior gasto no período |
| Sinal positivo | Parte do valor em frutas, verduras e legumes (categoria Hortifruti, grupo in natura) |

**Referências:** o Guia Alimentar para a População Brasileira (Ministério da Saúde, 2014) recomenda basear a alimentação em alimentos in natura e minimamente processados, limitar os processados e evitar os ultraprocessados, sem fixar percentuais. Como contexto, a POF 2017-2018 mostra que os ultraprocessados foram 18,4% das calorias compradas para casa. O projeto mede em reais, não em calorias, então esse número serve de contexto, não de régua.

**Limites que o painel mostra:** o valor gasto não equivale a calorias; a nota mostra as compras da casa, não o que cada pessoa come; não é avaliação de saúde.

### Etapa 4 — Perfil da casa ✔

**Feito (2026-12-08):** tabela `perfil_casa` (`modules/storage/perfil.py`) e rotas `GET`/`PUT /api/perfil`, `GET /api/indicadores` e `POST /api/indicadores/simular` (`modules/api_ui/rotas_indicadores.py`). Testes em `tests/test_api_indicadores.py`; renda fora do prompt em `tests/test_feedback.py`. A tela fica para a Etapa 6.

- Campos, todos opcionais: renda mensal da casa; pessoas na casa (um número só ou, se a pessoa quiser, adultos e crianças); meta mensal de gasto no mercado.
- **Simular:** recalcula os indicadores com os valores digitados, sem salvar (rota que recebe o perfil e devolve os indicadores).
- **Salvar:** grava o perfil no SQLite (uma linha só; o app é local e de um usuário, sem login).
- **Privacidade:** a renda fica só no banco local. Se o texto vier de IA externa (Fase 4), ela recebe só percentuais já calculados, nunca a renda em reais. Teste confere que a renda não aparece no prompt.

### Etapa 5 — Feedback em texto ✔

**Feito (2026-12-08):** `modules/ai_categorizer/feedback.py` (texto da nota e do período) e `montar_prompt_reescrita` em `prompts.py`. A reescrita do Gemini é descartada se trouxer número que não está no texto do código. Testes em `tests/test_feedback.py`.

- O texto da nota e o do período são montados pelo código a partir dos indicadores, com frases curtas e sem números inventados.
- Com `GEMINI_API_KEY`, o Gemini só reescreve o texto a partir dos mesmos indicadores (prompt em `prompts.py`). Sem chave ou com falha, fica o texto do código.
- Feedback de uma nota (o que ela trouxe de destaque) e do período (mês atual e tendência).

### Etapa 6 — Painel e monitoramento ✔

**Feito (2026-12-08):** `app.js` dividido em módulos ES por área (`leitura.js`, `painel.js`, `painel_detalhes.js`, `perfil.js`, `exemplos.js`, `graficos.js`, `util.js`; CSS novo em `painel.css`), todos abaixo de 300 linhas. Resumo do mês com o texto do feedback e seletor de mês; para onde vai o dinheiro; faixa de ultraprocessados com régua de 20%/40%; composição por categoria e por grupo NOVA; tendência mensal (barras do gasto e linha da parte de ultraprocessados, pela nova `serie_mensal` dos indicadores); maiores gastos e maiores altas; ultraprocessados que mais pesam; sinal de hortifruti; limites discretos; "Descontos e acréscimos" no histórico quando diferente de zero. Indicadores `null` não aparecem; sem perfil, um convite discreto. Tela do perfil da casa com Simular (aviso de simulação) e Salvar, erros 422 por campo. Auditoria antes e depois em desktop e celular, com e sem internet, sem erros.

- Novas áreas: resumo do mês, tendência mensal (gráfico), composição por categoria e por grupo NOVA, maiores gastos, perfil da casa com simulação.
- Série temporal por mês, não por dia.
- **Sem internet:** (feito: `Chart.js` e `html5-qrcode` estão em `modules/api_ui/static/vendor/`, com as licenças MIT e Apache 2.0) A auditoria com `--sem-internet` deve passar sem erros.
- **Limite de 300 linhas:** o `app.js` será dividido por área (leitura da nota, painel, perfil).
- Antes e depois: rodar `scripts/dev/auditar_interface.py` em desktop e celular e comparar.

### Etapa 7 — Dados de exemplo ✔

**Feito (2026-12-08):** `POST /api/exemplos` recria um banco separado (`DATABASE_EXEMPLO_PATH` ou `exemplo.db` ao lado do banco real) com 8 notas sintéticas em 4 meses até hoje (`modules/api_ui/exemplos/notas_exemplo.json`, itens das fixtures, mercados fictícios). As requisições com `X-Dados-Exemplo: 1` usam esse banco (middleware no `api_ui`, `ContextVar` no `storage`). O painel guarda o modo só na aba e mostra a faixa com "Voltar aos meus dados"; no modo de exemplo a leitura de notas fica bloqueada. Testes em `tests/test_dados_exemplo.py`, inclusive que o banco real não muda.

- Com o banco vazio, o painel oferece "Ver com dados de exemplo": carrega notas de demonstração (as mesmas do servidor de demonstração, cobrindo pelo menos 3 meses) em um banco separado, sem misturar com as notas reais.
- Uma faixa no topo deixa claro que são dados de exemplo, com o botão para voltar.

### Etapa 8 — Documentação

- `README.md`, `INDEX.md`, `docs/projeto/arquitetura.md` (módulo novo, referências e faixas), `docs/projeto/contrato.md` (`REQ-04` e `REQ-05` com os testes), `AGENTS.md` (mapa dos módulos) e `scripts/gates.py` (módulo e testes novos).

### Ajustes depois da revisão ✔

**Feito (2026-12-08, branch `fase3-ajustes`), aprovados pelo usuário:**

1. **Tendência do mês em andamento pelo mesmo período, sem veredito** (substitui a projeção, que foi a primeira versão deste ajuste): o gasto do dia 1 até hoje contra a média do dia 1 até o mesmo dia nos meses anteriores com notas (mês anterior mais curto entra inteiro), no total e por categoria, com a consulta no `storage` (`consultar_gastos_ate_o_dia`). No mês em andamento a tendência só descreve (`em_andamento`, `ate_o_dia`; sem variação, percentual nem maiores altas) e o cartão mostra os dois valores em cor neutra; o veredito fica para o mês fechado, pelo gasto real. Saíram `projetado`, `projecao_mes`, `poucos_dias`, `projecao` por categoria e `MINIMO_DIAS_TENDENCIA_PROJETADA`. **Motivo:** compras de mercado vêm em blocos (um rancho grande e compras menores), e a projeção linear superestimava muito (R$ 61,90 no dia 5 virava "R$ 239,86, 369% acima" no dia 8). A projeção fica só no uso da meta, marcada como estimativa. Ultraprocessados não mudam.
2. **Gemini só no texto do período salvo, com cache:** simulação e dados de exemplo usam o texto do código; o `GET /api/indicadores` reaproveita o texto guardado em `cache_texto_ia` (hash dos indicadores do prompt + versão do prompt + modelo). Falha não é guardada.
3. **Textos curtos:** período em 3 ou 4 frases, nota em 2 ou 3, sem travessões e sem repetir os avisos de `limites`; o prompt pede o mesmo tamanho.

---

## Decisões

| Decisão | Proposta | Situação |
|---|---|---|
| Módulo novo para os cálculos | `modules/indicadores/`, só Python puro | Confirmado em 2026-12-08 |
| Itens essenciais | Alimentação Básica, Hortifruti, Carnes e Proteínas, Laticínios e Padaria, Limpeza e Higiene | Confirmado em 2026-12-08 |
| Itens dispensáveis | Lanches e Doces e Bebidas (exceto água, café e erva-mate, que o grupo NOVA in natura já identifica); Utilidades e Outros fica à parte | Confirmado em 2026-12-08 |
| Faixas de ultraprocessados (parte do valor em alimentos) | Até 20% bom, 20% a 40% atenção, acima de 40% alto | Confirmado em 2026-12-08 |
| Peso das crianças no gasto por pessoa | Adulto 1; criança (até 12 anos) 0,5 | Confirmado em 2026-12-08 |
| Comparação de tendência | Mês atual contra a média de até 3 meses anteriores; só aparece com pelo menos 2 meses. Mês em andamento: mesmo período (dia 1 até hoje), sem veredito; veredito só em mês fechado | Confirmado em 2026-12-08; projeção aprovada na revisão e trocada pelo mesmo período (2026-12-08) |
| IA externa no texto do período | Só no texto do período salvo, com cache no SQLite; nunca na simulação nem nos exemplos | Aprovado na revisão (2026-12-08) |
| Perfil da casa | Opcional, uma linha no SQLite, com simulação sem salvar; renda nunca vai para IA externa | Confirmado em 2026-12-08 |
| Dados de exemplo | Banco separado, ativado por botão, com aviso visível | Confirmado em 2026-12-08 |

## Fora do escopo

- Comparar o preço do mesmo produto entre mercados (exige juntar nomes diferentes do mesmo item).
- Contas, login e vários usuários.
- Metas por categoria (só a meta total do mês).
- Avaliação individual de saúde ou recomendação de dieta.

---

## Pronto quando

- [x] Os números do `/api/analytics` fecham (total = soma das categorias + descontos e acréscimos), com teste.
- [x] `/api/scan-html` só existe no modo de demonstração, e o redirecionamento da SEFAZ é validado em cada salto.
- [x] Cada indicador das Etapas 2 e 3 tem teste com números conhecidos, inclusive os casos sem perfil, sem meses anteriores e só com itens "Não identificado".
- [x] O perfil da casa pode ser simulado e salvo (pela API; a tela é da Etapa 6); a renda nunca aparece no prompt da IA externa (teste).
- [x] O painel mostra o feedback de uma nota e do período, com tendência mensal e composição por categoria e por grupo NOVA.
- [x] Com o banco vazio, os dados de exemplo funcionam sem se misturar com as notas reais.
- [x] A auditoria da interface passa sem internet, em desktop e celular, sem erros no console.
- [x] As referências (Guia Alimentar e POF) estão citadas com fonte em `docs/pesquisa/002_2026-12-08_referencias_feedback.md`, e o `ARCHITECTURE.md` aponta para lá.
- [x] Gates 1, 2 e 3 passando (2026-12-08, branch `fase3-painel`).

## Fontes

- IBGE, POF 2017-2018, despesas: <https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/2013-agencia-de-noticias/releases/25598-pof-2017-2018>
- IBGE, POF 2017-2018, ultraprocessados nas calorias compradas para casa: <https://agenciadenoticias.ibge.gov.br/agencia-noticias/27300-ultraprocessados-ganham-espaco-e-somam-18-4-das-calorias-adquiridas-em-casa.html>
- Ministério da Saúde, Guia Alimentar para a População Brasileira (2014).
