# AGENTS.md — Guia para Agentes de IA

Leia este arquivo antes de alterar qualquer coisa. Ele é a fonte de verdade para agentes de IA (e pessoas) que trabalham neste repositório.

## O que é o projeto

Aplicação web que lê o QR Code de uma nota fiscal de mercado (NFC-e / SEFAZ), categoriza os itens com IA, acompanha os gastos ao longo do tempo e dá um feedback financeiro e nutricional (escala NOVA) em texto e gráficos.

Stack: Python 3.11+, FastAPI, Pydantic, SQLite, Gemini (`google-genai`), HTML/CSS/JS com Chart.js.

## Comandos

Execute a partir da raiz do repositório (Windows PowerShell):

| Ação | Comando |
|---|---|
| Criar ambiente virtual | `python -m venv .venv` |
| Instalar dependências (com as de desenvolvimento) | `.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt` |
| Ativar o hook de pre-commit (uma vez por clone) | `git config core.hooksPath .githooks` |
| Gate 1: só o que foi alterado | `.\.venv\Scripts\python.exe scripts/gates.py rapido` |
| Gate 2: todos os testes rápidos, ruff e verificações | `.\.venv\Scripts\python.exe scripts/gates.py completo` |
| Gate 3: testes lentos | `.\.venv\Scripts\python.exe scripts/gates.py lento` |
| Subir a aplicação | `.\.venv\Scripts\python.exe main.py` → `http://localhost:8000` |
| Servidor de demonstração (sem internet) | `.\.venv\Scripts\python.exe scripts/dev/servidor_demo.py` → `http://127.0.0.1:8001` |
| Auditoria da interface | `.\.venv\Scripts\python.exe scripts/dev/auditar_interface.py` |

Em Linux/macOS, troque `.\.venv\Scripts\python.exe` por `.venv/bin/python`.

## Mapa dos módulos

Cada módulo tem uma única responsabilidade. Não misture.

| Módulo | Faz | Não faz |
|---|---|---|
| `modules/qr_sefaz/` | Decodifica o QR Code e extrai os dados da nota no site da SEFAZ | Não chama IA, não grava no banco |
| `modules/ai_categorizer/` | Categoriza os itens e gera o feedback financeiro/nutricional (Gemini + plano B por regras) | Não acessa a SEFAZ, não monta tela |
| `modules/storage/` | Grava e consulta no SQLite: notas, itens, cache de classificações e agregados | Não chama IA nem rede |
| `modules/api_ui/` | Rotas da API e painel web (`static/`) | Não contém regra de negócio; só orquestra os outros módulos |

`main.py` apenas monta a aplicação. `scripts/` guarda os gates (`gates.py`) e as ferramentas de desenvolvimento (`dev/`), que não fazem parte do programa que roda para o usuário. O mapa completo de arquivos está em `INDEX.md`.

## Regras de arquitetura

1. **Tamanho máximo:** 800 linhas por arquivo Python/backend; 300 linhas por arquivo de interface (`static/`). Se passar, divida.
2. **Dados validados:** tudo que entra ou sai de um módulo usa os modelos Pydantic em `schemas.py`.
3. **Nomes em português** para funções, variáveis e textos, seguindo o padrão já existente.
4. **Configuração só por variável de ambiente** (`.env`, modelo em `.env.example`). Nada de valores fixos de chave, porta ou caminho no código.

## Regras de IA

1. **Saída estruturada sempre:** a resposta do modelo é validada por um schema Pydantic. Nunca interprete texto livre do modelo com `split` ou regex.
2. **Funciona sem chave:** se `GEMINI_API_KEY` não existir ou a chamada falhar, o sistema usa o plano B por regras e segue funcionando. Nenhuma tela pode quebrar por falta de IA.
3. **Cache antes de chamar:** consulte `cache_classificacao` antes de enviar um item ao modelo. Item já classificado não gera nova chamada.
4. **Prompts ficam em `modules/ai_categorizer/prompts.py`**, nunca espalhados pelo código.
5. **A IA explica, o código calcula:** somas, percentuais e indicadores são calculados em Python; o modelo só recebe os números prontos para redigir o texto.

## Testes e contrato

1. Toda funcionalidade tem uma linha em `docs/BASE_CONTRACT.md` vinculada a um teste em `tests/`.
2. **Os testes não usam internet:** nada de chamar a SEFAZ ou o Gemini de verdade. Use `tests/fixtures/` e remova a chave do ambiente com `monkeypatch`.
3. Cada teste usa um banco temporário (`tmp_path` + `DATABASE_PATH`), nunca `data/app.db`.
4. **Gates:** durante o trabalho, rode o Gate 1 (`scripts/gates.py rapido`, o mesmo do pre-commit). Antes de concluir, rode o Gate 2 (`scripts/gates.py completo`). Se mexeu em algo coberto por teste `lento` (navegador, ferramentas de `scripts/dev/`), rode também o Gate 3. Só diga que está pronto com os gates passando.
5. Teste demorado ou que depende de navegador leva `@pytest.mark.lento`. Ao criar um arquivo de teste ou módulo novo, inclua-o no mapa de `scripts/gates.py`.

## Ajustes na interface

Use as ferramentas de `scripts/dev/`, que não precisam de internet nem tocam no `data/app.db`:

- `servidor_demo.py` sobe o painel com notas de exemplo e a SEFAZ simulada.
- `auditar_interface.py` abre o painel no tamanho de desktop e de celular, salva screenshots em `auditoria_interface/` e lista erros do console e requisições com falha. Rode antes e depois do ajuste e compare.

## Nunca faça

- Commitar `.env`, chaves de API, `data/`, `*.db`, `.venv/`, caches ou screenshots da auditoria (`auditoria_interface/`).
- Pular o pre-commit com `--no-verify` para esconder um gate falhando.
- Colocar dados pessoais reais (CPF, nome de consumidor) em fixtures — anonimize antes.
- Inventar dados quando a SEFAZ falhar: retorne o erro com mensagem clara.
- Adicionar dependência nova sem necessidade real e sem registrá-la em `requirements.txt` (execução) ou `requirements-dev.txt` (testes e ferramentas).
- Documentar como pronto algo que não existe no código.

## Roadmap e planos

- `docs/ROADMAP.md` é a visão macro: fases, ordem, status e decisões fechadas. **Leia antes de começar qualquer trabalho.**
- `docs/plans/` guarda a visão micro: um plano por fase, um plano ativo por vez (regras em `docs/plans/README.md`).
- Trabalhe apenas no plano ativo. Ao concluí-lo, mova-o para `done/` e atualize o roadmap.
- Não implemente nada que esteja fora do roadmap sem antes registrar a mudança nele.

## Documentação

Ao mudar o comportamento, atualize junto: `README.md` (como rodar), `INDEX.md` (mapa de arquivos), `docs/ARCHITECTURE.md` (decisões) e `docs/BASE_CONTRACT.md` (requisitos e testes).
