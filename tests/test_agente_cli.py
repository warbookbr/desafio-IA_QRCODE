"""Agente de terminal (`modules.agente_cli`): ler a nota, revisar, classificar e resumo.

Sem internet (SEFAZ simulada) e com banco temporário. Sem modelo, o plano B por regras
deixa vários itens da nota real como "Não identificado", que vão para a revisão.
"""

import ast
import io
import json
import os
import subprocess
import sys
from datetime import date
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from main import app
from modules.agente_cli import main
from modules.ai_categorizer import classifier, feedback
from modules.ai_categorizer.revisao import certeza_baixa
from modules.ai_categorizer.schemas import LIMITE_CERTEZA_BAIXA
from modules.servicos import detalhar_nota, periodo
from modules.storage import buscar_cache_item, buscar_nota_por_chave, init_db, salvar_nota_completa
from tests.conftest import URL_NOTA_6_ITENS, ler_fixture

RAIZ = Path(__file__).resolve().parents[1]
CHAVE_NOTA = "43261188587357008909650520000000011000000014"


@pytest.fixture
def banco(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    caminho = tmp_path / "agente.db"
    monkeypatch.setenv("DATABASE_PATH", str(caminho))
    for variavel in ("IA_BASE_URL", "IA_API_KEY", "IA_MODELO"):
        monkeypatch.delenv(variavel, raising=False)
    init_db(caminho)
    return caminho


def rodar(capsys: pytest.CaptureFixture, *argumentos: str) -> tuple[int, dict]:
    codigo = main(list(argumentos))
    return codigo, json.loads(capsys.readouterr().out)


@pytest.fixture
def nota_lida(banco: Path, sefaz_simulada, capsys) -> dict:
    sefaz_simulada(lambda req: httpx.Response(200, text=ler_fixture("nfce_rs_15_itens.html")))
    codigo, saida = rodar(capsys, "ler-nota", "--link", URL_NOTA_6_ITENS)
    assert codigo == 0
    return saida


def _item(descricao: str, valor: float, categoria: str, nova: str, certeza: float | None):
    return {
        "descricao_original": descricao,
        "nome_padronizado": descricao.title(),
        "quantidade": 1,
        "unidade": "UN",
        "valor_unitario": valor,
        "valor_total": valor,
        "eh_alimento": True,
        "categoria_financeira": categoria,
        "classificacao_nutricional": nova,
        "origem_classificacao": "modelo_proprio" if certeza is not None else "regras",
        "certeza_categoria": certeza,
        "certeza_nova": certeza,
    }


def _gravar_nota(chave: str, itens: list[dict], data: str = "2026-12-03T10:00:00") -> None:
    salvar_nota_completa(
        {
            "chave_acesso": chave,
            "url_origem": "https://www.sefaz.rs.gov.br/teste",
            "estabelecimento": "MERCADO TESTE",
            "data_emissao": data,
            "valor_total": round(sum(i["valor_total"] for i in itens), 2),
        },
        itens,
        "",
    )


# --- ler-nota --------------------------------------------------------------------


def test_ler_nota_grava_como_o_painel_e_aponta_os_itens_para_revisao(
    nota_lida: dict, sefaz_simulada, capsys
):
    assert nota_lida["duplicada"] is False
    assert nota_lida["chave_acesso"] == CHAVE_NOTA
    assert len(nota_lida["itens"]) == 15
    assert nota_lida["frase"]
    gravada = buscar_nota_por_chave(CHAVE_NOTA)
    assert len(gravada["itens"]) == 15
    para_revisao = [i for i in nota_lida["itens"] if i["motivo_revisao"]]
    distintos = {i["descricao_original"] for i in para_revisao}
    assert nota_lida["itens_para_revisao"] == len(distintos) > 0
    assert all(i["categoria_financeira"] == "Não identificado" for i in para_revisao)

    # Segunda leitura: a nota já gravada volta sem ir à SEFAZ.
    chamadas = sefaz_simulada(lambda req: httpx.Response(500))
    codigo, saida = rodar(capsys, "ler-nota", "--link", URL_NOTA_6_ITENS)
    assert codigo == 0 and saida["duplicada"] is True and chamadas == []


def test_ler_nota_com_link_invalido_sai_com_erro_em_json(banco: Path, sefaz_simulada, capsys):
    chamadas = sefaz_simulada(lambda req: httpx.Response(200, text="nada"))
    codigo, saida = rodar(capsys, "ler-nota", "--link", "https://exemplo.com/nota")
    assert codigo != 0
    assert saida["tipo"] == "leitura_nota" and saida["erro"]
    assert chamadas == []


def test_ler_nota_com_sefaz_fora_do_ar_sai_com_erro_em_json(banco: Path, sefaz_simulada, capsys):
    def fora_do_ar(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectTimeout("tempo esgotado", request=request)

    sefaz_simulada(fora_do_ar)
    codigo, saida = rodar(capsys, "ler-nota", "--link", URL_NOTA_6_ITENS)
    assert codigo != 0 and saida["tipo"] == "leitura_nota" and "SEFAZ" in saida["erro"]
    assert buscar_nota_por_chave(CHAVE_NOTA) is None


# --- revisar -----------------------------------------------------------------------


def test_revisar_lista_so_nao_identificado_e_certeza_baixa(banco: Path, capsys):
    alimento = ("Lanches e Doces", "Alimento ultraprocessado")
    _gravar_nota(
        "1" * 44,
        [
            _item("ITEM DESCONHECIDO", 5.0, "Não identificado", "Não identificado", None),
            _item("ITEM INCERTO", 4.0, *alimento, 0.59),
            _item("ITEM NO LIMITE", 3.0, *alimento, LIMITE_CERTEZA_BAIXA),
            _item("ITEM CERTO", 2.0, *alimento, 0.95),
            _item("ITEM DAS REGRAS", 1.0, *alimento, None),
        ],
    )
    _gravar_nota("2" * 44, [_item("ITEM INCERTO", 6.0, *alimento, 0.59)], "2026-11-10T10:00:00")

    codigo, saida = rodar(capsys, "revisar")

    assert codigo == 0
    assert saida["limite_certeza_baixa"] == LIMITE_CERTEZA_BAIXA
    assert "Não identificado" not in saida["categorias_validas"]
    assert "Não identificado" not in saida["grupos_nova_validos"]
    assert [(i["descricao_original"], i["motivo"]) for i in saida["itens"]] == [
        ("ITEM INCERTO", "certeza_baixa"),
        ("ITEM DESCONHECIDO", "nao_identificado"),
    ]
    incerto = saida["itens"][0]
    assert incerto["ocorrencias"] == 2 and incerto["valor_total"] == 10.0
    assert saida["total"] == 2


def test_certeza_baixa_usa_o_mesmo_limite_do_selo_do_painel():
    assert certeza_baixa(LIMITE_CERTEZA_BAIXA - 0.01) is True
    assert certeza_baixa(LIMITE_CERTEZA_BAIXA) is False
    assert certeza_baixa(None) is False
    nota = {"itens": [_item("A", 1.0, "Bebidas", "Alimento ultraprocessado", 0.5)]}
    assert detalhar_nota(nota)["itens"][0]["certeza_baixa"] is True
    # O painel não guarda o número: usa o `certeza_baixa` que vem da API.
    codigo = (RAIZ / "modules/api_ui/static/nota_lida.js").read_text(encoding="utf-8")
    assert "item.certeza_baixa" in codigo and "0.6" not in codigo


# --- classificar --------------------------------------------------------------------


def _desconhecidos(nota: dict) -> list[str]:
    return list(
        dict.fromkeys(i["descricao_original"] for i in nota["itens"] if i["motivo_revisao"])
    )


def test_classificar_grava_origem_agente_no_item_e_no_cache_e_o_painel_mostra(
    nota_lida: dict, tmp_path: Path, capsys
):
    descricao = _desconhecidos(nota_lida)[0]
    arquivo = tmp_path / "itens.json"
    arquivo.write_text(
        json.dumps(
            {
                "itens": [
                    {
                        "descricao_original": descricao,
                        "nome_padronizado": "Produto Revisado",
                        "categoria_financeira": "Bebidas",
                        "classificacao_nutricional": "Não aplicável (Não alimento)",
                    }
                ]
            }
        ),
        encoding="utf-8",
    )

    codigo, saida = rodar(capsys, "classificar", "--arquivo", str(arquivo))

    assert codigo == 0
    assert saida["origem"] == "agente"
    assert saida["gravados"][0]["itens_atualizados"] >= 1
    assert saida["restantes_para_revisao"] == len(_desconhecidos(nota_lida)) - 1
    cache = buscar_cache_item(descricao)
    assert cache["origem"] == "agente" and cache["categoria_financeira"] == "Bebidas"
    assert cache["eh_alimento"] == 0

    detalhe = TestClient(app).get(f"/api/receipts/{CHAVE_NOTA}").json()
    revisado = next(i for i in detalhe["itens"] if i["descricao_original"] == descricao)
    assert revisado["origem_classificacao"] == "agente"
    assert revisado["nome_padronizado"] == "Produto Revisado"
    assert revisado["eh_alimento"] is False and revisado["certeza_categoria"] is None
    assert "agente" in {c["origem"] for c in detalhe["procedencia"]}

    # O item revisado sai da lista de revisão.
    _, revisao = rodar(capsys, "revisar")
    assert descricao not in {i["descricao_original"] for i in revisao["itens"]}


def test_nova_leitura_reaproveita_a_classificacao_do_agente_mesmo_com_modelo(
    banco: Path, pasta_modelo_pequeno: Path, monkeypatch, capsys
):
    alimento = ("Lanches e Doces", "Alimento ultraprocessado")
    _gravar_nota("1" * 44, [_item("BISCOITO XYZ 200G 123456", 3.0, *alimento, 0.4)])
    entrada = [
        {
            "descricao_original": "BISCOITO XYZ 200G 123456",
            "categoria_financeira": "Alimentação Básica",
            "classificacao_nutricional": "Alimento processado",
        }
    ]
    monkeypatch.setattr(sys, "stdin", io.StringIO(json.dumps(entrada)))  # pela entrada padrão
    codigo, _ = rodar(capsys, "classificar")
    assert codigo == 0

    monkeypatch.setenv("MODELO_PROPRIO_PASTA", str(pasta_modelo_pequeno))
    item = _item("BISCOITO XYZ 200G 123456", 3.0, *alimento, None)
    resultado = classifier.categorizar_itens([item])[0]

    assert resultado["origem_classificacao"] == "agente"
    assert resultado["classificacao_do_cache"] is True
    assert resultado["categoria_financeira"] == "Alimentação Básica"
    assert resultado["classificacao_nutricional"] == "Alimento processado"
    assert resultado["nome_padronizado"] == "Biscoito Xyz 200G"


def test_classificar_recusa_categoria_invalida_e_nao_grava_nada(
    nota_lida: dict, monkeypatch, capsys
):
    primeiro, segundo = _desconhecidos(nota_lida)[:2]
    entrada = [
        {
            "descricao_original": primeiro,
            "categoria_financeira": "Bebidas",
            "classificacao_nutricional": "Alimento ultraprocessado",
        },
        {
            "descricao_original": segundo,
            "categoria_financeira": "Doces",
            "classificacao_nutricional": "Não identificado",
        },
    ]
    monkeypatch.setattr(sys, "stdin", io.StringIO(json.dumps(entrada)))
    codigo, saida = rodar(capsys, "classificar")

    assert codigo != 0
    assert saida["tipo"] == "entrada_invalida" and "Nada foi gravado" in saida["erro"]
    detalhes = " ".join(saida["detalhes"])
    assert "'Doces' não é válido" in detalhes and "Lanches e Doces" in detalhes
    assert "itens.1.classificacao_nutricional" in detalhes
    assert buscar_cache_item(primeiro) is None


@pytest.mark.parametrize(
    ("entrada", "tipo", "trecho"),
    [
        ("isto não é json", "entrada_invalida", "JSON válido"),
        ("[]", "entrada_invalida", "ao menos um item"),
        (
            json.dumps(
                [
                    {
                        "descricao_original": "PRODUTO QUE NAO FOI LIDO",
                        "categoria_financeira": "Bebidas",
                        "classificacao_nutricional": "Alimento processado",
                    }
                ]
            ),
            "item_desconhecido",
            "não está em nenhuma nota lida",
        ),
    ],
)
def test_classificar_recusa_entrada_invalida_ou_item_que_nao_foi_lido(
    nota_lida: dict, monkeypatch, capsys, entrada: str, tipo: str, trecho: str
):
    monkeypatch.setattr(sys, "stdin", io.StringIO(entrada))
    codigo, saida = rodar(capsys, "classificar")
    assert codigo != 0 and saida["tipo"] == tipo
    assert trecho in saida["erro"] + " ".join(saida["detalhes"])


def test_classificar_recusa_item_repetido(nota_lida: dict, monkeypatch, capsys):
    descricao = _desconhecidos(nota_lida)[0]
    item = {
        "descricao_original": descricao,
        "categoria_financeira": "Bebidas",
        "classificacao_nutricional": "Alimento processado",
    }
    monkeypatch.setattr(sys, "stdin", io.StringIO(json.dumps([item, item])))
    codigo, saida = rodar(capsys, "classificar")
    assert codigo != 0 and "mais de uma vez" in saida["erro"]
    assert buscar_cache_item(descricao) is None


def test_classificar_recusa_item_que_nao_precisa_de_revisao(nota_lida: dict, monkeypatch, capsys):
    """O agente só revisa "Não identificado" e certeza baixa; os demais são recusados."""
    certos = [i["descricao_original"] for i in nota_lida["itens"] if not i["motivo_revisao"]]
    assert certos, "a nota precisa de ao menos um item classificado com certeza"
    item = {
        "descricao_original": certos[0],
        "categoria_financeira": "Bebidas",
        "classificacao_nutricional": "Alimento processado",
    }
    antes = buscar_cache_item(certos[0])
    monkeypatch.setattr(sys, "stdin", io.StringIO(json.dumps([item])))
    codigo, saida = rodar(capsys, "classificar")
    assert codigo != 0 and "não precisa de revisão" in saida["erro"]
    assert buscar_cache_item(certos[0]) == antes


# --- resumo e uso -------------------------------------------------------------------


def test_resumo_traz_os_mesmos_indicadores_do_painel_sem_ia_externa(
    nota_lida: dict, monkeypatch, capsys
):
    monkeypatch.setattr(periodo, "_hoje", lambda: date(2026, 12, 10))
    monkeypatch.setenv("IA_BASE_URL", "https://ia.exemplo.test/v1")
    monkeypatch.setenv("IA_API_KEY", "chave-de-teste")
    monkeypatch.setenv("IA_MODELO", "modelo-de-teste")
    chamadas: list[str] = []
    monkeypatch.setattr(feedback, "_chamar_ia", lambda *a, **k: chamadas.append("ia"))

    codigo, saida = rodar(capsys, "resumo", "--mes", "2026-12")

    assert codigo == 0
    assert chamadas == []
    assert saida["feedback"]["origem"] == "codigo"
    assert saida["itens_para_revisao"] == nota_lida["itens_para_revisao"]
    for variavel in ("IA_BASE_URL", "IA_API_KEY", "IA_MODELO"):
        monkeypatch.delenv(variavel)
    painel = TestClient(app).get("/api/indicadores?mes=2026-12").json()
    assert saida["indicadores"] == painel["indicadores"]
    assert saida["indicadores"]["financeiro"]["total_itens"] == 385.8


@pytest.mark.parametrize(
    "argumentos",
    [
        ("resumo", "--mes", "2026-13"),
        ("comando-que-nao-existe",),
        ("ler-nota",),
        ("ler-nota", "--exemplo", "--link", URL_NOTA_6_ITENS),
    ],
)
def test_uso_invalido_sai_com_erro_em_json(banco: Path, capsys, argumentos):
    codigo, saida = rodar(capsys, *argumentos)
    assert codigo == 2
    assert saida["tipo"] == "uso" and saida["erro"]


def test_ler_nota_exemplo_funciona_sem_internet_e_grava_no_database_path(
    banco: Path, monkeypatch, capsys
):
    """`ler-nota --exemplo` lê a mesma nota do botão do painel, sem rede, no banco do terminal."""

    def sem_rede(*args, **kwargs):
        raise AssertionError("o ler-nota --exemplo não pode usar a internet")

    monkeypatch.setattr("httpx.AsyncClient", sem_rede)
    monkeypatch.setattr(periodo, "_hoje", lambda: date.today())

    codigo, saida = rodar(capsys, "ler-nota", "--exemplo")
    assert codigo == 0, saida
    assert saida["duplicada"] is False
    assert saida["estabelecimento"] == "MERCADO EXEMPLO LTDA"
    assert len(saida["itens"]) == 15
    assert saida["data_emissao"].startswith(date.today().isoformat())
    gravada = buscar_nota_por_chave(saida["chave_acesso"], db_path=str(banco))
    assert gravada is not None and len(gravada["itens"]) == 15

    # O fluxo do README: revisar -> classificar -> resumo, tudo no mesmo banco.
    codigo, revisao = rodar(capsys, "revisar")
    assert codigo == 0 and revisao["total"] == saida["itens_para_revisao"] > 0
    item = revisao["itens"][0]["descricao_original"]
    entrada = [
        {
            "descricao_original": item,
            "categoria_financeira": "Bebidas",
            "classificacao_nutricional": "Alimento ultraprocessado",
        }
    ]
    monkeypatch.setattr(sys, "stdin", io.StringIO(json.dumps(entrada)))
    codigo, classificado = rodar(capsys, "classificar")
    assert codigo == 0, classificado
    assert classificado["restantes_para_revisao"] == revisao["total"] - 1
    codigo, resumo = rodar(capsys, "resumo")
    assert codigo == 0
    assert resumo["indicadores"]["financeiro"]["total_itens"] == pytest.approx(
        sum(i["valor_total"] for i in saida["itens"])
    )

    # De novo: a nota já está gravada.
    codigo, saida = rodar(capsys, "ler-nota", "--exemplo")
    assert codigo == 0 and saida["duplicada"] is True


def test_ler_nota_exemplo_le_o_mesmo_arquivo_do_botao_do_painel():
    from modules.api_ui import dados_exemplo
    from modules.servicos import ARQUIVO_NOTA_SEFAZ_EXEMPLO, nota_exemplo

    assert dados_exemplo.ler_nota_de_exemplo is nota_exemplo.ler_nota_de_exemplo
    assert ARQUIVO_NOTA_SEFAZ_EXEMPLO.is_file()
    assert ARQUIVO_NOTA_SEFAZ_EXEMPLO.parent.parent == RAIZ / "modules" / "servicos"


def test_executa_com_python_m_e_respeita_database_path(tmp_path: Path):
    caminho = tmp_path / "pelo_terminal.db"
    processo = subprocess.run(
        [sys.executable, "-m", "modules.agente_cli", "revisar"],
        cwd=RAIZ,
        env={
            **{k: v for k, v in os.environ.items() if not k.startswith("IA_")},
            "DATABASE_PATH": str(caminho),
        },
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=120,
    )
    assert processo.returncode == 0, processo.stdout + processo.stderr
    assert json.loads(processo.stdout)["total"] == 0
    assert caminho.is_file()


def _modulos_importados(pasta: Path) -> set[str]:
    """Todos os módulos importados pelos arquivos .py da pasta (import e from ... import)."""
    importados: set[str] = set()
    for arquivo in pasta.rglob("*.py"):
        for no in ast.walk(ast.parse(arquivo.read_text(encoding="utf-8"))):
            if isinstance(no, ast.Import):
                importados.update(alias.name for alias in no.names)
            elif isinstance(no, ast.ImportFrom) and no.module:
                importados.add(no.module)
    return importados


def _importa(importados: set[str], modulo: str) -> bool:
    return any(nome == modulo or nome.startswith(modulo + ".") for nome in importados)


@pytest.mark.parametrize(
    ("pasta", "proibidos"),
    [
        ("agente_cli", ["modules.api_ui", "fastapi", "starlette"]),
        ("api_ui", ["modules.agente_cli"]),
        ("servicos", ["modules.api_ui", "modules.agente_cli", "fastapi", "starlette"]),
    ],
)
def test_interfaces_nao_importam_uma_a_outra(pasta: str, proibidos: list[str]):
    """O painel e o agente de terminal só se encontram em `modules.servicos`, sem HTTP."""
    importados = _modulos_importados(RAIZ / "modules" / pasta)
    # As duas interfaces usam o serviço compartilhado (sanidade da varredura).
    assert pasta == "servicos" or _importa(importados, "modules.servicos")
    assert [m for m in proibidos if _importa(importados, m)] == []
