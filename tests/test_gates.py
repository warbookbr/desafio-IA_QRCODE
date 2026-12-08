"""Testes dos gates de qualidade (scripts/gates.py)."""

import os
import shutil
import subprocess
import sys

import pytest

from scripts import gates


@pytest.mark.parametrize(
    "arquivos, esperado",
    [
        (
            ["modules/qr_sefaz/decoder.py"],
            ["tests/test_qr_robustez.py", "tests/test_qr_sefaz.py"],
        ),
        (
            ["modules/storage/repository.py"],
            ["tests/test_dados_exemplo.py", "tests/test_storage.py"],
        ),
        (
            ["modules/ai_categorizer/classifier.py"],
            ["tests/test_ai_categorizer.py", "tests/test_modelo_proprio.py"],
        ),
        (
            ["scripts/treino/itens_granel.csv"],
            [
                "tests/test_adicionar_nota_avaliacao.py",
                "tests/test_descmerc.py",
                "tests/test_modelo_proprio.py",
                "tests/test_treino.py",
            ],
        ),
        (
            ["modules/api_ui/static/app.js"],
            [
                "tests/test_api_dashboard.py",
                "tests/test_dados_exemplo.py",
                "tests/test_ferramentas_dev.py",
                "tests/test_interface_estilo.py",
            ],
        ),
        (["main.py"], ["tests/test_api_dashboard.py"]),
        (["tests/test_storage.py"], ["tests/test_storage.py"]),
        (
            ["modules/storage/database.py", "modules/qr_sefaz/scraper.py"],
            [
                "tests/test_dados_exemplo.py",
                "tests/test_qr_robustez.py",
                "tests/test_qr_sefaz.py",
                "tests/test_storage.py",
            ],
        ),
        (["README.md", "docs/ROADMAP.md"], []),
        (
            ["modules\\storage\\database.py"],
            ["tests/test_dados_exemplo.py", "tests/test_storage.py"],
        ),
        (
            ["modules/indicadores/financeiro.py"],
            [
                "tests/test_api_indicadores.py",
                "tests/test_feedback.py",
                "tests/test_indicadores.py",
            ],
        ),
        (
            ["modules/storage/perfil.py"],
            [
                "tests/test_api_indicadores.py",
                "tests/test_dados_exemplo.py",
                "tests/test_storage.py",
            ],
        ),
    ],
    ids=[
        "qr_sefaz",
        "storage",
        "ai_categorizer",
        "treino",
        "api_ui",
        "main",
        "teste-alterado",
        "dois-modulos",
        "so-documentacao",
        "barra-do-windows",
        "indicadores",
        "perfil-da-casa",
    ],
)
def test_mapa_modulo_para_testes(arquivos, esperado):
    assert gates.testes_para_arquivos(arquivos) == esperado


@pytest.mark.parametrize(
    "arquivo",
    [
        "tests/conftest.py",
        "requirements.txt",
        "requirements-dev.txt",
        "pytest.ini",
        "modules/qr_sefaz/schemas.py",
        "modules/novo_modulo/codigo.py",
    ],
)
def test_arquivos_globais_rodam_todos_os_testes(arquivo):
    assert gates.testes_para_arquivos([arquivo]) == gates.TODOS


# --- Verificações de arquivo ----------------------------------------------


def _criar(raiz, relativo, conteudo="x\n"):
    caminho = raiz / relativo
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_text(conteudo, encoding="utf-8")
    return relativo


@pytest.mark.parametrize(
    "relativo, trecho",
    [
        (".env", ".env"),
        ("config/.env.local", ".env"),
        ("dados.db", "banco de dados"),
        ("data/app.sqlite3", "banco de dados"),
        ("data/notas.json", "pasta local"),
        (".venv/lib/x.py", "pasta local"),
    ],
)
def test_arquivos_proibidos_sao_bloqueados(tmp_path, relativo, trecho):
    _criar(tmp_path, relativo)
    problemas = gates.problemas_do_arquivo(relativo, tmp_path)
    assert any(trecho in p for p in problemas), problemas


def test_env_example_e_permitido(tmp_path):
    assert gates.problemas_do_arquivo(_criar(tmp_path, ".env.example"), tmp_path) == []


def test_limite_de_linhas_python_e_interface(tmp_path):
    ok_py = _criar(tmp_path, "modules/a/ok.py", "x = 1\n" * 800)
    grande_py = _criar(tmp_path, "modules/a/grande.py", "x = 1\n" * 801)
    ok_js = _criar(tmp_path, "modules/api_ui/static/ok.js", "//\n" * 300)
    grande_js = _criar(tmp_path, "modules/api_ui/static/grande.js", "//\n" * 301)
    texto_longo = _criar(tmp_path, "docs/longo.md", "linha\n" * 2000)

    assert gates.problemas_do_arquivo(ok_py, tmp_path) == []
    assert "801 linhas" in gates.problemas_do_arquivo(grande_py, tmp_path)[0]
    assert gates.problemas_do_arquivo(ok_js, tmp_path) == []
    assert "301 linhas" in gates.problemas_do_arquivo(grande_js, tmp_path)[0]
    assert gates.problemas_do_arquivo(texto_longo, tmp_path) == []


def test_arquivo_acima_de_1_mb_e_bloqueado(tmp_path):
    relativo = "imagens/foto.png"
    (tmp_path / "imagens").mkdir()
    (tmp_path / relativo).write_bytes(b"0" * (1024 * 1024 + 1))
    assert "acima do limite de 1 MB" in gates.problemas_do_arquivo(relativo, tmp_path)[0]


def test_cpf_em_fixture_e_bloqueado(tmp_path):
    _criar(tmp_path, "tests/fixtures/limpa.html", "<p>CONSUMIDOR NÃO IDENTIFICADO</p>")
    assert gates.problemas_de_cpf(tmp_path) == []
    _criar(tmp_path, "tests/fixtures/suja.html", "<p>CPF: 123.456.789-09</p>")
    problemas = gates.problemas_de_cpf(tmp_path)
    assert len(problemas) == 1 and "suja.html" in problemas[0]


@pytest.mark.skipif(not (gates.RAIZ / ".git").exists(), reason="fora de um repositório git")
def test_repositorio_atual_passa_nas_verificacoes():
    arquivos = gates._git("ls-files")
    assert gates.verificar_arquivos(arquivos) == []


# --- Lembrete da captura do README (Gate 1, não bloqueia) -------------------


@pytest.mark.parametrize(
    "arquivos, avisa",
    [
        (["modules/api_ui/static/resumo.css"], True),
        (["modules\\api_ui\\static\\app.js", "README.md"], True),
        (["modules/api_ui/static/resumo.css", "docs/imagens/painel_resumo.png"], False),
        (["modules/api_ui/routes.py"], False),
        (["docs/imagens/painel_resumo.png"], False),
        ([], False),
    ],
    ids=["interface", "barra-do-windows", "imagem-junto", "fora-do-static", "so-imagem", "nada"],
)
def test_lembrete_da_captura_do_readme(arquivos, avisa):
    lembrete = gates.lembrete_captura(arquivos)
    if avisa:
        assert lembrete and "scripts/dev/capturar_readme.py" in lembrete
    else:
        assert lembrete is None


# --- Verificação do INDEX.md (Gate 2) ---------------------------------------

INDEX_EXEMPLO = """# INDEX

| Caminho | Responsabilidade |
|---|---|
| `main.py` | Entrada |
| `tests/fixtures/a.html`, `b.html` | Notas |

## Módulos (`modules/`)

| Módulo | Arquivos | Responsabilidade |
|---|---|---|
| `modules/ui/` | `routes.py`, `static/app.js`, `static/vendor/` | Rotas e painel |
"""


def test_index_aceita_caminho_nome_na_linha_da_pasta_e_pasta_listada():
    arquivos = [
        "main.py",
        "tests/fixtures/a.html",
        "tests/fixtures/b.html",
        "modules/ui/routes.py",
        "modules/ui/static/app.js",
        "modules/ui/static/vendor/chart.js",
        "modules/ui/static/vendor/fontes/x.woff2",
        "pasta/.gitkeep",
    ]
    assert gates.arquivos_fora_do_index(arquivos, INDEX_EXEMPLO) == []


def test_index_aponta_arquivos_que_faltam():
    arquivos = [
        "novo.py",
        "modules/ui/novo.py",  # a pasta do módulo não cobre arquivos novos dentro dela
        "modules/novo.py",  # `modules/` no título não cobre nada
        "tests/fixtures/c.html",
        "routes.py",  # o nome solto vale só relativo à pasta da linha
    ]
    assert gates.arquivos_fora_do_index(arquivos, INDEX_EXEMPLO) == arquivos


def test_problemas_do_index_le_o_arquivo_da_raiz(tmp_path):
    assert gates.problemas_do_index(["main.py"], tmp_path) == ["INDEX.md não encontrado."]
    _criar(tmp_path, "INDEX.md", INDEX_EXEMPLO)
    assert gates.problemas_do_index(["main.py"], tmp_path) == []
    problemas = gates.problemas_do_index(["main.py", "sobrando.py"], tmp_path)
    assert len(problemas) == 1 and "sobrando.py" in problemas[0]


@pytest.mark.skipif(not (gates.RAIZ / ".git").exists(), reason="fora de um repositório git")
def test_repositorio_atual_esta_todo_no_index():
    assert gates.problemas_do_index(gates._git("ls-files")) == []


# --- Hook de pre-commit em um repositório temporário ------------------------


@pytest.fixture
def repo_com_hook(tmp_path):
    """Repositório git temporário com o hook e o gates.py do projeto."""
    for relativo in ("scripts/gates.py", ".githooks/pre-commit", "ruff.toml", "pytest.ini"):
        destino = tmp_path / relativo
        destino.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(gates.RAIZ / relativo, destino)
    # Dentro de um hook (o Gate 1 roda estes testes), o git exporta GIT_DIR e
    # GIT_INDEX_FILE do repositório real; num worktree eles são absolutos e fariam o
    # git deste teste mexer no repositório real. Por isso ficam de fora.
    ambiente = {
        **{k: v for k, v in os.environ.items() if not k.startswith("GIT_")},
        "PYTHON_GATES": sys.executable,
        "PYTHONIOENCODING": "utf-8",
        "GIT_AUTHOR_NAME": "Teste",
        "GIT_AUTHOR_EMAIL": "teste@exemplo.com",
        "GIT_COMMITTER_NAME": "Teste",
        "GIT_COMMITTER_EMAIL": "teste@exemplo.com",
    }

    def git(*argumentos):
        return subprocess.run(
            ["git", *argumentos],
            cwd=tmp_path,
            env=ambiente,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )

    git("init", "-q")
    git("config", "core.hooksPath", ".githooks")
    git("config", "commit.gpgsign", "false")
    git("add", "-A")
    assert git("commit", "-q", "--no-verify", "-m", "base").returncode == 0
    return tmp_path, git


def test_hook_permite_commit_limpo(repo_com_hook):
    raiz, git = repo_com_hook
    _criar(raiz, "LEIAME.md", "Só documentação.\n")
    git("add", "LEIAME.md")
    resultado = git("commit", "-m", "docs")
    assert resultado.returncode == 0, resultado.stdout + resultado.stderr


def test_hook_bloqueia_env(repo_com_hook):
    raiz, git = repo_com_hook
    _criar(raiz, ".env", "GEMINI_API_KEY=segredo\n")
    git("add", "-f", ".env")
    resultado = git("commit", "-m", "env")
    assert resultado.returncode != 0
    assert ".env não pode ser commitado" in resultado.stdout + resultado.stderr


def test_hook_bloqueia_arquivo_acima_do_limite_de_linhas(repo_com_hook):
    raiz, git = repo_com_hook
    _criar(raiz, "modules/grande.py", "x = 1\n" * 801)
    git("add", "-A")
    resultado = git("commit", "-m", "grande")
    assert resultado.returncode != 0
    assert "801 linhas" in resultado.stdout + resultado.stderr


def test_hook_bloqueia_teste_falhando(repo_com_hook):
    raiz, git = repo_com_hook
    _criar(raiz, "tests/test_quebrado.py", "def test_quebrado():\n    assert 1 == 2\n")
    git("add", "-A")
    resultado = git("commit", "-m", "teste quebrado")
    assert resultado.returncode != 0
    assert "1 failed" in resultado.stdout + resultado.stderr
