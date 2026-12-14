# AGENTS.md: guia para agentes de IA

Leia antes de alterar qualquer coisa. Este arquivo é a fonte de verdade para agentes de IA e pessoas que trabalham no repositório.
## O que é o projeto

Aplicação web que lê o QR Code de uma NFC-e (SEFAZ), categoriza os itens com IA, acompanha os gastos e dá um feedback financeiro e nutricional (escala NOVA) em texto e gráficos.
Stack: Python 3.11+, FastAPI, Pydantic, SQLite, scikit-learn (modelo próprio), OpenCV (QR Code), IA externa opcional compatível com a OpenAI (via `httpx`, como o Gemini), HTML/CSS/JS com Chart.js.

## Comandos

Na raiz, no Windows. Em Linux/macOS, troque `.\.venv\Scripts\python.exe` por `.venv/bin/python`. Os demais comandos e a faixa das dependências estão em [`scripts/README.md`](scripts/README.md); os do agente de terminal, em [`docs/guias/agente_terminal.md`](docs/guias/agente_terminal.md).

| Ação | Comando |
|---|---|
| Preparar (uma vez por clone) | `python -m venv .venv`, `.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt` e `git config core.hooksPath .githooks` |
| Navegador do Gate 3 (uma vez) | `.\.venv\Scripts\python.exe -m playwright install chromium` |
| Gate 1 | `.\.venv\Scripts\python.exe scripts/gates.py rapido` |
| Gate 2 | `.\.venv\Scripts\python.exe scripts/gates.py completo` |
| Gate 3 | `.\.venv\Scripts\python.exe scripts/gates.py lento` |
| Subir a aplicação | `.\.venv\Scripts\python.exe main.py` → `http://localhost:8000` |

## Módulos

Cada módulo de `modules/` tem uma única responsabilidade. O que cada um faz está em [`modules/README.md`](modules/README.md); o mapa de arquivos, no [`INDEX.md`](INDEX.md). `main.py` só monta a aplicação, `scripts/` não roda com o app e as skills ficam em `.agents/skills/`.

| Módulo | Não faz |
|---|---|
| `qr_sefaz/` | Não chama IA, não grava no banco |
| `ai_categorizer/` | Não acessa a SEFAZ, não monta tela, não baixa nada, não calcula indicadores |
| `indicadores/` | Não acessa banco, rede nem IA (só Python puro) |
| `storage/` | Não chama IA nem rede, não calcula indicadores |
| `servicos/` | Não tem regra de negócio nova, não fala HTTP (levanta erros de domínio, como `ErroLeituraNota`), não importa `api_ui` nem `agente_cli` |
| `api_ui/` | Não tem regra de negócio, só orquestra e traduz erros de domínio em HTTP; não importa `agente_cli` |
| `agente_cli/` | Não tem regra de negócio (reaproveita `servicos/`), não importa `api_ui`, não chama a IA externa; só `ler-nota` usa a internet. Saída sempre em JSON de schemas Pydantic |

## Regras de arquitetura

1. Máximo de 800 linhas por arquivo Python e 300 por arquivo de `static/`. Se passar, divida.
2. Tudo que entra ou sai de um módulo usa os modelos Pydantic de `schemas.py`.
3. Funções, variáveis e textos em português, no padrão existente.
4. Configuração só por variável de ambiente (`.env`, modelo em `.env.example`). No app e no treino (`scripts/treino/`), ela é lida pelo objeto de `modules/configuracao.py`; as ferramentas de `scripts/dev/` têm variáveis próprias (`DEMO_*`, em `scripts/README.md`). Nada de chave, porta ou caminho fixo no código.
5. Estilo da interface só pelas variáveis de `modules/api_ui/static/tokens.css`: nenhuma cor em outro CSS, no HTML ou no JS (o gráfico usa `getComputedStyle`). Um tema só (papel e tinta), CSS por função e classes em português. `tests/test_interface_estilo.py` confere.

## Regras de IA

1. Quem classifica: cache, depois o modelo próprio (`ai_categorizer/modelo_proprio.py`, sem chave e sem internet), depois as regras (só se o modelo não carregar). Abaixo do limite de certeza, o item vira "Não identificado"; não adivinhe.
2. A IA externa (`IA_BASE_URL`, `IA_API_KEY`, `IA_MODELO`) não classifica itens, só redige o diagnóstico, com os prompts de `ai_categorizer/prompts.py` (nunca espalhados pelo código). Sem ela, ou se a chamada falhar, vale o texto do código e nenhuma tela quebra.
3. Um agente de terminal pode revisar só os itens "Não identificado" e os abaixo de `LIMITE_CERTEZA_BAIXA` (`revisar` e `classificar`; o `classificar` recusa os demais); a revisão grava origem `agente` no item e no cache. Skill: `.agents/skills/operar-app-terminal/SKILL.md`.
4. Toda saída de classificador ou modelo é validada por schema Pydantic. Nunca extraia dados de texto livre com `split` ou regex. Única exceção: depois do schema, conferir o texto da IA contra o do código (mesmos números, tamanho parecido, sem número por extenso nem veredito novo); se falhar, o texto é descartado.
5. Consulte `cache_classificacao` antes de classificar. Só reaproveite entrada de origem de prioridade maior (`regras` < `modelo_proprio` < `ia_externa` < `agente`) ou da mesma origem e versão. Ao mudar as regras, troque `VERSAO_REGRAS`; cada treino gera versão nova do modelo.
6. O app nunca baixa nada. O treino roda por `scripts/treino/` (Open Food Facts, licença ODbL), grava em `ai_categorizer/modelo/` e deixa o recorte bruto em `dados_treino/`, fora do git.
7. Itens de `tests/fixtures/avaliacao_itens_reais.csv` nunca entram no treino. O limite de certeza é o de maior saldo (acertos menos erros) com piso de 80% de acerto; não afrouxe o piso. Guia: [`docs/guias/modelo_ia.md`](docs/guias/modelo_ia.md).
8. A IA explica, o código calcula: somas, percentuais e indicadores saem de `indicadores/`; o modelo só reescreve o texto com os números prontos. O prompt leva só o texto do código e o `ContextoReescritaIA` (sem itens, renda, meta, pessoas nem percentual da renda; há teste).

## Testes e gates

1. Toda funcionalidade tem uma linha em `docs/projeto/contrato.md` ligada a um teste em `tests/`.
2. Testes não usam internet (use `tests/fixtures/`, `httpx.MockTransport` e `monkeypatch` para tirar a chave) nem `data/app.db` (use `tmp_path` + `DATABASE_PATH`).
3. Recurso aberto falha o teste: feche conexões e arquivos. Detalhes e checklist de código novo em [`tests/README.md`](tests/README.md).
4. Rode o Gate 1 durante o trabalho e o Gate 2 antes de concluir; o Gate 3 se mexeu em algo coberto por teste `lento`. Só diga que está pronto com os gates passando. O que cada gate confere e quando o CI roda cada um: [`scripts/README.md`](scripts/README.md#o-que-os-gates-conferem).
5. Teste demorado ou com navegador leva `@pytest.mark.lento`. Arquivo de teste ou módulo novo entra no `MAPA_TESTES` de `scripts/gates.py`.

## Interface

Use `scripts/dev/` (sem internet e sem tocar no `data/app.db`); passo a passo em `.agents/skills/ajustar-interface/SKILL.md`. Rode `auditar_interface.py` antes e depois do ajuste e compare. Rode `capturar_readme.py` quando o Resumo mudar de aparência.

## Nunca faça

- Commitar `.env`, chaves, `data/`, `*.db`, `.venv/`, caches, `dist/`, `auditoria_interface/` ou `dados_treino/`.
- Pular o pre-commit com `--no-verify` para esconder um gate falhando.
- Colocar dados pessoais reais (CPF, nome) em fixtures. Anonimize antes.
- Registrar nos logs CPF, chave de acesso completa, link do QR Code, renda ou chave de API (há teste em `tests/test_logs.py`).
- Inventar dados quando a SEFAZ falhar. Retorne o erro com mensagem clara.
- Adicionar dependência sem necessidade real ou sem registrá-la em `requirements.txt` (execução) ou `requirements-dev.txt` (testes e ferramentas).

## Roadmap e planos

- Leia `docs/projeto/roadmap.md` (fases, ordem, status e decisões) antes de começar. Nada fora dele sem registrar antes.
- `docs/planos/` tem um plano por fase e no máximo dois ativos, cada um em worktree e branch próprias (regras em `docs/planos/README.md`). Trabalhe só no seu. Ao juntar dois, mantenha as mudanças de ambos em `roadmap.md` e `INDEX.md`. Ao concluir, mova o plano para `concluidos/` e atualize o roadmap.
- Todo plano ativo tem `## Critérios de aceite` antes do código, no formato "dado ..., quando ..., então ...", cada um ligado a um teste.
- Antes de pesquisar, veja `docs/pesquisa/`. Registre lá só o que foi verificado (regras em `docs/pesquisa/README.md`).

## Documentação

Ao mudar o comportamento, atualize junto `README.md`, `INDEX.md`, `docs/projeto/arquitetura.md` e `docs/projeto/contrato.md`. Nunca documente como pronto algo que não existe no código.
