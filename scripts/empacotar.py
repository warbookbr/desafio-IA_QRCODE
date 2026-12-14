"""Pacote de entrega: gera `dist/<nome-da-pasta>.zip` só com o que está versionado.

Uso, a partir da raiz do repositório:

    python scripts/empacotar.py
    python scripts/empacotar.py --pasta-saida outra/pasta

Usa `git archive --format=zip HEAD`, com tudo dentro de uma pasta com o nome do projeto
(o nome da pasta do repositório). Só entra o último commit: alterações não commitadas
geram um aviso, porque ficam de fora. Depois confere o conteúdo do zip e falha (apagando o
zip) se encontrar `.env`, banco de dados, `.venv/`, caches, `dados_treino/`,
`auditoria_interface/`, `dist/`, dados de cobertura (`.coverage`, `htmlcov/`) ou arquivo
acima do limite de tamanho dos gates.

Usa só a biblioteca padrão e os limites de `scripts/gates.py`.
"""

from __future__ import annotations

import argparse
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from scripts.gates import (  # noqa: E402
    ARQUIVO_LISTA,
    EXTENSOES_BLOQUEADAS,
    LIMITE_BYTES,
    PASTAS_BLOQUEADAS,
    _usar_utf8_na_saida,
)

PASTA_SAIDA_PADRAO = RAIZ / "dist"

# Pastas que nunca entram no pacote (além das bloqueadas pelos gates: data/, .venv/, venv/).
PASTAS_FORA_DO_PACOTE = PASTAS_BLOQUEADAS | {
    "__pycache__",
    ".pytest_cache",
    ".ruff_cache",
    ".mypy_cache",
    "dados_treino",
    "auditoria_interface",
    "dist",
    "htmlcov",
}
# Sem estes, quem recebe o pacote não consegue seguir o README.
ARQUIVOS_ESSENCIAIS = ("README.md", "main.py", "requirements.txt", ".env.example")


def conferir_conteudo(
    nomes: list[str], pasta_raiz: str, tamanhos: dict[str, int] | None = None
) -> list[str]:
    """Problemas do conteúdo do pacote (lista vazia: tudo certo).

    `nomes` são os caminhos dentro do zip (pastas terminam com "/"); todos ficam dentro de
    `pasta_raiz`. `tamanhos` (opcional) dá o tamanho de cada arquivo, em bytes.
    """
    tamanhos = tamanhos or {}
    problemas: list[str] = []
    prefixo = f"{pasta_raiz}/"
    relativos: set[str] = set()
    for nome in nomes:
        if not nome.startswith(prefixo):
            problemas.append(f"{nome}: fora da pasta raiz {prefixo}.")
            continue
        relativo = nome.removeprefix(prefixo)
        if not relativo or relativo.endswith("/"):
            continue
        relativos.add(relativo)
        partes = relativo.split("/")
        arquivo = partes[-1]
        if arquivo == ".env" or (arquivo.startswith(".env.") and arquivo != ".env.example"):
            problemas.append(f"{relativo}: arquivo .env não pode ir no pacote.")
        if Path(arquivo).suffix.lower() in EXTENSOES_BLOQUEADAS:
            problemas.append(f"{relativo}: banco de dados não pode ir no pacote.")
        if arquivo.endswith((".pyc", ".pyo")):
            problemas.append(f"{relativo}: cache do Python não pode ir no pacote.")
        if arquivo == ".coverage" or arquivo.startswith(".coverage."):
            problemas.append(f"{relativo}: dados de cobertura não podem ir no pacote.")
        pastas = sorted(PASTAS_FORA_DO_PACOTE.intersection(partes[:-1]))
        if pastas:
            problemas.append(f"{relativo}: a pasta {pastas[0]}/ não pode ir no pacote.")
        tamanho = tamanhos.get(nome, 0)
        if tamanho > LIMITE_BYTES:
            problemas.append(
                f"{relativo}: {tamanho / 1024 / 1024:.1f} MB, acima do limite de 1 MB dos gates."
            )
    for essencial in ARQUIVOS_ESSENCIAIS:
        if essencial not in relativos:
            problemas.append(f"{essencial}: falta no pacote.")
    return problemas


def _git(*argumentos: str) -> str:
    resultado = subprocess.run(
        ["git", *argumentos],
        cwd=RAIZ,
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    return resultado.stdout


def alteracoes_nao_commitadas() -> list[str]:
    """Linhas do `git status --porcelain`: o que não vai no pacote por não estar no commit."""
    return [linha for linha in _git("status", "--porcelain").splitlines() if linha.strip()]


def gerar_pacote(pasta_saida: Path = PASTA_SAIDA_PADRAO, nome: str = RAIZ.name) -> Path:
    """Gera `<pasta_saida>/<nome>.zip` com o HEAD, tudo dentro da pasta `<nome>/`."""
    pasta_saida.mkdir(parents=True, exist_ok=True)
    destino = pasta_saida / f"{nome}.zip"
    destino.unlink(missing_ok=True)
    # Sem .git no zip, os gates usam esta lista para saber o que é do projeto.
    versionados = [n for n in _git("ls-tree", "-r", "-z", "--name-only", "HEAD").split("\0") if n]
    with tempfile.TemporaryDirectory() as temporaria:
        lista = Path(temporaria) / ARQUIVO_LISTA
        nomes = sorted([*versionados, ARQUIVO_LISTA])
        lista.write_text("\n".join(nomes) + "\n", encoding="utf-8", newline="\n")
        _git(
            "archive",
            "--format=zip",
            f"--prefix={nome}/",
            f"--add-file={lista}",
            "-o",
            str(destino),
            "HEAD",
        )
    return destino


def conferir_zip(caminho: Path, pasta_raiz: str) -> tuple[list[str], int]:
    """Confere o zip gerado. Devolve os problemas e o número de arquivos."""
    with zipfile.ZipFile(caminho) as pacote:
        infos = pacote.infolist()
    nomes = [info.filename for info in infos]
    tamanhos = {info.filename: info.file_size for info in infos}
    arquivos = sum(1 for info in infos if not info.is_dir())
    return conferir_conteudo(nomes, pasta_raiz, tamanhos), arquivos


def main(argv: list[str] | None = None) -> int:
    _usar_utf8_na_saida()
    parser = argparse.ArgumentParser(description="Gera o pacote .zip de entrega.")
    parser.add_argument(
        "--pasta-saida", type=Path, default=PASTA_SAIDA_PADRAO, help="Padrão: dist/"
    )
    args = parser.parse_args(argv)

    pendentes = alteracoes_nao_commitadas()
    if pendentes:
        print("Aviso: há alterações não commitadas; elas NÃO entram no pacote:")
        for linha in pendentes:
            print(f"  {linha}")

    nome = RAIZ.name
    caminho = gerar_pacote(args.pasta_saida, nome)
    problemas, arquivos = conferir_zip(caminho, nome)
    if problemas:
        caminho.unlink(missing_ok=True)
        print("O pacote não passou na conferência (zip apagado):")
        for problema in problemas:
            print(f"  - {problema}")
        return 1

    tamanho = caminho.stat().st_size
    print(f"Pacote: {caminho}")
    print(f"Tamanho: {tamanho / 1024 / 1024:.2f} MB ({tamanho} bytes)")
    print(f"Arquivos: {arquivos}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
