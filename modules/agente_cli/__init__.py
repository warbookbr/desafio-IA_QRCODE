"""Agente de terminal: opera o app pela linha de comando, com saída em JSON.

Uso: `python -m modules.agente_cli <comando>` (veja `comandos.py`). Só orquestra os outros
módulos, como o `api_ui`; não guarda regra de negócio.
"""

from modules.agente_cli.comandos import main

__all__ = ["main"]
