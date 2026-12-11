# Como a IA foi usada na criação do projeto

Este documento conta como o projeto foi feito com ajuda de IA: as ferramentas, a divisão do trabalho entre a IA e o autor, os controles de qualidade e os experimentos que não entraram. Tudo aqui pode ser conferido no histórico do git, nos planos em [`docs/planos/concluidos/`](../planos/concluidos/), no [`roadmap.md`](roadmap.md) e no [`modelo_ia.md`](../guias/modelo_ia.md).

Para a IA que roda dentro do app (o modelo próprio, a IA externa opcional e o agente de terminal), veja a seção "Onde a IA aparece" do [`roadmap.md`](roadmap.md).

## Ferramentas

- **Claude Code**, o agente de programação de terminal da Anthropic, escreveu o código, os testes, os planos e a documentação. Quase todos os commits têm o Claude Code como autor. A linha `Co-Authored-By` de cada commit registra o modelo usado: o Claude Opus 5.5 na maior parte, e o Claude Fable 5.2 no rascunho inicial e no experimento com a DESCMERC.
- **Agentes em paralelo e worktrees:** partes do trabalho foram feitas em branches separadas e juntadas por merge (por exemplo, `fase3-painel`, `fase3-ajustes`, `fase36-interface` e `fase4-ia-externa`). Depois, a regra ficou escrita em [`docs/planos/README.md`](../planos/README.md): no máximo dois planos ativos ao mesmo tempo, de fases que não dependem uma da outra, cada um feito por um agente numa worktree e branch próprias. Foi assim que a Fase 4 (IA externa) e a Fase 5a (agente de terminal) andaram juntas.
- **Skills para agentes** em `.agents/skills/`: uma para operar o app pelo terminal (`operar-app-terminal`) e uma receita para mudar a interface (`ajustar-interface`). Foram pensadas para o Claude Code e para outros agentes de terminal, como o Antigravity.
- **Antigravity**, com o modelo Gemini 4 Neon, foi usado pelo autor na etapa final como segunda ferramenta, independente do Claude Code, para revisão e testes exploratórios no papel de avaliador:
  - leu a documentação principal e comparou o repositório com o enunciado do desafio;
  - criou o ambiente do zero só com o `requirements.txt` e rodou o app;
  - testou o painel no tamanho de computador e de celular (navegação, ajudas, seções recolhíveis, entradas inválidas, console e rede sem erros);
  - tentou burlar a API: links para fora da SEFAZ (`127.0.0.1`, `::1`, domínios falsos com `.gov.br`, `javascript:`, `file://`), arquivo inválido, `/api/scan-html` fora da demonstração e parâmetros inválidos. Segundo o relatório da ferramenta, todas as tentativas foram recusadas;
  - rodou o fluxo do agente de terminal (`ler-nota --exemplo`, `revisar` e `resumo`) num banco temporário.

  Ele apontou cinco detalhes de interface. O Claude Code conferiu cada um no código e no navegador: quatro eram reais e foram corrigidos (dica do histórico visível com uma nota aberta, erro do link que continuava ao trocar a forma de leitura, erros do perfil que ficavam ao voltar ao perfil salvo e o campo de link sem a marcação de inválido para leitores de tela); o quinto (cursor do botão desabilitado) não se confirmou.

## Como o trabalho foi organizado

1. **Roadmap e planos.** O [`roadmap.md`](roadmap.md) tem as fases e as decisões de escopo. Cada fase tem um plano em `docs/planos/`, com as decisões, as etapas e uma lista "Pronto quando". O agente só trabalha nos planos ativos.
2. **Decisões antes do código.** Cada plano traz uma seção de decisões. O autor aprovou essas decisões antes da implementação (planos 004, 005 e 011, por exemplo). O que muda de escopo vai primeiro para o roadmap.
3. **Regras escritas para agentes.** O [`AGENTS.md`](../../AGENTS.md) é a fonte de verdade para qualquer agente que trabalhe no repositório: comandos, mapa dos módulos, limites de tamanho dos arquivos, regras de IA e o que nunca fazer.
4. **Pesquisa registrada.** As escolhas de dados e de referências têm uma pesquisa em [`docs/pesquisa/`](../pesquisa/README.md), com as fontes, as licenças e a decisão tomada.

## O que o autor decidiu

A IA propôs e implementou; as escolhas abaixo foram do autor, como registrado nos planos e no roadmap.

- **Protótipo da interface aprovado antes do código** (plano 007). As telas foram feitas primeiro com os dados de exemplo, no computador e no celular. Só depois da aprovação o painel foi reescrito. Os ajustes pedidos depois do primeiro screenshot também estão no plano.
- **Itens da revisão independente da interface:** o autor aprovou quais aplicar (veja abaixo).
- **Limite de certeza do modelo próprio:** o de maior saldo (acertos menos erros), com piso de 80% de acerto da categoria. Só o maior saldo podia derrubar o acerto abaixo de 80%; só o piso deixava 19% dos itens sem classificação.
- **Casos ambíguos do conjunto de avaliação:** café solúvel, creme de leite, margarina, achocolatado e massas frescas.
- **Escopo, nas decisões aprovadas de cada plano:** o perfil da casa opcional, com simulação sem salvar (plano 005); a IA externa só no texto do resumo do mês salvo, nunca na simulação nem nos dados de exemplo (plano 005); um cliente só para a IA externa, no padrão compatível com a OpenAI, com o Gemini como uma configuração (plano 010); o agente de terminal só revisa os itens incertos e não grava texto no painel, sem um `MODO_IA`, e este documento cita as ferramentas por nome (plano 011).

## O que a IA fez

- O código dos módulos, os testes (todos sem internet, com a SEFAZ e a IA externa simuladas) e a documentação.
- O treino e a medição do modelo próprio. As listas próprias de itens a granel e de não alimentos foram escritas pelo agente de memória, sem consultar as descrições do conjunto de avaliação.
- Os rótulos do conjunto de avaliação (421 itens de oito notas reais): um agente rotulou e um segundo agente revisou. O autor decidiu os casos ambíguos, mas não revisou item por item. Esse limite está registrado no [`modelo_ia.md`](../guias/modelo_ia.md) e no contrato.
- As ferramentas para os próprios agentes: o servidor de demonstração sem internet, a auditoria da interface com screenshots e a captura do README (`scripts/dev/`).

## Controles de qualidade

- **Gates em três níveis** (`scripts/gates.py`). O Gate 1 roda no pre-commit, só com os testes dos módulos alterados, o `ruff` e as verificações de arquivo. O Gate 2 roda no CI a cada push, em Windows e Linux, com todos os testes rápidos e as verificações da documentação. O Gate 3 roda os testes lentos: navegador, ferramentas de desenvolvimento e o modelo real.
- **A fase de qualidade veio antes do modelo.** A Fase 1.5 criou os gates antes da Fase 2, porque o modelo trouxe testes lentos que não podiam rodar a cada commit.
- **Nada de pular o pre-commit:** o `AGENTS.md` proíbe `--no-verify` para esconder um gate falhando.
- **Os gates pegaram erros de verdade.** O CI no Windows falhou pela codificação da saída dos gates, e a correção virou commit próprio. Quando o Gate 2 passou a conferir a documentação, achou dois links quebrados para o roadmap e o próprio `INDEX.md` fora do índice.
- **Revisão do código antes do modelo próprio.** Uma revisão de 2026-12-08 achou problemas que foram corrigidos no começo do plano 004, entre eles: o painel montava tabelas com `innerHTML` usando texto da nota; o servidor parava enquanto o Gemini respondia; o plano B por regras chamava de "in natura" tudo o que não reconhecia; e o cache guardava para sempre qualquer classificação, o que esconderia um modelo novo.
- **Revisão independente da interface** (Etapa 4.3 do plano 007). Uma revisão feita sem as preferências do autor comparou a interface com o objetivo do projeto. Dela vieram, entre outros: mostrar quem classificou cada item e com que certeza, mostrar quem redigiu o texto do resumo, a leitura de uma nota de exemplo sem internet e um tema só no lugar de dois.
- **Auditoria da interface antes e depois de cada ajuste**, com screenshots em quatro larguras e a lista de erros do console, sem internet.

## Experimentos que não entraram

Nos dois casos, a regra de decisão foi fixada antes de rodar, e o modelo versionado ficou como estava.

- **Fase 3.5, DESCMERC no treino** (plano 006). A base de descrições de notas fiscais entraria se a categoria melhorasse pelo menos 1 ponto percentual sem piorar o grupo NOVA. A categoria foi de 395 para 398 acertos em 421 (0,7 ponto), o grupo NOVA caiu de 271 para 269 em 331 e os "Não identificado" foram de 6 para 10. Não entrou. O script e o mapa ficaram no repositório até a Fase 5g, quando saíram para enxugar o projeto; os números continuam no `modelo_ia.md`.
- **Fase 3.7, viés de marca no grupo NOVA** (plano 009). Cortes frescos de marcas que também vendem ultraprocessados saíam como ultraprocessados. Linhas novas no treino deram 3 acertos a mais no grupo NOVA (271 para 274 de 331), mas a categoria perdeu 2 (395 para 393 de 421), e a regra pedia que ela não perdesse acertos. Não entrou.

## Como foi a colaboração

Perguntas e pedidos do autor que mudaram o rumo do projeto:

- Revisar a interface pelo objetivo do desafio, não pelo gosto pessoal: revisão independente do painel.
- Resumo difícil de ler no celular e escopo de cada campo pouco claro: seções em camadas, com uma linha dizendo o que cada uma mostra.
- Listas sem contorno no celular e janela redimensionada: caixas nas listas e auditoria em duas larguras intermediárias.
- Se o aviso "não é avaliação de saúde" estava dentro do que o desafio pede: texto do rodapé alinhado ao objetivo.
- Frango de marca classificado como ultraprocessado: Fase 3.7, com a regra de decisão fixada antes de medir.
- IA externa como caminho para os itens que o modelo não classifica: guia em `modelo_ia.md`.
- README aberto como texto cru no computador: Markdown puro, sem HTML.
- Captura do README desatualizada e outras automações para agentes: script de captura e verificações da documentação nos gates.
- Limite de um plano ativo restritivo demais: dois planos em paralelo, cada um na sua worktree.
- Boas práticas de teste ainda não usadas: testes lentos e instalação limpa no CI, relatório de cobertura.
- Perguntas de uma revisão experiente: Fase 5d, com o painel só no próprio computador, notas de outros estados e dependências com faixa testada.

## Retrospectiva: fluxo ideal comparado com o do projeto

Depois da entrega inicial, o autor pediu esta comparação: como seria um fluxo ideal de desenvolvimento, em que pontos o projeto seguiu outra ordem e o que fazer para antecipar esses pontos da próxima vez. As lições viraram regras e verificações automáticas.

**Fluxo ideal, em resumo:**

1. Descoberta: o problema, quem usa e o que conta como sucesso.
2. Requisitos e critérios de aceite.
3. Desenho: arquitetura e protótipo da interface, validados antes do código.
4. Padrões de qualidade definidos antes de começar: testes, gates, checklist de segurança e de recursos, definição de pronto.
5. Implementação em ciclos curtos, cada um com teste e documentação.
6. Validação: revisão independente, segurança, instalação limpa e uso real.
7. Entrega, seguida de retrospectiva e iteração.

**O que veio depois do ideal no projeto, e por quê:**

| Ponto | Ideal | No projeto |
|---|---|---|
| Gates e CI | Antes do primeiro código | Fase 1.5, depois da leitura da nota funcionar |
| Protótipo da interface | Antes das telas | Fase 3.6, depois do painel da Fase 3 já existir |
| Revisão pelo objetivo do desafio | No desenho | Pedida pelo autor durante a Fase 3.6 |
| Verificações da documentação | Junto com a documentação | Fase 3.6.1 |
| Testes lentos e instalação limpa no CI | Junto com os gates | Fase 5c, depois da entrega |
| Recurso não fechado como erro | No checklist inicial | Fase 5e, depois que a cobertura mostrou conexões abertas nos testes |
| Segurança e uso real (painel aberto na rede, notas de outros estados, versões das dependências) | Na validação, antes da entrega | Fase 5d, depois da entrega |

A ordem mudou porque o projeto começou pelo risco técnico maior (ler a nota da SEFAZ de verdade) e porque várias práticas só apareceram quando o autor perguntou por elas. Nenhum desses pontos chegou a quebrar o app, mas cada um teria custado menos se viesse antes.

**O que ficou como regra para os próximos ciclos:** o checklist para código e teste novo no [`AGENTS.md`](../../AGENTS.md); o `pytest.ini`, que falha o teste com recurso aberto; os gates de documentação; a instalação limpa e os testes lentos no CI; e esta retrospectiva ao fim de cada entrega.

## Outras mudanças de rumo

- O primeiro desenho era serverless, com Google Apps Script e Google Sheets. Foi abandonado porque a SEFAZ bloqueava as requisições vindas da nuvem do Google e porque o projeto dependeria de serviços fora do `.zip` ([`arquitetura.md`](arquitetura.md#arquitetura-anterior-descontinuada)).
- No começo, o Gemini classificava os itens. Na Fase 2, o modelo próprio passou a classificar tudo, sem chave e sem internet, e a IA externa ficou só para o texto do resumo.
