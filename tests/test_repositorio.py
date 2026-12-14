"""Arquivos do repositório: licença, Dependabot e .editorconfig."""

from pathlib import Path

from scripts import gates

RAIZ = Path(__file__).resolve().parent.parent


def test_licenca_mit_e_readme():
    licenca = (RAIZ / "LICENSE").read_text(encoding="utf-8")
    assert licenca.startswith("MIT License")
    assert "Copyright (c) 2026 warbookbr" in licenca
    readme = (RAIZ / "README.md").read_text(encoding="utf-8")
    assert "MIT" in readme and "ODbL" in readme
    assert "(LICENSE)" in readme


def test_dependabot_pip_e_actions_semanal():
    # Lido como texto, sem depender de uma biblioteca de YAML.
    texto = (RAIZ / ".github" / "dependabot.yml").read_text(encoding="utf-8")
    linhas = [linha.strip() for linha in texto.splitlines()]
    assert "version: 2" in linhas
    blocos = texto.split("- package-ecosystem:")[1:]
    ecossistemas = sorted(bloco.split()[0].strip("\"'") for bloco in blocos)
    assert ecossistemas == ["github-actions", "pip"]
    for bloco in blocos:
        campos = [linha.strip() for linha in bloco.splitlines()]
        assert 'directory: "/"' in campos
        assert 'interval: "weekly"' in campos
        assert "open-pull-requests-limit: 5" in campos
    # O pip do Dependabot lê os requirements*.txt da pasta indicada.
    assert sorted(p.name for p in RAIZ.glob("requirements*.txt")) == [
        "requirements-dev.txt",
        "requirements.txt",
    ]


def _secoes_editorconfig() -> dict[str, dict[str, str]]:
    secoes: dict[str, dict[str, str]] = {"": {}}
    atual = ""
    for linha in (RAIZ / ".editorconfig").read_text(encoding="utf-8").splitlines():
        linha = linha.strip()
        if not linha or linha.startswith(("#", ";")):
            continue
        if linha.startswith("["):
            atual = linha.strip("[]")
            secoes[atual] = {}
        else:
            chave, valor = (parte.strip() for parte in linha.split("=", 1))
            secoes[atual][chave] = valor
    return secoes


def test_editorconfig_combina_com_gitattributes():
    secoes = _secoes_editorconfig()
    assert secoes[""]["root"] == "true"
    geral = secoes["*"]
    assert geral["charset"] == "utf-8"
    assert geral["end_of_line"] == "lf"
    assert geral["insert_final_newline"] == "true"
    assert secoes["*.py"] == {"indent_style": "space", "indent_size": "4"}
    assert secoes["*.{js,css,html,yml,yaml,json}"] == {
        "indent_style": "space",
        "indent_size": "2",
    }
    # Só há regra de CRLF se existir arquivo .ps1 ou .bat no repositório.
    # Sem .git (zip de entrega), a lista vem da pasta, fora o que o .gitignore exclui.
    versionados = gates.arquivos_do_projeto(RAIZ)
    tem_windows = any(nome.endswith((".ps1", ".bat")) for nome in versionados)
    assert ("*.{ps1,bat}" in secoes) == tem_windows
    # O .gitattributes nunca pede CRLF para o que o .editorconfig grava em LF.
    gitattributes = (RAIZ / ".gitattributes").read_text(encoding="utf-8")
    assert "eol=crlf" not in gitattributes or tem_windows
    assert ".githooks/* text eol=lf" in gitattributes
    assert secoes["tests/fixtures/**"] == {
        "trim_trailing_whitespace": "false",
        "insert_final_newline": "false",
    }
    # O comentário descreve o que o .gitattributes faz de verdade.
    comentario = (RAIZ / ".editorconfig").read_text(encoding="utf-8").split("root")[0]
    assert "só força LF no Git para o hook" in comentario
