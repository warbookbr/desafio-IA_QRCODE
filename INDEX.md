# INDEX — Monitor Inteligente de NFC-e

Mapa estrutural completo do monólito modular para leitura de NFC-e (SEFAZ), categorização financeira e nutricional (escala NOVA) e dashboard interativo.

## Arquivos Raiz

| Caminho | Responsabilidade | Status |
|---|---|---|
| `main.py` | Ponto de entrada FastAPI, inicialização do SQLite e servidor web | Implementado |
| `requirements.txt` | Dependências de execução | Implementado |
| `requirements-dev.txt` | Dependências de desenvolvimento: `pytest`, `ruff`, `playwright` | Implementado |
| `pytest.ini` | Marcador `lento` e seleção padrão dos testes rápidos | Implementado |
| `ruff.toml` | Regras de verificação e formatação do `ruff` | Implementado |
| `.gitattributes` | Fim de linha LF no hook e modelos do QR Code como binários | Implementado |
| `.env.example` | Modelo de variáveis de ambiente (`GEMINI_API_KEY`, `GEMINI_MODEL`, `DATABASE_PATH`, `APP_PORT`) | Implementado |
| `.gitignore` | Exclusões de ambiente virtual, cache, banco local e saída da auditoria | Implementado |
| `README.md` | Guia rápido de execução, testes e arquitetura | Implementado |
| `AGENTS.md` | Diretrizes operacionais e regras de governança | Implementado |

## Módulos (`modules/`)

| Módulo | Arquivos | Responsabilidade | Status |
|---|---|---|---|
| `modules/qr_sefaz/` | `schemas.py`, `decoder.py`, `scraper.py`, `erros.py`, `__init__.py`, `modelos_wechat/` | Decodificação de QR Code (`WeChatQRCode` com modelos, `QRCodeDetector` como segunda tentativa), validação do link (só `.gov.br`), leitura da página da SEFAZ e erros com mensagem clara | Implementado |
| `modules/storage/` | `database.py`, `repository.py`, `__init__.py` | Banco SQLite automático, deduplicação por chave de 44 dígitos, cache de produtos e analytics | Implementado |
| `modules/ai_categorizer/` | `schemas.py`, `prompts.py`, `classifier.py`, `__init__.py` | Padronização, categorização financeira e escala NOVA via Pydantic + cache + fallback heurístico | Implementado |
| `modules/api_ui/` | `routes.py`, `__init__.py`, `static/index.html`, `static/styles.css`, `static/app.js` | Rotas REST FastAPI e dashboard web com câmera QR e gráficos `Chart.js` | Implementado |

## Gates, CI e ferramentas de desenvolvimento

| Caminho | Responsabilidade | Status |
|---|---|---|
| `scripts/gates.py` | Gates `rapido`, `completo` e `lento`; mapa módulo → testes; verificações de arquivo; `ruff` | Implementado |
| `.githooks/pre-commit` | Hook versionado que roda o Gate 1 | Implementado |
| `.github/workflows/testes.yml` | CI: Gate 2 em Windows e Linux a cada push; Gate 3 em PR para `main` ou manual | Implementado |
| `scripts/dev/servidor_demo.py` | Servidor de demonstração: banco temporário, notas de exemplo, SEFAZ simulada | Implementado |
| `scripts/dev/auditar_interface.py` | Auditoria da interface com Playwright: screenshots, erros do console e requisições com falha | Implementado |
| `scripts/dev/qr_sintetico.py` | Imagens sintéticas degradadas de QR Code | Implementado |
| `scripts/dev/comparar_detectores_qr.py` | Comparação dos detectores de QR Code (sintéticas e fotos reais) | Implementado |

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
| `tests/test_qr_robustez.py` | Leitura de QR Code em imagens sintéticas degradadas (`REQ-01`) | Implementado |
| `tests/test_gates.py` | Mapa de testes, verificações de arquivo e hook de pre-commit | Implementado |
| `tests/test_ferramentas_dev.py` | Servidor de demonstração e auditoria da interface (lento) | Implementado |

## Documentação e Planos (`docs/`)

| Caminho | Responsabilidade | Status |
|---|---|---|
| `docs/ARCHITECTURE.md` | Arquitetura atual, decisões e mudanças previstas | Implementado |
| `docs/BASE_CONTRACT.md` | Requisitos do desafio (`REQ-01` a `REQ-05`) | Implementado |
| `docs/ROADMAP.md` | Visão macro: fases, status e decisões fechadas | Implementado |
| `docs/plans/README.md` | Regras de ciclo de vida dos planos | Implementado |
| `docs/plans/done/001_2026-12-07_mvp_qrcode_sefaz.md` | Plano do MVP inicial (Fase 0) | Concluído |
| `docs/plans/done/002_2026-12-07_leitura_real_nfce.md` | Plano da leitura real da NFC-e (Fase 1) | Concluído |
| `docs/plans/done/003_2026-12-08_qualidade_gates.md` | Plano de gates, pre-commit, CI, ferramentas de desenvolvimento e leitura robusta do QR Code (Fase 1.5) | Concluído |
| `docs/plans/004_2026-12-08_modelo_ia_proprio.md` | Plano do modelo de IA próprio, com as correções da revisão de 2026-12-08 (Fase 2) | Em andamento |
