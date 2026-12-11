# Frente: Evals e manutenção

Os robôs jogadores de cada minijogo e do mês ficam nos próprios módulos. Esta frente cuida do que mede o jogo como um todo e a manutenção por agentes.

| Etapa | Entrega | Depende de | Status | Plano |
|---|---|---|---|---|
| 1 | Histórico dos evals: cada rodada guarda o resultado para ver a evolução | Núcleo 2 | Concluído | [Histórico dos evals](planos/concluidos/2026-12-10_etapa-1_historico-dos-evals.md) |
| 2 | Desempenho: quadros por segundo num celular simulado | Corrida do carrinho 2 | A fazer | — |
| 3 | Crítico visual: agente sem contexto compara screenshots com a referência | Modelos 3D 2 | A fazer | — |
| 4 | Tarefas de manutenção para agentes (acrescentar produto, mudar uma regra, trocar um modelo) com resultado conferido por teste | Marco 1 | A fazer | — |
| 5 | Foto do jogo: `npm run foto` numa vista, tamanho e estado, com erros e elementos fora da tela, e a skill `fotografar-jogo` | Mundo e interface 1 | Concluído | [Ferramenta de foto](planos/concluidos/2026-12-11_etapa-5_ferramenta-de-foto.md) |

**Histórico dos evals:** `npm run evals` grava uma rodada em `evals/historico.jsonl` e regenera `evals/RELATORIO.md`. Só o orquestrador roda, na branch `jogo`, depois de cada merge (`evals/` é ponto quente); as branches de frente só conferem, com `node tools/evals.mjs --conferir`, dentro de `npm run gates`. Um módulo entra com um `src/<módulo>/robos/eval.js` que exporta `avaliar({ semente })` (formato no plano da etapa 1).

**Pronta quando:** um agente novo, sem esta conversa, faz as tarefas de manutenção e os evals confirmam que nada quebrou.

**Pendências da arrumação** (registradas na Arrumação 1):

- **Métricas de eval da decisão 003:** semanas sem decisão, meses até a primeira melhoria, meses entre melhorias, urgentes por mês e fração de escolhas não triviais. Entram com o robô "jogador típico" na etapa 7 do núcleo; esta frente confere que aparecem no relatório.
- **O histórico dos evals cresce** uma linha por merge, sem limite: decidir se o relatório e a conferência leem só as últimas rodadas e se o histórico antigo é arquivado, sem reescrever linhas (etapa 4).

## Fotografar o jogo

Para ver o jogo sem escrever script avulso (plano: [ferramenta de foto](planos/concluidos/2026-12-11_etapa-5_ferramenta-de-foto.md); skill: `.claude/skills/fotografar-jogo/SKILL.md`):

```
npm run foto -- <vista> <tamanho> [estado] [--terreno n1] [--saida pasta]
```

| Argumento | Valores |
|---|---|
| vista | `rua` (enquadramento inicial), `casa` (a casa inteira, de perto e sem telhado) ou `movel:<id>` (balão do móvel aberto: `geladeira`, `fogao`, `mesa`, `sofa`, `cama`) |
| tamanho | `celular` (390x844, perfil de celular do `inspecionar`: densidade 3 e toque, PNG de 1170x2532) ou `computador` (1280x800) |
| estado | `tela-inicial` (a escolha da dificuldade), `abertura` (padrão: a partida normal recém-começada, semana 1 do mês 1), `oferta` e `rancho` (o rancho no Mercadão: o cartão da oferta e a pergunta da semana), `resumo` ("O que mudou nesta semana"), `semana-3`, `balanco` (o cartão do fim do mês) ou `inicio-do-mes` (semana 1 do mês 2); a ferramenta joga pela interface: começa na normal, deixa a oferta, escolhe o primeiro prato, segue o resumo e avança |
| `--terreno` | `n1`; `n2` e `n3` ainda não existem no jogo e falham dizendo isso |
| `--saida` | Pasta do PNG; padrão `fotos/`, fora do git |

O comando sobe o Vite em modo de desenvolvimento, joga pela interface até o estado (avança a semana, escolhe a primeira saída do urgente, fecha o balanço), espera as animações, a câmera e o aviso temporário sumirem, salva o PNG (`<vista>_<tamanho>_<estado>_n<terreno>.png`), imprime o caminho, os erros de console e de página e os elementos da interface cortados ou fora da tela (`nome x,y larguraxaltura`, o mesmo critério do `foraDaJanela`), e encerra o servidor. Se uma etapa falha ou passa do limite total (150 s; cada espera tem 60 s), diz qual, lista os erros já coletados e salva `<nome>_falha.png` do estado em que parou. Código de saída: 0 sem erro de página; 1 com erro de página, falha ou limite estourado; 2 para argumento inválido ou o que o jogo ainda não tem. Precisa do Chromium (`/opt/pw-browsers/chromium`, `CHROMIUM_CAMINHO` ou o do Playwright).
