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

Como rodar, a partir da raiz:

```
.venv/bin/python scripts/gates.py completo   # todos os rápidos
.venv/bin/python scripts/gates.py lento      # só os lentos
.venv/bin/python -m pytest tests/test_storage.py
```
