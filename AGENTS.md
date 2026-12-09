# AGENTS.md — Guia para Agentes de IA

Leia este arquivo antes de alterar qualquer coisa. Ele é a fonte de verdade para agentes de IA (e pessoas) que trabalham neste repositório.

## O que é o projeto

Aplicação web que lê o QR Code de uma nota fiscal de mercado (NFC-e / SEFAZ), categoriza os itens com IA, acompanha os gastos ao longo do tempo e dá um feedback financeiro e nutricional (escala NOVA) em texto e gráficos.

Stack: Python 3.11+, FastAPI, Pydantic, SQLite, scikit-learn (modelo próprio que classifica os itens), OpenCV (leitura do QR Code), IA externa opcional em qualquer serviço compatível com a OpenAI (via `httpx`; ex.: Gemini), HTML/CSS/JS com Chart.js.

## Comandos

Execute a partir da raiz do repositório (Windows PowerShell):

| Ação | Comando |
|---|---|
| Criar ambiente virtual | `python -m venv .venv` |
| Instalar dependências (com as de desenvolvimento) | `.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt` |
| Instalar o navegador do Gate 3 (uma vez) | `.\.venv\Scripts\python.exe -m playwright install chromium` |
| Ativar o hook de pre-commit (uma vez por clone) | `git config core.hooksPath .githooks` |
| Gate 1: só o que foi alterado | `.\.venv\Scripts\python.exe scripts/gates.py rapido` |
| Gate 2: todos os testes rápidos, ruff, mypy, verificações e relatório de cobertura | `.\.venv\Scripts\python.exe scripts/gates.py completo` |
| Gate 3: testes lentos | `.\.venv\Scripts\python.exe scripts/gates.py lento` |
| Instalação limpa (zip do HEAD, venv novo só com o `requirements.txt`, app e HTTP) | `.\.venv\Scripts\python.exe scripts/dev/instalacao_limpa.py` (`--manter-pasta` para depurar) |
| Subir a aplicação | `.\.venv\Scripts\python.exe main.py` → `http://localhost:8000` |
| Servidor de demonstração (sem internet) | `.\.venv\Scripts\python.exe scripts/dev/servidor_demo.py` → `http://127.0.0.1:8001` |
| Auditoria da interface | `.\.venv\Scripts\python.exe scripts/dev/auditar_interface.py` |
| Atualizar a captura do README | `.\.venv\Scripts\python.exe scripts/dev/capturar_readme.py` → `docs/imagens/painel_resumo.png` |
| Baixar o recorte do Open Food Facts (só para treinar) | `.\.venv\Scripts\python.exe scripts/treino/baixar_open_food_facts.py` |
| Baixar a DESCMERC (só para o experimento do plano 006) | `.\.venv\Scripts\python.exe scripts/treino/baixar_descmerc.py` |
| Comparar o treino com e sem a DESCMERC (não grava modelo) | `.\.venv\Scripts\python.exe scripts/treino/experimento_descmerc.py` |
| Treinar o modelo próprio | `.\.venv\Scripts\python.exe scripts/treino/treinar_modelo.py` |
| Medir o modelo no conjunto de avaliação | `.\.venv\Scripts\python.exe scripts/treino/avaliar_modelo.py` |
| Agente de terminal: ler uma nota | `.\.venv\Scripts\python.exe -m modules.agente_cli ler-nota --link "..."` |
| Agente de terminal: ler a nota de exemplo (sem internet) | `.\.venv\Scripts\python.exe -m modules.agente_cli ler-nota --exemplo` |
| Agente de terminal: itens para revisar e gravar a revisão | `.\.venv\Scripts\python.exe -m modules.agente_cli revisar`, depois `classificar --arquivo itens.json` (ou pela entrada padrão) |
| Agente de terminal: indicadores do mês em JSON | `.\.venv\Scripts\python.exe -m modules.agente_cli resumo --mes AAAA-MM` |
| Gerar o pacote de entrega (`dist/<pasta>.zip`, só o que está commitado) | `.\.venv\Scripts\python.exe scripts/empacotar.py` |
| Incluir uma nota real no conjunto de avaliação | `.\.venv\Scripts\python.exe scripts/treino/adicionar_nota_avaliacao.py --link "..."`, revisar `dados_treino/avaliacao_pendente.csv` e rodar com `--incorporar` |

Em Linux/macOS, troque `.\.venv\Scripts\python.exe` por `.venv/bin/python`.

**Faixa das dependências:** cada linha de `requirements.txt` e `requirements-dev.txt` é `>=mínimo,<próxima versão maior`. Para aceitar uma versão maior nova, suba o limite, rode `scripts/dev/instalacao_limpa.py` (instala do zero a partir do commit) e os Gates 2 e 3; só então commite.

## Mapa dos módulos

Cada módulo tem uma única responsabilidade. Não misture.

| Módulo | Faz | Não faz |
|---|---|---|
| `modules/qr_sefaz/` | Decodifica o QR Code e extrai os dados da nota no site da SEFAZ | Não chama IA, não grava no banco |
| `modules/ai_categorizer/` | Categoriza os itens (modelo próprio + plano B por regras) e redige o feedback financeiro/nutricional a partir dos indicadores (texto pelo código ou reescrito pela IA externa) | Não acessa a SEFAZ, não monta tela, não baixa nada, não calcula indicadores |
| `modules/indicadores/` | Calcula os indicadores financeiros e nutricionais a partir dos agregados e do perfil da casa (só Python puro) | Não acessa banco, rede nem IA |
| `modules/storage/` | Grava e consulta no SQLite: notas, itens, cache de classificações, agregados e perfil da casa | Não chama IA nem rede, não calcula indicadores |
| `modules/servicos/` | Orquestração compartilhada pelo painel e pelo agente de terminal: ler a nota pelo link, detalhar a nota lida, perfil salvo e indicadores do mês com o feedback | Não contém regra de negócio nova, não fala HTTP (levanta erros de domínio, como `ErroLeituraNota`) e não importa `api_ui` nem `agente_cli` |
| `modules/api_ui/` | Rotas da API e painel web (`static/`); traduz os erros de domínio em respostas HTTP | Não contém regra de negócio; só orquestra os outros módulos. Não importa o `agente_cli` |
| `modules/agente_cli/` | Comandos de terminal para um agente de IA (`python -m modules.agente_cli`): ler a nota, listar e gravar a revisão dos itens incertos, indicadores do mês; saída sempre em JSON de schemas Pydantic | Não contém regra de negócio; só orquestra, reaproveitando o que o painel usa (por `modules/servicos/`). Não importa o `api_ui`. Não chama a IA externa; só o `ler-nota` usa a internet (SEFAZ) |

`main.py` apenas monta a aplicação. `scripts/` guarda os gates (`gates.py`), as ferramentas de desenvolvimento (`dev/`) e o treino do modelo próprio (`treino/`), que não fazem parte do programa que roda para o usuário. As skills para agentes de IA ficam em `.agents/skills/` (operar o app pelo terminal e ajustar a interface). O mapa completo de arquivos está em `INDEX.md`.

## Regras de arquitetura

1. **Tamanho máximo:** 800 linhas por arquivo Python/backend; 300 linhas por arquivo de interface (`static/`). Se passar, divida.
2. **Dados validados:** tudo que entra ou sai de um módulo usa os modelos Pydantic em `schemas.py`.
3. **Nomes em português** para funções, variáveis e textos, seguindo o padrão já existente.
4. **Configuração só por variável de ambiente** (`.env`, modelo em `.env.example`). Nada de valores fixos de chave, porta ou caminho no código.
5. **Estilo da interface:** cores, fontes, tamanhos, espaçamentos, bordas, raios e sombras só pelas variáveis de `modules/api_ui/static/tokens.css`; nenhuma cor escrita em outro CSS, no HTML ou no JS (o gráfico lê as variáveis com `getComputedStyle`). A interface tem um tema só (papel e tinta). CSS por função (`base.css`, `componentes.css`, um arquivo por área) e nomes de classe em português. `tests/test_interface_estilo.py` confere.

## Regras de IA

1. **Quem classifica os itens:** cache → modelo próprio (`modules/ai_categorizer/modelo_proprio.py`, sem chave e sem internet) → plano B por regras (só quando o modelo não carrega). Abaixo do limite de certeza do modelo, o item vira "Não identificado"; não adivinhe. A IA externa não classifica itens: configurada (`IA_BASE_URL`, `IA_API_KEY`, `IA_MODELO`), ela só redige o texto do diagnóstico. Depois, um agente de terminal pode revisar só os itens "Não identificado" e os de certeza baixa (abaixo de `LIMITE_CERTEZA_BAIXA`, o mesmo limite do selo "baixa" do painel), com `python -m modules.agente_cli revisar` e `classificar`; a classificação dele é gravada com origem `agente` no item e no cache. Skill: `.agents/skills/operar-app-terminal/SKILL.md`.
2. **Saída estruturada sempre:** a saída de qualquer classificador ou modelo é validada por um schema Pydantic (`schemas.py`). Nunca extraia dados de texto livre do modelo com `split` ou regex. A única exceção é conferir, depois de validar o schema, se o texto reescrito pela IA só cita números que o código calculou; se citar outro, o texto da IA é descartado.
3. **Funciona sem chave:** sem `IA_BASE_URL`, `IA_API_KEY` ou `IA_MODELO`, ou se a chamada falhar, o diagnóstico usa o texto montado pelo código e tudo segue funcionando. Nenhuma tela pode quebrar por falta de IA.
4. **Cache com origem e versão:** consulte `cache_classificacao` antes de classificar. A entrada só é reaproveitada se veio de uma origem de prioridade maior (`regras` < `modelo_proprio` < `ia_externa` < `agente`) ou da mesma origem e versão. Ao mudar as regras, troque `VERSAO_REGRAS`; o modelo ganha versão nova a cada treino.
5. **O app nunca baixa nada:** o treino roda por `scripts/treino/` (baixa o Open Food Facts, licença ODbL) e grava o modelo em `modules/ai_categorizer/modelo/`. Os dados brutos (o recorte e a DESCMERC, que hoje só é usada no experimento do plano 006) ficam em `dados_treino/`, fora do git. Itens do conjunto de avaliação (`tests/fixtures/avaliacao_itens_reais.csv`) nunca entram no treino. O limite de certeza é o de maior saldo (acertos menos erros) com piso de 80% de acerto da categoria; não afrouxe o piso. Guia completo em `docs/MODELO_IA.md`.
6. **Prompts ficam em `modules/ai_categorizer/prompts.py`**, nunca espalhados pelo código.
7. **A IA explica, o código calcula:** somas, percentuais e indicadores são calculados em Python (`modules/indicadores/`); o modelo só recebe os números prontos para reescrever o texto do código, e um texto com número que não está no do código é descartado.
8. **A renda nunca vai para a IA externa:** o prompt recebe só percentuais já calculados. Há teste que confere isso.

## Testes e contrato

1. Toda funcionalidade tem uma linha em `docs/BASE_CONTRACT.md` vinculada a um teste em `tests/`.
2. **Os testes não usam internet:** nada de chamar a SEFAZ ou a IA externa de verdade. Use `tests/fixtures/` e `httpx.MockTransport`, e remova a chave do ambiente com `monkeypatch`.
3. Cada teste usa um banco temporário (`tmp_path` + `DATABASE_PATH`), nunca `data/app.db`.
4. **Gates:** durante o trabalho, rode o Gate 1 (`scripts/gates.py rapido`, o mesmo do pre-commit). Antes de concluir, rode o Gate 2 (`scripts/gates.py completo`), que termina com o relatório de cobertura de `modules/` e `scripts/` (os arquivos menos cobertos primeiro; só informativo, sem meta mínima). Se mexeu em algo coberto por teste `lento` (navegador, ferramentas de `scripts/dev/`), rode também o Gate 3. Só diga que está pronto com os gates passando. No CI, o Gate 2 roda a cada push; o Gate 3 em PR para a `main`, a cada push para a `main` e quando disparado à mão; a instalação limpa (`scripts/dev/instalacao_limpa.py`, Windows e Linux) a cada push para a `main` e quando disparada à mão.
5. Teste demorado ou que depende de navegador leva `@pytest.mark.lento`. Ao criar um arquivo de teste ou módulo novo, inclua-o no mapa de `scripts/gates.py`.
6. **O que o Gate 2 confere na documentação (bloqueia):** todo arquivo versionado aparece no `INDEX.md`; todo link relativo dos `.md` aponta para algo que existe; todo `tests/....py` e `test_...` citado no `docs/BASE_CONTRACT.md` existe; toda variável de ambiente lida em `modules/` e `main.py` está no `.env.example`; todo `tests/test_*.py` e toda pasta de `modules/` estão no `MAPA_TESTES`; no máximo dois planos ativos em `docs/plans/`, cada um com a seção "Critérios de aceite" no formato "dado, quando, então", e o status do roadmap combina com a pasta do plano. O Gate 1 só avisa (sem bloquear) sobre links quebrados e mapa nos arquivos alterados, e lembra de rodar `scripts/dev/capturar_readme.py` quando `static/` muda e a captura do README não.
7. **Recurso aberto falha o teste:** o `pytest.ini` transforma em erro o aviso de conexão ou arquivo não fechado. Abra com `with` que fecha (`closing(sqlite3.connect(...))`, `open(...)`) ou feche no `finally`. Atenção: `with sqlite3.connect(...)` só confirma a transação, não fecha a conexão.
8. **Checklist para código ou teste novo:** tipos que passam no `mypy` (Gate 2; `type: ignore` só pontual, com o código do erro e o motivo); recursos fechados; sem internet nem `data/app.db` nos testes; entrada validada por Pydantic e mensagens de erro claras; nenhum dado pessoal em fixture; variável nova no `.env.example`; arquivo novo no `INDEX.md` e no `MAPA_TESTES`; comportamento novo no `docs/BASE_CONTRACT.md`.

## Ajustes na interface

Use as ferramentas de `scripts/dev/`, que não precisam de internet nem tocam no `data/app.db` (passo a passo em `.agents/skills/ajustar-interface/SKILL.md`):

- `servidor_demo.py` sobe o painel com notas de exemplo e a SEFAZ simulada.
- Variáveis do servidor de demonstração: `DEMO_PORT`, `DEMO_PASTA_DADOS`, `DEMO_PASTA_FIXTURES` e `DEMO_SEM_NOTAS=1` (banco vazio, para ver a oferta de dados de exemplo).
- `auditar_interface.py` abre o painel no computador, no celular e em duas larguras intermediárias (1024 e 820 px), salva screenshots em `auditoria_interface/` e lista erros do console e requisições com falha. Rode antes e depois do ajuste e compare.
- `capturar_readme.py` regrava `docs/imagens/painel_resumo.png` (Resumo com dados de exemplo, sem a faixa amarela). Rode quando o Resumo mudar de aparência; o Gate 1 lembra quando `static/` muda e a imagem não.

## Nunca faça

- Commitar `.env`, chaves de API, `data/`, `*.db`, `.venv/`, caches, o pacote de entrega (`dist/`), screenshots da auditoria (`auditoria_interface/`) ou os dados brutos do treino (`dados_treino/`: recorte do Open Food Facts e DESCMERC).
- Colocar itens do conjunto de avaliação no treino do modelo.
- Pular o pre-commit com `--no-verify` para esconder um gate falhando.
- Colocar dados pessoais reais (CPF, nome de consumidor) em fixtures — anonimize antes.
- Inventar dados quando a SEFAZ falhar: retorne o erro com mensagem clara.
- Adicionar dependência nova sem necessidade real e sem registrá-la em `requirements.txt` (execução) ou `requirements-dev.txt` (testes e ferramentas).
- Documentar como pronto algo que não existe no código.

## Roadmap e planos

- `docs/ROADMAP.md` é a visão macro: fases, ordem, status e decisões fechadas. **Leia antes de começar qualquer trabalho.**
- `docs/plans/` guarda a visão micro: um plano por fase, no máximo dois planos ativos ao mesmo tempo, cada um na sua worktree (regras em `docs/plans/README.md`).
- `docs/pesquisa/` guarda o que foi pesquisado antes de decidir: pergunta, fontes (com licença), achados, decisão e pendências (regras em `docs/pesquisa/README.md`). Antes de pesquisar, veja se o tema já existe. Registre só o que foi verificado.
- Trabalhe apenas no seu plano ativo. Com dois ativos, cada fase fica numa worktree e branch próprias; ao juntar, resolva os conflitos de `ROADMAP.md` e `INDEX.md` mantendo as duas mudanças. Ao concluir um plano, mova-o para `done/` e atualize o roadmap.
- **Critérios de aceite antes do código:** todo plano ativo tem a seção `## Critérios de aceite`, com itens no formato "dado ..., quando ..., então ...", cada um ligado a um teste (modelo em `docs/plans/README.md`). O Gate 2 aponta plano ativo sem ela; os de `done/` não mudam.
- Não implemente nada que esteja fora do roadmap sem antes registrar a mudança nele.

## Documentação

Ao mudar o comportamento, atualize junto: `README.md` (como rodar), `INDEX.md` (mapa de arquivos), `docs/ARCHITECTURE.md` (decisões) e `docs/BASE_CONTRACT.md` (requisitos e testes).
