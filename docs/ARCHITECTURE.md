# Arquitetura da Solução - Monitor Inteligente de NFC-e

## Arquitetura Atual (Monólito Modular em Python)

A solução adota um **monólito modular em Python 3.11+** com `FastAPI`, `Pydantic`, `SQLite` e frontend web leve servido na mesma porta, empacotável via `Docker` (`docker-compose.yml`) ou execução direta (`uvicorn`).

| Camada | Módulo / Tecnologia | Responsabilidade |
|---|---|---|
| **Leitura & SEFAZ** | `modules/qr_sefaz/` (`OpenCV`/`pyzbar`, `httpx`, `BeautifulSoup4`) | Decodificação de QR Code (imagem/URL) e extração resiliente dos itens da NFC-e na SEFAZ. |
| **Motor de IA** | `modules/ai_categorizer/` (`Pydantic` Structured Outputs + LLM) | Padronização de descrições truncadas, classificação financeira e nutricional (escala NOVA) e feedback de saúde. |
| **Persistência** | `modules/storage/` (`SQLite`) | Armazenamento local automático (`data/app.db`), deduplicação por chave fiscal (44 dígitos) e cache de itens classificados para economia de tokens. |
| **API & Dashboard** | `modules/api_ui/` (`FastAPI` + `HTML/CSS/JS` + `Chart.js`) | Endpoints REST (`/api/scan`, `/api/analytics`, `/docs`) e interface web com leitura por câmera/upload e gráficos temporais. |
| **CI/CD & Qualidade** | `tests/` (`pytest`) + GitLab CI | Validação automatizada dos contratos de `docs/BASE_CONTRACT.md` e empacotamento limpo para entrega. |

---

## Por que trocamos a arquitetura (Registro de Decisão)

1. **Autonomia do `.zip` na avaliação:** O desafio exige que a solução rode corretamente a partir do `.zip` enviado. Com `FastAPI + SQLite`, o avaliador executa o projeto localmente com um único comando, sem depender de contas, permissões ou planilhas externas.
2. **Resiliência no scraping da SEFAZ:** Portais estaduais (como a SEFAZ-RS) frequentemente bloqueiam IPs de nuvem pública (caso do `UrlFetchApp` do Google) e utilizam `iframe`/redirecionamentos que exigem controle fino de sessão e cabeçalhos HTTP.
3. **Alinhamento ao ecossistema de IA e testabilidade:** A stack Python permite uso nativo de `Pydantic` (Structured Outputs), cache local de classificações repetidas e cobertura completa com `pytest` no GitLab CI.

---

## Resumo da Arquitetura Anterior (Descontinuada)

Originalmente, planejou-se uma estrutura serverless composta por:
- **Frontend:** `GitLab Pages` (HTML/CSS/JS estático).
- **Backend / API:** `Google Apps Script` (`doGet`/`doPost` + `UrlFetchApp` para contornar CORS).
- **Banco de Dados:** `Google Sheets` para histórico de notas e itens.
- **CI/CD:** `GitLab CI` para testes e deploy estático.

Essa abordagem foi substituída pelos riscos de bloqueio na SEFAZ e pela dependência de infraestrutura externa fora do pacote `.zip`.
