# Plano 001: MVP Leitor QR Code SEFAZ + Análise IA

**Status:** Ativo
**Data:** 2026-12-07
**Prazo Final do Desafio:** 2026-12-15 (8 dias)
**Arquitetura:** Monólito Modular em Python 3.11+ (`FastAPI` + `Pydantic` + `SQLite` + UI Web Leve)

---

## Objetivo

Construir e empacotar uma aplicação funcional e autônoma que leia QR Codes de NFC-e (SEFAZ), extraia os itens comprados, classifique-os com IA (esfera financeira e nutricional pela escala NOVA), monitore os gastos ao longo do tempo e exiba feedback textual e gráfico.

---

## Etapas de Implementação

### Etapa 1: Setup, Dependências e Ambiente
- Criar `requirements.txt` (`fastapi`, `uvicorn`, `pydantic`, `httpx`, `beautifulsoup4`, `opencv-python-headless`, `python-dotenv`, `pytest`).
- Criar `.env.example` (chave da API de IA e porta padrão) e `.gitignore` estrito (`data/app.db`, `.env`, `__pycache__/`, `.venv/`).
- Configurar `Dockerfile` e `docker-compose.yml` opcionais para execução padronizada.

### Etapa 2: Módulo `modules/qr_sefaz/` (`REQ-01`, `REQ-02`)
- Decodificação de QR Code a partir de imagem (`opencv-python-headless`) ou URL direta da NFC-e.
- Extrator HTML resiliente (`httpx` + `BeautifulSoup4`) com headers de navegador para parsing dos itens (descrição, quantidade, unidade, valor unitário, valor total, chave de 44 dígitos e data da compra).
- Incluir 2 a 3 fixtures HTML/QR Code reais anonimizadas em `tests/fixtures/` para teste imediato do avaliador.

### Etapa 3: Módulo `modules/storage/` (`REQ-04`)
- Banco `SQLite` nativo (`sqlite3`) criando `data/app.db` automaticamente na primeira execução.
- Tabelas: `notas_fiscais` (deduplicação pela chave de 44 dígitos), `itens_nota` e `cache_classificacao` (evita reprocessamento de itens repetidos na IA).

### Etapa 4: Módulo `modules/ai_categorizer/` (`REQ-03`, `REQ-05`)
- Cliente LLM com `Pydantic` Structured Outputs retornando por item: `nome_padronizado`, `eh_alimento`, `categoria_financeira` e `classificacao_nutricional` (escala NOVA: *in natura*, minimamente processado, processado, ultraprocessado ou `N/A`).
- Gerador de diagnóstico combinado (financeiro + nutricional) separando itens não-alimentares do cálculo nutricional.

### Etapa 5: Módulo `modules/api_ui/` (`REQ-04`, `REQ-05`)
- API `FastAPI` (`/api/scan`, `/api/analytics`, `/docs`) servindo o dashboard web leve (`HTML/CSS/JS` + `Chart.js`, < 300 linhas por arquivo) na mesma porta.
- Suporte a leitura de QR Code via câmera do navegador, upload de imagem ou colagem de URL.

### Etapa 6: Testes, Documentação e Entrega (`Gate`)
- Implementar `tests/test_qr_sefaz.py`, `tests/test_ai_categorizer.py`, `tests/test_storage.py` e `tests/test_dashboard.py` vinculados ao `docs/projeto/contrato.md`.
- Atualizar `README.md` com instruções de execução em 1 comando e explicação dos conceitos de IA aplicados.
- Gerar pacote `.zip` limpo via `git archive` (zero arquivos temporários).
