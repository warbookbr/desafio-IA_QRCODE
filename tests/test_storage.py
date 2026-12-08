"""Testes do módulo storage (REQ-04 e cache de IA)."""

import sqlite3
from pathlib import Path

import pytest

from modules.storage import (
    buscar_cache_item,
    buscar_nota_por_chave,
    init_db,
    obter_analytics,
    salvar_cache_item,
    salvar_nota_completa,
    textos_ia,
)
from modules.storage.textos_ia import buscar_texto_reescrito, salvar_texto_reescrito


@pytest.fixture
def temp_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    db_file = tmp_path / "test_nfce.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    init_db(db_file)
    return db_file


def test_salvar_e_deduplicar_nota(temp_db: Path):
    nota = {
        "chave_acesso": "43261212345678000199650010000012341000012345",
        "url_origem": "https://nfce.sefaz.rs.gov.br/teste",
        "estabelecimento": "MERCADO TESTE",
        "cnpj": "12.345.678/0001-99",
        "data_emissao": "2026-12-05T14:32:10",
        "valor_total": 37.90,
    }
    itens = [
        {
            "descricao_original": "ARROZ TIPO 1 5KG",
            "nome_padronizado": "Arroz Tipo 1 5kg",
            "quantidade": 1.0,
            "unidade": "PC",
            "valor_unitario": 28.90,
            "valor_total": 28.90,
            "eh_alimento": True,
            "categoria_financeira": "Alimentação Básica",
            "classificacao_nutricional": "In natura / Minimamente processado",
        },
        {
            "descricao_original": "BANANA PRATA KG",
            "nome_padronizado": "Banana Prata",
            "quantidade": 1.5,
            "unidade": "KG",
            "valor_unitario": 6.00,
            "valor_total": 9.00,
            "eh_alimento": True,
            "categoria_financeira": "Hortifruti",
            "classificacao_nutricional": "In natura / Minimamente processado",
        },
    ]

    salvar_nota_completa(nota, itens, "Compra equilibrada.")
    encontrada = buscar_nota_por_chave(nota["chave_acesso"])
    assert encontrada is not None
    assert encontrada["estabelecimento"] == "MERCADO TESTE"
    assert len(encontrada["itens"]) == 2

    with pytest.raises(sqlite3.IntegrityError):
        salvar_nota_completa(nota, itens, "Duplicada")

    analytics = obter_analytics()
    assert analytics["total_notas"] == 1
    assert analytics["gasto_total"] == 37.90


def test_cache_item(temp_db: Path):
    salvar_cache_item(
        "REFRIGERANTE COLA 2L",
        {
            "nome_padronizado": "Refrigerante Cola 2L",
            "eh_alimento": True,
            "categoria_financeira": "Bebidas",
            "classificacao_nutricional": "Alimento ultraprocessado",
            "origem": "modelo_proprio",
            "versao": "teste-1",
        },
    )
    cached = buscar_cache_item("refrigerante cola 2l")
    assert cached is not None
    assert cached["eh_alimento"] is True
    assert cached["classificacao_nutricional"] == "Alimento ultraprocessado"
    assert cached["origem"] == "modelo_proprio"
    assert cached["versao"] == "teste-1"


def _criar_banco_antigo(caminho: Path) -> None:
    """Banco no formato anterior ao plano 004: cache sem origem nem versão."""
    conn = sqlite3.connect(caminho)
    conn.executescript(
        """
        CREATE TABLE cache_classificacao (
            descricao_normalizada TEXT PRIMARY KEY,
            nome_padronizado TEXT NOT NULL,
            eh_alimento INTEGER NOT NULL,
            categoria_financeira TEXT NOT NULL,
            classificacao_nutricional TEXT NOT NULL,
            atualizado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO cache_classificacao VALUES (
            'BANANA PRATA KG', 'Banana Prata Kg', 1, 'Hortifruti',
            'In natura / Minimamente processado', '2026-12-01 10:00:00'
        );
        """
    )
    conn.commit()
    conn.close()


def test_migracao_do_cache_antigo_preserva_dados(tmp_path: Path, monkeypatch):
    banco = tmp_path / "antigo.db"
    monkeypatch.setenv("DATABASE_PATH", str(banco))
    _criar_banco_antigo(banco)

    init_db(banco)
    init_db(banco)  # rodar de novo não pode falhar nem duplicar colunas

    cached = buscar_cache_item("BANANA PRATA KG")
    assert cached is not None
    assert cached["categoria_financeira"] == "Hortifruti"
    # Entradas antigas contam como plano B por regras, de versão desconhecida.
    assert cached["origem"] == "regras"
    assert cached["versao"] is None


def test_schema_e_criado_uma_vez_por_processo(temp_db: Path, monkeypatch):
    from modules.storage import database

    chamadas: list[str] = []
    original = database.init_db

    def contar(db_path=None):
        chamadas.append(str(db_path))
        return original(db_path)

    monkeypatch.setattr(database, "init_db", contar)
    for _ in range(3):
        buscar_cache_item("QUALQUER ITEM")
    assert chamadas == []

    # Se o arquivo some (por exemplo, apagado), o schema é recriado na próxima conexão.
    temp_db.unlink()
    buscar_cache_item("QUALQUER ITEM")
    assert len(chamadas) == 1
    assert temp_db.is_file()


def _nota_para_totais(chave: str, valor_pago: float, valores_itens: list[float]):
    nota = {
        "chave_acesso": chave,
        "url_origem": "https://nfce.sefaz.rs.gov.br/teste",
        "estabelecimento": "MERCADO TESTE",
        "cnpj": "12.345.678/0001-99",
        "data_emissao": "2026-12-05T14:32:10",
        "valor_total": valor_pago,
    }
    itens = [
        {
            "descricao_original": f"ITEM {i}",
            "nome_padronizado": f"Item {i}",
            "quantidade": 1.0,
            "unidade": "UN",
            "valor_unitario": valor,
            "valor_total": valor,
            "eh_alimento": True,
            "categoria_financeira": "Alimentação Básica" if i % 2 else "Bebidas",
            "classificacao_nutricional": "In natura / Minimamente processado",
        }
        for i, valor in enumerate(valores_itens)
    ]
    salvar_nota_completa(nota, itens, "Teste.")


def test_analytics_total_pago_fecha_com_categorias_e_descontos(temp_db: Path):
    # Nota 1: desconto de 3,10 (itens somam 40,00, pagou 36,90).
    _nota_para_totais("4" * 44, 36.90, [10.00, 12.50, 17.50])
    # Nota 2: acréscimo de 2,00 (itens somam 20,00, pagou 22,00).
    _nota_para_totais("5" * 44, 22.00, [8.00, 12.00])

    analytics = obter_analytics()
    soma_categorias = round(sum(c["total"] for c in analytics["por_categoria_financeira"]), 2)

    assert analytics["gasto_total"] == 58.90
    assert soma_categorias == 60.00
    assert analytics["soma_itens"] == soma_categorias
    assert analytics["descontos_acrescimos"] == -1.10
    assert round(soma_categorias + analytics["descontos_acrescimos"], 2) == analytics["gasto_total"]


def test_analytics_sem_notas_tem_totais_zerados(temp_db: Path):
    analytics = obter_analytics()
    assert analytics["gasto_total"] == 0
    assert analytics["soma_itens"] == 0
    assert analytics["descontos_acrescimos"] == 0


def test_cache_de_texto_reescrito(temp_db: Path, monkeypatch):
    assert buscar_texto_reescrito("abc") is None
    salvar_texto_reescrito("abc", "Texto um.")
    salvar_texto_reescrito("abc", "Texto dois.")
    assert buscar_texto_reescrito("abc") == "Texto dois."

    # Além do limite, os mais antigos saem.
    monkeypatch.setattr(textos_ia, "MAXIMO_TEXTOS_GUARDADOS", 2)
    salvar_texto_reescrito("def", "D.")
    salvar_texto_reescrito("ghi", "G.")
    assert buscar_texto_reescrito("abc") is None
    assert (buscar_texto_reescrito("def"), buscar_texto_reescrito("ghi")) == ("D.", "G.")


def test_migracao_acrescenta_procedencia_aos_itens_e_ao_cache(tmp_path: Path, monkeypatch):
    banco = tmp_path / "antigo_itens.db"
    monkeypatch.setenv("DATABASE_PATH", str(banco))
    conn = sqlite3.connect(banco)
    conn.executescript(
        """
        CREATE TABLE itens_nota (
            id INTEGER PRIMARY KEY AUTOINCREMENT, nota_id INTEGER NOT NULL,
            descricao_original TEXT NOT NULL, nome_padronizado TEXT NOT NULL,
            quantidade REAL NOT NULL, unidade TEXT NOT NULL, valor_unitario REAL NOT NULL,
            valor_total REAL NOT NULL, eh_alimento INTEGER NOT NULL,
            categoria_financeira TEXT NOT NULL, classificacao_nutricional TEXT NOT NULL
        );
        INSERT INTO itens_nota VALUES (1, 1, 'BANANA', 'Banana', 1, 'KG', 5, 5, 1,
            'Hortifruti', 'In natura / Minimamente processado');
        """
    )
    conn.commit()
    conn.close()
    _criar_banco_antigo_so_cache(banco)

    init_db(banco)
    init_db(banco)

    conn = sqlite3.connect(banco)
    conn.row_factory = sqlite3.Row
    item = dict(conn.execute("SELECT * FROM itens_nota").fetchone())
    colunas_cache = {linha[1] for linha in conn.execute("PRAGMA table_info(cache_classificacao)")}
    conn.close()
    # Itens antigos: origem desconhecida, fora do cache, sem certeza.
    assert item["origem_classificacao"] is None
    assert item["classificacao_do_cache"] == 0
    assert item["certeza_categoria"] is None and item["certeza_nova"] is None
    assert {"certeza_categoria", "certeza_nova"} <= colunas_cache


def _criar_banco_antigo_so_cache(caminho: Path) -> None:
    conn = sqlite3.connect(caminho)
    conn.execute(
        "CREATE TABLE cache_classificacao (descricao_normalizada TEXT PRIMARY KEY, "
        "nome_padronizado TEXT NOT NULL, eh_alimento INTEGER NOT NULL, "
        "categoria_financeira TEXT NOT NULL, classificacao_nutricional TEXT NOT NULL, "
        "origem TEXT NOT NULL DEFAULT 'regras', versao TEXT, "
        "atualizado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"
    )
    conn.commit()
    conn.close()
