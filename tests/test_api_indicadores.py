"""Testes das consultas agregadas, do perfil da casa e das rotas de indicadores (REQ-04, REQ-05)."""

import json
import sqlite3
from contextlib import closing
from datetime import date
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from main import app
from modules.api_ui import dados_exemplo
from modules.servicos import periodo
from modules.storage import init_db, salvar_nota_completa
from modules.storage.agregados import (
    consultar_agregados_mensais,
    consultar_gastos_ate_o_dia,
    consultar_itens_do_mes,
)
from modules.storage.perfil import ler_perfil, salvar_perfil
from tests.test_feedback import IAExternaFalsa

IN_NATURA = "In natura / Minimamente processado"
ULTRA = "Alimento ultraprocessado"


@pytest.fixture
def banco(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    db_file = tmp_path / "indicadores.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.delenv("IA_API_KEY", raising=False)
    init_db(db_file)
    return db_file


@pytest.fixture
def client(banco: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setattr(periodo, "_hoje", lambda: date(2026, 12, 10))
    return TestClient(app)


def _item(nome, valor, categoria="Hortifruti", nova=IN_NATURA, eh_alimento=True):
    return {
        "descricao_original": nome.upper(),
        "nome_padronizado": nome,
        "quantidade": 1.0,
        "unidade": "UN",
        "valor_unitario": valor,
        "valor_total": valor,
        "eh_alimento": eh_alimento,
        "categoria_financeira": categoria,
        "classificacao_nutricional": nova,
    }


def _nota(numero: int, data: str, itens: list[dict], valor_pago: float | None = None):
    nota = {
        "chave_acesso": f"{numero:044d}",
        "url_origem": "https://www.sefaz.rs.gov.br/teste",
        "estabelecimento": "MERCADO TESTE",
        "cnpj": None,
        "data_emissao": data,
        "valor_total": valor_pago
        if valor_pago is not None
        else sum(i["valor_total"] for i in itens),
    }
    salvar_nota_completa(nota, itens, "diagnóstico")


def _popular():
    # Novembro: 100 (ultra 50). Dezembro: duas notas, 150 + 50 = 200 (ultra 40 de 140 alimentos).
    _nota(
        1,
        "2026-11-20T10:00:00",
        [_item("Banana", 50.0), _item("Bolacha", 50.0, "Lanches e Doces", ULTRA)],
    )
    _nota(
        2,
        "2026-12-02T10:00:00",
        [
            _item("Banana", 60.0),
            _item("Bolacha", 40.0, "Lanches e Doces", ULTRA),
            _item("Sabao", 50.0, "Limpeza e Higiene", "Não aplicável (Não alimento)", False),
        ],
        valor_pago=145.0,  # desconto de 5: os indicadores usam a soma dos itens
    )
    _nota(
        3,
        "2026-12-05T10:00:00",
        [
            _item("Banana", 20.0),
            _item("Maca", 20.0),
            _item("Xyz", 10.0, "Não identificado", "Não identificado"),
        ],
    )


def test_agregados_por_mes_e_por_item(banco):
    _popular()
    linhas = consultar_agregados_mensais()
    dezembro = {
        (ln["categoria_financeira"], ln["classificacao_nutricional"]): ln["valor"]
        for ln in linhas
        if ln["mes"] == "2026-12"
    }
    assert dezembro[("Hortifruti", IN_NATURA)] == 100.0
    assert dezembro[("Limpeza e Higiene", "Não aplicável (Não alimento)")] == 50.0
    assert {ln["mes"] for ln in linhas} == {"2026-11", "2026-12"}
    assert all(isinstance(ln["eh_alimento"], bool) for ln in linhas)

    itens = consultar_itens_do_mes("2026-12")
    assert (itens[0]["nome"], itens[0]["valor"]) == ("Banana", 80.0)
    assert consultar_itens_do_mes("2026-10") == []


def test_banco_vazio_nao_quebra(client):
    corpo = client.get("/api/indicadores").json()
    assert corpo["indicadores"]["mes"] == "2026-12"
    assert corpo["indicadores"]["meses_disponiveis"] == []
    assert corpo["indicadores"]["financeiro"]["total_itens"] == 0
    assert corpo["feedback"] == {
        "texto": "Ainda não há notas em dezembro de 2026.",
        "origem": "codigo",
    }
    assert corpo["perfil_usado"] is False


def test_indicadores_do_mes_atual_e_de_um_mes_escolhido(client):
    _popular()
    corpo = client.get("/api/indicadores").json()
    ind = corpo["indicadores"]
    assert ind["mes_em_andamento"] is True
    assert ind["financeiro"]["total_itens"] == 200.0  # soma dos itens, não o valor pago
    # Mês em andamento: do dia 1 ao dia 10. Novembro só tem nota no dia 20: até o dia 10, zero.
    tend = ind["financeiro"]["tendencia"]
    assert (tend["em_andamento"], tend["ate_o_dia"]) == (True, 10)
    assert (tend["atual"], tend["media_anterior"]) == (200.0, 0.0)
    assert tend["variacao_valor"] is None and tend["variacao_percentual"] is None
    assert tend["maiores_altas"] == []
    assert "projecao_mes" not in tend and "projetado" not in tend
    assert ind["nutricional"]["percentual_ultraprocessados"] == 28.6  # 40 de 140
    assert ind["nutricional"]["nao_identificado"]["valor"] == 10.0
    # Novembro não tem compras até o dia 10: sem comparação, o texto vai direto ao que mais
    # pesou, por categoria (nunca a descrição do item, como "Bolacha").
    assert corpo["feedback"]["texto"] == (
        "O que mais pesou foi Hortifruti, com 50% do gasto. "
        "Entre os ultraprocessados, pesou mais Lanches e Doces."
    )

    novembro = client.get("/api/indicadores", params={"mes": "2026-11"}).json()["indicadores"]
    assert novembro["financeiro"]["total_itens"] == 100.0
    assert novembro["financeiro"]["tendencia"] is None


def _compra(numero: int, data: str, valor: float, categoria="Carnes e Proteínas"):
    _nota(numero, f"{data}T10:00:00", [_item(f"Item {numero}", valor, categoria)])


def test_gastos_ate_o_dia_por_mes_e_categoria(banco):
    _compra(1, "2026-11-08", 30.0)
    _compra(2, "2026-11-09", 70.0)
    _compra(3, "2026-11-02", 5.0, "Hortifruti")
    _compra(4, "2026-12-08", 40.0)
    # O dia 8 entra (inclusive); o dia 9 não.
    assert consultar_gastos_ate_o_dia(8) == [
        {"mes": "2026-11", "categoria_financeira": "Carnes e Proteínas", "valor": 30.0},
        {"mes": "2026-11", "categoria_financeira": "Hortifruti", "valor": 5.0},
        {"mes": "2026-12", "categoria_financeira": "Carnes e Proteínas", "valor": 40.0},
    ]
    assert consultar_gastos_ate_o_dia(1) == []


def test_mes_em_andamento_com_rancho_no_comeco_compara_o_mesmo_periodo(client, monkeypatch):
    # Rancho grande no começo do mês e compras menores depois, em todos os meses.
    _compra(1, "2026-10-03", 500.0)
    _compra(2, "2026-10-20", 60.0)
    _compra(3, "2026-11-02", 520.0)
    _compra(4, "2026-11-15", 40.0)
    _compra(5, "2026-12-04", 540.0)
    _compra(6, "2026-12-05", 61.9)
    monkeypatch.setattr(periodo, "_hoje", lambda: date(2026, 12, 8))
    corpo = client.get("/api/indicadores").json()
    tend = corpo["indicadores"]["financeiro"]["tendencia"]
    # Até o dia 8: 601,90 contra (500 + 520) / 2 = 510. A projeção linear diria
    # 601,90 / 8 x 31 = 2.332,36, muito acima dos 560 que os meses fecharam.
    assert (tend["ate_o_dia"], tend["atual"], tend["media_anterior"]) == (8, 601.9, 510.0)
    assert tend["variacao_percentual"] is None
    texto = corpo["feedback"]["texto"]
    assert texto.startswith(
        "Até o dia 8, você gastou 18% a mais que nos meses anteriores no mesmo período, "
        "principalmente em Carnes e Proteínas (R$ 601,90, contra R$ 510,00 em média)."
    )
    assert "acima" not in texto and "abaixo" not in texto

    # Mês fechado: o mês inteiro, com veredito (560 contra 560 em outubro).
    novembro = client.get("/api/indicadores", params={"mes": "2026-11"}).json()
    fechado = novembro["indicadores"]["financeiro"]["tendencia"]
    assert (fechado["em_andamento"], fechado["atual"], fechado["media_anterior"]) == (
        False,
        560.0,
        560.0,
    )
    assert fechado["variacao_valor"] == 0.0
    assert novembro["feedback"]["texto"].startswith(
        "Novembro de 2026 fechou quase igual à média do mês anterior."
    )


@pytest.mark.parametrize(
    ("hoje", "atual", "media"),
    [
        # Dia 31 contra fevereiro (28 dias): fevereiro entra inteiro; janeiro até o dia 31.
        (date(2027, 3, 31), 100.0, (150.0 + 100.0) / 2),
        # Dia 30: fevereiro ainda inteiro; a nota de 31 de janeiro fica de fora.
        (date(2027, 3, 30), 10.0, (150.0 + 30.0) / 2),
    ],
)
def test_dia_de_hoje_maior_que_o_mes_anterior(client, monkeypatch, hoje, atual, media):
    _compra(1, "2027-01-05", 30.0)
    _compra(2, "2027-01-31", 70.0)
    _compra(3, "2027-02-10", 50.0)
    _compra(4, "2027-02-28", 100.0)
    _compra(5, "2027-03-01", 10.0)
    if hoje.day == 31:
        _compra(6, "2027-03-31", 90.0)
    monkeypatch.setattr(periodo, "_hoje", lambda: hoje)
    tend = client.get("/api/indicadores").json()["indicadores"]["financeiro"]["tendencia"]
    assert tend["meses_anteriores"] == ["2027-01", "2027-02"]
    assert (tend["ate_o_dia"], tend["atual"], tend["media_anterior"]) == (hoje.day, atual, media)


@pytest.mark.parametrize("mes", ["2026-13", "2026-1", "dezembro", "2026-12-01"])
def test_mes_invalido(client, mes):
    assert client.get("/api/indicadores", params={"mes": mes}).status_code == 422


def test_perfil_salvar_ler_e_usar(client):
    _popular()
    assert client.get("/api/perfil").json() == {
        "salvo": False,
        "perfil": {
            "renda_mensal": None,
            "pessoas": None,
            "adultos": None,
            "criancas": None,
            "meta_mensal": None,
        },
    }
    perfil = {"renda_mensal": 5000.0, "adultos": 2, "criancas": 1, "meta_mensal": 1000.0}
    salvo = client.put("/api/perfil", json=perfil)
    assert salvo.status_code == 200
    lido = client.get("/api/perfil").json()
    assert lido["salvo"] is True
    assert lido["perfil"] == {**perfil, "pessoas": None}

    corpo = client.get("/api/indicadores").json()
    fin = corpo["indicadores"]["financeiro"]
    assert corpo["perfil_usado"] is True
    assert fin["gasto_por_pessoa"]["valor"] == 80.0  # 200 / 2,5
    assert fin["uso_meta"]["percentual_usado"] == 20.0
    assert fin["parte_renda"]["percentual"] == 4.0
    # A resposta não devolve a renda em reais junto dos indicadores.
    assert "5000" not in str(corpo["indicadores"])


def test_salvar_de_novo_substitui_o_perfil(banco):
    salvar_perfil({"pessoas": 3, "meta_mensal": 800.0})
    salvar_perfil({"renda_mensal": 2000.0})
    assert ler_perfil() == {
        "renda_mensal": 2000.0,
        "pessoas": None,
        "adultos": None,
        "criancas": None,
        "meta_mensal": None,
    }
    with closing(sqlite3.connect(banco)) as conn, conn:
        assert conn.execute("SELECT COUNT(*) FROM perfil_casa").fetchone()[0] == 1


def test_simular_nao_salva(client):
    _popular()
    corpo = client.post("/api/indicadores/simular", json={"pessoas": 5}).json()
    assert corpo["indicadores"]["financeiro"]["gasto_por_pessoa"]["valor"] == 40.0
    assert corpo["perfil_usado"] is True
    assert client.get("/api/perfil").json()["salvo"] is False
    assert ler_perfil() is None


@pytest.mark.parametrize(
    "perfil",
    [{"renda_mensal": -100}, {"meta_mensal": 0}, {"pessoas": 2, "adultos": 2}, {"pessoas": 1.5}],
)
def test_perfil_invalido_e_recusado(client, perfil):
    assert client.put("/api/perfil", json=perfil).status_code == 422
    assert client.post("/api/indicadores/simular", json=perfil).status_code == 422
    assert ler_perfil() is None


def test_banco_antigo_ganha_a_tabela_do_perfil(tmp_path: Path):
    antigo = tmp_path / "antigo.db"
    with closing(sqlite3.connect(antigo)) as conn, conn:
        conn.execute(
            "CREATE TABLE notas_fiscais (id INTEGER PRIMARY KEY, chave_acesso TEXT, url_origem TEXT,"
            " estabelecimento TEXT, cnpj TEXT, data_emissao TEXT, valor_total REAL,"
            " diagnostico_ia TEXT, criado_em TEXT)"
        )
    init_db(antigo)
    assert ler_perfil(str(antigo)) is None
    salvar_perfil({"pessoas": 2}, str(antigo))
    assert ler_perfil(str(antigo))["pessoas"] == 2


# --- IA externa só no texto do período salvo, com cache----------------------------


def test_get_usa_a_ia_externa_uma_vez_por_conjunto_de_numeros(client, monkeypatch):
    _popular()
    reescrito = "Hortifruti foi o que mais pesou, com 50% do gasto."
    ia = IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": reescrito}))

    primeira = client.get("/api/indicadores").json()["feedback"]
    segunda = client.get("/api/indicadores").json()["feedback"]
    assert primeira == segunda == {"texto": reescrito, "origem": "ia_externa"}
    assert len(ia.prompts) == 1

    # Perfil alterado muda os números: nova reescrita, e a renda continua fora do prompt.
    client.put("/api/perfil", json={"renda_mensal": 7654.32})
    client.get("/api/indicadores")
    assert len(ia.prompts) == 2
    assert "7654" not in ia.prompts[1] and "7.654" not in ia.prompts[1]
    # Nova nota também.
    _nota(9, "2026-12-08T10:00:00", [_item("Pera", 5.0)])
    client.get("/api/indicadores")
    assert len(ia.prompts) == 3


def test_simulacao_nunca_chama_a_ia_externa(client, monkeypatch):
    _popular()
    ia = IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": "R$ 200,00."}))
    corpo = client.post("/api/indicadores/simular", json={"renda_mensal": 3000.0}).json()
    assert corpo["feedback"]["origem"] == "codigo"
    assert ia.prompts == []


def test_dados_de_exemplo_nunca_chamam_a_ia_externa(client, monkeypatch, tmp_path):
    monkeypatch.setenv("DATABASE_EXEMPLO_PATH", str(tmp_path / "exemplo.db"))
    monkeypatch.setattr(dados_exemplo, "_hoje", lambda: date(2026, 12, 10))
    assert client.post("/api/exemplos").status_code == 200
    ia = IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": "Texto."}))
    corpo = client.get("/api/indicadores", headers={"X-Dados-Exemplo": "1"}).json()
    assert corpo["indicadores"]["financeiro"]["total_itens"] > 0
    assert corpo["feedback"]["origem"] == "codigo"
    assert ia.prompts == []
