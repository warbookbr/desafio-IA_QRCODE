# Plano 003: Qualidade, Gates, Ferramentas de Desenvolvimento e Leitura Robusta do QR Code

**Status:** Em andamento
**Data:** 2026-12-08
**Fase do roadmap:** 1.5 — [ROADMAP](../ROADMAP.md)
**Requisitos:** `REQ-01` (robustez da leitura); os demais apenas pela proteção dos gates

---

## Objetivo

Criar a infraestrutura de qualidade antes da Fase 2, que vai trazer testes lentos (treino e medição de acerto do modelo). A ideia é rodar só o necessário em cada momento: verificações rápidas a cada commit, a suíte completa no CI e os testes lentos apenas quando fizer sentido.

Criar também as primeiras ferramentas de desenvolvimento, que permitem a um agente de IA rodar o fluxo completo sem internet e auditar a interface ao fazer ajustes.

Por fim, aproveitar a fase para medir se a leitura de fotos reais do QR Code é boa o suficiente e, se não for, trocar para o detector `WeChatQRCode`.

## Depende de

- Fotos reais de QR Code de notas, tiradas com celular, para a Etapa 5. Elas não entram no repositório (a chave dá acesso à nota); servem só para a medição local.

---

## Etapas

### Etapa 1 — Níveis de gate

| Nível | Quando roda | O que roda | Tempo alvo |
|---|---|---|---|
| Gate 1 | pre-commit | Verificações de arquivo + testes rápidos dos módulos alterados | menos de 10 s |
| Gate 2 | CI a cada push | Todos os testes rápidos, em Windows e Linux | menos de 2 min |
| Gate 3 | CI no PR para `main`, ou manual | Testes marcados como `lento` | sem limite rígido |

- Criar `pytest.ini` com os marcadores `lento` e a seleção padrão `-m "not lento"`, para que `pytest` sozinho rode só os rápidos.
- Criar `scripts/gates.py` com o mapa módulo → testes:
  - `modules/qr_sefaz/` → `tests/test_qr_sefaz.py`
  - `modules/storage/` → `tests/test_storage.py`
  - `modules/ai_categorizer/` → `tests/test_ai_categorizer.py`
  - `modules/api_ui/` e `main.py` → `tests/test_api_dashboard.py`
  - Arquivo de teste alterado → ele mesmo
  - `conftest.py`, `requirements*.txt`, `pytest.ini` ou qualquer `schemas.py` → todos os testes rápidos
  - Só documentação → nenhum teste
- Comandos: `python scripts/gates.py rapido` (alterados), `completo` (todos os rápidos) e `lento`.
- Escolha registrada: mapa manual em vez de `pytest-testmon`, para não acrescentar dependência enquanto o projeto é pequeno.

### Etapa 2 — Verificações de arquivo

No mesmo `scripts/gates.py`, rodadas pelo Gate 1:

- Limite de 800 linhas por arquivo Python e 300 por arquivo em `static/`.
- Bloqueio de `.env`, `*.db`, `data/`, `.venv/` e arquivos maiores que 1 MB.
- Busca de padrão de CPF em `tests/fixtures/`.
- `ruff check` e `ruff format --check` nos arquivos alterados.

`ruff` e `pytest` passam para um `requirements-dev.txt`, separado das dependências de execução.

### Etapa 3 — Pre-commit

- Hook versionado em `.githooks/pre-commit`, que chama `python scripts/gates.py rapido`.
- Ativação com `git config core.hooksPath .githooks`, documentada no README.
- Escolha registrada: hook próprio em vez do framework `pre-commit`, para não acrescentar dependência e funcionar igual no Windows.

### Etapa 4 — CI no GitHub Actions

- `.github/workflows/testes.yml`:
  - A cada push: Gate 2 em `windows-latest` e `ubuntu-latest`, Python 3.11.
  - Em PR para `main`: Gate 3.
- Cache do pip para manter o tempo baixo.

### Etapa 5 — Leitura robusta do QR Code

Teste feito em 2026-12-08 com `opencv-contrib-python-headless` 5.1.0: o `WeChatQRCode` funciona sem arquivos de modelo, mas nesse modo não leu QR Codes borrados que o detector atual também não leu. A vantagem dele vem dos modelos de rede neural (cerca de 1 MB), que precisariam ficar dentro do projeto.

- Montar um conjunto de imagens sintéticas degradadas (borrão, rotação, perspectiva, baixa resolução, baixo contraste), geradas no próprio teste.
- Medir localmente com as fotos reais.
- Comparar três opções: detector atual, `WeChatQRCode` sem modelos e `WeChatQRCode` com modelos.
- Trocar só se o ganho for claro. A troca é substituir `opencv-python-headless` por `opencv-contrib-python-headless` (os dois não podem ficar instalados juntos) e manter o detector atual como segunda tentativa.
- Registrar o resultado e a decisão em `docs/ARCHITECTURE.md`.

### Etapa 6 — Ferramentas de desenvolvimento

Ficam em `scripts/dev/`, fora de `modules/`, porque não fazem parte do programa que roda para o usuário. As dependências entram no `requirements-dev.txt`.

- **Servidor de demonstração** (`scripts/dev/servidor_demo.py`):
  - Sobe o app com um banco temporário, nunca o `data/app.db`.
  - Carrega as notas das fixtures como dados de exemplo.
  - Simula a SEFAZ com as mesmas fixtures dos testes, sem internet.
  - Porta e caminhos por variável de ambiente, como no resto do projeto.
- **Auditoria da interface** (`scripts/dev/auditar_interface.py`):
  - Usa o servidor de demonstração e o Playwright.
  - Abre o painel no tamanho de desktop e de celular e salva screenshots em uma pasta ignorada pelo git.
  - Lista erros do console e requisições que falharam (por exemplo, bibliotecas de CDN que não carregaram).
  - Termina com código de erro se encontrar problemas, para poder virar gate no futuro.
- **Teste:** a auditoria roda como teste `lento` (Gate 3), porque depende de navegador.
- Receitas de manutenção em `.agents/skills/` não entram nesta fase: são escritas ao longo das fases, como registrado no roadmap.

### Etapa 7 — Documentação

- `AGENTS.md`: trocar "rode todos os testes" pela regra dos gates (Gate 1 durante o trabalho, Gate 2 antes de concluir) e indicar as ferramentas de `scripts/dev/` para ajustes na interface.
- `README.md`: comandos dos gates e ativação do hook. Corrigir as menções a `OPENAI_API_KEY`, que não existe no código.
- `INDEX.md` e `docs/BASE_CONTRACT.md`: novos arquivos e testes.

---

## Pronto quando

- [x] `python scripts/gates.py rapido` roda só os testes dos módulos alterados, em menos de 10 s (cerca de 2 s medidos com uma mudança em `modules/qr_sefaz/` ou em `modules/api_ui/`).
- [x] O hook de pre-commit bloqueia um commit com `.env`, com arquivo acima do limite de linhas ou com teste falhando (`tests/test_gates.py`).
- [x] O CI roda no GitHub Actions em Windows e Linux e fica verde.
- [x] O servidor de demonstração mostra o painel com dados de exemplo, sem internet e sem tocar no `data/app.db`.
- [x] A auditoria gera screenshots de desktop e celular e lista erros do console e requisições com falha.
- [ ] A comparação dos detectores de QR Code está documentada, com a decisão tomada. **Em aberto:** a comparação com imagens sintéticas está feita e documentada em `docs/ARCHITECTURE.md` (QRCodeDetector 15 de 25, WeChatQRCode sem modelos 20, com modelos 23), e o projeto já passou a usar o WeChatQRCode com modelos. Falta a medição com fotos reais tiradas com celular, que não estão no repositório. Ela roda com `python scripts/dev/comparar_detectores_qr.py --fotos PASTA`, e o resultado confirma ou revê a decisão.
- [x] `AGENTS.md`, `README.md`, `INDEX.md` e `BASE_CONTRACT.md` atualizados.
- [x] Todos os testes passam sem usar internet.

## Achados da auditoria da interface

Com `--sem-internet`, a auditoria mostra que o painel depende de CDN: o `Chart.js` e o `html5-qrcode` não carregam, os gráficos ficam vazios e o histórico não aparece (`Chart is not defined`). Colocar essas bibliotecas dentro do projeto já está previsto na Fase 3 do roadmap.
