"""Gates de qualidade em níveis.

Uso (a partir da raiz do repositório):

    python scripts/gates.py rapido     # Gate 1: só o que foi alterado (pre-commit)
    python scripts/gates.py completo   # Gate 2: todos os testes rápidos (CI a cada push)
    python scripts/gates.py lento      # Gate 3: testes marcados como `lento`

Este arquivo usa só a biblioteca padrão no topo, para o hook de pre-commit
funcionar mesmo fora do ambiente virtual. O pytest é chamado como subprocesso
com o mesmo interpretador.
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent

TODOS = "__todos__"

# Mapa módulo -> testes. Prefixos usam "/" (formato do git) em qualquer sistema.
MAPA_TESTES: dict[str, list[str]] = {
    "modules/qr_sefaz/": ["tests/test_qr_sefaz.py"],
    "modules/storage/": ["tests/test_storage.py"],
    "modules/ai_categorizer/": ["tests/test_ai_categorizer.py"],
    "modules/api_ui/": ["tests/test_api_dashboard.py"],
    "main.py": ["tests/test_api_dashboard.py"],
    "scripts/gates.py": ["tests/test_gates.py"],
}

# Arquivos que afetam todos os testes.
ARQUIVOS_GLOBAIS = {"tests/conftest.py", "conftest.py", "pytest.ini"}


def _normalizar(caminho: str) -> str:
    return caminho.replace("\\", "/").strip()


def testes_para_arquivos(arquivos: list[str]) -> list[str] | str:
    """Devolve os testes afetados pelos arquivos alterados, ou TODOS.

    Lista vazia significa que nenhum teste precisa rodar (por exemplo, só documentação).
    """
    selecionados: set[str] = set()
    for bruto in arquivos:
        arquivo = _normalizar(bruto)
        nome = arquivo.rsplit("/", 1)[-1]

        if (
            arquivo in ARQUIVOS_GLOBAIS
            or nome == "schemas.py"
            or (nome.startswith("requirements") and nome.endswith(".txt"))
        ):
            return TODOS

        if arquivo.startswith("tests/") and nome.startswith("test_") and nome.endswith(".py"):
            selecionados.add(arquivo)
            continue

        mapeado = False
        for prefixo, testes in MAPA_TESTES.items():
            if arquivo == prefixo or (prefixo.endswith("/") and arquivo.startswith(prefixo)):
                selecionados.update(testes)
                mapeado = True
        if mapeado:
            continue

        # Código Python sem mapa conhecido: na dúvida, roda tudo.
        if arquivo.endswith(".py"):
            return TODOS
        # Documentação e demais arquivos de texto não exigem testes.

    return sorted(selecionados)


def _git(*argumentos: str) -> list[str]:
    resultado = subprocess.run(
        ["git", *argumentos],
        cwd=RAIZ,
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    return [linha for linha in resultado.stdout.splitlines() if linha.strip()]


def arquivos_alterados() -> list[str]:
    """Arquivos preparados para commit; sem nada preparado, os alterados em relação ao HEAD."""
    preparados = _git("diff", "--cached", "--name-only", "--diff-filter=ACMR")
    if preparados:
        return preparados
    try:
        modificados = _git("diff", "--name-only", "--diff-filter=ACMR", "HEAD")
    except subprocess.CalledProcessError:
        modificados = []
    novos = _git("ls-files", "--others", "--exclude-standard")
    return sorted(set(modificados) | set(novos))


def rodar_pytest(argumentos: list[str]) -> int:
    comando = [sys.executable, "-m", "pytest", "-q", *argumentos]
    print("$", " ".join(comando), flush=True)
    return subprocess.run(comando, cwd=RAIZ).returncode


def gate_rapido() -> int:
    arquivos = arquivos_alterados()
    if not arquivos:
        print("Nenhum arquivo alterado.")
        return 0

    testes = testes_para_arquivos(arquivos)
    if testes == TODOS:
        return rodar_pytest([])
    testes_existentes = [t for t in testes if (RAIZ / t).exists()]
    if not testes_existentes:
        print("Nenhum teste afetado pelos arquivos alterados.")
        return 0
    return rodar_pytest(testes_existentes)


def gate_completo() -> int:
    return rodar_pytest([])


def gate_lento() -> int:
    codigo = rodar_pytest(["-m", "lento"])
    # Código 5 do pytest: nenhum teste coletado. Não é falha.
    return 0 if codigo == 5 else codigo


GATES = {"rapido": gate_rapido, "completo": gate_completo, "lento": gate_lento}


def main(argv: list[str] | None = None) -> int:
    argumentos = sys.argv[1:] if argv is None else argv
    if len(argumentos) != 1 or argumentos[0] not in GATES:
        print(f"Uso: python scripts/gates.py [{'|'.join(GATES)}]")
        return 2
    return GATES[argumentos[0]]()


if __name__ == "__main__":
    sys.exit(main())
