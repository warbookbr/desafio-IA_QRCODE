"""Testes dos gates de qualidade (scripts/gates.py)."""

import os
import re
import shutil
import subprocess
import sys
import tomllib

import pytest

from scripts import gates


@pytest.mark.parametrize(
    "arquivos, esperado",
    [
        (
            ["modules/qr_sefaz/decoder.py"],
            ["tests/test_api_robustez.py", "tests/test_qr_robustez.py", "tests/test_qr_sefaz.py"],
        ),
        (
            ["modules/storage/repository.py"],
            ["tests/test_agente_cli.py", "tests/test_dados_exemplo.py", "tests/test_storage.py"],
        ),
        (
            ["modules/ai_categorizer/classifier.py"],
            [
                "tests/test_agente_cli.py",
                "tests/test_ai_categorizer.py",
                "tests/test_logs.py",
                "tests/test_modelo_proprio.py",
            ],
        ),
        (
            ["scripts/treino/itens_granel.csv"],
            [
                "tests/test_adicionar_nota_avaliacao.py",
                "tests/test_modelo_proprio.py",
                "tests/test_treino.py",
            ],
        ),
        (
            ["modules/api_ui/static/app.js"],
            [
                "tests/test_api_dashboard.py",
                "tests/test_api_robustez.py",
                "tests/test_dados_exemplo.py",
                "tests/test_ferramentas_dev.py",
                "tests/test_interface_estilo.py",
            ],
        ),
        (
            ["main.py"],
            [
                "tests/test_api_dashboard.py",
                "tests/test_api_robustez.py",
                "tests/test_configuracao.py",
                "tests/test_logs.py",
            ],
        ),
        (["tests/test_storage.py"], ["tests/test_storage.py"]),
        (
            ["modules/storage/database.py", "modules/qr_sefaz/scraper.py"],
            [
                "tests/test_api_robustez.py",
                "tests/test_dados_exemplo.py",
                "tests/test_migracoes.py",
                "tests/test_qr_robustez.py",
                "tests/test_qr_sefaz.py",
                "tests/test_storage.py",
            ],
        ),
        (["README.md", "docs/projeto/roadmap.md"], []),
        (
            ["modules\\storage\\database.py"],
            ["tests/test_dados_exemplo.py", "tests/test_migracoes.py", "tests/test_storage.py"],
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
        "pyproject.toml",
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


def test_repositorio_atual_passa_nas_verificacoes():
    arquivos = gates.arquivos_do_projeto()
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


# --- Links da documentação ---------------------------------------------------


def test_links_relativos_quebrados_sao_apontados(tmp_path):
    _criar(tmp_path, "docs/projeto/roadmap.md")
    _criar(tmp_path, "docs/imagens/a.png")
    _criar(
        tmp_path,
        "docs/planos/concluidos/plano.md",
        "[ok](../../projeto/roadmap.md#fases) [quebrado](../roadmap.md)\n"
        "![img](../../imagens/a.png) [pasta](../../imagens/) [site](https://exemplo.com)\n"
        "[mail](mailto:a@b.c) [ancora](#topo) `[exemplo](em/codigo.md)`\n"
        "```\n[em codigo](nao/existe.md)\n```\n",
    )
    problemas = gates.links_quebrados(["docs/planos/concluidos/plano.md", "outro.py"], tmp_path)
    assert problemas == [
        "docs/planos/concluidos/plano.md:1: link para ../roadmap.md, que não existe."
    ]


# --- Contrato e testes -------------------------------------------------------


def test_contrato_cita_so_testes_que_existem(tmp_path):
    _criar(
        tmp_path,
        "tests/test_a.py",
        "def test_um():\n    pass\n\n\nasync def test_dois_x():\n    pass\n",
    )
    _criar(
        tmp_path,
        "docs/projeto/contrato.md",
        "| `tests/test_a.py` | `test_um`, `test_dois_*` |\n",
    )
    assert gates.problemas_do_contrato(tmp_path) == []
    _criar(
        tmp_path,
        "docs/projeto/contrato.md",
        "| `tests/test_b.py` | `test_tres`, `test_quatro_*`, `test_um` |\n",
    )
    problemas = gates.problemas_do_contrato(tmp_path)
    assert len(problemas) == 3
    assert any("tests/test_b.py" in p for p in problemas)
    assert any("test_tres" in p for p in problemas)
    assert any("test_quatro_*" in p for p in problemas)


# --- Variáveis de ambiente ---------------------------------------------------


def test_variaveis_lidas_pelo_app_estao_no_env_exemplo(tmp_path):
    _criar(tmp_path, ".env.example", "APP_PORT=8000\n# DATABASE_PATH=data/app.db\n")
    _criar(
        tmp_path,
        "modules/a/config.py",
        'import os\nVARIAVEL = "MODO_X"\n'
        'a = os.getenv("APP_PORT")\nb = os.environ.get("DATABASE_PATH")\n'
        "c = os.getenv(VARIAVEL)\nd = os.environ['CHAVE_NOVA']\n",
    )
    _criar(tmp_path, "scripts/treino/x.py", 'import os\nos.getenv("SO_DO_TREINO")\n')
    problemas = gates.variaveis_fora_do_env_exemplo(tmp_path)
    assert len(problemas) == 2
    assert any("MODO_X" in p for p in problemas)
    assert any("CHAVE_NOVA" in p for p in problemas)


# --- Mapa de testes ----------------------------------------------------------


def test_mapa_cobre_todos_os_testes_e_pastas_de_modulos(tmp_path):
    _criar(tmp_path, "tests/test_a.py")
    _criar(tmp_path, "tests/test_b.py")
    _criar(tmp_path, "tests/conftest.py")
    _criar(tmp_path, "modules/a/x.py")
    _criar(tmp_path, "modules/b/y.py")
    _criar(tmp_path, "modules/sem_python/leia.md")
    mapa = {"modules/a/": ["tests/test_a.py"]}
    problemas = gates.problemas_do_mapa(tmp_path, mapa)
    assert problemas == [
        "modules/b/: pasta sem prefixo no MAPA_TESTES (scripts/gates.py).",
        "tests/test_b.py: não está em nenhum valor do MAPA_TESTES (scripts/gates.py).",
    ]
    assert gates.problemas_do_mapa(tmp_path, {**mapa, "modules/b/": ["tests/test_b.py"]}) == []


def test_aviso_do_mapa_so_para_arquivos_alterados(tmp_path, monkeypatch):
    _criar(tmp_path, "tests/test_novo.py")
    _criar(tmp_path, "modules/novo/x.py")
    monkeypatch.setattr(gates, "MAPA_TESTES", {})
    assert gates.avisos_do_mapa(["README.md"], tmp_path) == []
    avisos = gates.avisos_do_mapa(["modules/novo/x.py"], tmp_path)
    assert len(avisos) == 1 and avisos[0].startswith("modules/novo/")
    avisos = gates.avisos_do_mapa(["tests\\test_novo.py"], tmp_path)
    assert len(avisos) == 1 and avisos[0].startswith("tests/test_novo.py")


# --- Planos e roadmap --------------------------------------------------------

ROADMAP_EXEMPLO = """# Roadmap

| Fase | Entrega | Status | Plano |
|---|---|---|---|
| 1 | Base | {s1} | [001](../planos/concluidos/001_base.md) |
| 2 | Atual | {s2} | [002](../planos/002_atual.md) |
| 3 | Futura | A fazer | — |
"""


def _planos(raiz, s1="Concluída", s2="Em andamento", ativos=("002_atual.md",)):
    _criar(raiz, "docs/planos/README.md")
    _criar(raiz, "docs/planos/concluidos/001_base.md")
    for nome in ativos:
        _criar(raiz, f"docs/planos/{nome}")
    _criar(raiz, "docs/projeto/roadmap.md", ROADMAP_EXEMPLO.format(s1=s1, s2=s2))


def test_planos_e_roadmap_coerentes(tmp_path):
    _planos(tmp_path, s1="Concluída (não entrou no modelo)")
    assert gates.problemas_dos_planos(tmp_path) == []


def test_dois_planos_ativos_sao_permitidos(tmp_path):
    _planos(tmp_path, ativos=("002_atual.md", "003_outro.md"))
    assert gates.problemas_dos_planos(tmp_path) == []


@pytest.mark.parametrize(
    "opcoes, trecho",
    [
        ({"ativos": ("002_atual.md", "003_outro.md", "004_mais.md")}, "3 planos ativos"),
        ({"s1": "Em andamento"}, "concluidos/001_base.md está em concluidos/"),
        ({"s2": "Concluída"}, "002_atual.md está ativo"),
    ],
    ids=["tres-ativos", "done-sem-concluida", "ativo-concluido"],
)
def test_planos_e_roadmap_incoerentes(tmp_path, opcoes, trecho):
    _planos(tmp_path, **opcoes)
    problemas = gates.problemas_dos_planos(tmp_path)
    assert len(problemas) == 1 and trecho in problemas[0], problemas


PLANO_COM_CRITERIOS = """# Plano 002

## Critérios de aceite

1. **Leitura.** Dado um link válido, quando o leitor busca a nota, então devolve os itens.
- Dadas duas notas iguais, quando a segunda chega, então ela não é salva de novo.

## Como fazer

1. Qualquer coisa sem o formato.
"""


def test_plano_ativo_com_criterios_de_aceite_passa(tmp_path):
    _planos(tmp_path)
    _criar(tmp_path, "docs/planos/002_atual.md", PLANO_COM_CRITERIOS)
    assert gates.problemas_dos_criterios_de_aceite(tmp_path) == []


@pytest.mark.parametrize(
    "conteudo, trecho",
    [
        ("# Plano 002\n\n## Objetivo\n\nAlgo.\n", "falta a seção"),
        ("# Plano 002\n\n## Critérios de aceite\n\nTexto solto.\n", "não tem nenhum item"),
        (
            "## Critérios de aceite\n\n1. Dado X, quando Y, então Z.\n2. O leitor funciona.\n",
            "critério de aceite 2 não está no formato",
        ),
    ],
    ids=["sem-secao", "secao-vazia", "item-fora-do-formato"],
)
def test_plano_ativo_sem_criterios_de_aceite_e_apontado(tmp_path, conteudo, trecho):
    _planos(tmp_path)
    _criar(tmp_path, "docs/planos/002_atual.md", conteudo)
    problemas = gates.problemas_dos_criterios_de_aceite(tmp_path)
    assert len(problemas) == 1 and trecho in problemas[0], problemas
    assert problemas[0].startswith("docs/planos/002_atual.md")


def test_planos_concluidos_e_readme_nao_precisam_de_criterios(tmp_path):
    _planos(tmp_path, ativos=())
    _criar(tmp_path, "docs/planos/concluidos/001_base.md", "# Antigo\n\nSem a seção.\n")
    _criar(tmp_path, "docs/planos/drafts/003_rascunho.md", "# Rascunho\n")
    assert gates.problemas_dos_criterios_de_aceite(tmp_path) == []


def test_gate_completo_aponta_plano_sem_criterios(tmp_path):
    _planos(tmp_path)
    problemas = gates.problemas_da_documentacao([], tmp_path)
    assert any("002_atual.md: falta a seção" in p for p in problemas), problemas


def test_documentacao_do_repositorio_atual_passa():
    assert gates.problemas_da_documentacao(gates.arquivos_do_projeto()) == []


# --- Hook de pre-commit em um repositório temporário ------------------------


@pytest.fixture
def repo_com_hook(tmp_path):
    """Repositório git temporário com o hook e o gates.py do projeto."""
    if shutil.which("git") is None:
        pytest.skip("o programa git não está instalado: os testes do hook precisam dele")
    for relativo in (
        "scripts/gates.py",
        "scripts/listagem.py",
        ".githooks/pre-commit",
        "pyproject.toml",
    ):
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
    _criar(raiz, ".env", "IA_API_KEY=segredo\n")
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


def test_gate_completo_roda_o_pytest_com_relatorio_de_cobertura(monkeypatch):
    """O Gate 2 passa a cobertura de modules/ e scripts/ ao pytest, só informativa."""
    chamadas = []
    monkeypatch.setattr(gates, "arquivos_do_projeto", lambda raiz=gates.RAIZ: [])
    monkeypatch.setattr(gates, "verificar_arquivos", lambda arquivos: [])
    monkeypatch.setattr(gates, "problemas_da_documentacao", lambda arquivos: [])
    monkeypatch.setattr(gates, "rodar_ruff", lambda arquivos: 0)
    monkeypatch.setattr(gates, "rodar_mypy", lambda arquivos=None: 0)
    monkeypatch.setattr(gates, "rodar_pytest", lambda argumentos: chamadas.append(argumentos) or 0)

    assert gates.gate_completo() == 0
    assert len(chamadas) == 1
    argumentos = chamadas[0]
    assert "--cov=modules" in argumentos and "--cov=scripts" in argumentos
    assert any(a.startswith("--cov-report=term") for a in argumentos)
    assert not any(a.startswith("--cov-fail-under") for a in argumentos)
    # Ordem dos menos cobertos primeiro, pelo arquivo de configuração da cobertura.
    configuracao = tomllib.loads((gates.RAIZ / "pyproject.toml").read_text(encoding="utf-8"))
    assert configuracao["tool"]["coverage"]["report"]["sort"] == "Cover"


def test_gate_completo_para_quando_o_mypy_falha(monkeypatch):
    chamadas = []
    monkeypatch.setattr(gates, "arquivos_do_projeto", lambda raiz=gates.RAIZ: [])
    monkeypatch.setattr(gates, "verificar_arquivos", lambda arquivos: [])
    monkeypatch.setattr(gates, "problemas_da_documentacao", lambda arquivos: [])
    monkeypatch.setattr(gates, "rodar_ruff", lambda arquivos: 0)
    monkeypatch.setattr(gates, "rodar_mypy", lambda arquivos=None: 1)
    monkeypatch.setattr(gates, "rodar_pytest", lambda argumentos: chamadas.append(argumentos) or 0)

    assert gates.gate_completo() == 1
    assert chamadas == []


def test_erro_de_tipo_faz_o_mypy_falhar(tmp_path):
    """O mypy de verdade, com a configuração do projeto, num arquivo pequeno (rápido)."""
    certo = tmp_path / "certo.py"
    certo.write_text("def dobro(x: int) -> int:\n    return x * 2\n", encoding="utf-8")
    errado = tmp_path / "errado.py"
    errado.write_text('def dobro(x: int) -> int:\n    return "dois"\n', encoding="utf-8")
    assert gates.rodar_mypy([str(certo)]) == 0
    assert gates.rodar_mypy([str(errado)]) != 0


def test_mypy_esta_configurado_para_o_app_e_os_scripts():
    configuracao = tomllib.loads((gates.RAIZ / "pyproject.toml").read_text(encoding="utf-8"))
    assert configuracao["tool"]["mypy"]["files"] == ["modules", "scripts", "main.py"]
    requisitos = (gates.RAIZ / "requirements-dev.txt").read_text(encoding="utf-8")
    assert re.search(r"^mypy>=[\d.]+,<\d+$", requisitos, re.MULTILINE)


def test_gate_rapido_e_gate_lento_nao_medem_cobertura(monkeypatch):
    chamadas = []
    monkeypatch.setattr(gates, "rodar_pytest", lambda argumentos: chamadas.append(argumentos) or 0)
    monkeypatch.setattr(gates, "arquivos_alterados", lambda: ["tests/test_gates.py"])
    monkeypatch.setattr(gates, "tem_repositorio_git", lambda raiz=gates.RAIZ: True)
    monkeypatch.setattr(gates, "verificar_arquivos", lambda arquivos: [])
    monkeypatch.setattr(gates, "rodar_ruff", lambda arquivos: 0)

    assert gates.gate_rapido() == 0
    assert gates.gate_lento() == 0
    assert chamadas == [["tests/test_gates.py"], ["-m", "lento"]]


# --- Recurso aberto em teste falha o gate (pyproject.toml) -------------------------------

TESTE_CONEXAO = """
import sqlite3


def test_conexao(tmp_path):
    conn = sqlite3.connect(tmp_path / "x.db")
    conn.execute("SELECT 1")
{fim}
"""

TESTE_ARQUIVO = """
def test_arquivo(tmp_path):
    arquivo = open(tmp_path / "x.txt", "w", encoding="utf-8")
    arquivo.write("x")
{fim}
"""


def _rodar_teste_isolado(
    tmp_path, fim: str, modelo: str = TESTE_CONEXAO
) -> subprocess.CompletedProcess:
    pasta = tmp_path / "isolado"
    pasta.mkdir()
    (pasta / "test_recurso.py").write_text(modelo.format(fim=fim), encoding="utf-8")
    return subprocess.run(
        [
            sys.executable,
            "-m",
            "pytest",
            "-q",
            "-p",
            "no:cacheprovider",
            "-c",
            str(gates.RAIZ / "pyproject.toml"),
            "--rootdir",
            str(pasta),
            str(pasta),
        ],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )


@pytest.mark.skipif(
    sys.version_info < (3, 13),
    reason="o sqlite3 só avisa de conexão não fechada a partir do Python 3.13",
)
def test_conexao_aberta_em_teste_falha_o_pytest(tmp_path):
    resultado = _rodar_teste_isolado(tmp_path, "    del conn")
    assert resultado.returncode != 0
    assert "unclosed database" in resultado.stdout + resultado.stderr


def test_conexao_fechada_em_teste_passa(tmp_path):
    resultado = _rodar_teste_isolado(tmp_path, "    conn.close()")
    assert resultado.returncode == 0, resultado.stdout + resultado.stderr


def test_arquivo_aberto_em_teste_falha_o_pytest(tmp_path):
    """Vale em todas as versões do Python, inclusive a 3.11 do CI."""
    resultado = _rodar_teste_isolado(tmp_path, "    del arquivo", TESTE_ARQUIVO)
    assert resultado.returncode != 0
    assert "unclosed file" in resultado.stdout + resultado.stderr


def test_arquivo_fechado_em_teste_passa(tmp_path):
    resultado = _rodar_teste_isolado(tmp_path, "    arquivo.close()", TESTE_ARQUIVO)
    assert resultado.returncode == 0, resultado.stdout + resultado.stderr


# --- Sem repositório git (zip de entrega descompactado) ----------------------------------


def _copia_sem_git(tmp_path):
    destino = tmp_path / "projeto"
    for relativo in gates.arquivos_do_projeto():
        alvo = destino / relativo
        alvo.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(gates.RAIZ / relativo, alvo)
    # Lixo local que o .gitignore exclui e não pode entrar na conferência.
    for lixo in (
        ".venv/bin/python",
        "data/app.db",
        "dist/x.zip",
        "dados_treino/off.csv",
        "auditoria_interface/tela.png",
        "modules/__pycache__/a.pyc",
        "solto.db",
        ".pytest_cache/v",
        ".env",
        "data/notas.json",
        "modules/__pycache__/x.txt",
        "venv/pyvenv.cfg",
        "venv/x",
        "x.log",
        ".coverage",
        "htmlcov/i.html",
    ):
        (destino / lixo).parent.mkdir(parents=True, exist_ok=True)
        (destino / lixo).write_text("x", encoding="utf-8")
    return destino


def test_sem_git_a_varredura_pula_pastas_de_venv_com_qualquer_nome(tmp_path):
    destino = _copia_sem_git(tmp_path)
    for venv in ("env", "meu_venv"):
        (destino / venv).mkdir()
        (destino / venv / "pyvenv.cfg").write_text("x", encoding="utf-8")
        (destino / venv / "lib.py").write_text("x = 1\n", encoding="utf-8")
    listados = gates.arquivos_sem_git(destino)
    assert not any(a.startswith(("env/", "meu_venv/")) for a in listados)


def test_sem_git_a_varredura_trata_negacao_e_barra_inicial(tmp_path):
    (tmp_path / ".gitignore").write_text("*.log\n!manter.log\n/raiz.txt\n", encoding="utf-8")
    for nome in ("a.log", "manter.log", "raiz.txt", "sub/raiz.txt", "sub/b.log"):
        (tmp_path / nome).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / nome).write_text("x", encoding="utf-8")
    assert gates.arquivos_sem_git(tmp_path) == [".gitignore", "manter.log", "sub/raiz.txt"]


def test_sem_git_usa_a_lista_gravada_no_pacote(tmp_path):
    destino = _copia_sem_git(tmp_path)
    esperados = sorted([*gates.arquivos_do_projeto(), gates.ARQUIVO_LISTA])
    (destino / gates.ARQUIVO_LISTA).write_text(
        "\n".join([*esperados, "apagado_depois.txt"]) + "\n", encoding="utf-8"
    )
    # Coisas soltas que o .gitignore não prevê não entram quando há lista.
    (destino / "minha_nota.png").write_bytes(b"x")
    (destino / ".claude").mkdir()
    (destino / ".claude" / "x.json").write_text("{}", encoding="utf-8")
    assert gates.arquivos_do_projeto(destino) == esperados
    assert gates.problemas_da_documentacao(esperados, destino) == []


def test_sem_git_lista_os_arquivos_da_pasta_fora_o_gitignore(tmp_path):
    destino = _copia_sem_git(tmp_path)
    assert not gates.tem_repositorio_git(destino)
    assert gates.arquivos_do_projeto(destino) == sorted(gates.arquivos_do_projeto())
    assert gates.problemas_da_documentacao(gates.arquivos_do_projeto(destino), destino) == []


def test_sem_git_o_gate_rapido_avisa_e_roda_o_completo(monkeypatch, capsys):
    monkeypatch.setattr(gates, "tem_repositorio_git", lambda raiz=gates.RAIZ: False)
    monkeypatch.setattr(gates, "arquivos_do_projeto", lambda raiz=gates.RAIZ: ["README.md"])
    monkeypatch.setattr(gates, "verificar_arquivos", lambda arquivos: [])
    monkeypatch.setattr(gates, "problemas_da_documentacao", lambda arquivos: [])
    monkeypatch.setattr(gates, "rodar_ruff", lambda arquivos: 0)
    monkeypatch.setattr(gates, "rodar_mypy", lambda arquivos=None: 0)
    chamadas = []
    monkeypatch.setattr(gates, "rodar_pytest", lambda argumentos: chamadas.append(argumentos) or 0)

    assert gates.gate_rapido() == 0
    assert "Sem repositório git" in capsys.readouterr().out
    assert chamadas == [gates.ARGUMENTOS_COBERTURA]


def test_sem_git_a_mensagem_diz_de_onde_vem_a_lista(tmp_path):
    assert "da pasta (fora o .gitignore)" in gates.mensagem_sem_git(tmp_path)
    (tmp_path / gates.ARQUIVO_LISTA).write_text("README.md\n", encoding="utf-8")
    assert "da lista do pacote (.arquivos_do_projeto)" in gates.mensagem_sem_git(tmp_path)
