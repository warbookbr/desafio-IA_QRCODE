# Scripts

Ferramentas para quem mantém o projeto. Nada daqui roda junto com o app.

| Caminho | O que é |
|---|---|
| `gates.py` | Gates de qualidade: `rapido` (Gate 1, o mesmo do pre-commit), `completo` (Gate 2) e `lento` (Gate 3). Também guarda o mapa de módulo para testes |
| `listagem.py` | Lista os arquivos do projeto para os gates, com ou sem repositório git |
| `empacotar.py` | Gera o `.zip` de entrega a partir do último commit, com a lista `.arquivos_do_projeto` dos arquivos versionados |
| `dev/` | Servidor de demonstração, auditoria da interface, captura do README, instalação limpa e QR Codes sintéticos. Não precisam de internet nem tocam no `data/app.db` |
| `treino/` | Baixa o recorte do Open Food Facts, treina e mede o modelo próprio e inclui notas reais no conjunto de avaliação |

## Comandos

A partir da raiz. No Windows, troque `.venv/bin/python` por `.\.venv\Scripts\python.exe`. Os comandos do agente de terminal (`python -m modules.agente_cli`) estão em [`docs/guias/agente_terminal.md`](../docs/guias/agente_terminal.md).

| Ação | Comando |
|---|---|
| Criar o ambiente virtual | `python -m venv .venv` |
| Instalar as dependências (com as de desenvolvimento) | `.venv/bin/python -m pip install -r requirements-dev.txt` |
| Instalar o navegador do Gate 3 (uma vez) | `.venv/bin/python -m playwright install chromium` |
| Ativar o hook de pre-commit (uma vez por clone) | `git config core.hooksPath .githooks` |
| Gate 1: só o que foi alterado | `.venv/bin/python scripts/gates.py rapido` |
| Gate 2: todos os testes rápidos, ruff, mypy, verificações e relatório de cobertura | `.venv/bin/python scripts/gates.py completo` |
| Gate 3: testes lentos | `.venv/bin/python scripts/gates.py lento` |
| Instalação limpa (zip do HEAD, venv novo só com o `requirements.txt`, app e HTTP) | `.venv/bin/python scripts/dev/instalacao_limpa.py` (`--manter-pasta` para depurar) |
| Subir a aplicação | `.venv/bin/python main.py` → `http://localhost:8000` |
| Servidor de demonstração (sem internet) | `.venv/bin/python scripts/dev/servidor_demo.py` → `http://127.0.0.1:8001` |
| Auditoria da interface | `.venv/bin/python scripts/dev/auditar_interface.py` |
| Atualizar a captura do README | `.venv/bin/python scripts/dev/capturar_readme.py` → `docs/imagens/painel_resumo.png` |
| Baixar o recorte do Open Food Facts (só para treinar) | `.venv/bin/python scripts/treino/baixar_open_food_facts.py` |
| Treinar o modelo próprio | `.venv/bin/python scripts/treino/treinar_modelo.py` |
| Medir o modelo no conjunto de avaliação | `.venv/bin/python scripts/treino/avaliar_modelo.py` |
| Incluir uma nota real no conjunto de avaliação | `.venv/bin/python scripts/treino/adicionar_nota_avaliacao.py --link "..."`, revisar `dados_treino/avaliacao_pendente.csv` e rodar com `--incorporar` |
| Gerar o pacote de entrega (`dist/<pasta>.zip`, só o que está commitado) | `.venv/bin/python scripts/empacotar.py` |

**Faixa das dependências:** cada linha de `requirements.txt` e `requirements-dev.txt` é `>=mínimo,<próxima versão maior`. Para aceitar uma versão maior nova, suba o limite, rode `scripts/dev/instalacao_limpa.py` (instala do zero a partir do commit) e os Gates 2 e 3. Só então faça o commit.

## O que os gates conferem

- **Gate 1** (`rapido`, o mesmo do pre-commit): roda os testes ligados aos arquivos alterados. Só avisa, sem bloquear, sobre links quebrados e mapa nos arquivos alterados, e lembra de rodar `scripts/dev/capturar_readme.py` quando `static/` muda e a captura do README não. Sem repositório git (zip descompactado), não dá para saber o que mudou: ele avisa e roda o Gate 2. Sem git, o Gate 2 usa a lista `.arquivos_do_projeto` que o `empacotar.py` grava no zip (só os que existem no disco), e assim arquivos soltos, um `venv` com outro nome ou uma pasta `.claude/` não atrapalham. Sem essa lista, percorre a pasta pulando o que o `.gitignore` exclui (um subconjunto: `*`, `?`, `/` no fim, `/` no começo ou no meio e `!`; sem `**`) e qualquer pasta com `pyvenv.cfg`.
- **Gate 2** (`completo`): todos os testes rápidos, ruff e mypy. Na documentação, bloqueia se:
  - algum arquivo versionado não aparece no `INDEX.md`;
  - algum link relativo dos `.md` aponta para algo que não existe;
  - algum `tests/....py` ou `test_...` citado no `docs/projeto/contrato.md` não existe;
  - alguma variável de ambiente lida em `modules/` e `main.py` não está no `.env.example`;
  - algum `tests/test_*.py` ou pasta de `modules/` não está no `MAPA_TESTES`;
  - há mais de dois planos ativos em `docs/planos/`, algum sem a seção "Critérios de aceite" no formato "dado, quando, então", ou o status do roadmap não combina com a pasta do plano.

  Termina com o relatório de cobertura de `modules/` e `scripts/` (os arquivos menos cobertos primeiro). É só informativo, sem meta mínima.
- **Limitações conhecidas da detecção do git** (revisão do PR #49, ainda não tratadas):
  - `tem_repositorio_git` ignora as variáveis `GIT_*`, mas o `git ls-files` de `arquivos_do_projeto` não. Com `GIT_DIR` apontando para outro repositório e a pasta sendo um repositório de verdade, a detecção olharia para um e a listagem para o outro. Nos cenários testados (pre-commit, worktree) não acontece.
  - No Windows, com unidade criada por `subst` ou junção, o caminho do `git rev-parse --show-toplevel` pode diferir do da pasta, e um repositório de verdade cairia no modo sem git (o pre-commit rodaria o Gate 2 inteiro). Não foi verificado; vale um teste manual no Windows.
- **Gate 3** (`lento`): testes marcados com `@pytest.mark.lento` (navegador e ferramentas de `scripts/dev/`).
- **No CI:** o Gate 2 roda a cada push. O Gate 3 roda em PR para a `main`, a cada push para a `main` e quando disparado à mão. A instalação limpa (`scripts/dev/instalacao_limpa.py`, Windows e Linux) roda a cada push para a `main` e quando disparada à mão.

## Servidor de demonstração

`scripts/dev/servidor_demo.py` sobe o painel com notas de exemplo e a SEFAZ simulada. Variáveis:

- `DEMO_PORT`: porta (padrão 8001).
- `DEMO_PASTA_DADOS` e `DEMO_PASTA_FIXTURES`: pastas do banco e das notas de exemplo.
- `DEMO_SEM_NOTAS=1`: banco vazio, para ver a oferta de dados de exemplo.

`scripts/dev/auditar_interface.py` abre o painel no computador, no celular e em duas larguras intermediárias (1024 e 820 px), salva screenshots em `auditoria_interface/` e lista erros do console e requisições com falha. `scripts/dev/capturar_readme.py` regrava `docs/imagens/painel_resumo.png` (Resumo com dados de exemplo, sem a faixa amarela).
