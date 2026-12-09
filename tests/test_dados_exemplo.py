"""Dados de exemplo (REQ-05): banco separado, escolhido pelo cabeçalho, sem tocar no real."""

import hashlib
import sqlite3
from contextlib import closing
from datetime import date
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from main import app
from modules.api_ui import dados_exemplo
from modules.servicos import ARQUIVO_NOTA_SEFAZ_EXEMPLO, periodo
from modules.storage import (
    BancoExemploInvalido,
    caminho_banco_exemplo,
    get_db_path,
    init_db,
    usar_banco_exemplo,
)

HOJE = date(2026, 12, 8)
RAIZ_STATIC = Path(__file__).resolve().parents[1] / "modules" / "api_ui" / "static"
EXEMPLO = {"X-Dados-Exemplo": "1"}


@pytest.fixture
def bancos(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> tuple[Path, Path]:
    real = tmp_path / "real" / "app.db"
    monkeypatch.setenv("DATABASE_PATH", str(real))
    monkeypatch.delenv("DATABASE_EXEMPLO_PATH", raising=False)
    monkeypatch.delenv("IA_API_KEY", raising=False)
    monkeypatch.setattr(dados_exemplo, "_hoje", lambda: HOJE)
    monkeypatch.setattr(periodo, "_hoje", lambda: HOJE)
    init_db(str(real))
    return real, tmp_path / "real" / "exemplo.db"


@pytest.fixture
def client(bancos) -> TestClient:
    return TestClient(app)


def _assinatura(banco: Path) -> str:
    """Conteúdo de todas as tabelas, para provar que o banco real não mudou."""
    with closing(sqlite3.connect(banco)) as conn, conn:
        tabelas = [
            linha[0] for linha in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")
        ]
        dump = [(t, conn.execute(f"SELECT * FROM {t}").fetchall()) for t in sorted(tabelas)]
    return hashlib.sha256(repr(dump).encode()).hexdigest()


def test_caminho_do_banco_de_exemplo(bancos, monkeypatch):
    real, exemplo = bancos
    assert get_db_path() == real
    assert caminho_banco_exemplo() == exemplo
    with usar_banco_exemplo():
        assert get_db_path() == exemplo
    assert get_db_path() == real

    monkeypatch.setenv("DATABASE_EXEMPLO_PATH", str(real))
    with pytest.raises(BancoExemploInvalido):
        caminho_banco_exemplo()


def test_exemplos_cobrem_tres_meses_e_nao_gravam_no_banco_real(client, bancos):
    real, exemplo = bancos
    assinatura_antes = _assinatura(real)

    resposta = client.post("/api/exemplos")
    assert resposta.status_code == 200, resposta.text
    corpo = resposta.json()
    assert corpo["notas"] >= 6
    assert len(corpo["meses"]) >= 3
    assert corpo["meses"][-1] == "2026-12"
    assert exemplo.is_file()

    # Sem o cabeçalho: banco real, vazio como antes.
    assert client.get("/api/analytics").json()["total_notas"] == 0
    assert client.get("/api/indicadores").json()["indicadores"]["meses_disponiveis"] == []
    # Com o cabeçalho: os exemplos.
    analytics = client.get("/api/analytics", headers=EXEMPLO).json()
    assert analytics["total_notas"] == corpo["notas"]
    assert analytics["descontos_acrescimos"] < 0
    indicadores = client.get("/api/indicadores", headers=EXEMPLO).json()["indicadores"]
    assert indicadores["meses_disponiveis"] == corpo["meses"]
    assert indicadores["financeiro"]["tendencia"] is not None
    assert indicadores["nutricional"]["faixa_ultraprocessados"] is not None

    # Perfil salvo no modo de exemplo fica no banco de exemplo.
    perfil = {"renda_mensal": 5000, "pessoas": 3, "meta_mensal": 900}
    assert client.put("/api/perfil", json=perfil, headers=EXEMPLO).status_code == 200
    assert client.get("/api/perfil").json()["salvo"] is False
    assert client.get("/api/perfil", headers=EXEMPLO).json()["salvo"] is True

    assert _assinatura(real) == assinatura_antes


def test_exemplos_recriados_do_zero_e_datas_relativas_a_hoje(client):
    client.post("/api/exemplos")
    primeira = client.get("/api/analytics", headers=EXEMPLO).json()
    client.post("/api/exemplos")
    segunda = client.get("/api/analytics", headers=EXEMPLO).json()
    assert segunda["total_notas"] == primeira["total_notas"]
    datas = [n["data_emissao"][:10] for n in segunda["notas_recentes"]]
    assert max(datas) <= HOJE.isoformat()
    assert min(datas) >= "2026-09-01"


def test_exemplos_nao_usam_ia_externa(client, monkeypatch):
    monkeypatch.setenv("IA_BASE_URL", "https://ia.exemplo.test/v1")
    monkeypatch.setenv("IA_MODELO", "modelo-de-teste")
    monkeypatch.setenv("IA_API_KEY", "nao-deve-ser-usada")

    def falhar(*args, **kwargs):
        raise AssertionError("a IA externa não pode ser chamada para os exemplos")

    monkeypatch.setattr("modules.ai_categorizer.feedback.reescrever_com_ia", falhar)
    assert client.post("/api/exemplos").status_code == 200


def test_cabecalho_diferente_de_1_usa_o_banco_real(client, bancos):
    client.post("/api/exemplos")
    resposta = client.get("/api/analytics", headers={"X-Dados-Exemplo": "0"})
    assert resposta.json()["total_notas"] == 0


def test_data_da_nota_nao_passa_de_hoje_nem_do_fim_do_mes():
    nota = dados_exemplo.NotaExemplo(
        meses_atras=0, dia=28, estabelecimento="X", itens=[("A", 1, "UN", 1.0)]
    )
    assert dados_exemplo._data_da_nota(nota, HOJE) == HOJE
    nota = nota.model_copy(update={"meses_atras": 10, "dia": 31})
    assert dados_exemplo._data_da_nota(nota, HOJE) == date(2026, 2, 28)


def test_arquivo_de_exemplos_nao_tem_dados_pessoais():
    texto = dados_exemplo.ARQUIVO_NOTAS.read_text(encoding="utf-8")
    assert "CPF" not in texto.upper()
    notas = dados_exemplo.ler_notas_exemplo()
    assert all("EXEMPLO" in nota.estabelecimento for nota in notas)
    assert len({nota.meses_atras for nota in notas}) >= 4


def test_ler_nota_de_exemplo_grava_so_no_banco_de_exemplo(client, bancos, monkeypatch):
    real, exemplo = bancos
    antes = _assinatura(real)

    def sem_rede(*args, **kwargs):
        raise AssertionError("a nota de exemplo não pode usar a internet")

    monkeypatch.setattr("httpx.AsyncClient", sem_rede)
    monkeypatch.setattr("modules.ai_categorizer.feedback.reescrever_com_ia", sem_rede)
    client.post("/api/exemplos")
    resposta = client.post("/api/exemplos/ler-nota", headers=EXEMPLO)
    assert resposta.status_code == 200, resposta.text
    corpo = resposta.json()
    nota = corpo["nota"]
    assert corpo["duplicada"] is False
    assert nota["estabelecimento"] == "MERCADO EXEMPLO LTDA"
    assert len(nota["itens"]) == 15
    # Mesmo parser e classificador: cada item traz a procedência da classificação.
    assert all(item["origem_classificacao"] for item in nota["itens"])
    # A data vira a de hoje, para a nota aparecer no mês atual.
    assert nota["data_emissao"].startswith(HOJE.isoformat())
    assert _assinatura(real) == antes
    with closing(sqlite3.connect(exemplo)) as conn, conn:
        chaves = [c for (c,) in conn.execute("SELECT chave_acesso FROM notas_fiscais")]
    assert nota["chave_acesso"] in chaves

    # De novo: a nota já está no banco de exemplo.
    assert client.post("/api/exemplos/ler-nota", headers=EXEMPLO).json()["duplicada"] is True


def test_nota_de_exemplo_vem_do_cache_porque_repete_itens_das_notas_sinteticas(client, bancos):
    """Na primeira leitura da nota de exemplo, os itens identificados já estão no cache do
    `exemplo.db`: as notas sintéticas usam as mesmas descrições e são classificadas antes,
    ao preparar os dados de exemplo. O painel diz isso ("já vistos nas outras notas de
    exemplo"), em vez de esconder o cache."""
    from modules.qr_sefaz import parse_nfce_html

    nota_sefaz = parse_nfce_html(
        ARQUIVO_NOTA_SEFAZ_EXEMPLO.read_text(encoding="utf-8"), url_origem="https://x.invalid"
    )
    descricoes = {item.descricao_original for item in nota_sefaz.itens}
    sinteticas = {item[0] for nota in dados_exemplo.ler_notas_exemplo() for item in nota.itens}
    assert descricoes <= sinteticas

    client.post("/api/exemplos")
    nota = client.post("/api/exemplos/ler-nota", headers=EXEMPLO).json()["nota"]
    # Todo item que o classificador identificou já estava no cache ("Não identificado" não
    # vai para o cache; com o modelo real, são todos os 15).
    identificados = [i for i in nota["itens"] if i["categoria_financeira"] != "Não identificado"]
    assert identificados and all(i["classificacao_do_cache"] for i in identificados)
    assert sum(c["do_cache"] for c in nota["procedencia"]) == len(identificados)

    linha = (RAIZ_STATIC / "nota_lida.js").read_text(encoding="utf-8")
    assert "estado.exemplo" in linha and "nas outras notas de exemplo" in linha


def test_ler_nota_de_exemplo_sem_o_cabecalho_nao_existe(client, bancos):
    real, _ = bancos
    antes = _assinatura(real)
    assert client.post("/api/exemplos/ler-nota").status_code == 404
    assert (
        client.post("/api/exemplos/ler-nota", headers={"X-Dados-Exemplo": "0"}).status_code == 404
    )
    assert _assinatura(real) == antes


def test_nota_sefaz_de_exemplo_nao_tem_dados_pessoais():
    texto = ARQUIVO_NOTA_SEFAZ_EXEMPLO.read_text(encoding="utf-8").upper()
    assert "CPF" not in texto
    assert "CONSUMIDOR NÃO IDENTIFICADO" in texto
    assert "MERCADO EXEMPLO LTDA" in texto


@pytest.mark.lento
def test_nota_de_exemplo_sem_erro_conhecido_do_modelo_real(monkeypatch):
    """Nos dados de exemplo, nenhum item que o painel mostra com certeza alta contradiz o
    rótulo do conjunto de avaliação. O "Frango Sadia Supreme", erro conhecido do grupo
    NOVA (saía ultraprocessado), saiu da nota de exemplo e das notas sintéticas."""
    from modules.ai_categorizer import modelo_proprio
    from modules.ai_categorizer.revisao import certeza_baixa
    from modules.qr_sefaz import parse_nfce_html
    from scripts.treino.avaliar_modelo import ler_conjunto_avaliacao

    monkeypatch.delenv("MODELO_PROPRIO_PASTA", raising=False)
    modelo = modelo_proprio.ler_modelo(modelo_proprio.PASTA_MODELO_PADRAO)
    assert modelo is not None

    nota = parse_nfce_html(
        ARQUIVO_NOTA_SEFAZ_EXEMPLO.read_text(encoding="utf-8"), url_origem="https://x.invalid"
    )
    descricoes = {item.descricao_original for item in nota.itens} | {
        item[0]
        for nota_sintetica in dados_exemplo.ler_notas_exemplo()
        for item in nota_sintetica.itens
    }
    assert not any("SADIA SUPREME" in descricao.upper() for descricao in descricoes)

    rotulos = {item.descricao: item for item in ler_conjunto_avaliacao()}
    conferidos = 0
    for descricao in sorted(descricoes & set(rotulos)):
        previsao = modelo.prever([descricao])[0]
        if certeza_baixa(previsao.certeza_categoria):
            continue  # o painel marca como certeza baixa e o agente revisa
        rotulo = rotulos[descricao]
        assert previsao.categoria_financeira == rotulo.categoria, descricao
        assert previsao.classificacao_nutricional == rotulo.nova, descricao
        conferidos += 1
    assert conferidos >= 10
