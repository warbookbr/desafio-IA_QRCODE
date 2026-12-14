"""Testes das ferramentas de desenvolvimento (scripts/dev/). Nenhum usa internet."""

import os
import subprocess
import sys
import zipfile
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from scripts import empacotar, gates
from scripts.dev import servidor_demo

RAIZ = Path(__file__).resolve().parent.parent

# O pacote sai do `git archive`: num zip descompactado (sem .git) estes testes não se aplicam.
precisa_de_git = pytest.mark.skipif(
    not gates.tem_repositorio_git(RAIZ),
    reason="sem repositório git (zip descompactado): o pacote é gerado pelo git archive",
)


@pytest.fixture
def app_demo(tmp_path, monkeypatch):
    # O monkeypatch guarda os valores atuais e os devolve no fim do teste.
    monkeypatch.setenv("DATABASE_PATH", "nao-deve-ser-usado.db")
    monkeypatch.setenv("IA_BASE_URL", "https://ia.exemplo.test/v1")
    monkeypatch.setenv("IA_MODELO", "modelo-de-teste")
    monkeypatch.setenv("IA_API_KEY", "nao-deve-ser-usada")
    monkeypatch.delenv("MODO_DEMONSTRACAO", raising=False)
    monkeypatch.delenv("DATABASE_EXEMPLO_PATH", raising=False)
    monkeypatch.setattr(httpx, "AsyncClient", httpx.AsyncClient)
    return servidor_demo.criar_app_demo(tmp_path)


def test_servidor_demo_usa_banco_temporario_e_carrega_exemplos(app_demo, tmp_path):
    assert os.environ["DATABASE_PATH"] == str(tmp_path / "demo.db")
    assert os.environ["IA_API_KEY"] == ""
    assert os.environ["IA_BASE_URL"] == os.environ["IA_MODELO"] == ""
    assert os.environ["MODO_DEMONSTRACAO"] == "1"
    assert (tmp_path / "demo.db").is_file()

    cliente = TestClient(app_demo)
    analytics = cliente.get("/api/analytics").json()
    assert analytics["total_notas"] == 2
    assert analytics["gasto_total"] == pytest.approx(61.90 + 51.10)


def test_servidor_demo_simula_a_sefaz_sem_internet(app_demo):
    links = servidor_demo.links_para_testar(servidor_demo.PASTA_FIXTURES_PADRAO)
    assert len(links) == 1

    cliente = TestClient(app_demo)
    resposta = cliente.post("/api/scan", data={"url": links[0]})
    assert resposta.status_code == 200, resposta.text
    assert resposta.json()["nota"]["valor_total"] == 385.80

    chave_desconhecida = links[0].replace("0000000021000000027", "0000000021000000099")
    resposta = cliente.post("/api/scan", data={"url": chave_desconhecida})
    assert resposta.status_code == 422
    assert "902" in resposta.json()["detail"]


@pytest.mark.lento
def test_auditoria_sem_internet_passa_sem_erros_e_gera_screenshots(tmp_path):
    pytest.importorskip("playwright")
    resultado = subprocess.run(
        [
            sys.executable,
            str(RAIZ / "scripts" / "dev" / "auditar_interface.py"),
            "--sem-internet",
            "--pasta",
            str(tmp_path),
        ],
        cwd=RAIZ,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        env={**os.environ, "PYTHONIOENCODING": "utf-8"},
        timeout=180,
    )
    saida = resultado.stdout + resultado.stderr
    for tela in ("desktop", "largura_1024", "largura_820", "celular"):
        for tela_nome in (f"{tela}_painel", f"{tela}_notas", f"{tela}_exemplo_notas_nota_lida"):
            assert (tmp_path / f"{tela_nome}.png").is_file(), saida
    for nome in ("desktop_painel", "celular_painel"):
        assert (tmp_path / f"{nome}.png").is_file(), saida
    assert (tmp_path / "relatorio.json").is_file(), saida
    # As bibliotecas estão em static/vendor: sem internet, o painel não deve ter nenhum erro.
    assert "cdn.jsdelivr.net" not in saida and "unpkg.com" not in saida
    assert "Nenhum problema encontrado" in saida, saida
    assert resultado.returncode == 0, saida


def test_servidor_demo_sem_notas_e_exemplos_na_pasta_de_demonstracao(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_PATH", "nao-deve-ser-usado.db")
    monkeypatch.setenv("IA_BASE_URL", "https://ia.exemplo.test/v1")
    monkeypatch.setenv("IA_MODELO", "modelo-de-teste")
    monkeypatch.setenv("IA_API_KEY", "nao-deve-ser-usada")
    monkeypatch.delenv("MODO_DEMONSTRACAO", raising=False)
    monkeypatch.delenv("DATABASE_EXEMPLO_PATH", raising=False)
    monkeypatch.setattr(httpx, "AsyncClient", httpx.AsyncClient)
    app = servidor_demo.criar_app_demo(tmp_path, com_notas=False)
    assert os.environ["DATABASE_EXEMPLO_PATH"] == str(tmp_path / "exemplo.db")

    cliente = TestClient(app)
    assert cliente.get("/api/analytics").json()["total_notas"] == 0
    assert cliente.post("/api/exemplos").status_code == 200
    assert (tmp_path / "exemplo.db").is_file()
    exemplos = cliente.get("/api/analytics", headers={"X-Dados-Exemplo": "1"}).json()
    assert exemplos["total_notas"] > 0
    assert cliente.get("/api/analytics").json()["total_notas"] == 0


@pytest.mark.lento
def test_captura_do_readme_grava_o_resumo_sem_a_faixa(tmp_path):
    pytest.importorskip("playwright")
    saida = tmp_path / "painel.png"
    resultado = subprocess.run(
        [sys.executable, str(RAIZ / "scripts" / "dev" / "capturar_readme.py"), "--saida", saida],
        cwd=RAIZ,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        env={**os.environ, "PYTHONIOENCODING": "utf-8"},
        timeout=180,
    )
    saida_texto = resultado.stdout + resultado.stderr
    assert resultado.returncode == 0, saida_texto
    cabecalho = saida.read_bytes()[:24]
    assert cabecalho[:8] == b"\x89PNG\r\n\x1a\n"
    largura = int.from_bytes(cabecalho[16:20], "big")
    altura = int.from_bytes(cabecalho[20:24], "big")
    # Largura de desktop e recorte até "Para onde vai o dinheiro", não a página inteira.
    assert largura == 1366
    assert 600 < altura < 2000, altura


def test_captura_do_readme_esconde_a_faixa_e_mede_a_secao_de_categorias():
    from scripts.dev import capturar_readme

    assert "#faixa-exemplo" in capturar_readme.CSS_SEM_FAIXA
    assert "display: none !important" in capturar_readme.CSS_SEM_FAIXA
    assert "#secao-categorias" in capturar_readme.MEDIR_FIM
    assert capturar_readme.SAIDA_PADRAO == RAIZ / "docs" / "imagens" / "painel_resumo.png"
    # Os seletores usados existem no painel.
    html = (RAIZ / "modules" / "api_ui" / "static" / "index.html").read_text(encoding="utf-8")
    for seletor in ("btn-exemplos", "resumo-painel", "faixa-exemplo", "secao-categorias"):
        assert f'id="{seletor}"' in html, seletor


# --- Pacote de entrega (scripts/empacotar.py) ---

PACOTE_LIMPO = [
    "projeto/",
    "projeto/README.md",
    "projeto/main.py",
    "projeto/requirements.txt",
    "projeto/.env.example",
    "projeto/modules/",
    "projeto/modules/api_ui/routes.py",
]


def test_pacote_limpo_passa_na_conferencia():
    assert empacotar.conferir_conteudo(PACOTE_LIMPO, "projeto") == []


@pytest.mark.parametrize(
    "intruso",
    [
        "projeto/.env",
        "projeto/.env.local",
        "projeto/data/app.db",
        "projeto/exemplo.sqlite3",
        "projeto/.venv/lib/site.py",
        "projeto/modules/__pycache__/routes.cpython-313.pyc",
        "projeto/.pytest_cache/v/cache/lastfailed",
        "projeto/.ruff_cache/CACHEDIR.TAG",
        "projeto/.mypy_cache/CACHEDIR.TAG",
        "projeto/dados_treino/off_recorte.csv",
        "projeto/auditoria_interface/desktop.png",
        "projeto/dist/projeto.zip",
        "projeto/.coverage",
        "projeto/htmlcov/index.html",
        "outra_pasta/README.md",
    ],
)
def test_conferencia_do_pacote_recusa_o_que_nao_pode_ir(intruso):
    problemas = empacotar.conferir_conteudo([*PACOTE_LIMPO, intruso], "projeto")
    assert problemas, intruso
    assert all(p.startswith(intruso.removeprefix("projeto/")) for p in problemas), problemas


def test_conferencia_do_pacote_recusa_arquivo_grande_e_falta_de_essencial():
    grande = "projeto/docs/video.mp4"
    tamanhos = {grande: empacotar.LIMITE_BYTES + 1}
    problemas = empacotar.conferir_conteudo([*PACOTE_LIMPO, grande], "projeto", tamanhos)
    assert len(problemas) == 1 and "1 MB" in problemas[0]

    sem_readme = [n for n in PACOTE_LIMPO if not n.endswith("README.md")]
    assert empacotar.conferir_conteudo(sem_readme, "projeto") == ["README.md: falta no pacote."]


@precisa_de_git
def test_pacote_real_tem_so_os_arquivos_versionados(tmp_path):
    """O git archive do HEAD sai limpo, dentro da pasta com o nome do projeto."""
    caminho = empacotar.gerar_pacote(tmp_path, "projeto")
    problemas, arquivos = empacotar.conferir_zip(caminho, "projeto")
    assert problemas == []
    versionados = subprocess.run(
        ["git", "ls-tree", "-r", "--name-only", "HEAD"],
        cwd=RAIZ,
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    ).stdout.splitlines()
    # O pacote leva também a lista dos versionados, que os gates usam sem git.
    assert arquivos == len(versionados) + 1
    with zipfile.ZipFile(caminho) as pacote:
        assert "projeto/README.md" in pacote.namelist()
        lista = pacote.read(f"projeto/{gates.ARQUIVO_LISTA}").decode("utf-8").splitlines()
    assert lista == sorted([*versionados, gates.ARQUIVO_LISTA])


# --- Instalação limpa (scripts/dev/instalacao_limpa.py) ---


def test_instalacao_limpa_acha_o_python_do_venv_e_isola_o_servidor(tmp_path, monkeypatch):
    from scripts.dev import instalacao_limpa

    monkeypatch.setenv("IA_API_KEY", "nao-deve-ir-para-o-servidor")
    monkeypatch.setenv("DATABASE_PATH", "data/app.db")
    python = instalacao_limpa.python_do_venv(tmp_path)
    esperado = ("Scripts", "python.exe") if os.name == "nt" else ("bin", "python")
    assert python.parts[-2:] == esperado

    ambiente = instalacao_limpa.ambiente_do_servidor(tmp_path, 8123)
    assert ambiente["APP_PORT"] == "8123"
    assert ambiente["IA_API_KEY"] == ""
    assert Path(ambiente["DATABASE_PATH"]).parent == tmp_path / "dados"
    assert ambiente["DATABASE_EXEMPLO_PATH"] != ambiente["DATABASE_PATH"]


@pytest.mark.lento
@precisa_de_git
def test_instalacao_limpa_instala_o_pacote_e_o_app_responde():
    """Roda o script de verdade: zip, venv novo só com o requirements.txt, app e HTTP.

    O pip usa o próprio cache (se houver), mas a instalação sempre acontece.
    """
    resultado = subprocess.run(
        [sys.executable, str(RAIZ / "scripts" / "dev" / "instalacao_limpa.py")],
        cwd=RAIZ,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        env={**os.environ, "PYTHONIOENCODING": "utf-8"},
        timeout=1200,
    )
    saida = resultado.stdout + resultado.stderr
    assert resultado.returncode == 0, saida
    for trecho in (
        "Instalando só o requirements.txt",
        "OK: o painel respondeu 200.",
        "OK: o banco real continua vazio.",
        "itens.",
        "Instalação limpa: tudo certo.",
    ):
        assert trecho in saida, saida
