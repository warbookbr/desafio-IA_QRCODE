"""Base visual da interface: cores e tamanhos só pelas variáveis de static/tokens.css.

Nada aqui abre navegador nem usa internet: os testes leem os arquivos de static/.
"""

import re
from pathlib import Path

import pytest

PASTA_STATIC = Path(__file__).parents[1] / "modules" / "api_ui" / "static"
TOKENS = PASTA_STATIC / "tokens.css"

# Arquivos de interface escritos no projeto (vendor/ fica de fora: são bibliotecas).
ARQUIVOS = sorted(
    [*PASTA_STATIC.glob("*.css"), *PASTA_STATIC.glob("*.js"), *PASTA_STATIC.glob("*.html")]
)
FORA_DOS_TOKENS = [a for a in ARQUIVOS if a != TOKENS]

COR_HEX = re.compile(r"(?<![\w-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])")
COR_FUNCAO = re.compile(r"\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\s*\(", re.IGNORECASE)
COMENTARIO_CSS = re.compile(r"/\*.*?\*/", re.DOTALL)
DECLARACAO = re.compile(r"([\w-]+)\s*:\s*([^;{}]+)")
PROPRIEDADES_COM_ESCALA = re.compile(
    r"^(?:font-size|margin(?:-\w+)?|padding(?:-\w+)?|gap|row-gap|column-gap|"
    r"border-radius|border(?:-(?:top|right|bottom|left))?(?:-width)?)$"
)
MEDIDA_FIXA = re.compile(r"(?<![\w-])\d*\.?\d+(?:px|rem|em|pt)\b")
USO_DE_VARIAVEL = re.compile(r"var\((--[\w-]+)\)|variavel\(\s*\"(--[\w-]+)\"")


def _declaracoes(caminho: Path) -> list[tuple[str, str]]:
    """Pares (propriedade, valor) das regras do CSS, sem comentários e sem @media."""
    texto = COMENTARIO_CSS.sub("", caminho.read_text(encoding="utf-8"))
    texto = re.sub(r"@media[^{]*\{", "{", texto)
    blocos = re.findall(r"\{([^{}]*)\}", texto)
    return [(p.lower(), v.strip()) for bloco in blocos for p, v in DECLARACAO.findall(bloco)]


def test_ha_arquivos_de_interface_e_o_de_variaveis():
    nomes = {a.name for a in ARQUIVOS}
    assert {"tokens.css", "base.css", "componentes.css", "index.html", "graficos.js"} <= nomes


@pytest.mark.parametrize("arquivo", FORA_DOS_TOKENS, ids=lambda a: a.name)
def test_nenhuma_cor_fora_de_tokens(arquivo):
    texto = arquivo.read_text(encoding="utf-8")
    if arquivo.suffix == ".css":
        valores = " ".join(v for _, v in _declaracoes(arquivo))
        texto_cores = valores
    else:
        texto_cores = texto
    achadas = COR_HEX.findall(texto_cores) + COR_FUNCAO.findall(texto_cores)
    assert not achadas, f"{arquivo.name} tem cor fora de tokens.css: {achadas}"


@pytest.mark.parametrize(
    "arquivo", [a for a in FORA_DOS_TOKENS if a.suffix == ".css"], ids=lambda a: a.name
)
def test_fontes_espacos_e_raios_vem_das_variaveis(arquivo):
    fixos = [
        f"{propriedade}: {valor}"
        for propriedade, valor in _declaracoes(arquivo)
        if PROPRIEDADES_COM_ESCALA.match(propriedade) and MEDIDA_FIXA.search(valor)
    ]
    assert not fixos, f"{arquivo.name} usa medida fora de tokens.css: {fixos}"


def test_variaveis_usadas_existem_em_tokens():
    definidas = set(re.findall(r"(--[\w-]+)\s*:", TOKENS.read_text(encoding="utf-8")))
    usadas = {
        nome
        for arquivo in FORA_DOS_TOKENS
        for par in USO_DE_VARIAVEL.findall(arquivo.read_text(encoding="utf-8"))
        for nome in par
        if nome
    }
    assert usadas, "nenhuma variável usada"
    assert not usadas - definidas, f"variáveis sem definição em tokens.css: {usadas - definidas}"


def test_grafico_le_as_cores_das_variaveis_css():
    codigo = (PASTA_STATIC / "graficos.js").read_text(encoding="utf-8")
    assert "getComputedStyle" in codigo
    assert 'variavel("--cor-destaque")' in codigo or '"--cor-destaque"' in codigo
    assert '"--cor-barra-anterior"' in codigo


def test_fontes_sao_locais_e_tem_licenca():
    html = (PASTA_STATIC / "index.html").read_text(encoding="utf-8")
    assert "/static/fontes.css" in html
    fontes = (PASTA_STATIC / "fontes.css").read_text(encoding="utf-8")
    arquivos = re.findall(r'url\("/static/(vendor/fontes/[\w.-]+\.woff2)"\)', fontes)
    assert len(arquivos) >= 2
    for relativo in arquivos:
        assert (PASTA_STATIC / relativo).is_file(), relativo
    assert not re.search(r"url\(\s*[\"']?(?:https?:)?//", fontes)
    familias = set(re.findall(r"font-family:\s*\"?([\w ]+?)\"?;", fontes))
    assert familias == {"Source Serif 4", "Source Sans 3"}
    texto = (PASTA_STATIC / "vendor" / "fontes" / "OFL-Source.txt").read_text(encoding="utf-8")
    assert "Open Font License" in texto and "Source" in texto


def _cores_de_tokens() -> dict[str, str]:
    texto = COMENTARIO_CSS.sub("", TOKENS.read_text(encoding="utf-8"))
    return dict(re.findall(r"(--cor-[\w-]+)\s*:\s*(#[0-9A-Fa-f]{6})\s*;", texto))


def _luminancia(hexa: str) -> float:
    canais = [int(hexa[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    lineares = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in canais]
    return 0.2126 * lineares[0] + 0.7152 * lineares[1] + 0.0722 * lineares[2]


def _contraste(a: str, b: str) -> float:
    claro, escuro = sorted((_luminancia(a), _luminancia(b)), reverse=True)
    return (claro + 0.05) / (escuro + 0.05)


def test_um_tema_so_sem_alternador_nem_fonte_do_tema_antigo():
    html = (PASTA_STATIC / "index.html").read_text(encoding="utf-8")
    tokens = TOKENS.read_text(encoding="utf-8")
    assert "data-tema" not in tokens and "data-tema" not in html
    assert "btn-tema" not in html and "tema_inicial.js" not in html
    assert not (PASTA_STATIC / "tema.js").exists()
    assert not (PASTA_STATIC / "tema_inicial.js").exists()
    assert not list((PASTA_STATIC / "vendor" / "fontes").glob("*rchivo*"))


def test_cores_nova_tem_luminosidades_bem_separadas():
    cores = _cores_de_tokens()
    natura = cores["--cor-nova-in-natura"]
    processado = cores["--cor-nova-processado"]
    ultra = cores["--cor-nova-ultraprocessado"]
    # Os três grupos principais se distinguem pela luminosidade, não só pelo tom.
    assert _contraste(natura, processado) >= 1.8
    assert _contraste(natura, ultra) >= 2.0
    assert _contraste(processado, ultra) >= 4.5
    # O processado não some na barra sobre o fundo do papel.
    assert _contraste(processado, cores["--cor-superficie"]) >= 1.8


def test_selo_de_atencao_nao_usa_o_ambar_da_faixa_de_exemplo():
    cores = _cores_de_tokens()
    atencao = {cores["--cor-status-atencao"], cores["--cor-status-atencao-fundo"]}
    faixa = {cores["--cor-aviso-fundo"], cores["--cor-aviso-borda"], cores["--cor-aviso-contorno"]}
    assert not atencao & faixa
