# Plano 017: Ajustes da revisão independente

**Status:** Concluído em 2026-12-09
**Data:** 2026-12-09
**Fase do roadmap:** 5g · [ROADMAP](../../projeto/roadmap.md)
**Requisitos:** REQ-01, REQ-03, REQ-05 e apoio a todos

---

## Objetivo

Aplicar os achados aceitos da revisão independente: deixar o README claro para o avaliador, tirar o erro conhecido da nota de exemplo, enxugar a documentação e remover o que sobrou.

## Critérios de aceite

1. **Estados no README.** Dado o README, quando o avaliador lê o começo, então encontra quais estados foram verificados (RS e GO) e o que acontece com os demais.
2. **Andaime explicado.** Dado o README, quando o avaliador procura o que precisa ler, então encontra uma frase dizendo que gates, planos e `INDEX.md` servem a quem mantém o projeto e podem ser ignorados na avaliação.
3. **Nota de exemplo.** Dada a nota de exemplo, quando ela é lida e classificada, então nenhum item de certeza alta sai com a categoria ou o grupo NOVA errados de forma conhecida (o "Frango Sadia Supreme" sai da nota); os de certeza baixa ficam, com o selo "baixa", porque mostram o fluxo de revisão e os testes que dependem dela continuam passando.
4. **Limite de certeza.** Dado o `MODELO_IA.md`, quando o leitor vê os números de acerto, então encontra a observação de que o limite de certeza foi escolhido no mesmo conjunto de avaliação.
5. **Arquitetura enxuta.** Dado o `ARCHITECTURE.md`, quando lido, então traz só visão geral e decisões com motivo, sem detalhes de CSS nem a seção "Arquitetura anterior".
6. **Sobras removidas.** Dado o repositório, quando o Gate 2 roda, então o código e os testes do experimento DESCMERC e o `comparar_detectores_qr.py` não existem mais, nenhuma referência ou link fica quebrado e o resultado do experimento continua no `MODELO_IA.md`.

## Como fazer

1. README: estados verificados e frase do andaime, perto do topo.
2. Nota de exemplo (`modules/servicos/exemplos/nota_sefaz_exemplo.html`): trocar o item por outro real e anonimizado que o modelo classifique certo, ajustando o total da nota e os testes.
3. `MODELO_IA.md`: uma frase sobre o limite.
4. `ARCHITECTURE.md`: reescrever em parágrafos curtos, mantendo as decisões.
5. Remover `scripts/treino/baixar_descmerc.py`, `dados_descmerc.py`, `experimento_descmerc.py`, `mapa_ncm.csv`, `tests/test_descmerc.py` e `scripts/dev/comparar_detectores_qr.py`; atualizar `scripts/gates.py` (mapa de testes), `INDEX.md`, `AGENTS.md`, `BASE_CONTRACT.md`, `.env.example` e o que mais citar esses arquivos. A pesquisa e os planos em `done/` ficam como registro histórico.
6. `BASE_CONTRACT.md`: enxugar os textos, mantendo as tabelas que o gate verifica.

## Pronto quando

- [x] Cada critério de aceite tem teste ou verificação: 1 e 2, leitura do começo do `README.md`; 3, `test_nota_de_exemplo_sem_erro_conhecido_do_modelo_real` (lento) e os testes da nota de exemplo; 4, frase em "A medição" do `MODELO_IA.md`; 5, leitura do `ARCHITECTURE.md` (de 45 KB para 15 KB, sem CSS nem "Arquitetura anterior"); 6, Gate 2 (`INDEX.md` completo, links, contrato e mapa de testes) com os arquivos removidos.
- [x] Gates 2 e 3 passando.

## Resultado

- Nota de exemplo: o "Frango Sadia Supreme Kg" (R$ 121,79) deu lugar à "Manga Kg" da nota real de 6 itens do RS (1,492 kg a R$ 8,23, R$ 12,28), que o modelo classifica como Hortifruti, in natura (certeza 0,99 e 0,95). O total passou de R$ 385,80 para R$ 276,29. Nas notas sintéticas, o frango virou a "Coxa S.Coxa Frango Cong Kg".
- Dois itens da nota de exemplo ainda divergem do conjunto de avaliação, ambos com certeza da categoria abaixo de 60% (o painel mostra o selo "baixa" e o agente os revisa): "Chopp Senhor Do Malte" sai ultraprocessado (rótulo: processado) e "Doce De Leite Santa Clara" sai em Laticínios e Padaria (rótulo: Lanches e Doces). O doce de leite é o exemplo do README para o agente de terminal.
