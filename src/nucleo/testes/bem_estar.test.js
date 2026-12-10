// Núcleo 5, critério 3 (Bem-estar): o medidor novo, de 0 a 100, com os ganchos
// do começo do mês (mesa, dívida do cartão, coisa quebrada sem conserto) e o
// dos resultados (variacaoBemEstar), dentro do teto de ±20 do mês, como a
// saúde (plano da etapa 5). Os minijogos que mexem nele vêm depois.
import { describe, expect, it } from "vitest";
import { LIMITE_VARIACAO_BEM_ESTAR_MES } from "../contrato/index.js";
import { bemEstarNoComecoDoMes, faixaDoBemEstar, pesoDasParcelas } from "../regras/bem_estar.js";
import { aplicarResultado, avancarSemana, fecharMes, iniciarMes, iniciarPartida, inicioDoProximoMes } from "../regras/mes.js";
import { BEM_ESTAR_INICIAL, VALORES_DO_BEM_ESTAR } from "../regras/valores_do_bem_estar.js";

function inicio(mudanca = {}) {
  const base = {
    mes: 2,
    semente: 5,
    saldoCentavos: 0,
    saude: 70,
    energia: 100,
    reservaCentavos: 0,
    dividaCartaoCentavos: 0,
    parceladoCentavos: 0,
    parcelaCentavos: 0,
    encargosCartaoCentavos: 0,
    ...mudanca,
  };
  return { dividaOriginalCentavos: base.dividaCartaoCentavos + base.parceladoCentavos, ...base };
}

const resultado = (variacaoBemEstar, mudanca = {}) => ({
  minijogo: "ferias",
  variacaoDinheiroCentavos: 0,
  variacaoSaude: 0,
  ...(variacaoBemEstar === undefined ? {} : { variacaoBemEstar }),
  itens: [],
  resumo: "Passeio da família.",
  ...mudanca,
});

function ok(aplicado) {
  expect(aplicado.erros).toBeUndefined();
  expect(aplicado.ok).toBe(true);
  return aplicado.mes;
}

describe("valores do bem-estar", () => {
  it("começa em 60, com os efeitos do começo do mês e a origem de cada um", () => {
    expect(BEM_ESTAR_INICIAL).toBe(60);
    expect(iniciarPartida({ semente: 1 }).bemEstar).toBe(60);
    expect(VALORES_DO_BEM_ESTAR.mesa.valor).toBe(2);
    expect(VALORES_DO_BEM_ESTAR.rotativo.valor).toBe(-4);
    expect(VALORES_DO_BEM_ESTAR.parcelas).toMatchObject({ valor: -1, aCadaCentavos: 50000, maximo: 4 });
    expect(VALORES_DO_BEM_ESTAR.tendencia).toMatchObject({ alvo: 60, pontosBase: 1000 });
    expect(VALORES_DO_BEM_ESTAR.quebrado.valor).toBe(-2);
    expect(VALORES_DO_BEM_ESTAR.quebrado.maximo).toBe(3);
    for (const valor of Object.values(VALORES_DO_BEM_ESTAR)) expect(valor.origem.length).toBeGreaterThan(30);
  });

  it("faixas como as da saúde: baixo, médio e alto", () => {
    expect([0, 39, 40, 69, 70, 100].map(faixaDoBemEstar)).toEqual(["baixo", "baixo", "medio", "medio", "alto", "alto"]);
    expect(() => faixaDoBemEstar(101)).toThrow(RangeError);
  });
});

describe("bem-estar no começo do mês", () => {
  const plano = (parcelaCentavos) => ({ id: "ancora-mesa", parcelaCentavos });
  it.each([
    ["nada", {}, { tendencia: 0, casa: 0, divida: 0, quebrados: 0, total: 0 }],
    ["mesa", { melhorias: ["ancora-mesa"] }, { tendencia: 0, casa: 2, divida: 0, quebrados: 0, total: 2 }],
    ["outras melhorias, sem a mesa", { melhorias: ["ancora-fogao", "ancora-cama"] }, { tendencia: 0, casa: 0, divida: 0, quebrados: 0, total: 0 }],
    ["rotativo", { dividaCartaoCentavos: 1000 }, { tendencia: 0, casa: 0, divida: -4, quebrados: 0, total: -4 }],
    ["rotativo e parcelas: só o rotativo", { dividaCartaoCentavos: 1000, parceladoCentavos: 5000, parcelaCentavos: 900 }, { tendencia: 0, casa: 0, divida: -4, quebrados: 0, total: -4 }],
    ["parcelamento da fatura pequeno", { parceladoCentavos: 5000, parcelaCentavos: 900 }, { tendencia: 0, casa: 0, divida: -1, quebrados: 0, total: -1 }],
    ["plano da casa pequeno (a horta)", { parcelamentosDaCasa: [plano(2570)] }, { tendencia: 0, casa: 0, divida: -1, quebrados: 0, total: -1 }],
    ["duas coisas quebradas", { quebradosSemConserto: 2 }, { tendencia: 0, casa: 0, divida: 0, quebrados: -4, total: -4 }],
  ])("%s", (_nome, estado, esperado) => {
    const base = { bemEstar: 60, melhorias: [], dividaCartaoCentavos: 0, parceladoCentavos: 0, parcelaCentavos: 0, parcelamentosDaCasa: [], quebradosSemConserto: 0 };
    expect(bemEstarNoComecoDoMes({ ...base, ...estado })).toEqual(esperado);
  });

  // Revisão do PR #20, achado 7: a parcela pesa pela parte da renda que ela
  // come (-1 a cada R$ 500,00 de parcela no mês, de 1 a 4), e o medidor volta
  // 10% para 60 todo mês, antes dos efeitos, para não saturar.
  it.each([
    [1, -1],
    [50000, -1],
    [50001, -2],
    [150000, -3],
    [150001, -4],
    [900000, -4],
  ])("parcela de %i centavos no mês: %i", (parcelaDoMes, divida) => {
    const base = { bemEstar: 60, melhorias: [], dividaCartaoCentavos: 0, parcelaCentavos: 0, quebradosSemConserto: 0 };
    const naFatura = bemEstarNoComecoDoMes({ ...base, parceladoCentavos: parcelaDoMes * 12, parcelaCentavos: parcelaDoMes, parcelamentosDaCasa: [] });
    expect(naFatura.divida).toBe(divida);
    const emDoisPlanos = [plano(Math.ceil(parcelaDoMes / 2)), { ...plano(Math.floor(parcelaDoMes / 2)), id: "ancora-cama" }].filter((p) => p.parcelaCentavos > 0);
    expect(bemEstarNoComecoDoMes({ ...base, parceladoCentavos: 0, parcelamentosDaCasa: emDoisPlanos }).divida).toBe(divida);
  });

  it.each([
    [100, -4],
    [95, -3],
    [70, -1],
    [69, 0],
    [60, 0],
    [51, 0],
    [50, 1],
    [0, 6],
  ])("bem-estar %i: a volta para 60 é %i", (bemEstar, tendencia) => {
    const base = { melhorias: [], dividaCartaoCentavos: 0, parceladoCentavos: 0, parcelaCentavos: 0, parcelamentosDaCasa: [], quebradosSemConserto: 0 };
    expect(bemEstarNoComecoDoMes({ ...base, bemEstar })).toMatchObject({ tendencia, total: tendencia });
  });

  it("com a mesa e sem dívida, o bem-estar sobe, mas para antes de 100 (não satura)", () => {
    let mes = iniciarMes(inicio({ melhorias: ["ancora-mesa"] }));
    const vistos = [];
    for (let i = 0; i < 36; i += 1) {
      vistos.push(mes.bemEstar);
      mes = iniciarMes(inicioDoProximoMes(fecharMes(mes)));
    }
    expect(Math.max(...vistos)).toBeLessThan(90);
    expect(vistos.at(-1)).toBeGreaterThan(70);
    expect(vistos.slice(-12).every((v) => v === vistos.at(-1))).toBe(true);
  });

  it("no mês: a mesa sobe e a dívida desce, contando no teto do mês", () => {
    const mes = iniciarMes(inicio({ bemEstar: 50, melhorias: ["ancora-mesa"], parceladoCentavos: 10000, parcelaCentavos: 1500 }));
    expect(mes.bemEstarInicial).toBe(50);
    expect(mes.bemEstarNoComecoDoMes).toEqual({ tendencia: 1, casa: 2, divida: -1, quebrados: 0 });
    expect(mes.bemEstar).toBe(52);
    expect(mes.variacaoBemEstarDoMes).toBe(2);
    const comQuebra = iniciarMes(inicio({ bemEstar: 50, quebradosSemConserto: 3 }));
    expect([comQuebra.bemEstar, comQuebra.variacaoBemEstarDoMes]).toEqual([45, -5]);
  });

  it("sem bem-estar no início, é o inicial (60), e sem coisas quebradas, zero", () => {
    const mes = iniciarMes(inicio());
    expect([mes.bemEstar, mes.quebradosSemConserto]).toEqual([60, 0]);
  });

  it("recusa bem-estar fora da escala e coisas quebradas fora de 0 a 3", () => {
    expect(() => iniciarMes(inicio({ bemEstar: 101 }))).toThrow("inicioDoMes.bemEstar");
    expect(() => iniciarMes(inicio({ bemEstar: 1.5 }))).toThrow("inicioDoMes.bemEstar");
    expect(() => iniciarMes(inicio({ quebradosSemConserto: 4 }))).toThrow("inicioDoMes.quebradosSemConserto");
  });

  it("o bem-estar não sai da escala: em 1, a dívida leva a 0, e só o aplicado de fato conta", () => {
    // Em 1: a volta para 60 dá +5, o rotativo tira 4 e três coisas quebradas, 6: pedido -5, aplicado -1.
    const mes = iniciarMes(inicio({ bemEstar: 1, dividaCartaoCentavos: 1000, quebradosSemConserto: 3 }));
    expect([mes.bemEstar, mes.variacaoBemEstarDoMes]).toEqual([0, -1]);
  });
});

describe("bem-estar pelos resultados", () => {
  it("sem variacaoBemEstar, o resultado vale 0 e é aceito como antes", () => {
    const mes = ok(aplicarResultado(iniciarMes(inicio()), resultado(undefined)));
    expect(mes.bemEstar).toBe(60);
    expect(mes.resultados[0]).toMatchObject({ variacaoBemEstar: 0, variacaoBemEstarAplicada: 0 });
  });

  it("a variação entra no mês, em qualquer semana", () => {
    let mes = ok(aplicarResultado(iniciarMes(inicio()), resultado(7)));
    mes = ok(aplicarResultado(ok(avancarSemana(mes)), resultado(-3)));
    expect(mes.bemEstar).toBe(64);
    expect(mes.variacaoBemEstarDoMes).toBe(4);
  });

  it("teto de ±20 no mês, com o começo do mês dentro dele, e o corte aparece no balanço", () => {
    let mes = iniciarMes(inicio({ melhorias: ["ancora-mesa"] }));
    for (let i = 0; i < 3; i += 1) mes = ok(aplicarResultado(mes, resultado(10)));
    expect(mes.bemEstar).toBe(60 + LIMITE_VARIACAO_BEM_ESTAR_MES);
    expect(mes.resultados.map((r) => r.variacaoBemEstarAplicada)).toEqual([10, 8, 0]);
    const b = fecharMes(mes);
    expect(b).toMatchObject({ bemEstarInicial: 60, bemEstarFinal: 80, variacaoBemEstarDoMes: 20, bemEstarCortadoPeloTeto: 12, faixaBemEstar: "alto" });
    let ruim = iniciarMes(inicio({ dividaCartaoCentavos: 1000 }));
    for (let i = 0; i < 3; i += 1) ruim = ok(aplicarResultado(ruim, resultado(-10)));
    expect(fecharMes(ruim)).toMatchObject({ bemEstarFinal: 40, variacaoBemEstarDoMes: -20, bemEstarCortadoPeloTeto: -14 });
  });

  it("o balanço traz o que mais pesou no bem-estar e o começo do mês", () => {
    let mes = iniciarMes(inicio({ quebradosSemConserto: 1 }));
    mes = ok(aplicarResultado(mes, resultado(5, { resumo: "Cortou a grama." })));
    mes = ok(aplicarResultado(mes, resultado(-8, { minijogo: "tabuleiro-de-financas", resumo: "Fez hora extra." })));
    const b = fecharMes(mes);
    expect(b.oQuePesou.bemEstar).toEqual([
      { minijogo: "tabuleiro-de-financas", resumo: "Fez hora extra.", variacao: -8 },
      { minijogo: "ferias", resumo: "Cortou a grama.", variacao: 5 },
    ]);
    expect(b.bemEstarNoComecoDoMes).toEqual({ tendencia: 0, casa: 0, divida: 0, quebrados: -2 });
  });

  it("o mês seguinte herda o bem-estar e as coisas quebradas; o teto do mês recomeça", () => {
    let mes = iniciarMes(inicio({ quebradosSemConserto: 1 }));
    for (let i = 0; i < 2; i += 1) mes = ok(aplicarResultado(mes, resultado(10)));
    const proximo = inicioDoProximoMes(fecharMes(mes));
    expect([proximo.bemEstar, proximo.quebradosSemConserto]).toEqual([78, 1]);
    const seguinte = iniciarMes(proximo);
    // 78: a volta para 60 tira 1 e a coisa quebrada, 2.
    expect([seguinte.bemEstar, seguinte.variacaoBemEstarDoMes]).toEqual([75, -3]);
  });
});

describe("o teto do mês conta só o que entrou de fato (revisão do PR #20, achado 4)", () => {
  it("com o medidor em 100, dois +10 não gastam o teto e o mês não cai mais de 20", () => {
    let mes = iniciarMes(inicio({ bemEstar: 100 }));
    for (const v of [10, 10, -10, -10, -10, -10]) mes = ok(aplicarResultado(mes, resultado(v)));
    expect(mes.resultados.slice(2).map((r) => r.variacaoBemEstarAplicada)).toEqual([-10, -10, 0, 0]);
    const b = fecharMes(mes);
    expect(b.variacaoBemEstarDoMes).toBe(-LIMITE_VARIACAO_BEM_ESTAR_MES);
    expect(b.bemEstarFinal).toBe(b.bemEstarInicial - LIMITE_VARIACAO_BEM_ESTAR_MES);
  });

  it("perto de 100, o +10 aplica só o que cabe na escala e o resto aparece como cortado", () => {
    const mes = iniciarMes(inicio({ bemEstar: 95 }));
    const antes = mes.bemEstar;
    expect(antes).toBeGreaterThan(90);
    const depois = ok(aplicarResultado(mes, resultado(10)));
    expect(depois.bemEstar).toBe(100);
    expect(depois.resultados[0]).toMatchObject({ variacaoBemEstar: 10, variacaoBemEstarAplicada: 100 - antes });
    expect(depois.variacaoBemEstarDoMes).toBe(mes.variacaoBemEstarDoMes + 100 - antes);
    expect(fecharMes(depois).bemEstarCortadoPeloTeto).toBe(10 - (100 - antes));
  });

  it("com o medidor em 0, dois -10 não gastam o teto e o mês não sobe mais de 20", () => {
    let mes = iniciarMes(inicio({ bemEstar: 0 }));
    const comeco = mes.bemEstar;
    for (const v of [-10, -10, 10, 10, 10, 10]) mes = ok(aplicarResultado(mes, resultado(v)));
    const b = fecharMes(mes);
    expect(b.bemEstarFinal - b.bemEstarInicial).toBe(b.variacaoBemEstarDoMes);
    expect(b.variacaoBemEstarDoMes).toBe(LIMITE_VARIACAO_BEM_ESTAR_MES);
    expect(b.bemEstarFinal).toBeLessThanOrEqual(comeco + LIMITE_VARIACAO_BEM_ESTAR_MES);
  });
});

describe("o peso das parcelas tem piso e teto", () => {
  it("qualquer parcela pesa pelo menos 1 ponto, mesmo com o valor do mês zerado", () => {
    expect(pesoDasParcelas(0)).toBe(-1);
    expect(pesoDasParcelas(1)).toBe(-1);
  });
});
