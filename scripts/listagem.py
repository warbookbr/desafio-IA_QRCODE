"""Lista os arquivos do projeto, com ou sem repositório git.

Com git: `git ls-files`. Num zip descompactado (sem .git): a lista `.arquivos_do_projeto`
gravada pelo scripts/empacotar.py; sem ela, a varredura da pasta respeitando o .gitignore.
"""

from __future__ import annotations

import fnmatch
import os
import subprocess
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


def tem_repositorio_git(raiz: Path = RAIZ) -> bool:
    """True se `raiz` é a pasta principal de um repositório git (num zip descompactado, não é)."""
    try:
        resultado = subprocess.run(
            ["git", "rev-parse", "--show-toplevel"],
            cwd=raiz,
            # No pre-commit, o git exporta GIT_DIR e afins, que apontariam para outro repositório.
            env={k: v for k, v in os.environ.items() if not k.startswith("GIT_")},
            capture_output=True,
            text=True,
            encoding="utf-8",
        )
    except OSError:
        return False
    if resultado.returncode != 0:
        return False
    return Path(resultado.stdout.strip()).resolve() == Path(raiz).resolve()


def _padroes_do_gitignore(raiz: Path) -> list[str]:
    caminho = raiz / ".gitignore"
    if not caminho.is_file():
        return []
    linhas = caminho.read_text(encoding="utf-8").splitlines()
    return [linha.strip() for linha in linhas if linha.strip() and not linha.startswith("#")]


def _ignorado(partes: tuple[str, ...], e_pasta: bool, padroes: list[str]) -> bool:
    """Subconjunto do .gitignore: `*` e `?`, `/` no fim (só pasta), `/` no começo ou no meio
    (relativo à raiz) e `!` (desfaz uma exclusão anterior; vale a última regra que casar).
    Não trata `**`, `\\` de escape nem .gitignore de subpastas."""
    nome = partes[-1]
    if nome == ".git":
        return True
    ignorado = False
    for bruto in padroes:
        negacao = bruto.startswith("!")
        padrao = bruto[1:] if negacao else bruto
        so_pasta = padrao.endswith("/")
        padrao = padrao.rstrip("/")
        if so_pasta and not e_pasta:
            continue
        if "/" in padrao:
            casou = fnmatch.fnmatchcase("/".join(partes), padrao.lstrip("/"))
        else:
            casou = fnmatch.fnmatchcase(nome, padrao)
        if casou:
            ignorado = not negacao
    return ignorado


def arquivos_sem_git(raiz: Path = RAIZ) -> list[str]:
    """Lista os arquivos percorrendo a pasta, pulando o que o .gitignore exclui e qualquer
    ambiente virtual (pasta com `pyvenv.cfg`, seja qual for o nome)."""
    padroes = _padroes_do_gitignore(raiz)
    encontrados: list[str] = []
    for pasta, subpastas, arquivos in os.walk(raiz):
        relativa = Path(pasta).relative_to(raiz).parts
        subpastas[:] = sorted(
            s
            for s in subpastas
            if not _ignorado((*relativa, s), True, padroes)
            and not (Path(pasta) / s / "pyvenv.cfg").is_file()
        )
        encontrados.extend(
            "/".join((*relativa, a))
            for a in arquivos
            if not _ignorado((*relativa, a), False, padroes)
        )
    return sorted(encontrados)


# Gravado pelo scripts/empacotar.py no zip de entrega: a lista dos arquivos versionados.
ARQUIVO_LISTA = ".arquivos_do_projeto"


def arquivos_do_projeto(raiz: Path = RAIZ) -> list[str]:
    """Arquivos versionados: `git ls-files`; sem git, a lista gravada no pacote (só os que
    existem no disco); sem lista, a varredura da pasta."""
    if tem_repositorio_git(raiz):
        resultado = subprocess.run(
            ["git", "ls-files"],
            cwd=raiz,
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=True,
        )
        return [linha for linha in resultado.stdout.splitlines() if linha.strip()]
    lista = raiz / ARQUIVO_LISTA
    if lista.is_file():
        nomes = lista.read_text(encoding="utf-8").splitlines()
        return sorted(n for n in nomes if n.strip() and (raiz / n).is_file())
    return arquivos_sem_git(raiz)
