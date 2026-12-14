"""Gates de qualidade em níveis.

Uso (a partir da raiz do repositório):

    python scripts/gates.py rapido     # Gate 1: só o que foi alterado (pre-commit)
    python scripts/gates.py completo   # Gate 2: todos os testes rápidos, com cobertura (CI)
    python scripts/gates.py lento      # Gate 3: testes marcados como `lento`

O Gate 1 e o Gate 2 também fazem verificações de arquivo (itens proibidos,
tamanho, limite de linhas, CPF nas fixtures) e rodam o ruff; o Gate 2 roda também o mypy. O Gate 1 lembra (sem
bloquear) de atualizar a captura do README quando a interface muda; o Gate 2 confere
que todo arquivo versionado aparece no INDEX.md.

Este arquivo usa só a biblioteca padrão no topo, para o hook de pre-commit
funcionar mesmo fora do ambiente virtual. O pytest, o ruff e o mypy são chamados como subprocesso
com o mesmo interpretador.
"""

from __future__ import annotations

import ast
import fnmatch
import os
import re
import subprocess
import sys
import urllib.parse
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent

TODOS = "__todos__"

# Mapa módulo -> testes. Prefixos usam "/" (formato do git) em qualquer sistema.
MAPA_TESTES: dict[str, list[str]] = {
    "modules/qr_sefaz/": [
        "tests/test_qr_sefaz.py",
        "tests/test_qr_robustez.py",
        "tests/test_api_robustez.py",
    ],
    "modules/storage/": ["tests/test_storage.py", "tests/test_dados_exemplo.py"],
    "modules/ai_categorizer/": ["tests/test_ai_categorizer.py", "tests/test_modelo_proprio.py"],
    "modules/api_ui/": [
        "tests/test_api_dashboard.py",
        "tests/test_ferramentas_dev.py",
        "tests/test_dados_exemplo.py",
        "tests/test_api_robustez.py",
    ],
    # Base visual: cores e tamanhos só pelas variáveis de static/tokens.css.
    "modules/api_ui/static/": ["tests/test_interface_estilo.py"],
    "main.py": [
        "tests/test_api_dashboard.py",
        "tests/test_api_robustez.py",
        "tests/test_logs.py",
        "tests/test_configuracao.py",
    ],
    # Fase 3: indicadores, perfil da casa e feedback em texto.
    "modules/indicadores/": [
        "tests/test_indicadores.py",
        "tests/test_feedback.py",
        "tests/test_api_indicadores.py",
    ],
    "modules/ai_categorizer/feedback.py": [
        "tests/test_logs.py",
        "tests/test_feedback.py",
        "tests/test_api_indicadores.py",
    ],
    "modules/ai_categorizer/prompts.py": ["tests/test_feedback.py"],
    "modules/storage/textos_ia.py": ["tests/test_feedback.py", "tests/test_api_indicadores.py"],
    "modules/storage/agregados.py": ["tests/test_api_indicadores.py"],
    "modules/storage/perfil.py": ["tests/test_api_indicadores.py"],
    "modules/api_ui/rotas_indicadores.py": [
        "tests/test_api_indicadores.py",
        "tests/test_agente_cli.py",
    ],
    # Fase 5a: agente de terminal. Ele reaproveita a leitura, a revisão e os indicadores.
    "modules/agente_cli/": ["tests/test_agente_cli.py", "tests/test_logs.py"],
    "modules/ai_categorizer/revisao.py": ["tests/test_agente_cli.py"],
    "modules/ai_categorizer/classifier.py": ["tests/test_agente_cli.py", "tests/test_logs.py"],
    "modules/storage/revisao.py": ["tests/test_agente_cli.py"],
    "modules/storage/repository.py": ["tests/test_agente_cli.py"],
    "modules/api_ui/routes.py": ["tests/test_agente_cli.py"],
    # Fase 5b: orquestração compartilhada pelo painel e pelo agente de terminal.
    "modules/servicos/": [
        "tests/test_agente_cli.py",
        "tests/test_api_dashboard.py",
        "tests/test_api_indicadores.py",
        "tests/test_dados_exemplo.py",
        "tests/test_api_robustez.py",
    ],
    # M5: configuração, logs, versão do banco e arquivos do repositório.
    "modules/configuracao.py": ["tests/test_configuracao.py", "tests/test_logs.py"],
    "modules/logs.py": ["tests/test_logs.py"],
    "modules/storage/migracoes.py": ["tests/test_migracoes.py"],
    "modules/storage/database.py": ["tests/test_migracoes.py"],
    "modules/servicos/leitura.py": ["tests/test_logs.py"],
    ".env.example": ["tests/test_configuracao.py"],
    "LICENSE": ["tests/test_repositorio.py"],
    ".editorconfig": ["tests/test_repositorio.py"],
    ".gitattributes": ["tests/test_repositorio.py"],
    ".github/dependabot.yml": ["tests/test_repositorio.py"],
    "scripts/gates.py": ["tests/test_gates.py"],
    ".githooks/": ["tests/test_gates.py"],
    "scripts/dev/qr_sintetico.py": ["tests/test_qr_robustez.py"],
    "scripts/dev/servidor_demo.py": ["tests/test_ferramentas_dev.py"],
    "scripts/dev/auditar_interface.py": ["tests/test_ferramentas_dev.py"],
    "scripts/dev/capturar_readme.py": ["tests/test_ferramentas_dev.py"],
    "scripts/dev/instalacao_limpa.py": ["tests/test_ferramentas_dev.py"],
    "scripts/empacotar.py": ["tests/test_ferramentas_dev.py"],
    "scripts/treino/": [
        "tests/test_treino.py",
        "tests/test_modelo_proprio.py",
        "tests/test_adicionar_nota_avaliacao.py",
    ],
}

# Arquivos que afetam todos os testes.
ARQUIVOS_GLOBAIS = {"tests/conftest.py", "conftest.py", "pyproject.toml"}

# Verificações de arquivo (Gate 1 e Gate 2).
LIMITE_LINHAS_PYTHON = 800
LIMITE_LINHAS_INTERFACE = 300
LIMITE_BYTES = 1024 * 1024
EXTENSOES_BLOQUEADAS = {".db", ".db-wal", ".db-shm", ".sqlite", ".sqlite3"}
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
    problemas: list[str] = []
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


# --- Verificações da documentação (Gate 2; links e mapa também avisam no Gate 1) ---

PADRAO_LINK = re.compile(r"!?\[[^\]]*\]\(\s*([^)\s]+)(?:\s+\"[^\"]*\")?\s*\)")
ESQUEMAS_EXTERNOS = ("http://", "https://", "mailto:")


def links_quebrados(arquivos: list[str], raiz: Path = RAIZ) -> list[str]:
    """Links relativos `[texto](caminho)` dos .md que apontam para algo que não existe."""
    problemas = []
    for bruto in arquivos:
        relativo = _normalizar(bruto)
        caminho_md = raiz / relativo
        if not relativo.endswith(".md") or not caminho_md.is_file():
            continue
        dentro_de_codigo = False
        for numero, linha in enumerate(caminho_md.read_text(encoding="utf-8").splitlines(), 1):
            if linha.lstrip().startswith("```"):
                dentro_de_codigo = not dentro_de_codigo
                continue
            if dentro_de_codigo:
                continue
            # Trechos em código (`[texto](caminho)`) são exemplos, não links.
            for destino in PADRAO_LINK.findall(re.sub(r"`[^`]*`", "", linha)):
                if destino.startswith(ESQUEMAS_EXTERNOS) or destino.startswith("#"):
                    continue
                alvo = urllib.parse.unquote(destino.split("#", 1)[0])
                base = raiz if alvo.startswith("/") else caminho_md.parent
                if not (base / alvo.lstrip("/")).exists():
                    problemas.append(f"{relativo}:{numero}: link para {destino}, que não existe.")
    return problemas


ARQUIVO_CONTRATO = "docs/projeto/contrato.md"
PADRAO_CAMINHO_TESTE = re.compile(r"\btests/[\w/.-]+\.py\b")
PADRAO_NOME_TESTE = re.compile(r"`(test_[\w*]+)`")
PADRAO_DEF_TESTE = re.compile(r"^\s*(?:async\s+)?def\s+(test_\w+)\s*\(", re.MULTILINE)


def nomes_de_testes(raiz: Path = RAIZ) -> set[str]:
    nomes: set[str] = set()
    for caminho in sorted((raiz / "tests").rglob("test_*.py")):
        nomes.update(PADRAO_DEF_TESTE.findall(caminho.read_text(encoding="utf-8")))
    return nomes


def problemas_do_contrato(raiz: Path = RAIZ) -> list[str]:
    """Caminhos `tests/*.py` e nomes `test_*` citados no contrato precisam existir."""
    caminho = raiz / ARQUIVO_CONTRATO
    if not caminho.is_file():
        return [f"{ARQUIVO_CONTRATO} não encontrado."]
    texto = caminho.read_text(encoding="utf-8")
    problemas = [
        f"{ARQUIVO_CONTRATO}: cita {arquivo}, que não existe."
        for arquivo in sorted(set(PADRAO_CAMINHO_TESTE.findall(texto)))
        if not (raiz / arquivo).is_file()
    ]
    existentes = nomes_de_testes(raiz)
    for nome in sorted(set(PADRAO_NOME_TESTE.findall(texto))):
        casou = fnmatch.filter(existentes, nome) if "*" in nome else nome in existentes
        if not casou:
            problemas.append(f"{ARQUIVO_CONTRATO}: cita o teste {nome}, que não existe em tests/.")
    return problemas


ARQUIVO_ENV_EXEMPLO = ".env.example"
PADRAO_VARIAVEL_ENV = re.compile(r"^\s*#?\s*([A-Z][A-Z0-9_]*)\s*=", re.MULTILINE)


def _nome_lido(no: ast.AST, constantes: dict[str, str]) -> str | None:
    if isinstance(no, ast.Constant) and isinstance(no.value, str):
        return no.value
    if isinstance(no, ast.Name):
        return constantes.get(no.id)
    return None


def _e_os_environ(no: ast.AST) -> bool:
    return (
        isinstance(no, ast.Attribute)
        and no.attr == "environ"
        and isinstance(no.value, ast.Name)
        and no.value.id == "os"
    )


def variaveis_lidas(codigo: str) -> set[str]:
    """Nomes lidos com os.getenv, os.environ.get ou os.environ[...] (aceita constante)."""
    arvore = ast.parse(codigo)
    constantes = {
        alvo.id: no.value.value
        for no in arvore.body
        if isinstance(no, ast.Assign)
        and isinstance(no.value, ast.Constant)
        and isinstance(no.value.value, str)
        for alvo in no.targets
        if isinstance(alvo, ast.Name)
    }
    nomes: set[str] = set()
    for no in ast.walk(arvore):
        argumento = None
        if isinstance(no, ast.Call) and no.args and isinstance(no.func, ast.Attribute):
            funcao = no.func
            getenv = isinstance(funcao.value, ast.Name) and funcao.value.id == "os"
            if (funcao.attr == "getenv" and getenv) or (
                funcao.attr == "get" and _e_os_environ(funcao.value)
            ):
                argumento = no.args[0]
        elif isinstance(no, ast.Subscript) and _e_os_environ(no.value):
            argumento = no.slice
        nome = _nome_lido(argumento, constantes) if argumento is not None else None
        if nome:
            nomes.add(nome)
    return nomes


def variaveis_fora_do_env_exemplo(raiz: Path = RAIZ) -> list[str]:
    """Variáveis lidas pelo app (modules/ e main.py) que faltam no .env.example."""
    caminho = raiz / ARQUIVO_ENV_EXEMPLO
    documentadas = (
        set(PADRAO_VARIAVEL_ENV.findall(caminho.read_text(encoding="utf-8")))
        if caminho.is_file()
        else set()
    )
    arquivos = sorted((raiz / "modules").rglob("*.py")) if (raiz / "modules").is_dir() else []
    if (raiz / "main.py").is_file():
        arquivos.append(raiz / "main.py")
    problemas = []
    for arquivo in arquivos:
        for nome in sorted(variaveis_lidas(arquivo.read_text(encoding="utf-8")) - documentadas):
            relativo = arquivo.relative_to(raiz).as_posix()
            problemas.append(f"{relativo}: lê {nome}, que não está no {ARQUIVO_ENV_EXEMPLO}.")
    return problemas


def problemas_do_mapa(raiz: Path = RAIZ, mapa: dict[str, list[str]] | None = None) -> list[str]:
    """Todo tests/test_*.py está no mapa e toda pasta de modules/ com Python tem prefixo."""
    mapa = MAPA_TESTES if mapa is None else mapa
    mapeados = {teste for testes in mapa.values() for teste in testes}
    problemas = [
        f"{relativo}: não está em nenhum valor do MAPA_TESTES (scripts/gates.py)."
        for relativo in (c.relative_to(raiz).as_posix() for c in (raiz / "tests").glob("test_*.py"))
        if relativo not in mapeados
    ]
    pastas = (raiz / "modules").iterdir() if (raiz / "modules").is_dir() else []
    for pasta in sorted(pastas):
        prefixo = f"modules/{pasta.name}/"
        if pasta.is_dir() and any(pasta.rglob("*.py")) and prefixo not in mapa:
            problemas.append(f"{prefixo}: pasta sem prefixo no MAPA_TESTES (scripts/gates.py).")
    return sorted(problemas)


def avisos_do_mapa(arquivos: list[str], raiz: Path = RAIZ) -> list[str]:
    """Os problemas do mapa que tocam os arquivos alterados (Gate 1, só aviso)."""
    alterados = [_normalizar(a) for a in arquivos]
    avisos = []
    for problema in problemas_do_mapa(raiz):
        caminho = problema.split(":", 1)[0]
        if any(a.startswith(caminho) for a in alterados):
            avisos.append(problema)
    return avisos


PASTA_PLANOS = "docs/planos"
LIMITE_PLANOS_ATIVOS = 2
ARQUIVO_ROADMAP = "docs/projeto/roadmap.md"
PADRAO_LINK_PLANO = re.compile(r"\]\(\.\./planos/([^)#\s]+)")


def problemas_dos_planos(raiz: Path = RAIZ) -> list[str]:
    """No máximo LIMITE_PLANOS_ATIVOS planos ativos; status do roadmap combina com a pasta do plano."""
    problemas = []
    pasta = raiz / PASTA_PLANOS
    ativos = sorted(c.name for c in pasta.glob("*.md") if c.name != "README.md")
    if len(ativos) > LIMITE_PLANOS_ATIVOS:
        problemas.append(f"{PASTA_PLANOS}/: {len(ativos)} planos ativos ({', '.join(ativos)}).")
    roadmap = raiz / ARQUIVO_ROADMAP
    if not roadmap.is_file():
        return problemas + [f"{ARQUIVO_ROADMAP} não encontrado."]
    coluna = None
    for linha in roadmap.read_text(encoding="utf-8").splitlines():
        if not linha.lstrip().startswith("|"):
            coluna = None
            continue
        celulas = [c.strip() for c in linha.strip().strip("|").split("|")]
        if coluna is None:
            coluna = celulas.index("Status") if "Status" in celulas else -1
            continue
        link = PADRAO_LINK_PLANO.search(linha)
        if coluna < 0 or not link or coluna >= len(celulas):
            continue
        status, plano = celulas[coluna], link.group(1)
        concluida = status.startswith("Concluída")
        if plano.startswith("concluidos/") and not concluida:
            problemas.append(
                f"{ARQUIVO_ROADMAP}: {plano} está em concluidos/ e o status é {status!r}."
            )
        elif "/" not in plano and concluida:
            problemas.append(f"{ARQUIVO_ROADMAP}: {plano} está ativo e o status é {status!r}.")
    return problemas


TITULO_CRITERIOS = "## Critérios de aceite"
PADRAO_ITEM_LISTA = re.compile(r"^\s*(?:[-*]|\d+[.)])\s+(.*)$")
PADRAO_DADO = re.compile(r"\bdad[oa]s?\b", re.IGNORECASE)
PADRAO_QUANDO = re.compile(r"\bquando\b", re.IGNORECASE)
PADRAO_ENTAO = re.compile(r"\bent[ãa]o\b", re.IGNORECASE)


def problemas_dos_criterios_de_aceite(raiz: Path = RAIZ) -> list[str]:
    """Todo plano ativo tem a seção "Critérios de aceite" com itens "dado, quando, então".

    Só os planos da raiz de docs/planos/; os de concluidos/, drafts/ e frozen/ não são conferidos.
    """
    problemas = []
    for caminho in sorted((raiz / PASTA_PLANOS).glob("*.md")):
        if caminho.name == "README.md":
            continue
        relativo = f"{PASTA_PLANOS}/{caminho.name}"
        secao: list[str] | None = None
        for linha in caminho.read_text(encoding="utf-8").splitlines():
            if linha.startswith("## "):
                if secao is not None:
                    break
                if linha.strip().lower() == TITULO_CRITERIOS.lower():
                    secao = []
            elif secao is not None:
                encontrado = PADRAO_ITEM_LISTA.match(linha)
                if encontrado:
                    secao.append(encontrado.group(1))
        if secao is None:
            problemas.append(
                f'{relativo}: falta a seção "{TITULO_CRITERIOS}" (itens no formato dado, '
                "quando, então), antes do código."
            )
            continue
        if not secao:
            problemas.append(f'{relativo}: a seção "{TITULO_CRITERIOS}" não tem nenhum item.')
        for numero, item in enumerate(secao, 1):
            if not all(p.search(item) for p in (PADRAO_DADO, PADRAO_QUANDO, PADRAO_ENTAO)):
                problemas.append(
                    f"{relativo}: o critério de aceite {numero} não está no formato "
                    '"dado ..., quando ..., então ...".'
                )
    return problemas


def problemas_da_documentacao(versionados: list[str], raiz: Path = RAIZ) -> list[str]:
    return (
        problemas_do_index(versionados, raiz)
        + links_quebrados(versionados, raiz)
        + problemas_do_contrato(raiz)
        + variaveis_fora_do_env_exemplo(raiz)
        + problemas_do_mapa(raiz)
        + problemas_dos_planos(raiz)
        + problemas_dos_criterios_de_aceite(raiz)
    )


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
    nome = partes[-1]
    if nome == ".git":
        return True
    for padrao in padroes:
        so_pasta = padrao.endswith("/")
        padrao = padrao.rstrip("/")
        if so_pasta and not e_pasta:
            continue
        if "/" in padrao.lstrip("/"):
            if fnmatch.fnmatch("/".join(partes), padrao.lstrip("/")):
                return True
        elif fnmatch.fnmatch(nome, padrao):
            return True
    return False


def arquivos_sem_git(raiz: Path = RAIZ) -> list[str]:
    """Lista os arquivos percorrendo a pasta, pulando o que o .gitignore exclui."""
    padroes = _padroes_do_gitignore(raiz)
    encontrados: list[str] = []
    for pasta, subpastas, arquivos in os.walk(raiz):
        relativa = Path(pasta).relative_to(raiz).parts
        subpastas[:] = sorted(s for s in subpastas if not _ignorado((*relativa, s), True, padroes))
        encontrados.extend(
            "/".join((*relativa, a))
            for a in arquivos
            if not _ignorado((*relativa, a), False, padroes)
        )
    return sorted(encontrados)


def arquivos_do_projeto(raiz: Path = RAIZ) -> list[str]:
    """Arquivos versionados (`git ls-files`) ou, sem repositório git, os da pasta."""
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
    return arquivos_sem_git(raiz)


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


def rodar_mypy(arquivos: list[str] | None = None) -> int:
    """Roda o mypy com a configuração do pyproject.toml. None confere os alvos do mypy
    (modules/, scripts/ e main.py)."""
    comando = [sys.executable, "-m", "mypy", *(arquivos or [])]
    print("$", " ".join(comando[2:]), flush=True)
    return subprocess.run(comando, cwd=RAIZ, env=_ambiente_filhos()).returncode


def _mostrar_problemas(problemas: list[str]) -> int:
    if not problemas:
        return 0
    print("Verificações de arquivo falharam:")
    for problema in problemas:
        print(f"  - {problema}")
    return 1


def gate_rapido() -> int:
    if not tem_repositorio_git():
        print("Sem repositório git: não dá para saber o que mudou. Rodando o Gate 2.", flush=True)
        return gate_completo()
    arquivos = arquivos_alterados()
    if not arquivos:
        print("Nenhum arquivo alterado.")
        return 0

    if _mostrar_problemas(verificar_arquivos(arquivos)):
        return 1

    lembrete = lembrete_captura(arquivos)
    if lembrete:
        print(lembrete)
    for aviso in links_quebrados(arquivos) + avisos_do_mapa(arquivos):
        print(f"Aviso: {aviso}")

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


# Gate 2: relatório de cobertura só informativo (sem meta mínima). A ordem, dos arquivos
# menos cobertos para os mais cobertos, fica no pyproject.toml ([tool.coverage.report]).
ARGUMENTOS_COBERTURA = [
    "--cov=modules",
    "--cov=scripts",
    "--cov-report=term-missing:skip-covered",
]


def gate_completo() -> int:
    if not tem_repositorio_git():
        print("Sem repositório git: conferindo os arquivos da pasta (fora o .gitignore).")
    versionados = arquivos_do_projeto()
    if _mostrar_problemas(verificar_arquivos(versionados) + problemas_da_documentacao(versionados)):
        return 1
    if rodar_ruff(None):
        return 1
    if rodar_mypy():
        return 1
    return rodar_pytest(ARGUMENTOS_COBERTURA)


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
