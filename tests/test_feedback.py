"""Testes do feedback em texto (nota e período), com e sem IA externa (REQ-05)."""

import json
from datetime import date

import httpx
import pytest

from modules.ai_categorizer import feedback
from modules.ai_categorizer.feedback import (
    feedback_nota,
    feedback_periodo,
    formatar_pct,
    formatar_reais,
    texto_periodo_pelo_codigo,
)
from modules.indicadores import PerfilCasa, calcular_indicadores_periodo
from tests.test_indicadores import (
    ANTERIORES,
    ATE_DIA_10,
    DEZEMBRO,
    HOJE,
    IN_NATURA,
    ITENS_DEZEMBRO,
    NAO_ALIMENTO,
    ULTRA,
    ate,
    item,
    linha,
)

RENDA = 7654.32

REESCRITO = (
    "Até o dia 10, o gasto foi 135% maior que nos meses anteriores, puxado por Bebidas "
    "(R$ 60,00). Os ultraprocessados foram de 30% para 40% dos alimentos."
)


@pytest.fixture(autouse=True)
def sem_chave(monkeypatch: pytest.MonkeyPatch, tmp_path):
    for variavel in ("IA_BASE_URL", "IA_API_KEY", "IA_MODELO"):
        monkeypatch.delenv(variavel, raising=False)
    # O cache dos textos reescritos fica num banco temporário.
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "feedback.db"))


def _indicadores(perfil=None, linhas=None, itens=None, hoje=HOJE, ate_o_dia=None):
    return calcular_indicadores_periodo(
        "2026-12",
        DEZEMBRO + ANTERIORES if linhas is None else linhas,
        ITENS_DEZEMBRO if itens is None else itens,
        perfil,
        hoje,
        ATE_DIA_10 if ate_o_dia is None else ate_o_dia,
    )


BASE_URL_TESTE = "https://ia.exemplo.test/v1"


def resposta_chat(conteudo: str | None) -> dict:
    """Corpo de resposta de `/chat/completions` com o conteúdo dado."""
    return {"choices": [{"index": 0, "message": {"role": "assistant", "content": conteudo}}]}


class IAExternaFalsa:
    """Configura a IA externa, troca o cliente HTTP por um `httpx.MockTransport` (sem
    internet) e guarda os pedidos e os prompts recebidos."""

    def __init__(self, monkeypatch: pytest.MonkeyPatch, resposta=None, erro=None, status=200):
        self.prompts: list[str] = []
        self.pedidos: list[httpx.Request] = []
        self.resposta = resposta
        self.erro = erro
        self.status = status
        monkeypatch.setenv("IA_BASE_URL", BASE_URL_TESTE)
        monkeypatch.setenv("IA_API_KEY", "chave-de-teste")
        monkeypatch.setenv("IA_MODELO", "modelo-de-teste")
        monkeypatch.setattr(
            feedback,
            "_abrir_cliente",
            lambda: httpx.Client(transport=httpx.MockTransport(self._responder)),
        )

    def _responder(self, request: httpx.Request) -> httpx.Response:
        self.pedidos.append(request)
        self.prompts.append(json.loads(request.content)["messages"][0]["content"])
        if self.erro:
            raise self.erro
        if isinstance(self.resposta, str):
            return httpx.Response(self.status, json=resposta_chat(self.resposta))
        return httpx.Response(self.status, json=self.resposta)


def test_formatacao_brasileira():
    assert formatar_reais(1234.5) == "R$ 1.234,50"
    assert formatar_pct(17.5) == "17,5%"
    assert formatar_pct(20.0) == "20%"


TEXTO_ANDAMENTO = (
    "Até o dia 10, você gastou 135% a mais que nos meses anteriores no mesmo período, "
    "principalmente em Bebidas (R$ 60,00, sem gasto antes). "
    "No ritmo atual, o mês passaria da meta, e a parte da renda no mercado está abaixo da "
    "referência do IBGE."
)

# Gasto dos meses anteriores do dia 1 até o dia 10 (média 170), sem dezembro.
ANTERIORES_ATE_DIA_10 = [g for g in ATE_DIA_10 if g.mes != "2026-12"]


def _frases(texto: str) -> int:
    return texto.count(". ") + 1


def _sem_numeros_dos_cartoes(texto: str) -> None:
    """Os cartões já mostram o gasto do mês, a meta usada e a parte da renda; o texto cita
    categorias, nunca a descrição dos itens da nota."""
    for numero in ("R$ 400,00", "40% da meta", "124%", "5% da renda", "9,5%", "57,5%"):
        assert numero not in texto
    for do_mes in ITENS_DEZEMBRO:
        assert do_mes.nome not in texto
    assert _frases(texto) <= feedback.MAXIMO_FRASES_PERIODO == 2


def test_texto_do_periodo_pelo_codigo():
    perfil = PerfilCasa(adultos=2, criancas=2, meta_mensal=1000, renda_mensal=8000)
    texto = texto_periodo_pelo_codigo(_indicadores(perfil))
    assert texto == TEXTO_ANDAMENTO
    # Curto (até duas frases: o que mudou e o perfil), sem travessões e sem repetir os
    # avisos de `limites` nem os números dos cartões.
    assert _frases(texto) <= feedback.MAXIMO_FRASES_PERIODO
    assert "—" not in texto and "–" not in texto
    assert "nutricionista" not in texto and "calorias" not in texto
    _sem_numeros_dos_cartoes(texto)
    # A renda em reais não aparece nem no texto do código.
    assert "8.000" not in texto


def test_texto_de_mes_fechado_compara_o_gasto_real():
    ind = _indicadores(PerfilCasa(meta_mensal=1000), hoje=date(2027, 1, 5))
    # A categoria citada é a de maior variação em reais (carnes: 100 contra 185), mesmo
    # quando vai na direção contrária do total.
    assert texto_periodo_pelo_codigo(ind) == (
        "Dezembro de 2026 fechou 60% acima da média dos meses anteriores; a maior mudança foi "
        "em Carnes e Proteínas (R$ 100,00, contra R$ 185,00 em média). "
        "O mês ficou dentro da meta."
    )
    acima_da_meta = _indicadores(PerfilCasa(meta_mensal=300), hoje=date(2027, 1, 5))
    assert texto_periodo_pelo_codigo(acima_da_meta).endswith("O mês passou da meta.")
    # Sem perfil, a segunda frase é a dos ultraprocessados.
    sem_perfil = texto_periodo_pelo_codigo(_indicadores(hoje=date(2027, 1, 5)))
    assert sem_perfil.endswith(
        "Os ultraprocessados subiram de 30% para 40% do valor dos alimentos."
    )
    _sem_numeros_dos_cartoes(sem_perfil)


def test_texto_do_mes_em_andamento_so_descreve():
    # Rancho grande no começo, aqui e nos meses anteriores: até o dia 3, comparação justa.
    ate_dia_3 = [
        ate("2026-12", "Carnes e Proteínas", 400.0),
        ate("2026-11", "Carnes e Proteínas", 380.0),
        ate("2026-09", "Carnes e Proteínas", 360.0),
    ]
    perfil = PerfilCasa(meta_mensal=1000, renda_mensal=8000)
    ind = _indicadores(perfil, hoje=date(2026, 12, 3), ate_o_dia=ate_dia_3)
    texto = texto_periodo_pelo_codigo(ind)
    assert texto.startswith(
        "Até o dia 3, você gastou 8% a mais que nos meses anteriores no mesmo período, "
        "principalmente em Carnes e Proteínas (R$ 400,00, contra R$ 370,00 em média)."
    )
    # Sem veredito: nada de acima, abaixo, altas ou projeção.
    frase_do_gasto = texto.split(". ")[0]
    for palavra in ("acima", "abaixo", "alta", "ritmo", "fecharia"):
        assert palavra not in frase_do_gasto
    # Com poucos dias, sem a projeção (estimativa) da meta no texto.
    assert "Você ainda está dentro da meta do mês" in texto
    assert "ritmo" not in texto


def test_texto_do_mes_em_andamento_com_um_mes_anterior():
    linhas = DEZEMBRO + [ln for ln in ANTERIORES if ln.mes == "2026-11"]
    texto = texto_periodo_pelo_codigo(_indicadores(linhas=linhas))
    assert texto == (
        "Até o dia 10, você gastou 208% a mais que no mês anterior no mesmo período, "
        "principalmente em Bebidas (R$ 60,00, sem gasto antes). "
        "Os ultraprocessados caíram de 50% para 40% do valor dos alimentos."
    )


def test_texto_com_variacao_pequena_nao_cita_categoria():
    # Dezembro até o dia 10: 170, igual à média; carnes e lanches mudam só R$ 5,00.
    ate_o_dia = [
        ate("2026-12", "Carnes e Proteínas", 145.0),
        ate("2026-12", "Lanches e Doces", 25.0),
        *ANTERIORES_ATE_DIA_10,
    ]
    texto = texto_periodo_pelo_codigo(_indicadores(ate_o_dia=ate_o_dia))
    assert texto.startswith(
        "Até o dia 10, você gastou quase o mesmo que nos meses anteriores no mesmo período."
    )
    assert "principalmente" not in texto and "R$" not in texto


def test_texto_com_ultraprocessados_estaveis():
    # Dezembro: 30 de 100 em ultraprocessados (30%), igual à média de setembro e novembro.
    linhas = [
        linha("2026-12", "Carnes e Proteínas", IN_NATURA, 70.0),
        linha("2026-12", "Lanches e Doces", ULTRA, 30.0),
        *ANTERIORES,
    ]
    ate_o_dia = [
        ate("2026-12", "Carnes e Proteínas", 70.0),
        ate("2026-12", "Lanches e Doces", 30.0),
        *ANTERIORES_ATE_DIA_10,
    ]
    texto = texto_periodo_pelo_codigo(_indicadores(linhas=linhas, itens=[], ate_o_dia=ate_o_dia))
    assert texto == (
        "Até o dia 10, você gastou 41% a menos que nos meses anteriores no mesmo período, "
        "principalmente em Carnes e Proteínas (R$ 70,00, contra R$ 140,00 em média). "
        "A parte de ultraprocessados nos alimentos ficou estável."
    )


def test_texto_sem_alimentos_identificados_nao_fala_de_ultraprocessados():
    linhas = [
        linha("2026-12", "Limpeza e Higiene", NAO_ALIMENTO, 50.0, eh_alimento=False),
        linha("2026-12", "Utilidades e Outros", NAO_ALIMENTO, 30.0, eh_alimento=False),
        *ANTERIORES,
    ]
    ate_o_dia = [
        ate("2026-12", "Limpeza e Higiene", 50.0),
        ate("2026-12", "Utilidades e Outros", 30.0),
        *ANTERIORES_ATE_DIA_10,
    ]
    texto = texto_periodo_pelo_codigo(_indicadores(linhas=linhas, itens=[], ate_o_dia=ate_o_dia))
    assert texto == (
        "Até o dia 10, você gastou 53% a menos que nos meses anteriores no mesmo período, "
        "principalmente em Carnes e Proteínas (nenhum gasto, contra R$ 140,00 em média)."
    )


def test_texto_so_com_a_renda_cita_a_referencia_do_ibge():
    texto = texto_periodo_pelo_codigo(_indicadores(PerfilCasa(renda_mensal=8000)))
    assert texto.endswith("A parte da renda no mercado está abaixo da referência do IBGE.")
    _sem_numeros_dos_cartoes(texto)


def test_texto_sem_perfil_e_sem_meses_anteriores():
    texto = texto_periodo_pelo_codigo(_indicadores(linhas=DEZEMBRO))
    # Sem comparação: vai direto ao que mais pesou, por categoria (nunca "Biscoito").
    assert texto == (
        "O que mais pesou foi Carnes e Proteínas, com 25% do gasto. "
        "Entre os ultraprocessados, pesou mais Lanches e Doces."
    )
    assert "comparar" not in texto
    for palavra in ("média", "meta", "renda"):
        assert palavra not in texto
    _sem_numeros_dos_cartoes(texto)


def test_texto_com_banco_vazio_e_so_nao_identificado():
    vazio = feedback_periodo(_indicadores(linhas=[], itens=[]), usar_ia=True)
    assert vazio.texto == "Ainda não há notas em dezembro de 2026."
    assert vazio.origem.value == "codigo"

    so_nao_id = [ln for ln in DEZEMBRO if ln.categoria_financeira.value == "Não identificado"]
    texto = texto_periodo_pelo_codigo(_indicadores(linhas=so_nao_id, itens=[]))
    assert texto == "Os itens do mês ainda não foram identificados."


def test_sem_chave_o_texto_e_do_codigo():
    resultado = feedback_periodo(_indicadores(), usar_ia=True)
    assert resultado.origem.value == "codigo"
    assert resultado.texto == texto_periodo_pelo_codigo(_indicadores())


def test_renda_em_reais_nunca_vai_no_prompt(monkeypatch):
    ia = IAExternaFalsa(monkeypatch, erro=RuntimeError("sem rede"))
    perfil = PerfilCasa(renda_mensal=RENDA, pessoas=3, meta_mensal=900)

    feedback_periodo(_indicadores(perfil), usar_ia=True)

    assert len(ia.prompts) == 1
    prompt = ia.prompts[0]
    # Nem o valor da renda, em nenhum formato, nem o nome do campo.
    for formato in ("7654", "7.654", "7,654", "7 654"):
        assert formato not in prompt
    assert "renda_mensal" not in prompt


def test_prompt_nao_tem_itens_nem_valores_que_permitam_estimar_a_renda(monkeypatch):
    """O prompt leva só o texto do código e o contexto enxuto: nada de nomes de itens, da
    meta, das pessoas, do percentual da renda nem do gasto total do mês."""
    ia = IAExternaFalsa(monkeypatch, erro=RuntimeError("sem rede"))
    perfil = PerfilCasa(renda_mensal=RENDA, pessoas=3, meta_mensal=900)
    ind = _indicadores(perfil)

    feedback_periodo(ind, usar_ia=True)

    prompt = ia.prompts[0]
    for nome in ("Picanha", "Biscoito", "Banana", "Detergente", "Refrigerante", "Panela"):
        assert nome not in prompt
    renda = ind.financeiro.parte_renda
    assert renda is not None and ind.financeiro.uso_meta is not None
    proibidos = {
        formatar_pct(renda.percentual),  # com o gasto, daria a renda
        f"{renda.percentual}",
        "900",  # meta
        f"{ind.financeiro.total_itens:.1f}",  # gasto do mês: com o percentual, a renda
        formatar_reais(ind.financeiro.total_itens),
    }
    for texto in proibidos:
        assert texto not in prompt, texto
    for campo in ("parte_renda", "uso_meta", "gasto_por_pessoa", "pessoas", "maiores_itens"):
        assert campo not in prompt, campo
    assert "Contexto:" in prompt and "perfil_tem_renda" in prompt


ORIGINAL_CONFERENCIA = (
    "Dezembro de 2026 fechou 209% acima da média dos meses anteriores, principalmente em "
    "Carnes (R$ 100,00, contra R$ 20,00 em média). Os ultraprocessados ficaram estáveis."
)


@pytest.mark.parametrize(
    "reescrita",
    [
        "Dezembro de 2026 ficou 209% acima do registrado nos meses anteriores, com alta em "
        "Carnes (R$ 100,00 contra R$ 20,00). Os ultraprocessados seguiram estáveis.",
        "O gasto de dezembro de 2026 subiu 209%, com alta em Carnes (R$ 100,00, antes R$ 20,00 "
        "em média). A parte de ultraprocessados ficou muito próxima da média, dentro do usual.",
    ],
)
def test_conferencia_aceita_comparacoes_neutras(reescrita):
    assert feedback.motivo_recusa_texto_ia(reescrita, ORIGINAL_CONFERENCIA) is None


@pytest.mark.parametrize(
    "termo",
    ["ótima", "excelente", "altíssimo", "preocupantes", "exagerou", "péssimas", "saudáveis"],
)
def test_conferencia_recusa_flexoes_de_julgamento(termo):
    reescrita = ORIGINAL_CONFERENCIA.replace("Os ultraprocessados", f"Uma marca {termo}: os ultra")
    assert feedback.motivo_recusa_texto_ia(reescrita, ORIGINAL_CONFERENCIA) == (
        "termo de veredito que o texto do código não tem"
    )


def test_conferencia_recusa_numero_por_extenso_a_mais_com_todos_os_numeros():
    reescrita = ORIGINAL_CONFERENCIA.replace("Os ultraprocessados", "Foram duas compras; os")
    assert feedback.motivo_recusa_texto_ia(reescrita, ORIGINAL_CONFERENCIA) == (
        "número por extenso"
    )


@pytest.mark.parametrize(
    "resposta, motivo",
    [
        (
            "Até o dia 10, você gastou cem por cento a mais e passou muito da meta.",
            "texto da IA com número por extenso e veredito novo",
        ),
        (
            "Até o dia 10, você gastou 135% a mais, principalmente em Bebidas (R$ 60,00).",
            "faltam números do original (30% e 40%)",
        ),
        (REESCRITO + " " + REESCRITO + " Vale lembrar que o mês ainda não acabou." * 3, "longo"),
        (
            REESCRITO.replace("maior", "excessivamente maior"),
            "termo de veredito que o original não tem",
        ),
    ],
)
def test_conferencia_recusa_reescrita_que_muda_o_sentido(monkeypatch, resposta, motivo):
    IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": resposta}))
    resultado = feedback_periodo(_indicadores(), usar_ia=True)
    assert resultado.origem.value == "codigo", motivo
    assert resultado.texto == texto_periodo_pelo_codigo(_indicadores())


def test_com_ia_configurada_o_texto_e_reescrito(monkeypatch):
    base = texto_periodo_pelo_codigo(_indicadores())
    IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": REESCRITO}))
    assert "135%" in base and "R$ 60,00" in base

    resultado = feedback_periodo(_indicadores(), usar_ia=True)
    assert resultado.origem.value == "ia_externa"
    assert resultado.texto == REESCRITO


def test_sem_usar_ia_a_ia_externa_nunca_e_chamada(monkeypatch):
    ia = IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": REESCRITO}))
    resultado = feedback_periodo(_indicadores())
    assert resultado.origem.value == "codigo"
    assert ia.prompts == []


def test_texto_reescrito_fica_no_cache(monkeypatch):
    ia = IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": REESCRITO}))

    primeira = feedback_periodo(_indicadores(), usar_ia=True)
    segunda = feedback_periodo(_indicadores(), usar_ia=True)
    assert len(ia.prompts) == 1
    assert primeira == segunda
    assert segunda.origem.value == "ia_externa"

    # Números diferentes (perfil novo): hash novo, nova reescrita.
    feedback_periodo(_indicadores(PerfilCasa(meta_mensal=1000)), usar_ia=True)
    assert len(ia.prompts) == 2
    # Outro modelo, outro serviço (URL base) ou outra versão do prompt: também refaz.
    monkeypatch.setenv("IA_MODELO", "outro-modelo")
    feedback_periodo(_indicadores(), usar_ia=True)
    assert len(ia.prompts) == 3
    monkeypatch.setenv("IA_BASE_URL", "https://outro.exemplo.test/v1")
    feedback_periodo(_indicadores(), usar_ia=True)
    assert len(ia.prompts) == 4
    monkeypatch.setattr(feedback, "VERSAO_PROMPT_REESCRITA", "versao-nova")
    feedback_periodo(_indicadores(), usar_ia=True)
    assert len(ia.prompts) == 5


def test_falha_da_ia_nao_fica_no_cache(monkeypatch):
    ia = IAExternaFalsa(monkeypatch, erro=httpx.ConnectTimeout("tempo esgotado"))
    assert feedback_periodo(_indicadores(), usar_ia=True).origem.value == "codigo"
    ia.erro = None
    ia.resposta = json.dumps({"texto": REESCRITO})
    assert feedback_periodo(_indicadores(), usar_ia=True).texto == REESCRITO
    assert len(ia.prompts) == 2


def test_reescrita_recusada_fica_no_cache_e_nao_chama_a_ia_de_novo(monkeypatch):
    ia = IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": "Você gastou R$ 999,00."}))
    for _ in range(3):  # cada abertura do Resumo
        resultado = feedback_periodo(_indicadores(), usar_ia=True)
        assert resultado.origem.value == "codigo"
        assert resultado.texto == texto_periodo_pelo_codigo(_indicadores())
    assert len(ia.prompts) == 1


def test_chave_do_cache_e_estavel():
    dados = _indicadores().model_dump(mode="json")
    texto = texto_periodo_pelo_codigo(_indicadores())
    chave = feedback.chave_reescrita(texto, dados, "um mês")
    invertido = dict(reversed(list(dados.items())))
    assert feedback.chave_reescrita(texto, invertido, "um mês") == chave
    assert len(chave) == 64


@pytest.mark.parametrize(
    "resposta",
    [
        json.dumps({"texto": "Você gastou R$ 999,00 em dezembro."}),  # número inventado
        "texto livre, sem JSON",
        json.dumps({"outro": "campo"}),
        json.dumps({"texto": ""}),
        None,  # mensagem sem conteúdo
        {"erro": "sem choices"},  # envelope fora do padrão
        {"choices": []},
    ],
    ids=[
        "numero-inventado",
        "sem-json",
        "sem-campo",
        "vazio",
        "sem-conteudo",
        "sem-choices",
        "choices-vazio",
    ],
)
def test_resposta_invalida_da_ia_volta_para_o_texto_do_codigo(monkeypatch, resposta):
    ia = IAExternaFalsa(monkeypatch, resposta=resposta)
    if resposta is None:
        ia.resposta = resposta_chat(None)
    resultado = feedback_periodo(_indicadores(), usar_ia=True)
    assert resultado.origem.value == "codigo"


def test_status_de_erro_da_ia_volta_para_o_texto_do_codigo(monkeypatch):
    IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": REESCRITO}), status=429)
    assert feedback_periodo(_indicadores(), usar_ia=True).origem.value == "codigo"


def test_pedido_segue_o_padrao_compativel_com_a_openai(monkeypatch):
    ia = IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": REESCRITO}))
    monkeypatch.setenv("IA_BASE_URL", BASE_URL_TESTE + "/")  # barra no fim é ignorada
    feedback_periodo(_indicadores(), usar_ia=True)

    (pedido,) = ia.pedidos
    assert pedido.method == "POST"
    assert str(pedido.url) == BASE_URL_TESTE + "/chat/completions"
    assert pedido.headers["authorization"] == "Bearer chave-de-teste"
    corpo = json.loads(pedido.content)
    assert corpo["model"] == "modelo-de-teste"
    formato = corpo["response_format"]
    assert formato["type"] == "json_schema"
    assert formato["json_schema"]["schema"]["required"] == ["texto"]


@pytest.mark.parametrize(
    "variavel, valor",
    [
        ("IA_BASE_URL", ""),
        ("IA_API_KEY", ""),
        ("IA_API_KEY", "sua_chave_aqui"),
        ("IA_MODELO", ""),
    ],
    ids=["sem-url", "sem-chave", "chave-de-exemplo", "sem-modelo"],
)
def test_configuracao_incompleta_nao_chama_a_ia_externa(monkeypatch, variavel, valor):
    ia = IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": REESCRITO}))
    monkeypatch.setenv(variavel, valor)
    resultado = feedback_periodo(_indicadores(), usar_ia=True)
    assert resultado.origem.value == "codigo"
    assert ia.pedidos == []


def test_falha_da_ia_volta_para_o_texto_do_codigo(monkeypatch):
    IAExternaFalsa(monkeypatch, erro=TimeoutError())
    resultado = feedback_periodo(_indicadores(), usar_ia=True)
    assert resultado.origem.value == "codigo"
    assert resultado.texto == texto_periodo_pelo_codigo(_indicadores())


def _nota(*itens):
    return [
        {
            "nome_padronizado": f"Item {i}",
            "valor_total": valor,
            "eh_alimento": alimento,
            "categoria_financeira": categoria,
            "classificacao_nutricional": nova,
        }
        for i, (valor, alimento, categoria, nova) in enumerate(itens)
    ]


NI = "Não identificado"
NA = "Não aplicável (Não alimento)"


@pytest.mark.parametrize(
    ("itens", "esperado"),
    [
        (
            _nota(
                (40.0, True, "Carnes e Proteínas", ULTRA),
                (30.0, True, "Lanches e Doces", ULTRA),
                (5.0, True, "Bebidas", ULTRA),
                (25.0, True, "Hortifruti", IN_NATURA),
            ),
            "A parte de ultraprocessados ficou alta, puxada por Carnes e Proteínas e por "
            "Lanches e Doces.",
        ),
        (
            _nota((30.0, True, "Bebidas", ULTRA), (70.0, True, "Hortifruti", IN_NATURA)),
            "A parte de ultraprocessados pede atenção, puxada por Bebidas.",
        ),
        (
            _nota((10.0, True, "Bebidas", ULTRA), (90.0, True, "Hortifruti", IN_NATURA)),
            "A parte de ultraprocessados ficou baixa, e o pouco que houve veio de Bebidas.",
        ),
        (
            _nota((10.0, True, "Hortifruti", IN_NATURA), (5.0, False, "Limpeza e Higiene", NA)),
            "Nenhum alimento desta nota é ultraprocessado.",
        ),
        (
            _nota((10.0, False, "Limpeza e Higiene", NA), (5.0, False, "Limpeza e Higiene", NA)),
            "Nota sem alimentos, então não há parte de ultraprocessados.",
        ),
        (
            _nota((10.0, True, NI, NI), (5.0, False, "Limpeza e Higiene", NA)),
            "Nenhum alimento foi identificado com certeza, então a parte de ultraprocessados "
            "fica sem cálculo.",
        ),
        (
            _nota((10.0, True, NI, NI), (5.0, True, NI, NI)),
            "O modelo não teve certeza sobre nenhum item desta nota.",
        ),
        (
            _nota(
                (30.0, True, "Bebidas", ULTRA),
                (70.0, True, "Hortifruti", IN_NATURA),
                (8.0, True, NI, NI),
                (4.0, True, NI, NI),
            ),
            "A parte de ultraprocessados pede atenção, puxada por Bebidas. "
            "2 itens ficaram sem identificação e estão fora dessa conta.",
        ),
        (
            _nota((9.0, True, "Bebidas", ULTRA)),
            "Nota de um item só, de Bebidas, e ele é ultraprocessado.",
        ),
        (
            _nota((9.0, True, "Hortifruti", IN_NATURA)),
            "Nota de um item só, de Hortifruti, e ele não é ultraprocessado.",
        ),
        (
            _nota((9.0, False, "Limpeza e Higiene", NA)),
            "Nota de um item só, de Limpeza e Higiene, que não é alimento.",
        ),
        (
            _nota((9.0, True, NI, NI)),
            "Nota de um item só, que o modelo não identificou com certeza.",
        ),
    ],
    ids=[
        "alta-duas-categorias",
        "atencao",
        "boa",
        "sem-ultra",
        "sem-alimentos",
        "alimentos-nao-identificados",
        "tudo-nao-identificado",
        "com-nao-identificados",
        "um-item-ultra",
        "um-item-in-natura",
        "um-item-nao-alimento",
        "um-item-nao-identificado",
    ],
)
def test_frase_da_nota_interpreta_sem_repetir_numeros(itens, esperado):
    texto = feedback_nota(itens).texto
    assert texto == esperado
    # Não repete o total, o percentual nem a descrição dos itens (que ficam na faixa).
    assert "R$" not in texto and "%" not in texto and "Item " not in texto


def test_frase_da_nota_nunca_usa_a_ia_externa(monkeypatch):
    ia = IAExternaFalsa(monkeypatch, resposta=json.dumps({"texto": "Outra frase."}))
    resultado = feedback_nota(
        _nota((9.0, True, "Bebidas", ULTRA), (1.0, True, "Hortifruti", IN_NATURA))
    )
    assert resultado.origem.value == "codigo"
    assert ia.prompts == []


def test_prompt_esta_em_prompts_py():
    # O feedback usa o prompt de prompts.py, nunca um texto próprio.
    assert feedback.montar_prompt_reescrita.__module__ == "modules.ai_categorizer.prompts"


def test_prompt_pede_o_mesmo_tamanho_do_texto(monkeypatch):
    ia = IAExternaFalsa(monkeypatch, erro=RuntimeError())
    feedback_periodo(_indicadores(), usar_ia=True)
    (periodo,) = ia.prompts
    assert "no máximo 2 frases" in periodo
    assert "sem travessões" in periodo


def test_texto_sem_comparacao_nao_repete_a_categoria():
    # Dezembro sem meses anteriores: Lanches e Doces lidera e também é o ultraprocessado.
    linhas = [
        linha("2026-12", "Lanches e Doces", ULTRA, 80.0),
        linha("2026-12", "Hortifruti", IN_NATURA, 20.0),
    ]
    itens = [
        item("Biscoito", "Lanches e Doces", ULTRA, 80.0),
        item("Banana", "Hortifruti", IN_NATURA, 20.0),
    ]
    texto = texto_periodo_pelo_codigo(_indicadores(linhas=linhas, itens=itens))
    assert texto == (
        "O que mais pesou foi Lanches e Doces, com 80% do gasto. "
        "Entre os ultraprocessados, essa categoria também foi a que mais pesou."
    )
