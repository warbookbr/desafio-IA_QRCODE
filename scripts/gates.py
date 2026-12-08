"""Gates de qualidade em níveis.

Uso (a partir da raiz do repositório):

    python scripts/gates.py rapido     # Gate 1: só o que foi alterado (pre-commit)
    python scripts/gates.py completo   # Gate 2: todos os testes rápidos (CI a cada push)
    python scripts/gates.py lento      # Gate 3: testes marcados como `lento`

O Gate 1 e o Gate 2 também fazem verificações de arquivo (itens proibidos,
tamanho, limite de linhas, CPF nas fixtures) e rodam o ruff. O Gate 1 lembra (sem
bloquear) de atualizar a captura do README quando a interface muda; o Gate 2 confere
que todo arquivo versionado aparece no INDEX.md.

Este arquivo usa só a biblioteca padrão no topo, para o hook de pre-commit
funcionar mesmo fora do ambiente virtual. O pytest e o ruff são chamados como subprocesso
com o mesmo interpretador.
"""

from __future__ import annotations

import os
import re
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent

TODOS = "__todos__"

# Mapa módulo -> testes. Prefixos usam "/" (formato do git) em qualquer sistema.
MAPA_TESTES: dict[str, list[str]] = {
    "modules/qr_sefaz/": ["tests/test_qr_sefaz.py", "tests/test_qr_robustez.py"],
    "modules/storage/": ["tests/test_storage.py", "tests/test_dados_exemplo.py"],
    "modules/ai_categorizer/": ["tests/test_ai_categorizer.py", "tests/test_modelo_proprio.py"],
    "modules/api_ui/": [
        "tests/test_api_dashboard.py",
        "tests/test_ferramentas_dev.py",
        "tests/test_dados_exemplo.py",
    ],
    # Base visual: cores e tamanhos só pelas variáveis de static/tokens.css.
    "modules/api_ui/static/": ["tests/test_interface_estilo.py"],
    "main.py": ["tests/test_api_dashboard.py"],
    # Fase 3: indicadores, perfil da casa e feedback em texto.
    "modules/indicadores/": [
        "tests/test_indicadores.py",
        "tests/test_feedback.py",
        "tests/test_api_indicadores.py",
    ],
    "modules/ai_categorizer/feedback.py": [
        "tests/test_feedback.py",
        "tests/test_api_indicadores.py",
    ],
    "modules/ai_categorizer/prompts.py": ["tests/test_feedback.py"],
    "modules/storage/textos_ia.py": ["tests/test_feedback.py", "tests/test_api_indicadores.py"],
    "modules/storage/agregados.py": ["tests/test_api_indicadores.py"],
    "modules/storage/perfil.py": ["tests/test_api_indicadores.py"],
    "modules/api_ui/rotas_indicadores.py": ["tests/test_api_indicadores.py"],
    "scripts/gates.py": ["tests/test_gates.py"],
    ".githooks/": ["tests/test_gates.py"],
    "scripts/dev/qr_sintetico.py": ["tests/test_qr_robustez.py"],
    "scripts/dev/comparar_detectores_qr.py": ["tests/test_qr_robustez.py"],
    "scripts/dev/servidor_demo.py": ["tests/test_ferramentas_dev.py"],
    "scripts/dev/auditar_interface.py": ["tests/test_ferramentas_dev.py"],
    "scripts/dev/capturar_readme.py": ["tests/test_ferramentas_dev.py"],
    "scripts/treino/": [
        "tests/test_treino.py",
        "tests/test_modelo_proprio.py",
        "tests/test_adicionar_nota_avaliacao.py",
        "tests/test_descmerc.py",
    ],
}

# Arquivos que afetam todos os testes.
ARQUIVOS_GLOBAIS = {"tests/conftest.py", "conftest.py", "pytest.ini", "ruff.toml"}

# Verificações de arquivo (Gate 1 e Gate 2).
LIMITE_LINHAS_PYTHON = 800
LIMITE_LINHAS_INTERFACE = 300
LIMITE_BYTES = 1024 * 1024
EXTENSOES_BLOQUEADAS = {".db", ".sqlite", ".sqlite3"}
PASTAS_BLOQUEADAS = {"data", ".venv", "venv"}
PADRAO_CPF = re.compile(r"\b\d{3}\.\d{3}\.\d{3}-\d{2}\b")
PASTA_FIXTURES = "tests/fixtures"

# Captura do README (Gate 1, só aviso): a interface mudou e a imagem não.
PREFIXO_INTERFACE = "modules/api_ui/static/"
IMAGEM_README = "docs/imagens/painel_resumo.png"

# Verificação do INDEX.md (Gate 2). Exceções curtas: arquivos que não precisam de linha
# própria no índice. Pastas inteiras (`vendor/`, `fixtures/`) já são aceitas quando o
# INDEX as lista; aqui ficam só marcadores sem conteúdo.
ARQUIVO_INDEX = "INDEX.md"
EXCECOES_INDEX = {
    ".gitkeep",  # marcador de pasta vazia, sem conteúdo
}
PADRAO_CRASES = re.compile(r"`([^`\s]+)`")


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


def _contar_linhas(caminho: Path) -> int:
    with caminho.open("rb") as arquivo:
        return sum(1 for _ in arquivo)


def problemas_do_arquivo(arquivo: str, raiz: Path = RAIZ) -> list[str]:
    """Verifica um arquivo do repositório: itens proibidos, tamanho e limite de linhas."""
    relativo = _normalizar(arquivo)
    partes = relativo.split("/")
    nome = partes[-1]
    problemas: list[str] = []

    if nome == ".env" or (nome.startswith(".env.") and nome != ".env.example"):
        problemas.append(f"{relativo}: arquivo .env não pode ser commitado (use o .env.example).")
    if Path(nome).suffix.lower() in EXTENSOES_BLOQUEADAS:
        problemas.append(f"{relativo}: banco de dados não pode ser commitado.")
    if PASTAS_BLOQUEADAS.intersection(partes[:-1]):
        problemas.append(f"{relativo}: pasta local (data/, .venv/) não pode ser commitada.")

    caminho = raiz / relativo
    if not caminho.is_file():
        return problemas

    tamanho = caminho.stat().st_size
    if tamanho > LIMITE_BYTES:
        problemas.append(f"{relativo}: {tamanho / 1024 / 1024:.1f} MB, acima do limite de 1 MB.")
        return problemas

    if nome.endswith(".py"):
        limite = LIMITE_LINHAS_PYTHON
    elif "static" in partes[:-1]:
        limite = LIMITE_LINHAS_INTERFACE
    else:
        return problemas
    linhas = _contar_linhas(caminho)
    if linhas > limite:
        problemas.append(
            f"{relativo}: {linhas} linhas, acima do limite de {limite}. Divida o arquivo."
        )
    return problemas


def problemas_de_cpf(raiz: Path = RAIZ) -> list[str]:
    """Procura padrão de CPF nas fixtures (dados pessoais reais não podem entrar)."""
    problemas = []
    pasta = raiz / PASTA_FIXTURES
    if not pasta.is_dir():
        return problemas
    for caminho in sorted(pasta.rglob("*")):
        if not caminho.is_file():
            continue
        texto = caminho.read_text(encoding="utf-8", errors="ignore")
        if PADRAO_CPF.search(texto):
            relativo = caminho.relative_to(raiz).as_posix()
            problemas.append(f"{relativo}: contém um número no formato de CPF. Anonimize.")
    return problemas


def verificar_arquivos(arquivos: list[str], raiz: Path = RAIZ) -> list[str]:
    problemas: list[str] = []
    for arquivo in arquivos:
        problemas.extend(problemas_do_arquivo(arquivo, raiz))
    problemas.extend(problemas_de_cpf(raiz))
    return problemas


def lembrete_captura(arquivos: list[str]) -> str | None:
    """Lembrete (não bloqueia) quando a interface muda e a captura do README não."""
    normalizados = [_normalizar(a) for a in arquivos]
    if IMAGEM_README in normalizados:
        return None
    if not any(a.startswith(PREFIXO_INTERFACE) for a in normalizados):
        return None
    return (
        f"Aviso: a interface ({PREFIXO_INTERFACE}) mudou e {IMAGEM_README} não. "
        "Se o Resumo mudou de aparência, rode: python scripts/dev/capturar_readme.py"
    )


def _caminhos_do_index(texto: str) -> tuple[set[str], set[str]]:
    """Arquivos e pastas citados entre crases no INDEX.md.

    Em cada linha, a pasta do primeiro caminho citado é a base: os demais nomes da
    linha valem também relativos a ela (o INDEX lista `routes.py` na linha de
    `modules/api_ui/`). A própria base não conta como pasta listada, senão a linha de
    um módulo cobriria qualquer arquivo novo dentro dele.
    """
    arquivos: set[str] = set()
    pastas: set[str] = set()
    for linha in texto.splitlines():
        trechos = [t.removeprefix("./") for t in PADRAO_CRASES.findall(linha)]
        primeiro = trechos[0] if trechos else ""
        base = primeiro.rsplit("/", 1)[0] + "/" if "/" in primeiro else ""
        for trecho in trechos:
            # Nome solto (sem "/") numa linha com base vale só relativo a ela.
            candidatos = {base + trecho} if base and "/" not in trecho else {trecho, base + trecho}
            for candidato in candidatos:
                if candidato.endswith("/"):
                    if candidato != base:
                        pastas.add(candidato)
                else:
                    arquivos.add(candidato)
    return arquivos, pastas


def arquivos_fora_do_index(arquivos: list[str], texto_index: str) -> list[str]:
    """Arquivos versionados que não aparecem no INDEX.md (nem pelo nome, nem pela pasta)."""
    citados, pastas = _caminhos_do_index(texto_index)
    faltando = []
    for bruto in arquivos:
        arquivo = _normalizar(bruto)
        if arquivo.rsplit("/", 1)[-1] in EXCECOES_INDEX or arquivo in citados:
            continue
        if any(arquivo.startswith(pasta) for pasta in pastas):
            continue
        faltando.append(arquivo)
    return faltando


def problemas_do_index(arquivos: list[str], raiz: Path = RAIZ) -> list[str]:
    caminho = raiz / ARQUIVO_INDEX
    if not caminho.is_file():
        return [f"{ARQUIVO_INDEX} não encontrado."]
    texto = caminho.read_text(encoding="utf-8")
    return [
        f"{arquivo}: não aparece no {ARQUIVO_INDEX}. Inclua uma linha com o que ele faz."
        for arquivo in arquivos_fora_do_index(arquivos, texto)
    ]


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


def _ambiente_filhos() -> dict[str, str]:
    # Saída em UTF-8 também quando redirecionada (no Windows o padrão seria cp1252).
    return {**os.environ, "PYTHONIOENCODING": "utf-8"}


def _usar_utf8_na_saida() -> None:
    for fluxo in (sys.stdout, sys.stderr):
        if hasattr(fluxo, "reconfigure") and not fluxo.isatty():
            fluxo.reconfigure(encoding="utf-8", errors="replace")


def rodar_pytest(argumentos: list[str]) -> int:
    comando = [sys.executable, "-m", "pytest", "-q", *argumentos]
    print("$", " ".join(comando), flush=True)
    return subprocess.run(comando, cwd=RAIZ, env=_ambiente_filhos()).returncode


def rodar_ruff(arquivos_python: list[str] | None) -> int:
    """Roda `ruff check` e `ruff format --check`. None significa o repositório inteiro."""
    alvos = ["."] if arquivos_python is None else arquivos_python
    if not alvos:
        return 0
    codigo = 0
    for subcomando in (["check"], ["format", "--check"]):
        comando = [sys.executable, "-m", "ruff", *subcomando, *alvos]
        print("$", " ".join(comando[2:]), flush=True)
        codigo |= subprocess.run(comando, cwd=RAIZ, env=_ambiente_filhos()).returncode
    if codigo:
        print("Para corrigir: python -m ruff check --fix . e python -m ruff format .")
    return codigo


def _mostrar_problemas(problemas: list[str]) -> int:
    if not problemas:
        return 0
    print("Verificações de arquivo falharam:")
    for problema in problemas:
        print(f"  - {problema}")
    return 1


def gate_rapido() -> int:
    arquivos = arquivos_alterados()
    if not arquivos:
        print("Nenhum arquivo alterado.")
        return 0

    if _mostrar_problemas(verificar_arquivos(arquivos)):
        return 1

    lembrete = lembrete_captura(arquivos)
    if lembrete:
        print(lembrete)

    arquivos_python = [a for a in arquivos if a.endswith(".py") and (RAIZ / a).is_file()]
    if rodar_ruff(arquivos_python):
        return 1

    testes = testes_para_arquivos(arquivos)
    if testes == TODOS:
        return rodar_pytest([])
    testes_existentes = [t for t in testes if (RAIZ / t).exists()]
    if not testes_existentes:
        print("Nenhum teste afetado pelos arquivos alterados.")
        return 0
    return rodar_pytest(testes_existentes)


def gate_completo() -> int:
    versionados = _git("ls-files")
    if _mostrar_problemas(verificar_arquivos(versionados) + problemas_do_index(versionados)):
        return 1
    if rodar_ruff(None):
        return 1
    return rodar_pytest([])


def gate_lento() -> int:
    codigo = rodar_pytest(["-m", "lento"])
    # Código 5 do pytest: nenhum teste coletado. Não é falha.
    return 0 if codigo == 5 else codigo


GATES = {"rapido": gate_rapido, "completo": gate_completo, "lento": gate_lento}


def main(argv: list[str] | None = None) -> int:
    _usar_utf8_na_saida()
    argumentos = sys.argv[1:] if argv is None else argv
    if len(argumentos) != 1 or argumentos[0] not in GATES:
        print(f"Uso: python scripts/gates.py [{'|'.join(GATES)}]")
        return 2
    return GATES[argumentos[0]]()


if __name__ == "__main__":
    sys.exit(main())
