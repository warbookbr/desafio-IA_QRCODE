# Monitor Inteligente de NFC-e (SEFAZ)

Aplicação web modular em Python (`FastAPI` + `Pydantic` + `SQLite`) para leitura de QR Code de Notas Fiscais de Consumidor Eletrônicas (NFC-e / SEFAZ), categorização automática financeira e nutricional (escala NOVA), acompanhamento temporal de gastos e diagnóstico inteligente de compras.

## Como Executar Localmente

1. **Instalar dependências:**
   ```bash
   pip install -r requirements.txt
   ```
2. **Configurar variáveis de ambiente (opcional — funciona com fallback heurístico mesmo sem chave de API):**
   ```bash
   cp .env.example .env
   # Preencha GEMINI_API_KEY ou OPENAI_API_KEY se desejar classificação via LLM
   ```
3. **Subir a aplicação (API + Dashboard Web):**
   ```bash
   python main.py
   ```
   Acesse no navegador: `http://localhost:8000`

4. **Executar os testes automatizados:**
   ```bash
   pytest -v
   ```

## Arquitetura e Conceitos de Engenharia de IA

- **Monólito Modular (`modules/`):**
  - `modules/qr_sefaz/`: decodificação de QR Code (`opencv-python-headless`), validação de URL SEFAZ e scraping resiliente de NFC-e.
  - `modules/storage/`: banco SQLite automático (`data/app.db`), deduplicação pela chave de acesso de 44 dígitos e cache local de produtos.
  - `modules/ai_categorizer/`: padronização de nomes de mercado, classificação financeira e nutricional (**Escala NOVA**) via **Structured Outputs (Pydantic)** com cache de zero custo para itens recorrentes e fallback determinístico offline.
  - `modules/api_ui/`: API REST em FastAPI e dashboard interativo (`Chart.js` + leitura de QR Code pela câmera via `html5-qrcode`).
- **Documentação e Governança:**
  - `INDEX.md`: mapa estrutural e status dos módulos.
  - `AGENTS.md`: guia operacional de arquitetura.
  - `docs/ARCHITECTURE.md`: decisões arquiteturais.
  - `docs/BASE_CONTRACT.md`: requisitos (`REQ-01` a `REQ-05`) vinculados aos testes em `tests/`.
