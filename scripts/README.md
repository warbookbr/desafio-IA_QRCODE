# Scripts

Ferramentas para quem mantém o projeto. Nada daqui roda junto com o app.

| Caminho | O que é |
|---|---|
| `gates.py` | Gates de qualidade: `rapido` (Gate 1, o mesmo do pre-commit), `completo` (Gate 2) e `lento` (Gate 3). Também guarda o mapa de módulo para testes |
| `empacotar.py` | Gera o `.zip` de entrega a partir do último commit |
| `dev/` | Servidor de demonstração, auditoria da interface, captura do README, instalação limpa e QR Codes sintéticos. Não precisam de internet nem tocam no `data/app.db` |
| `treino/` | Baixa o recorte do Open Food Facts, treina e mede o modelo próprio e inclui notas reais no conjunto de avaliação |

Como rodar, a partir da raiz (no Windows, troque `.venv/bin/python` por `.\.venv\Scripts\python.exe`):

```
.venv/bin/python scripts/gates.py completo
.venv/bin/python scripts/dev/servidor_demo.py
.venv/bin/python scripts/treino/treinar_modelo.py
```

A lista completa de comandos está no [`AGENTS.md`](../AGENTS.md).
