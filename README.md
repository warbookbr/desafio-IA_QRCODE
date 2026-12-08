# Monitor Inteligente de NFC-e (SEFAZ)

Aplicação web modular em Python (`FastAPI` + `Pydantic` + `SQLite`) para leitura de QR Code de Notas Fiscais de Consumidor Eletrônicas (NFC-e / SEFAZ), categorização automática financeira e nutricional (escala NOVA), acompanhamento temporal de gastos e diagnóstico inteligente de compras.

## Como Executar Localmente

Requer Python 3.11 ou mais novo. Os comandos abaixo são para o Windows PowerShell; em Linux/macOS, troque `.\.venv\Scripts\python.exe` por `.venv/bin/python`.

1. **Criar o ambiente virtual e instalar as dependências:**
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```
   Para desenvolver (testes, ruff e auditoria da interface), instale `requirements-dev.txt` no lugar do `requirements.txt`.

   Se o seu `.venv` é anterior ao plano 003, troque o pacote do OpenCV antes de instalar (os dois não podem ficar juntos):
   ```powershell
   .\.venv\Scripts\python.exe -m pip uninstall -y opencv-python-headless
   ```
2. **Configurar variáveis de ambiente (opcional; sem chave de API o sistema usa o plano B por regras):**
   ```powershell
   copy .env.example .env
   # Preencha GEMINI_API_KEY se quiser a classificação pelo Gemini
   ```
3. **Subir a aplicação (API + painel web):**
   ```powershell
   .\.venv\Scripts\python.exe main.py
   ```
   Acesse no navegador: `http://localhost:8000`

## Testes e gates de qualidade

| Gate | Quando roda | Comando |
|---|---|---|
| Gate 1 | A cada commit (pre-commit) | `.\.venv\Scripts\python.exe scripts/gates.py rapido` |
| Gate 2 | No CI a cada push (Windows e Linux) | `.\.venv\Scripts\python.exe scripts/gates.py completo` |
| Gate 3 | No CI em PR para `main`, ou manual | `.\.venv\Scripts\python.exe scripts/gates.py lento` |

- O Gate 1 verifica só os arquivos alterados: bloqueia `.env`, bancos, `data/`, `.venv/` e arquivos acima de 1 MB, confere o limite de linhas, procura CPF nas fixtures, roda o `ruff` e os testes dos módulos alterados.
- O Gate 2 faz o mesmo em todo o repositório e roda todos os testes rápidos.
- `pytest` sozinho roda só os testes rápidos; `pytest -m lento` roda os lentos.
- Ative o hook de pre-commit uma vez por clone:
  ```powershell
  git config core.hooksPath .githooks
  ```
- O Gate 3 usa o navegador do Playwright. Instale uma vez com `.\.venv\Scripts\python.exe -m playwright install chromium`.

## Ferramentas de desenvolvimento (`scripts/dev/`)

- **Servidor de demonstração:** `.\.venv\Scripts\python.exe scripts/dev/servidor_demo.py` sobe o painel em `http://127.0.0.1:8001` com notas de exemplo, banco temporário e SEFAZ simulada, sem internet e sem tocar no `data/app.db`. Porta e pastas pelas variáveis `DEMO_PORT`, `DEMO_PASTA_DADOS` e `DEMO_PASTA_FIXTURES`.
- **Auditoria da interface:** `.\.venv\Scripts\python.exe scripts/dev/auditar_interface.py` sobe o servidor de demonstração, abre o painel no tamanho de desktop e de celular, salva screenshots em `auditoria_interface/` e lista erros do console e requisições com falha. Com `--sem-internet`, bloqueia no navegador tudo que não for o servidor local.
- **Comparação de detectores de QR Code:** `.\.venv\Scripts\python.exe scripts/dev/comparar_detectores_qr.py --fotos PASTA` mede a leitura em imagens sintéticas degradadas e, se informada, em uma pasta de fotos reais. Resultado em `docs/ARCHITECTURE.md`.

## Arquitetura e Conceitos de Engenharia de IA

- **Monólito Modular (`modules/`):**
  - `modules/qr_sefaz/`: decodificação de QR Code (`WeChatQRCode` do `opencv-contrib-python-headless`, com o `QRCodeDetector` como segunda tentativa), validação de URL SEFAZ e scraping resiliente de NFC-e.
  - `modules/storage/`: banco SQLite automático (`data/app.db`), deduplicação pela chave de acesso de 44 dígitos e cache local de produtos.
  - `modules/ai_categorizer/`: padronização de nomes de mercado, classificação financeira e nutricional (**Escala NOVA**) via **Structured Outputs (Pydantic)** com cache de zero custo para itens recorrentes e fallback determinístico offline.
  - `modules/api_ui/`: API REST em FastAPI e dashboard interativo (`Chart.js` + leitura de QR Code pela câmera via `html5-qrcode`).
- **Documentação e Governança:**
  - `INDEX.md`: mapa estrutural e status dos módulos.
  - `AGENTS.md`: guia operacional de arquitetura.
  - `docs/ARCHITECTURE.md`: decisões arquiteturais.
  - `docs/BASE_CONTRACT.md`: requisitos (`REQ-01` a `REQ-05`) vinculados aos testes em `tests/`.
