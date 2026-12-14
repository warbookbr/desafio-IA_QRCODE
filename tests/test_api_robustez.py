"""Robustez da API: limites do envio da foto, link malformado, leituras simultâneas,
dados de exemplo pedidos duas vezes ao mesmo tempo e o que as respostas expõem (REQ-01)."""

import struct
import threading
import time
from pathlib import Path

import cv2
import httpx
import numpy as np
import pytest
from fastapi.testclient import TestClient

from main import app
from modules.qr_sefaz import parse_nfce_html
from modules.qr_sefaz.imagem import dimensoes_da_imagem
from modules.storage import init_db
from tests.conftest import URL_NOTA_6_ITENS, ler_fixture

CHAVE_6_ITENS = "43261188587357008909650520000000011000000014"


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "robustez.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.setenv("DATABASE_EXEMPLO_PATH", str(tmp_path / "exemplo.db"))
    for variavel in ("IA_BASE_URL", "IA_API_KEY", "IA_MODELO"):
        monkeypatch.delenv(variavel, raising=False)
    init_db(db_file)
    return TestClient(app)


def _png(largura: int = 40, altura: int = 30) -> bytes:
    return cv2.imencode(".png", np.full((altura, largura), 255, dtype=np.uint8))[1].tobytes()


# --- Foto do QR Code ----------------------------------------------------------------


def test_scan_recusa_imagem_acima_de_20_mb_com_413(client: TestClient):
    grande = _png() + b"\0" * (20 * 1024 * 1024)
    resp = client.post("/api/scan", files={"file": ("nota.png", grande, "image/png")})
    assert resp.status_code == 413
    assert "20 MB" in resp.json()["detail"]


def test_imagem_de_15_mb_nao_e_recusada_pelo_tamanho(client: TestClient):
    media = _png() + b"\0" * (15 * 1024 * 1024)
    resp = client.post("/api/scan", files={"file": ("nota.png", media, "image/png")})
    assert resp.status_code == 422  # passa do limite de bytes; é recusada por não ter QR Code
    assert "QR Code" in resp.json()["detail"]


def test_content_length_grande_responde_413_sem_ler_o_corpo():
    import asyncio

    enviados: list[dict] = []

    async def receber():
        raise AssertionError("o corpo não devia ser lido")

    async def enviar(mensagem):
        enviados.append(mensagem)

    escopo = {
        "type": "http",
        "method": "POST",
        "path": "/api/scan",
        "headers": [(b"host", b"testserver"), (b"content-length", b"999999999")],
    }
    asyncio.run(app.build_middleware_stack()(escopo, receber, enviar))
    assert enviados[0]["status"] == 413
    assert b"20 MB" in enviados[1]["body"]


def test_leitura_em_blocos_para_ao_passar_do_limite():
    import asyncio

    from fastapi import HTTPException

    from modules.api_ui.routes import ler_imagem_com_limite

    class ArquivoFalso:
        def __init__(self, total: int) -> None:
            self.restante = total

        async def read(self, n: int) -> bytes:
            bloco = min(n, self.restante)
            self.restante -= bloco
            return b"x" * bloco

    assert len(asyncio.run(ler_imagem_com_limite(ArquivoFalso(100), limite=100))) == 100
    with pytest.raises(HTTPException) as erro:
        asyncio.run(ler_imagem_com_limite(ArquivoFalso(101), limite=100))
    assert erro.value.status_code == 413


def test_scan_recusa_imagem_de_dimensoes_absurdas_antes_de_decodificar(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
):
    # PNG pequeno em bytes que declara 100000 x 100000 pixels no cabeçalho.
    png = bytearray(_png())
    png[16:24] = struct.pack(">II", 100_000, 100_000)

    def nao_decodificar(*_args, **_kwargs):
        raise AssertionError("a imagem não devia ser decodificada")

    monkeypatch.setattr(cv2, "imdecode", nao_decodificar)
    resp = client.post("/api/scan", files={"file": ("nota.png", bytes(png), "image/png")})
    assert resp.status_code == 422
    assert "grande demais" in resp.json()["detail"]
    assert "lado maior passa do máximo de 12000 pixels" in resp.json()["detail"]


def test_mensagem_cita_o_total_de_pixels_quando_e_ele_que_estoura():
    from modules.qr_sefaz.imagem import ImagemGrandeDemais, conferir_dimensoes

    png = bytearray(_png())
    png[16:24] = struct.pack(">II", 10_000, 10_000)  # lado dentro do limite, 100 megapixels
    with pytest.raises(ImagemGrandeDemais, match="total passa do máximo de 60 megapixels"):
        conferir_dimensoes(bytes(png))


def test_scan_decodifica_a_foto_fora_do_laco_de_eventos(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
):
    from modules.api_ui import routes

    chamadas: list[str] = []
    original = routes.run_in_threadpool

    async def espiao(funcao, *args, **kwargs):
        chamadas.append(funcao.__name__)
        return await original(funcao, *args, **kwargs)

    monkeypatch.setattr(routes, "run_in_threadpool", espiao)
    resp = client.post("/api/scan", files={"file": ("x.png", _png(), "image/png")})
    assert resp.status_code == 422  # imagem branca, sem QR Code
    assert chamadas == ["decodificar_qr_bytes"]


@pytest.mark.parametrize("extensao", [".png", ".jpg", ".webp", ".bmp"])
def test_dimensoes_lidas_do_cabecalho(extensao):
    dados = cv2.imencode(extensao, np.zeros((37, 53, 3), dtype=np.uint8))[1].tobytes()
    assert dimensoes_da_imagem(dados) == (53, 37)


def test_dimensoes_de_gif_e_formato_desconhecido():
    assert dimensoes_da_imagem(b"GIF89a" + struct.pack("<HH", 20, 10) + b"\0" * 8) == (20, 10)
    assert dimensoes_da_imagem(b"nao e imagem") is None


# --- Link colado ----------------------------------------------------------------------


@pytest.mark.parametrize(
    "link",
    [
        "https://[::1/?p=" + CHAVE_6_ITENS,  # urlparse levanta ValueError
        "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx?p=\x00" + CHAVE_6_ITENS,
        "https://www.sefaz.rs.gov.br:abc/NFCE/NFCE-COM.aspx?p=" + CHAVE_6_ITENS,  # httpx
    ],
    ids=["ipv6-quebrado", "caractere-nulo", "porta-invalida"],
)
def test_link_malformado_vira_erro_claro(client: TestClient, sefaz_simulada, link):
    sefaz_simulada(lambda req: httpx.Response(200, text=ler_fixture("nfce_rs_6_itens.html")))
    resp = client.post("/api/scan", data={"url": link})
    assert resp.status_code == 422, resp.text
    assert "malformado" in resp.json()["detail"]


def test_texto_colado_que_nao_e_link(client: TestClient):
    resp = client.post("/api/scan", data={"url": "nota do mercado de ontem"})
    assert resp.status_code == 422
    assert resp.json()["detail"] == (
        "O texto colado não é um link. Cole o link do QR Code da nota."
    )


# --- Leituras simultâneas ---------------------------------------------------------------


def test_duas_leituras_simultaneas_da_mesma_nota_gravam_uma_so(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
):
    """As duas passam da conferência "já gravada?" antes de qualquer uma gravar."""
    from modules.servicos import leitura
    from modules.storage import obter_analytics

    nota = parse_nfce_html(ler_fixture("nfce_rs_6_itens.html"), url_origem=URL_NOTA_6_ITENS)
    barreira = threading.Barrier(2, timeout=10)
    categorizar = leitura.categorizar_itens

    def categorizar_juntas(itens):
        barreira.wait()
        return categorizar(itens)

    monkeypatch.setattr(leitura, "categorizar_itens", categorizar_juntas)
    respostas: list[dict] = []
    erros: list[BaseException] = []

    def ler() -> None:
        try:
            respostas.append(leitura.processar_nota_extraida(nota))
        except BaseException as erro:  # noqa: BLE001 - o teste mostra qualquer erro
            erros.append(erro)

    threads = [threading.Thread(target=ler) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert erros == []
    assert sorted(r["duplicada"] for r in respostas) == [False, True]
    assert obter_analytics()["total_notas"] == 1


def test_dados_de_exemplo_pedidos_ao_mesmo_tempo_nao_se_atropelam(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
):
    from modules.api_ui import dados_exemplo

    em_andamento: set[int] = set()
    sobreposicoes: list[bool] = []
    trava = threading.Lock()
    categorizar = dados_exemplo.categorizar_itens

    def categorizar_devagar(itens):
        eu = threading.get_ident()
        with trava:
            sobreposicoes.append(bool(em_andamento - {eu}))
            em_andamento.add(eu)
        time.sleep(0.005)
        try:
            return categorizar(itens)
        finally:
            with trava:
                em_andamento.discard(eu)

    monkeypatch.setattr(dados_exemplo, "categorizar_itens", categorizar_devagar)
    status: list[int] = []
    threads = [
        threading.Thread(target=lambda: status.append(client.post("/api/exemplos").status_code))
        for _ in range(2)
    ]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert status == [200, 200]
    assert not any(sobreposicoes)
    total = client.get("/api/analytics", headers={"X-Dados-Exemplo": "1"}).json()["total_notas"]
    assert total == len(dados_exemplo.ler_notas_exemplo())


# --- O que as respostas expõem -----------------------------------------------------------


CAMPOS_INTERNOS = {"id", "nota_id", "criado_em", "url_origem"}


def test_respostas_nao_expoem_id_data_de_gravacao_nem_o_link_do_qr(
    client: TestClient, sefaz_simulada
):
    sefaz_simulada(lambda req: httpx.Response(200, text=ler_fixture("nfce_rs_6_itens.html")))
    lida = client.post("/api/scan", data={"url": URL_NOTA_6_ITENS}).json()
    detalhe = client.get(f"/api/receipts/{CHAVE_6_ITENS}").json()
    analytics = client.get("/api/analytics").json()

    for nota in (lida["nota"], detalhe):
        assert not CAMPOS_INTERNOS & set(nota)
        assert all(not CAMPOS_INTERNOS & set(item) for item in nota["itens"])
        assert nota["chave_acesso"] == CHAVE_6_ITENS and len(nota["itens"]) == 6
        assert {"destaques", "frase", "procedencia"} <= set(nota)
    assert URL_NOTA_6_ITENS not in str(lida) + str(detalhe)
    assert all(not CAMPOS_INTERNOS & set(n) for n in analytics["notas_recentes"])
    assert analytics["notas_recentes"][0]["chave_acesso"] == CHAVE_6_ITENS


def test_rotas_principais_tem_response_model():
    """O schema da resposta aparece no OpenAPI só quando a rota tem `response_model`."""
    caminhos = app.openapi()["paths"]
    for caminho, metodo in (
        ("/api/scan", "post"),
        ("/api/analytics", "get"),
        ("/api/receipts/{chave_acesso}", "get"),
    ):
        resposta = caminhos[caminho][metodo]["responses"]["200"]["content"]["application/json"]
        assert "$ref" in resposta["schema"], caminho


# --- Host e origem --------------------------------------------------------------------


def test_host_fora_da_lista_e_recusado(client: TestClient, monkeypatch: pytest.MonkeyPatch):
    assert client.get("/api/health", headers={"Host": "127.0.0.1:8000"}).status_code == 200
    assert client.get("/api/health", headers={"Host": "localhost"}).status_code == 200
    resp = client.get("/api/health", headers={"Host": "site-malicioso.example"})
    assert resp.status_code == 400
    assert "APP_HOSTS_PERMITIDOS" in resp.json()["detail"]
    monkeypatch.setenv("APP_HOSTS_PERMITIDOS", "localhost,127.0.0.1,testserver,meupc.lan")
    assert client.get("/api/health", headers={"Host": "meupc.lan:8000"}).status_code == 200


def test_post_e_put_de_outro_site_sao_recusados(client: TestClient):
    de_fora = {"Origin": "https://site-malicioso.example"}
    assert client.post("/api/scan", data={"url": "x"}, headers=de_fora).status_code == 403
    assert client.put("/api/perfil", json={}, headers=de_fora).status_code == 403
    assert client.post("/api/exemplos", headers={"Origin": "null"}).status_code == 403
    # Do próprio app (mesmo host e porta) e sem Origin (agente, curl): passam.
    proprio = {"Origin": "http://testserver"}
    assert client.post("/api/scan", data={"url": "x"}, headers=proprio).status_code == 422
    assert client.post("/api/scan", data={"url": "x"}).status_code == 422
    # GET não grava: a origem não é conferida.
    assert client.get("/api/analytics", headers=de_fora).status_code == 200


def test_resposta_grande_demais_da_sefaz_vira_erro_claro(client: TestClient, sefaz_simulada):
    sefaz_simulada(lambda req: httpx.Response(200, content=b"a" * (5 * 1024 * 1024 + 1)))
    resp = client.post("/api/scan", data={"url": URL_NOTA_6_ITENS})
    assert resp.status_code == 502
    assert "grande demais" in resp.json()["detail"]


def test_origem_e_host_com_porta(client: TestClient):
    cabecalhos = {"Host": "127.0.0.1:8000", "Origin": "http://127.0.0.1:8000"}
    assert client.post("/api/scan", data={"url": "x"}, headers=cabecalhos).status_code == 422
    outra_porta = {"Host": "127.0.0.1:8000", "Origin": "http://127.0.0.1:9999"}
    assert client.post("/api/scan", data={"url": "x"}, headers=outra_porta).status_code == 403


def test_hosts_permitidos_padrao(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.delenv("APP_HOSTS_PERMITIDOS", raising=False)
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "padrao.db"))
    assert TestClient(app, base_url="http://127.0.0.1:8000").get("/api/health").status_code == 200
    assert TestClient(app, base_url="http://localhost").get("/api/health").status_code == 200
    assert TestClient(app).get("/api/health").status_code == 400  # host "testserver"


def test_recriar_banco_exemplo_apaga_wal_e_shm(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    from modules.storage.database import recriar_banco_exemplo

    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "real.db"))
    monkeypatch.setenv("DATABASE_EXEMPLO_PATH", str(tmp_path / "exemplo.db"))
    for sufixo in ("-wal", "-shm"):
        (tmp_path / f"exemplo.db{sufixo}").write_bytes(b"restos de outra sessao")
    recriar_banco_exemplo()
    for sufixo in ("-wal", "-shm"):
        arquivo = tmp_path / f"exemplo.db{sufixo}"
        assert not arquivo.exists() or arquivo.read_bytes() != b"restos de outra sessao"
