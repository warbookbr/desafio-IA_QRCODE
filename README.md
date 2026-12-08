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
2. **Configurar variáveis de ambiente (opcional):** os itens são classificados pelo modelo próprio, que já vem no projeto e roda sem chave e sem internet. A chave do Gemini é opcional e só muda o texto do diagnóstico.
   ```powershell
   copy .env.example .env
   # Preencha GEMINI_API_KEY se quiser o texto do diagnóstico pelo Gemini
   ```
3. **Subir a aplicação (API + painel web):**
   ```powershell
   .\.venv\Scripts\python.exe main.py
   ```
   Acesse no navegador: `http://localhost:8000`

### Usando o painel

- **Ler uma nota:** cole o link do QR Code, envie uma foto do QR Code ou use a câmera. A nota é classificada e entra no painel.
- **Resumo do mês:** escolha o mês no seletor. O painel mostra o texto do feedback, para onde vai o dinheiro (essenciais, dispensáveis, outros e não identificado), a faixa de ultraprocessados (bom até 20%, atenção até 40%, alto acima disso), a composição por categoria e por grupo NOVA, a tendência por mês, os maiores gastos, os ultraprocessados que mais pesam e a parte de frutas, verduras e legumes in natura.
- **Perfil da casa (opcional):** informe a renda mensal, as pessoas da casa (um número ou, marcando "Detalhar adultos e crianças", adultos e crianças) e a meta de gasto no mercado. **Simular** recalcula o painel com os valores digitados sem salvar nada; **Salvar** grava o perfil. Com o perfil, aparecem o gasto por pessoa, o uso da meta (com a projeção do mês) e a parte da renda. Os dados ficam só no banco local deste computador, e a renda nunca é enviada para IA externa.
- **Dados de exemplo:** com o banco vazio, o painel oferece **Ver com dados de exemplo**. As notas de exemplo (quatro meses, até o mês atual) ficam num banco separado (`exemplo.db`, na mesma pasta do `DATABASE_PATH`, ou em `DATABASE_EXEMPLO_PATH`) e nunca se misturam com as suas. Uma faixa no topo avisa que são exemplos, com o botão **Voltar aos meus dados**. No modo de exemplo não é possível ler notas.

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

- **Servidor de demonstração:** `.\.venv\Scripts\python.exe scripts/dev/servidor_demo.py` sobe o painel em `http://127.0.0.1:8001` com notas de exemplo, banco temporário e SEFAZ simulada, sem internet e sem tocar no `data/app.db`. Porta e pastas pelas variáveis `DEMO_PORT`, `DEMO_PASTA_DADOS` e `DEMO_PASTA_FIXTURES`; com `DEMO_SEM_NOTAS=1`, sobe com o banco vazio (para ver a oferta de dados de exemplo).
- **Auditoria da interface:** `.\.venv\Scripts\python.exe scripts/dev/auditar_interface.py` sobe o servidor de demonstração, abre o painel no tamanho de desktop e de celular, salva screenshots em `auditoria_interface/` e lista erros do console e requisições com falha. Com `--sem-internet`, bloqueia no navegador tudo que não for o servidor local.
- **Comparação de detectores de QR Code:** `.\.venv\Scripts\python.exe scripts/dev/comparar_detectores_qr.py --fotos PASTA` mede a leitura em imagens sintéticas degradadas e, se informada, em uma pasta de fotos reais. Resultado em `docs/ARCHITECTURE.md`.

## Modelo próprio de classificação (`scripts/treino/`)

Os itens da nota são classificados (categoria de gasto e escala NOVA) por um modelo pequeno treinado no projeto: n-gramas de caracteres com regressão logística (`scikit-learn`), cerca de 400 KB em `modules/ai_categorizer/modelo/`. Item com pouca certeza aparece como "Não identificado". O app nunca baixa nada; só o treino usa a internet.

Para treinar de novo (opcional; o modelo treinado já está no repositório):

```powershell
.\.venv\Scripts\python.exe scripts/treino/baixar_open_food_facts.py   # recorte do Brasil em dados_treino/ (fora do git)
.\.venv\Scripts\python.exe scripts/treino/treinar_modelo.py           # treina, mede e grava o modelo
.\.venv\Scripts\python.exe scripts/treino/avaliar_modelo.py           # acerto no conjunto de avaliação
.\.venv\Scripts\python.exe scripts/treino/adicionar_nota_avaliacao.py --link "..."   # inclui uma nota real no conjunto de avaliação
```

Medição atual (2026-12-08), em 421 itens reais de NFC-e que o modelo nunca viu: 94% das categorias certas, 82% dos grupos NOVA certos e 1% como "Não identificado". Detalhes em [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md#modelo-próprio-de-classificação). Como a IA foi criada e como melhorá-la (listas de treino, notas novas no conjunto de avaliação, retreino): [`docs/MODELO_IA.md`](docs/MODELO_IA.md).

**Dados de treino e licença:** os dados de produtos vêm do [Open Food Facts](https://world.openfoodfacts.org), sob a [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). O modelo e os exemplos gerados a partir desses dados são obras derivadas sob a mesma licença. Itens a granel e não alimentos vêm de listas próprias (`scripts/treino/itens_granel.csv` e `nao_alimentos.csv`).

## Arquitetura e Conceitos de Engenharia de IA

- **Monólito Modular (`modules/`):**
  - `modules/qr_sefaz/`: decodificação de QR Code (`WeChatQRCode` do `opencv-contrib-python-headless`, com o `QRCodeDetector` como segunda tentativa), validação de URL SEFAZ e scraping resiliente de NFC-e.
  - `modules/storage/`: banco SQLite automático (`data/app.db`), deduplicação pela chave de acesso de 44 dígitos e cache local de classificações (com origem e versão; bancos antigos são migrados sozinhos).
  - `modules/ai_categorizer/`: classificação financeira e nutricional (**Escala NOVA**) pelo modelo próprio, com saída validada por **Pydantic**, cache com origem e versão para itens recorrentes e plano B por regras se o modelo não carregar. O Gemini (opcional) só redige o texto do diagnóstico.
  - `modules/api_ui/`: API REST em FastAPI e dashboard interativo (`Chart.js` + leitura de QR Code pela câmera via `html5-qrcode`).
- **Documentação e Governança:**
  - `INDEX.md`: mapa estrutural e status dos módulos.
  - `AGENTS.md`: guia operacional de arquitetura.
  - `docs/ARCHITECTURE.md`: decisões arquiteturais.
  - `docs/BASE_CONTRACT.md`: requisitos (`REQ-01` a `REQ-05`) vinculados aos testes em `tests/`.
