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
| `modules/qr_sefaz/` | `schemas.py`, `decoder.py`, `scraper.py`, `erros.py`, `__init__.py` | Decodificação de QR Code (`opencv-python-headless`), validação do link (só `.gov.br`), leitura da página da SEFAZ e erros com mensagem clara | Implementado |
| `modules/storage/` | `database.py`, `repository.py`, `__init__.py` | Banco SQLite automático, deduplicação por chave de 44 dígitos, cache de produtos e analytics | Implementado |
| `modules/ai_categorizer/` | `schemas.py`, `prompts.py`, `classifier.py`, `__init__.py` | Padronização, categorização financeira e escala NOVA via Pydantic + cache + fallback heurístico | Implementado |
| `modules/api_ui/` | `routes.py`, `__init__.py`, `static/index.html`, `static/styles.css`, `static/app.js` | Rotas REST FastAPI e dashboard web com câmera QR e gráficos `Chart.js` | Implementado |

## Testes (`tests/`)

| Arquivo | Cobertura | Status |
|---|---|---|
| `tests/conftest.py` | Utilidades comuns: leitura de fixtures e SEFAZ simulada (sem internet) | Implementado |
| `tests/fixtures/nfce_exemplo.html` | Nota sintética no padrão SEFAZ | Implementado |
| `tests/fixtures/nfce_rs_6_itens.html`, `nfce_rs_15_itens.html` | Notas reais da SEFAZ-RS, anonimizadas (sem CPF, chave e protocolo fictícios) | Implementado |
| `tests/fixtures/nfce_erro_sefaz.html` | Resposta de erro da SEFAZ (nota não encontrada) | Implementado |
| `tests/test_qr_sefaz.py` | Imagem do QR Code, validação do link, leitura das notas reais e erros (`REQ-01`, `REQ-02`) | Implementado |
| `tests/test_storage.py` | SQLite, deduplicação de notas e cache de IA (`REQ-04`) | Implementado |
| `tests/test_ai_categorizer.py` | Categorização, escala NOVA, cache e diagnóstico (`REQ-03`, `REQ-05`) | Implementado |
| `tests/test_api_dashboard.py` | Endpoints FastAPI e dashboard (`REQ-04`, `REQ-05`) | Implementado |

## Documentação e Planos (`docs/`)

| Caminho | Responsabilidade | Status |
|---|---|---|
| `docs/ARCHITECTURE.md` | Arquitetura atual, decisões e mudanças previstas | Implementado |
| `docs/BASE_CONTRACT.md` | Requisitos do desafio (`REQ-01` a `REQ-05`) | Implementado |
| `docs/ROADMAP.md` | Visão macro: fases, status e decisões fechadas | Implementado |
| `docs/plans/README.md` | Regras de ciclo de vida dos planos | Implementado |
| `docs/plans/done/001_2026-12-07_mvp_qrcode_sefaz.md` | Plano do MVP inicial (Fase 0) | Concluído |
| `docs/plans/done/002_2026-12-07_leitura_real_nfce.md` | Plano da leitura real da NFC-e (Fase 1) | Concluído |
| `docs/plans/003_2026-12-08_qualidade_gates.md` | Plano de gates, pre-commit, CI, ferramentas de desenvolvimento e leitura robusta do QR Code (Fase 1.5) | Em andamento |
