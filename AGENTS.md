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
| Instalar dependências | `.\.venv\Scripts\python.exe -m pip install -r requirements.txt` |
| Rodar os testes | `.\.venv\Scripts\python.exe -m pytest -q` |
| Subir a aplicação | `.\.venv\Scripts\python.exe main.py` → `http://localhost:8000` |

Em Linux/macOS, troque `.\.venv\Scripts\python.exe` por `.venv/bin/python`.

## Mapa dos módulos

Cada módulo tem uma única responsabilidade. Não misture.

| Módulo | Faz | Não faz |
|---|---|---|
| `modules/qr_sefaz/` | Decodifica o QR Code e extrai os dados da nota no site da SEFAZ | Não chama IA, não grava no banco |
| `modules/ai_categorizer/` | Categoriza os itens e gera o feedback financeiro/nutricional (Gemini + plano B por regras) | Não acessa a SEFAZ, não monta tela |
| `modules/storage/` | Grava e consulta no SQLite: notas, itens, cache de classificações e agregados | Não chama IA nem rede |
| `modules/api_ui/` | Rotas da API e painel web (`static/`) | Não contém regra de negócio; só orquestra os outros módulos |

`main.py` apenas monta a aplicação. O mapa completo de arquivos está em `INDEX.md`.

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
4. Rode todos os testes antes de concluir qualquer tarefa. Só diga que está pronto com os testes passando.

## Nunca faça

- Commitar `.env`, chaves de API, `data/`, `*.db`, `.venv/` ou caches.
- Colocar dados pessoais reais (CPF, nome de consumidor) em fixtures — anonimize antes.
- Inventar dados quando a SEFAZ falhar: retorne o erro com mensagem clara.
- Adicionar dependência nova sem necessidade real e sem registrá-la em `requirements.txt`.
- Documentar como pronto algo que não existe no código.

## Roadmap e planos

- `docs/ROADMAP.md` é a visão macro: fases, ordem, status e decisões fechadas. **Leia antes de começar qualquer trabalho.**
- `docs/plans/` guarda a visão micro: um plano por fase, um plano ativo por vez (regras em `docs/plans/README.md`).
- Trabalhe apenas no plano ativo. Ao concluí-lo, mova-o para `done/` e atualize o roadmap.
- Não implemente nada que esteja fora do roadmap sem antes registrar a mudança nele.

## Documentação

Ao mudar o comportamento, atualize junto: `README.md` (como rodar), `INDEX.md` (mapa de arquivos), `docs/ARCHITECTURE.md` (decisões) e `docs/BASE_CONTRACT.md` (requisitos e testes).
