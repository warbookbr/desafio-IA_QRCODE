# Testes

| Caminho | O que é |
|---|---|
| `test_*.py` | Um arquivo por módulo ou assunto. O que cada um cobre está no [`INDEX.md`](../INDEX.md) |
| `conftest.py` | Utilidades comuns: leitura das fixtures, SEFAZ simulada e um modelo pequeno treinado na hora |
| `fixtures/` | Notas da SEFAZ salvas (reais anonimizadas ou sintéticas), o conjunto de avaliação do modelo e uma amostra do Open Food Facts |

Regras:

- Os testes não usam internet: a SEFAZ e a IA externa são simuladas.
- Cada teste usa um banco temporário (`tmp_path` e `DATABASE_PATH`), nunca o `data/app.db`.
- Teste demorado ou que abre o navegador leva `@pytest.mark.lento`. O `pytest` sozinho pula esses testes.
- Ao criar um arquivo de teste, inclua-o no `MAPA_TESTES` de `scripts/gates.py`. O Gate 2 avisa se faltar.
- Recurso aberto falha o teste: o `pyproject.toml` (`[tool.pytest.ini_options]`) transforma em erro o aviso de conexão ou arquivo não fechado. Abra com um `with` que fecha (`closing(sqlite3.connect(...))`, `open(...)`) ou feche no `finally`. Atenção: `with sqlite3.connect(...)` só confirma a transação, não fecha a conexão.

Checklist para código ou teste novo:

- Tipos que passam no `mypy` (Gate 2). `type: ignore` só pontual, com o código do erro e o motivo.
- Recursos fechados.
- Sem internet nem `data/app.db` nos testes.
- Entrada validada por Pydantic e mensagens de erro claras.
- Nenhum dado pessoal em fixture.
- Variável nova no `.env.example` e no objeto de `modules/configuracao.py`.
- Arquivo novo no `INDEX.md` e no `MAPA_TESTES`.
- Comportamento novo no `docs/projeto/contrato.md`.

Como rodar, a partir da raiz:

```
.venv/bin/python scripts/gates.py completo   # todos os rápidos
.venv/bin/python scripts/gates.py lento      # só os lentos
.venv/bin/python -m pytest tests/test_storage.py
```
