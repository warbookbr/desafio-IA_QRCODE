# Arquitetura da Solução

Este documento descreve a arquitetura **como ela está no código hoje** e registra as decisões que levaram a ela. O que ainda é plano fica no [`ROADMAP`](ROADMAP.md).

## Visão geral

Monólito modular em Python 3.11+ com `FastAPI`, `Pydantic` e `SQLite`. A API e o painel web são servidos na mesma porta. A aplicação roda com um único comando (`python main.py`), sem Docker e sem serviços externos obrigatórios.

| Camada | Módulo | Tecnologia | Responsabilidade |
|---|---|---|---|
| Leitura e SEFAZ | `modules/qr_sefaz/` | `opencv-contrib-python-headless` 4.x (`WeChatQRCode`), `httpx`, `BeautifulSoup4` | Decodifica o QR Code de uma foto, valida o link (só `.gov.br`) e extrai os itens da NFC-e na página da SEFAZ. |
| Categorização e feedback | `modules/ai_categorizer/` | `Pydantic`, `google-genai` | Classifica os itens (categoria de gasto e escala NOVA) e gera o texto de feedback. Usa o Gemini quando há chave e um plano B por regras quando não há. |
| Persistência | `modules/storage/` | `SQLite` | Banco local criado automaticamente (`DATABASE_PATH`), deduplicação pela chave de 44 dígitos, cache de classificações e agregados para os gráficos. |
| API e painel | `modules/api_ui/` | `FastAPI`, HTML/CSS/JS, `Chart.js` | Rotas REST (`/api/scan`, `/api/analytics`, `/docs`) e painel com leitura pela câmera, envio de foto ou link colado. |
| Testes | `tests/` | `pytest` | Valida os requisitos de [`BASE_CONTRACT.md`](BASE_CONTRACT.md) sem usar internet (SEFAZ e IA simuladas). |
| Gates e ferramentas | `scripts/` | `ruff`, `playwright` | Gates de qualidade e ferramentas de desenvolvimento. Não fazem parte do programa que roda para o usuário. |

### Leitura do QR Code

Há dois caminhos:

- **Câmera no navegador:** a leitura acontece no próprio navegador, com a biblioteca `html5-qrcode`, e o painel envia o link já decodificado.
- **Foto enviada:** o servidor decodifica primeiro com o `WeChatQRCode` do OpenCV, que usa dois modelos de rede neural pequenos (detecção e super-resolução, cerca de 1 MB no total, em `modules/qr_sefaz/modelos_wechat/`). Se ele não ler, a segunda tentativa é o `cv2.QRCodeDetector`, na imagem original, em tons de cinza e binarizada.

Em qualquer caso, a pessoa pode colar o link do QR Code. A SEFAZ não aceita consulta só pela chave de 44 dígitos, porque exige o código de segurança que vem no link.

### Fluxo de uma nota

1. O link do QR Code é validado e a página da SEFAZ é buscada.
2. Se a chave já existe no banco, a nota não é consultada de novo.
3. Cada item passa pelo cache de classificações; só os itens novos vão para a classificação. Item que nenhum classificador reconhece vira "Não identificado", aparece separado nos gráficos e não vai para o cache, para ser classificado de novo quando houver IA.
4. O código calcula somas e percentuais; o texto de feedback apenas descreve esses números. Os percentuais da escala NOVA consideram só os alimentos identificados, e o texto informa quanto do valor ficou sem classificação.
5. Nota, itens e classificações são gravados no SQLite.

A classificação e o diagnóstico podem chamar a IA e demorar. As rotas rodam esse trabalho em uma thread separada (`run_in_threadpool`), para o servidor continuar atendendo outras requisições. O painel monta as tabelas só com `textContent`, para que nenhum texto vindo da nota seja interpretado como HTML.

## Qualidade e gates

| Nível | Quando roda | O que roda |
|---|---|---|
| Gate 1 | pre-commit (`.githooks/pre-commit`) | Verificações de arquivo, `ruff` e testes rápidos dos módulos alterados |
| Gate 2 | CI a cada push, em `windows-latest` e `ubuntu-latest` | O mesmo no repositório inteiro, com todos os testes rápidos |
| Gate 3 | CI em PR para `main`, ou manual | Testes marcados como `lento` (auditoria da interface, comparação de detectores) |

O mapa módulo → testes fica em `scripts/gates.py`. O servidor de demonstração e a auditoria da interface ficam em `scripts/dev/` e simulam a SEFAZ com as fixtures, sem internet.

## Decisões

| Decisão | Motivo |
|---|---|
| Python + FastAPI + SQLite em um único processo | O avaliador roda o projeto a partir do `.zip` com um comando, sem contas nem serviços externos. |
| Sem Docker | Acrescenta uma dependência de instalação sem ganho para a avaliação e aumenta o risco de não rodar. |
| Scraping com `httpx` no próprio servidor | Os portais da SEFAZ (como o da SEFAZ-RS) costumam bloquear IPs de nuvem e usam redirecionamentos que exigem controle de sessão e cabeçalhos. |
| Só OpenCV para decodificar o QR Code, sem `pyzbar` | O `pyzbar` depende da biblioteca nativa `libzbar`, que no Linux e no macOS precisa ser instalada fora do pip. |
| `WeChatQRCode` com modelos como primeira tentativa, `QRCodeDetector` como segunda | Nas imagens sintéticas degradadas, lê 23 de 25 casos, contra 15 do `QRCodeDetector` (medição abaixo). |
| `opencv-contrib-python-headless` fixado na versão 4.x | O `WeChatQRCode` só existe no pacote contrib. No OpenCV 4.x ele usa os modelos Caffe oficiais do repositório `WeChatCV/opencv_3rdparty`; no 5.x passou a exigir modelos ONNX, publicados fora da organização do OpenCV. O resultado medido foi o mesmo nas duas versões. |
| Saída da IA validada por schema Pydantic | Evita interpretar texto livre do modelo. |
| O código calcula, a IA explica | Evita números inventados no feedback. |
| Mapa manual módulo → testes em vez de `pytest-testmon` | Não acrescenta dependência enquanto o projeto é pequeno. |
| Hook próprio em `.githooks/` em vez do framework `pre-commit` | Não acrescenta dependência e funciona igual no Windows (o Git for Windows traz o `sh`). |
| `ruff` com as regras E, F, W, I, B e UP, linha de 100 | Pega erros e imports fora de ordem sem exigir reescrita do código existente. |

## Medição dos detectores de QR Code

Medido em 2026-12-08 com `scripts/dev/comparar_detectores_qr.py` sobre 25 imagens sintéticas geradas por `scripts/dev/qr_sintetico.py`: um QR Code no formato do link da SEFAZ-RS (chave fictícia) com borrão, borrão de movimento, rotação, perspectiva, baixa resolução, baixo contraste, sombra e uma combinação que imita uma foto de celular, cada uma em três níveis.

| Detector | Lê (de 25) | Tempo médio por imagem |
|---|---|---|
| `QRCodeDetector` (usado até o plano 003) | 15 | 47 ms |
| `WeChatQRCode` sem modelos | 20 | 52 ms |
| `WeChatQRCode` com modelos | 23 | 20 ms |
| Projeto hoje (`WeChatQRCode` com modelos e, se falhar, `QRCodeDetector`) | 23 | 23 ms |

- O `QRCodeDetector` falhou em todos os casos de baixa resolução (cerca de 3 pixels por módulo ou menos), na perspectiva forte e nas fotos de celular simuladas de nível médio e forte.
- O `WeChatQRCode` sem modelos recuperou a baixa resolução e a perspectiva, mas não os borrões médios nem as fotos simuladas mais difíceis.
- Com os modelos, só os dois casos de borrão forte (gaussiano e de movimento) ficaram sem leitura. Para eles, a tela pede uma foto mais nítida ou o link colado.
- Os números foram os mesmos com o OpenCV 4.14 (modelos Caffe) e com o 5.1 (modelos ONNX, medido em um ambiente virtual separado).

**Decisão:** o ganho nas imagens sintéticas foi claro, então o projeto passou a usar o `WeChatQRCode` com modelos, mantendo o `QRCodeDetector` como segunda tentativa.

**Fotos reais (2026-12-08):** duas fotos de QR Code de notas reais, tiradas com celular e recortadas no QR Code. Os quatro caminhos leram as duas (2 de 2), e o link lido passou na validação da SEFAZ. As fotos tinham boa nitidez, então não diferenciaram os detectores; a decisão continua apoiada nas imagens sintéticas. As fotos não entram no repositório, porque a chave dá acesso à nota.

Os modelos vêm do repositório `WeChatCV/opencv_3rdparty`, branch `wechat_qrcode` (licença Apache 2.0), e foram conferidos pelo SHA-1 listado no `opencv_extra` (`testdata/dnn/download_models.py`).

## Mudanças previstas

As próximas fases do roadmap alteram esta arquitetura. Este documento será atualizado quando cada uma for concluída.

- **Fase 2:** um modelo próprio, treinado no projeto, passa a ser o classificador principal. O Gemini deixa de classificar itens.
- **Fase 4:** a IA externa passa a ser qualquer serviço compatível com o padrão OpenAI, configurado pelo `.env`, e só enriquece o texto do feedback.

## Arquitetura anterior (descontinuada)

O primeiro desenho era serverless: frontend no GitLab Pages, backend em Google Apps Script (`UrlFetchApp` para contornar CORS) e Google Sheets como banco. Foi abandonado porque a SEFAZ bloqueava as requisições vindas da nuvem do Google e porque o projeto dependeria de infraestrutura fora do `.zip`.
