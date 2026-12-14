"""Testes de integração da API FastAPI e dashboard (REQ-04 e REQ-05)."""

import re
from pathlib import Path

import cv2
import httpx
import pytest
from fastapi.testclient import TestClient

from main import app
from modules.storage import init_db
from tests.conftest import URL_NOTA_6_ITENS, ler_fixture

FIXTURE_HTML = Path(__file__).parent / "fixtures" / "nfce_exemplo.html"


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "test_api.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("IA_API_KEY", raising=False)
    monkeypatch.setenv("MODO_DEMONSTRACAO", "1")
    init_db(db_file)
    return TestClient(app)


def test_scan_html_fora_do_modo_demonstracao_responde_404(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
):
    html = FIXTURE_HTML.read_text(encoding="utf-8")
    for valor in (None, "", "0"):
        if valor is None:
            monkeypatch.delenv("MODO_DEMONSTRACAO", raising=False)
        else:
            monkeypatch.setenv("MODO_DEMONSTRACAO", valor)
        assert client.post("/api/scan-html", data={"html": html}).status_code == 404
    assert client.get("/api/analytics").json()["total_notas"] == 0


def test_health_e_dashboard(client: TestClient):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}

    dash = client.get("/")
    assert dash.status_code == 200
    assert "Monitor de NFC-e" in dash.text


def test_scan_html_deduplicacao_e_analytics(client: TestClient):
    html = FIXTURE_HTML.read_text(encoding="utf-8")

    r1 = client.post("/api/scan-html", data={"html": html})
    assert r1.status_code == 200
    body1 = r1.json()
    assert body1["duplicada"] is False
    chave = body1["nota"]["chave_acesso"]

    r2 = client.post("/api/scan-html", data={"html": html})
    assert r2.status_code == 200
    assert r2.json()["duplicada"] is True

    analytics = client.get("/api/analytics").json()
    assert analytics["total_notas"] == 1
    assert analytics["gasto_total"] == 61.90

    detalhe = client.get(f"/api/receipts/{chave}")
    assert detalhe.status_code == 200
    assert len(detalhe.json()["itens"]) == 4


def test_scan_por_link_com_sefaz_simulada(client: TestClient, sefaz_simulada):
    chamadas = sefaz_simulada(
        lambda req: httpx.Response(200, text=ler_fixture("nfce_rs_6_itens.html"))
    )

    r1 = client.post("/api/scan", data={"url": URL_NOTA_6_ITENS})
    assert r1.status_code == 200, r1.text
    nota = r1.json()["nota"]
    assert r1.json()["duplicada"] is False
    assert nota["valor_total"] == 51.10
    assert len(nota["itens"]) == 6

    # Mesma nota de novo: vem do banco, sem consultar a SEFAZ outra vez.
    r2 = client.post("/api/scan", data={"url": URL_NOTA_6_ITENS})
    assert r2.json()["duplicada"] is True
    assert len(chamadas) == 1


def test_scan_por_foto_do_qr_code(client: TestClient, sefaz_simulada):
    sefaz_simulada(lambda req: httpx.Response(200, text=ler_fixture("nfce_rs_15_itens.html")))
    url = URL_NOTA_6_ITENS.replace(
        "43261188587357008909650520000000011000000014",
        "43261288587357008909650510000000021000000027",
    )
    qr = cv2.resize(
        cv2.QRCodeEncoder.create().encode(url), None, fx=8, fy=8, interpolation=cv2.INTER_NEAREST
    )
    qr = cv2.copyMakeBorder(qr, 40, 40, 40, 40, cv2.BORDER_CONSTANT, value=255)
    png = cv2.imencode(".png", qr)[1].tobytes()

    resp = client.post("/api/scan", files={"file": ("nota.png", png, "image/png")})
    assert resp.status_code == 200, resp.text
    assert resp.json()["nota"]["valor_total"] == 385.80


@pytest.mark.parametrize(
    "dados, status, trecho",
    [
        ({}, 400, "Cole o link"),
        ({"url": "4326 1188 5873 5700 8909 6505 2000 0000 0110 0000 0014"}, 422, "link completo"),
        (
            {"url": "https://site-qualquer.com/?p=43261188587357008909650520000000011000000014"},
            422,
            "site oficial",
        ),
    ],
    ids=["sem-entrada", "so-a-chave", "site-falso"],
)
def test_scan_erros_de_entrada(client: TestClient, dados, status, trecho):
    resp = client.post("/api/scan", data=dados)
    assert resp.status_code == status
    assert trecho in resp.json()["detail"]


def test_scan_imagem_sem_qr_code(client: TestClient):
    resp = client.post("/api/scan", files={"file": ("x.png", b"nao e imagem", "image/png")})
    assert resp.status_code == 422
    assert "imagem" in resp.json()["detail"]


def test_scan_sefaz_fora_do_ar(client: TestClient, sefaz_simulada):
    def tempo_esgotado(req):
        raise httpx.ConnectTimeout("tempo esgotado", request=req)

    sefaz_simulada(tempo_esgotado)
    resp = client.post("/api/scan", data={"url": URL_NOTA_6_ITENS})
    assert resp.status_code == 502
    assert "demorou demais" in resp.json()["detail"]


def test_scan_nota_inexistente_nao_e_salva(client: TestClient, sefaz_simulada):
    sefaz_simulada(lambda req: httpx.Response(200, text=ler_fixture("nfce_erro_sefaz.html")))
    resp = client.post("/api/scan", data={"url": URL_NOTA_6_ITENS})
    assert resp.status_code == 422
    assert "902" in resp.json()["detail"]
    assert client.get("/api/analytics").json()["total_notas"] == 0


def test_scan_nota_cancelada_nao_e_salva(client: TestClient, sefaz_simulada):
    sefaz_simulada(
        lambda req: httpx.Response(200, text=ler_fixture("nfce_rs_6_itens_cancelada.html"))
    )
    resp = client.post("/api/scan", data={"url": URL_NOTA_6_ITENS})
    assert resp.status_code == 422
    assert resp.json()["detail"].startswith("Nota cancelada na SEFAZ")
    assert client.get("/api/analytics").json()["total_notas"] == 0
    assert (
        client.get("/api/receipts/43261188587357008909650520000000011000000014").status_code == 404
    )


def test_processamento_da_nota_nao_trava_o_servidor(client: TestClient, monkeypatch):
    """Classificação e diagnóstico rodam fora do laço de eventos (podem chamar a IA)."""
    import asyncio

    from modules.api_ui import routes

    original = routes.processar_nota_extraida
    fora_do_laco: list[bool] = []

    def verificar(nota):
        try:
            asyncio.get_running_loop()
            fora_do_laco.append(False)
        except RuntimeError:
            fora_do_laco.append(True)
        return original(nota)

    monkeypatch.setattr(routes, "processar_nota_extraida", verificar)
    resp = client.post("/api/scan-html", data={"html": FIXTURE_HTML.read_text(encoding="utf-8")})

    assert resp.status_code == 200
    assert fora_do_laco == [True]


PASTA_STATIC = Path(__file__).parents[1] / "modules" / "api_ui" / "static"


def test_painel_nao_monta_html_com_dados_da_nota():
    """Nome do produto, estabelecimento e diagnóstico entram como texto, nunca como HTML."""
    arquivos = sorted(PASTA_STATIC.glob("*.js"))
    assert {a.name for a in arquivos} >= {"app.js", "util.js", "resumo.js", "perfil.js"}
    for arquivo in arquivos:
        codigo = arquivo.read_text(encoding="utf-8")
        for proibido in ("innerHTML", "outerHTML", "insertAdjacentHTML", "document.write"):
            assert proibido not in codigo, f"{arquivo.name} usa {proibido}"
    assert "textContent" in (PASTA_STATIC / "util.js").read_text(encoding="utf-8")


def test_painel_carrega_os_modulos_js_e_css_locais(client: TestClient):
    html = client.get("/").text
    assert '<script type="module" src="/static/app.js">' in html
    importados = set()
    for arquivo in PASTA_STATIC.glob("*.js"):
        importados.update(
            re.findall(r'from "\./([\w.]+\.js)"', arquivo.read_text(encoding="utf-8"))
        )
    estilos = set(re.findall(r'href="/static/([\w.]+\.css)"', html))
    assert {"fontes.css", "tokens.css", "base.css", "componentes.css"} <= estilos
    for nome in importados | estilos | {"app.js"}:
        assert client.get(f"/static/{nome}").status_code == 200, nome
        assert (PASTA_STATIC / nome).is_file()


def test_painel_usa_bibliotecas_locais_sem_cdn(client: TestClient):
    html = client.get("/").text
    assert not re.search(r"""(?:src|href)=["']\s*(?:https?:)?//""", html)
    for arquivo in ("chart.umd.js", "html5-qrcode.min.js"):
        assert f"/static/vendor/{arquivo}" in html
        resposta = client.get(f"/static/vendor/{arquivo}")
        assert resposta.status_code == 200 and len(resposta.content) > 10_000
    assert client.get("/static/vendor/chart.js.LICENSE.md").status_code == 200
    assert client.get("/static/vendor/html5-qrcode.LICENSE").status_code == 200


def test_resumo_em_camadas_tem_botoes_acessiveis():
    """Cada seção do Resumo é um <h2> com um botão (aria-expanded, aria-controls) que abre o
    conteúdo, mais a linha do escopo; começa recolhida, e o "?" da NOVA fica fora do botão
    (botão dentro de botão não vale)."""
    html = (PASTA_STATIC / "index.html").read_text(encoding="utf-8")
    botoes = re.findall(
        r'<h2 class="camada-titulo"><button type="button" class="camada-botao" '
        r'aria-expanded="false" aria-controls="camada-(\w+)">([^<]+)</button></h2>',
        html,
    )
    assert [chave for chave, _ in botoes] == ["categorias", "nova", "mes", "maiores"]
    for chave, _ in botoes:
        assert f'<div id="camada-{chave}" class="camada-conteudo" hidden>' in html
    assert html.count('<p class="camada-escopo">') == 4
    assert 'id="btn-camadas"' in html
    cabeca_nova = html[html.index('id="secao-nova"') : html.index('id="camada-nova"')]
    escopo = cabeca_nova[cabeca_nova.index("</button></h2>") :]
    assert 'aria-controls="ajuda-nova"' in escopo
    # O gráfico é redesenhado quando a seção dele abre (canvas oculto tem tamanho zero).
    app = (PASTA_STATIC / "app.js").read_text(encoding="utf-8")
    assert 'chave === "mes"' in app and "redesenharGrafico" in app
    camadas = (PASTA_STATIC / "camadas.css").read_text(encoding="utf-8")
    assert "prefers-reduced-motion" in camadas
    assert ":focus-visible" in camadas and ":focus " not in camadas


def test_secoes_abertas_no_computador_e_recolhidas_no_celular():
    camadas = (PASTA_STATIC / "camadas.js").read_text(encoding="utf-8")
    assert 'CELULAR = "(max-width: 720px)"' in camadas and "matchMedia(CELULAR)" in camadas
    assert "localStorage" in camadas
    css = (PASTA_STATIC / "camadas.css").read_text(encoding="utf-8")
    assert "@media (max-width: 720px)" in css
    assert "silhueta" not in camadas and "silhueta" not in css


def test_detalhe_da_nota_tem_destaques_procedencia_e_certeza():
    html = (PASTA_STATIC / "index.html").read_text(encoding="utf-8")
    assert 'id="nota-lida"' in html
    codigo = (PASTA_STATIC / "nota_lida.js").read_text(encoding="utf-8")
    for nome in ("In natura", "Ingrediente", "Processado", "Ultraprocessado"):
        assert f'"{nome}"]' in codigo
    for origem in ("modelo_proprio", "regras", "ia_externa", "agente"):
        assert f"{origem}:" in codigo
    assert "numeros-nota" in codigo and "procedencia" in codigo
    assert '"Certeza"' in codigo and "item.certeza_baixa" in codigo and "· baixa" in codigo
    assert "O modelo não teve certeza" in codigo
    # O histórico abre o mesmo detalhe, buscado na API.
    notas = (PASTA_STATIC / "notas.js").read_text(encoding="utf-8")
    assert "montarNotaLida" in notas and "/api/receipts/" in notas


def test_modo_de_exemplo_le_a_nota_de_exemplo_sem_a_leitura_real():
    html = (PASTA_STATIC / "index.html").read_text(encoding="utf-8")
    assert 'id="btn-ler-exemplo"' in html and "scan-bloqueado" not in html
    leitura = (PASTA_STATIC / "leitura.js").read_text(encoding="utf-8")
    assert '"/api/exemplos/ler-nota"' in leitura
    assert 'mostrar(porId("scan-form"), !exemplo)' in leitura
    resumo = (PASTA_STATIC / "resumo.js").read_text(encoding="utf-8")
    assert "Texto montado pelo app a partir dos números." in resumo
    assert "Texto reescrito pela IA externa a partir dos números do app." in resumo


def test_ajustes_da_revisao_exploratoria_da_interface():
    """Dica do histórico some com a nota aberta; trocar a forma de leitura limpa a mensagem;
    erro no link marca o campo; voltar ao perfil salvo limpa os erros."""
    css = (PASTA_STATIC / "notas.css").read_text(encoding="utf-8")
    assert "#historico-card:has(details[open]) #dica-historico { display: none; }" in css
    html = (PASTA_STATIC / "index.html").read_text(encoding="utf-8")
    assert 'id="dica-historico"' in html and 'aria-describedby="status-msg"' in html
    leitura = (PASTA_STATIC / "leitura.js").read_text(encoding="utf-8")
    assert 'campo.setAttribute("aria-invalid", "true")' in leitura
    assert leitura.count("marcarLinkInvalido(") >= 4
    perfil = (PASTA_STATIC / "perfil.js").read_text(encoding="utf-8")
    inicio = perfil.index("function encerrarSimulacao()")
    assert "limparMensagens();" in perfil[inicio : perfil.index("}", inicio)]


def test_leitura_real_sempre_tem_caminho_visivel():
    """O "Ler nota" do cabeçalho fica em todas as áreas, e no modo de exemplo a área de
    leitura oferece sair dos exemplos direto para a leitura de uma nota real."""
    base = (PASTA_STATIC / "base.css").read_text(encoding="utf-8")
    assert ".botao-cabecalho { visibility: hidden" not in base
    html = (PASTA_STATIC / "index.html").read_text(encoding="utf-8")
    assert 'id="leitura-exemplo-sair"' in html and 'id="btn-ler-minha-nota"' in html
    leitura = (PASTA_STATIC / "leitura.js").read_text(encoding="utf-8")
    assert 'mostrar(porId("leitura-exemplo-sair"), exemplo)' in leitura
    exemplos = (PASTA_STATIC / "exemplos.js").read_text(encoding="utf-8")
    assert 'sair("notas")' in exemplos


def test_detalhe_da_nota_recalcula_destaques_e_frase_tambem_para_nota_antiga(client: TestClient):
    """Nota gravada antes desta versão: texto antigo e itens sem procedência. O detalhe
    recalcula a faixa e a frase dos itens guardados e ordena os itens pelo valor."""
    from modules.storage import salvar_nota_completa

    chave = "43" + "1" * 42
    cabecalho = {
        "chave_acesso": chave,
        "url_origem": "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx",
        "estabelecimento": "MERCADO ANTIGO",
        "cnpj": None,
        "data_emissao": "2026-11-03T10:00:00",
        "valor_total": 40.0,
    }
    itens = [
        {
            "descricao_original": nome,
            "nome_padronizado": nome.title(),
            "quantidade": 1.0,
            "unidade": "UN",
            "valor_unitario": valor,
            "valor_total": valor,
            "eh_alimento": True,
            "categoria_financeira": categoria,
            "classificacao_nutricional": nova,
        }
        for nome, valor, categoria, nova in (
            ("BANANA", 10.0, "Hortifruti", "In natura / Minimamente processado"),
            ("REFRIGERANTE", 30.0, "Bebidas", "Alimento ultraprocessado"),
        )
    ]
    salvar_nota_completa(cabecalho, itens, "Compra de R$ 40,00 em MERCADO ANTIGO. Texto antigo.")

    nota = client.get(f"/api/receipts/{chave}").json()
    assert [item["valor_total"] for item in nota["itens"]] == [30.0, 10.0]
    destaques = nota["destaques"]
    assert destaques["quantidade_itens"] == 2
    assert destaques["categoria_principal"]["categoria"] == "Bebidas"
    assert destaques["categoria_principal"]["percentual"] == 75.0
    assert destaques["percentual_ultraprocessados"] == 75.0
    assert destaques["faixa_ultraprocessados"] == "alto"
    assert destaques["maior_item"]["nome"] == "Refrigerante"
    assert nota["frase"] == "A parte de ultraprocessados ficou alta, puxada por Bebidas."
    assert nota["procedencia"] == [{"origem": None, "quantidade": 2, "do_cache": 0}]


def test_leitura_devolve_o_detalhe_com_procedencia(client: TestClient):
    resp = client.post("/api/scan-html", data={"html": FIXTURE_HTML.read_text(encoding="utf-8")})
    nota = resp.json()["nota"]
    valores = [item["valor_total"] for item in nota["itens"]]
    assert valores == sorted(valores, reverse=True)
    assert sum(c["quantidade"] for c in nota["procedencia"]) == len(nota["itens"])
    assert nota["destaques"]["quantidade_itens"] == len(nota["itens"])
    assert nota["frase"] == nota["diagnostico_ia"]


def test_listas_da_area_notas_em_caixa_e_itens_em_bloco_quando_estreitas():
    componentes = (PASTA_STATIC / "componentes.css").read_text(encoding="utf-8")
    assert "container: lista / inline-size" in componentes
    assert (
        '"nome nome valor" "detalhe detalhe-extra detalhe-extra" "selo selo-extra selo-extra"'
        in componentes
    )
    css = (PASTA_STATIC / "notas.css").read_text(encoding="utf-8")
    assert "@container lista (max-width: 760px)" in css
    assert "@container lista (min-width: 761px)" in css
    assert ".tabela-itens tr.item-bloco { display: table-row;" in css
    assert ".tabela-itens.recolhida tbody tr:nth-child(n+6) { display: none; }" in css
    html = (PASTA_STATIC / "index.html").read_text(encoding="utf-8")
    assert 'class="caixa-lista lista-historico"' in html and "nota-lida-bloco" in html
    codigo = (PASTA_STATIC / "nota_lida.js").read_text(encoding="utf-8")
    assert "ITENS_NO_CELULAR = 5" in codigo and '"Mostrar menos"' in codigo
    assert "caixa-lista lista-itens" in codigo
    # Linha do item: nome e valor; quantidade e categoria; selo da NOVA e certeza.
    for classe in (
        "item-bloco",
        "item-nome",
        "item-valor",
        "item-detalhe",
        "item-detalhe-extra",
        "item-selo",
        "item-selo-extra",
    ):
        assert f'"{classe}' in codigo or f" {classe}" in codigo


def test_listas_do_resumo_na_caixa_e_maiores_gastos_com_o_item_em_bloco():
    html = (PASTA_STATIC / "index.html").read_text(encoding="utf-8")
    for lista in (
        'id="categorias-lista"',
        'id="ultra-itens"',
        'id="maiores-itens"',
        'id="maiores-altas"',
    ):
        assert (
            f'<div class="caixa-lista"><ul {lista}' in html
            or f'<div class="caixa-lista"><ol {lista}' in html
        )
    # O gráfico do gasto por mês continua sem caixa.
    assert '<div class="caixa-lista"><div class="grafico">' not in html
    assert '<div class="grafico"><canvas id="chart-mensal"' in html
    codigo = (PASTA_STATIC / "resumo_detalhes.js").read_text(encoding="utf-8")
    assert 'el("li", { classe: "item-bloco" }' in codigo
    assert '"item-nome"' in codigo and '"item-valor"' in codigo and '"item-detalhe"' in codigo
    assert "lista-linhas" not in html + codigo  # sem o estilo antigo duplicado


def test_faixa_de_numeros_com_o_mesmo_desenho_em_todos_os_cartoes():
    css = (PASTA_STATIC / "resumo.css").read_text(encoding="utf-8")
    assert "grid-template-rows: subgrid;" in css and "grid-row: span 5;" in css
    assert "container: faixa / inline-size;" in css
    # Mesmo espaço interno em todos os cartões, inclusive o primeiro.
    assert "padding-left: 0" not in css.split("/* Para onde vai o dinheiro")[0]
    # O selo nunca fica entre o rótulo e o número: na linha do rótulo ou embaixo do detalhe.
    assert (
        ".numero-selo { grid-row: 5;" in css
        and ".numero-selo { grid-row: 1; grid-column: 2;" in css
    )
    html = (PASTA_STATIC / "index.html").read_text(encoding="utf-8")
    cartao = html.split('id="num-ultra"')[0].rsplit('<div class="cartao numero">', 1)[1]
    assert "num-faixa" not in cartao
    assert (
        'id="num-ultra-detalhe" class="numero-detalhe"></div>\n            <span id="num-faixa"'
        in html
    )
    codigo = (PASTA_STATIC / "nota_lida.js").read_text(encoding="utf-8")
    assert "numero-rotulo-separado" not in codigo and "selo numero-selo selo-" in codigo


def test_faixa_do_perfil_no_resumo_usa_o_componente_da_faixa_de_numeros():
    html = (PASTA_STATIC / "index.html").read_text(encoding="utf-8")
    assert 'id="resumo-perfil-numeros" class="numeros numeros-perfil-linha"' in html
    codigo = (PASTA_STATIC / "perfil_numeros.js").read_text(encoding="utf-8")
    assert 'classe: "numero item-perfil"' in codigo
    css = (PASTA_STATIC / "resumo.css").read_text(encoding="utf-8")
    assert ".numero > .trilho { grid-row: 3;" in css
    # Sem o recuo zero do primeiro cartão que a faixa do perfil tinha antes.
    assert ".numeros-perfil-linha .item-perfil:first-child" not in css


def test_ajuda_aberta_cabe_na_janela():
    codigo = (PASTA_STATIC / "ajuda.js").read_text(encoding="utf-8")
    assert "function posicionar(botao)" in codigo and "posicionar(botao);" in codigo
    assert 'classList.toggle("ajuda-direita"' in codigo
    assert 'addEventListener("resize"' in codigo
    css = (PASTA_STATIC / "componentes.css").read_text(encoding="utf-8")
    assert "max-width: calc(100vw - 2 * var(--esp-4));" in css
    assert "80vw" not in css


def test_ajuda_aberta_nao_cobre_o_botao_do_cartao_vizinho():
    """O "?" fica acima do texto aberto; a auditoria (lento) confere na tela que nenhum "?"
    visível fica coberto por uma ajuda aberta."""
    css = (PASTA_STATIC / "componentes.css").read_text(encoding="utf-8")
    botao = re.search(r"\.ajuda-botao \{([^}]*)\}", css).group(1)
    texto = re.search(r"\.ajuda-texto \{([^}]*)\}", css).group(1)
    camada = lambda bloco: int(re.search(r"z-index: (\d+);", bloco).group(1))  # noqa: E731
    assert "position: relative;" in botao
    assert camada(botao) > camada(texto)
    auditoria = (Path(__file__).parents[1] / "scripts" / "dev" / "auditar_interface.py").read_text(
        encoding="utf-8"
    )
    assert "_CODIGO_COBERTOS" in auditoria


def test_servidor_escuta_so_no_proprio_computador_por_padrao(monkeypatch: pytest.MonkeyPatch):
    from main import endereco_servidor

    monkeypatch.delenv("APP_HOST", raising=False)
    monkeypatch.delenv("APP_PORT", raising=False)
    assert endereco_servidor() == ("127.0.0.1", 8000)
    monkeypatch.setenv("APP_HOST", "  ")
    assert endereco_servidor()[0] == "127.0.0.1"


def test_app_host_abre_o_servidor_na_rede(monkeypatch: pytest.MonkeyPatch):
    from main import endereco_servidor

    monkeypatch.setenv("APP_HOST", "0.0.0.0")
    monkeypatch.setenv("APP_PORT", "8123")
    assert endereco_servidor() == ("0.0.0.0", 8123)
