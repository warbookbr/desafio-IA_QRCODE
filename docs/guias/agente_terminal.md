# Usar com um agente de terminal

Um agente de IA de terminal (por exemplo, Claude Code ou Antigravity) pode operar o app pela linha de comando. Ele lê a nota, revisa só os itens que o modelo deixou como "Não identificado" ou com certeza baixa e conversa com você sobre as compras a partir dos números do resumo.

Antes dos comandos, aponte `DATABASE_PATH` para um banco de teste, para não misturar os testes com as suas notas. No PowerShell:

```powershell
$env:DATABASE_PATH = "$env:TEMP\teste_agente.db"
```

No Linux ou no macOS:

```bash
export DATABASE_PATH=/tmp/teste_agente.db
```

O `revisar` e o `classificar` só têm o que fazer depois de uma nota lida no mesmo banco. Para testar sem internet, comece pela nota de exemplo, a mesma do painel:

```powershell
.\.venv\Scripts\python.exe -m modules.agente_cli ler-nota --exemplo
.\.venv\Scripts\python.exe -m modules.agente_cli revisar
.\.venv\Scripts\python.exe -m modules.agente_cli classificar --arquivo itens.json
.\.venv\Scripts\python.exe -m modules.agente_cli resumo
```

Com uma nota real, troque `--exemplo` por `--link "link do QR Code"`. O `resumo` aceita `--mes 2026-12`; sem ele, usa o mês atual.

O `itens.json` é uma lista com os itens que o `revisar` mostrou. Use a `descricao_original` exatamente como ele mostra e uma categoria e um grupo NOVA das listas `categorias_validas` e `grupos_nova_validos` que ele devolve:

```json
[
  {
    "descricao_original": "Doce De Leite Santa Clara Pote 400G",
    "categoria_financeira": "Lanches e Doces",
    "classificacao_nutricional": "Alimento processado"
  }
]
```

A saída é sempre JSON. A classificação do agente aparece no painel como "Agente" e vale para as próximas notas com o mesmo item. Peça ao agente para seguir a skill [`.agents/skills/operar-app-terminal/SKILL.md`](../../.agents/skills/operar-app-terminal/SKILL.md).
