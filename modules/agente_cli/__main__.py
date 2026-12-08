"""Permite `python -m modules.agente_cli <comando>`."""

import sys

from modules.agente_cli.comandos import main

sys.exit(main())
