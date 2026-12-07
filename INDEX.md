# INDEX — Monitor Inteligente de NFC-e

Mapa estrutural completo do monólito modular para leitura de NFC-e (SEFAZ), categorização financeira e nutricional (escala NOVA) e dashboard interativo.

## Arquivos Raiz

| Caminho | Responsabilidade | Status |
|---|---|---|
| `main.py` | Ponto de entrada FastAPI, inicialização do SQLite e servidor web | Implementado |
| `requirements.txt` | Dependências Python do projeto | Implementado |
| `.env.example` | Modelo de variáveis de ambiente (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `DATABASE_PATH`, `APP_PORT`) | Implementado |
| `.gitignore` | Exclusões de ambiente virtual, cache e banco local | Implementado |
| `README.md` | Guia rápido de execução, testes e arquitetura | Implementado |
| `AGENTS.md` | Diretrizes operacionais e regras de governança | Implementado |

## Módulos (`modules/`)

| Módulo | Arquivos | Responsabilidade | Status |
|---|---|---|---|
| `modules/qr_sefaz/` | `schemas.py`, `decoder.py`, `scraper.py`, `__init__.py` | Decodificação de QR Code (`opencv-python-headless`), validação de URL SEFAZ e parsing HTML | Implementado |
| `modules/storage/` | `database.py`, `repository.py`, `__init__.py` | Banco SQLite automático, deduplicação por chave de 44 dígitos, cache de produtos e analytics | Implementado |
| `modules/ai_categorizer/` | `schemas.py`, `prompts.py`, `classifier.py`, `__init__.py` | Padronização, categorização financeira e escala NOVA via Pydantic + cache + fallback heurístico | Implementado |
| `modules/api_ui/` | `routes.py`, `__init__.py`, `static/index.html`, `static/styles.css`, `static/app.js` | Rotas REST FastAPI e dashboard web com câmera QR e gráficos `Chart.js` | Implementado |

## Testes (`tests/`)

| Arquivo | Cobertura | Status |
|---|---|---|
| `tests/fixtures/nfce_exemplo.html` | Fixture HTML anonimizada no padrão SEFAZ | Implementado |
| `tests/test_qr_sefaz.py` | Decodificação QR, validação de URL e parsing HTML (`REQ-01`, `REQ-02`) | Implementado |
| `tests/test_storage.py` | SQLite, deduplicação de notas e cache de IA (`REQ-04`) | Implementado |
| `tests/test_ai_categorizer.py` | Categorização, escala NOVA, cache e diagnóstico (`REQ-03`, `REQ-05`) | Implementado |
| `tests/test_api_dashboard.py` | Endpoints FastAPI e dashboard (`REQ-04`, `REQ-05`) | Implementado |

## Documentação e Planos (`docs/`)

| Caminho | Responsabilidade | Status |
|---|---|---|
| `docs/ARCHITECTURE.md` | Arquitetura alvo e histórico de decisões | Implementado |
| `docs/BASE_CONTRACT.md` | Requisitos do desafio (`REQ-01` a `REQ-05`) | Implementado |
| `docs/plans/001_2026-12-07_mvp_qrcode_sefaz.md` | Plano de execução do MVP | Implementado |
