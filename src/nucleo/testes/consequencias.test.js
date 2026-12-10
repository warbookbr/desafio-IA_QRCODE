// Núcleo 3, critérios 1 a 8 e parte do 9: juros do cartão, reserva de
// emergência, imprevistos e energia pela saúde (plano da etapa 3).
import { describe, expect, it } from "vitest";
import { CESTA_DE_REFERENCIA_CENTAVOS } from "../regras/equilibrio_da_saude.js";
import {
  energiaPelaSaude,
  fecharNegativo,
  jurosDoCartao,
  jurosDoParcelado,
  parcelaDoParcelamento,
  partidasQueCabem,
  percentual,
  rendimentoDaReserva,
} from "../regras/consequencias.js";
import {
  aplicarImprevisto,
  aplicarResultado,
  avancarSemana,
  fecharMes,
  guardarNaReserva,
  iniciarMes,
  inicioDoProximoMes,
} from "../regras/mes.js";
import { VALORES_DAS_CONSEQUENCIAS } from "../regras/valores_das_consequencias.js";
import { VALORES_DO_MES, totalContasCentavos } from "../regras/valores_do_mes.js";

const RENDA = VALORES_DO_MES.renda.valorCentavos;
const CONTAS = totalContasCentavos(VALORES_DO_MES);
const SOBRA = RENDA - CONTAS;

/** Início do mês; sem dizer o contrário, a dívida original é a dívida que está no cartão. */
function inicio(mudanca = {}) {
  const base = {
    mes: 2,
    semente: 31,
    saldoCentavos: 0,
    saude: 60,
    energia: 80,
    reservaCentavos: 0,
    dividaCartaoCentavos: 0,
    parceladoCentavos: 0,
    parcelaCentavos: 0,
    encargosCartaoCentavos: 0,
    ...mudanca,
  };
  return { dividaOriginalCentavos: base.dividaCartaoCentavos + base.parceladoCentavos, ...base };
}

const resultado = (variacaoDinheiroCentavos, mudanca = {}) => ({
  minijogo: "compras-em-cartoes",
  variacaoDinheiroCentavos,
  variacaoSaude: 0,
  itens: [],
  resumo: "Compras do mês.",
  ...mudanca,
});

function ok(aplicado) {
  expect(aplicado.erros).toBeUndefined();
  expect(aplicado.ok).toBe(true);
  return aplicado.mes;
}

/** Mês que termina com `saldoFinal` de saldo, a partir do início dado. */
function mesTerminandoEm(saldoFinal, mudanca = {}) {
  const mes = iniciarMes(inicio(mudanca));
  return ok(aplicarResultado(mes, resultado(saldoFinal - mes.saldoCentavos)));
}

describe("valores das consequências", () => {
  it("rotativo a 15% ao mês, reserva a 0,7% ao mês, energia 60/80/100 e partida de 20, com nome e origem", () => {
    const v = VALORES_DAS_CONSEQUENCIAS;
    expect(v.jurosCartao.pontosBase).toBe(1500);
    expect(v.rendimentoReserva.pontosBase).toBe(70);
    expect(v.jurosParcelado.pontosBase).toBe(950);
    expect(v.parcelasDoParcelamento.valor).toBe(12);
    expect(v.tetoDeEncargos.pontosBase).toBe(10000);
    expect(v.jurosParcelado.origem).toMatch(/25478/);
    expect(v.tetoDeEncargos.origem).toMatch(/14\.690/);
    expect(v.energiaPorFaixa.valores).toEqual({ ruim: 60, regular: 80, boa: 100 });
    expect(v.custoEnergiaPartida.valor).toBe(20);
    for (const valor of Object.values(v)) {
      expect(valor.nome.trim()).not.toBe("");
      expect(valor.origem.length).toBeGreaterThan(20);
    }
    expect(v.jurosCartao.origem).toMatch(/25477/);
    expect(v.rendimentoReserva.origem).toMatch(/195/);
    expect(Object.isFrozen(v)).toBe(true);
    expect(Object.isFrozen(v.energiaPorFaixa.valores)).toBe(true);
  });
});

describe("juros do cartão e rendimento da reserva, em centavos inteiros", () => {
  it("juros de 15%, arredondados para cima ao centavo", () => {
    expect(jurosDoCartao(0)).toBe(0);
    expect(jurosDoCartao(10000)).toBe(1500);
    expect(jurosDoCartao(1)).toBe(1); // 0,15 centavo vira 1
    expect(jurosDoCartao(7)).toBe(2); // 1,05 vira 2
    expect(jurosDoCartao(40700)).toBe(6105);
    expect(jurosDoCartao(40701)).toBe(6106); // 6105,15 vira 6106
  });

  it("rendimento de 0,7%, arredondado para baixo ao centavo", () => {
    expect(rendimentoDaReserva(0)).toBe(0);
    expect(rendimentoDaReserva(100000)).toBe(700);
    expect(rendimentoDaReserva(142)).toBe(0); // 0,994 centavo vira 0
    expect(rendimentoDaReserva(30000)).toBe(210);
    expect(rendimentoDaReserva(30143)).toBe(211); // 211,001 vira 211
  });

  it("juros e rendimento são sempre inteiros exatos, mesmo perto do limite", () => {
    const grande = Math.floor(Number.MAX_SAFE_INTEGER / 1500);
    expect(Number.isSafeInteger(jurosDoCartao(grande))).toBe(true);
    expect(() => jurosDoCartao(Number.MAX_SAFE_INTEGER)).toThrow(RangeError);
    expect(() => jurosDoCartao(10.5)).toThrow(RangeError);
    expect(() => rendimentoDaReserva(-1)).toThrow(RangeError);
  });
});

describe("saldo negativo vira dívida do cartão", () => {
  it("sem reserva, o negativo inteiro vai para o cartão e o mês seguinte começa sem negativo", () => {
    const balanco = fecharMes(mesTerminandoEm(-40700));
    expect(balanco).toMatchObject({
      saldoFinalCentavos: -40700,
      situacao: "negativo",
      reservaCobriuCentavos: 0,
      foiParaOCartaoCentavos: 40700,
      saldoSeguinteCentavos: 0,
      patrimonioCentavos: -40700,
    });
    const proximo = inicioDoProximoMes(balanco);
    expect(proximo).toMatchObject({ saldoCentavos: 0, dividaCartaoCentavos: 40700, reservaCentavos: 0 });
  });

  it("um mês positivo não mexe no cartão", () => {
    const balanco = fecharMes(mesTerminandoEm(500));
    expect(balanco).toMatchObject({ foiParaOCartaoCentavos: 0, saldoSeguinteCentavos: 500 });
    expect(inicioDoProximoMes(balanco).dividaCartaoCentavos).toBe(0);
  });
});

describe("juros do cartão no começo do mês", () => {
  it("a dívida recebe 15% e a fatura (dívida mais juros) é paga com a renda, em dois lançamentos", () => {
    const mes = iniciarMes(inicio({ dividaCartaoCentavos: 40700 }));
    expect(mes.jurosCartaoCentavos).toBe(6105);
    expect(mes.faturaCartaoCentavos).toBe(46805);
    expect(mes.saldoCentavos).toBe(SOBRA - 46805);
    const doCartao = mes.lancamentos.filter((l) => l.tipo === "cartao");
    expect(doCartao).toEqual([
      { tipo: "cartao", descricao: "Juros do cartão (rotativo, 15% ao mês)", valorCentavos: -6105 },
      { tipo: "cartao", descricao: "Pagamento da dívida do cartão", valorCentavos: -40700 },
    ]);
    // A fatura do balanço é o principal mais os juros: a soma dos dois lançamentos.
    expect(fecharMes(mes).faturaCartaoCentavos).toBe(-doCartao.reduce((soma, l) => soma + l.valorCentavos, 0));
  });

  it("o percentual do texto vem dos valores, não fica fixo", () => {
    expect(percentual(VALORES_DAS_CONSEQUENCIAS.jurosCartao.pontosBase)).toBe("15%");
    expect([950, 70, 1, 1525].map(percentual)).toEqual(["9,5%", "0,7%", "0,01%", "15,25%"]);
  });

  it("sem dívida, não há juros nem lançamento do cartão", () => {
    const mes = iniciarMes(inicio());
    expect(mes.jurosCartaoCentavos).toBe(0);
    expect(mes.faturaCartaoCentavos).toBe(0);
    expect(mes.lancamentos.some((l) => l.tipo === "cartao")).toBe(false);
  });

  it("juros sobre juros: se o mês volta a fechar negativo, a dívida nova já contém os juros pagos", () => {
    // Mês 2: fecha em -R$ 1.000,00. Mês 3: paga a fatura de R$ 1.150,00 e não gasta nada além.
    const b2 = fecharMes(mesTerminandoEm(-100000));
    const m3 = iniciarMes(inicioDoProximoMes(b2));
    expect(m3.jurosCartaoCentavos).toBe(15000);
    // Gasta exatamente a sobra: o negativo do mês 3 é a fatura inteira, juros incluídos.
    const b3 = fecharMes(ok(aplicarResultado(m3, resultado(-SOBRA))));
    expect(b3.foiParaOCartaoCentavos).toBe(115000);
    const m4 = iniciarMes(inicioDoProximoMes(b3));
    expect(m4.jurosCartaoCentavos).toBe(17250); // 15% de R$ 1.150,00
    expect(m4.faturaCartaoCentavos).toBe(132250); // R$ 1.000,00 × 1,15 × 1,15
  });

  it("o balanço mostra os juros e a fatura pagos no mês", () => {
    const balanco = fecharMes(iniciarMes(inicio({ dividaCartaoCentavos: 10000 })));
    expect(balanco).toMatchObject({ jurosCartaoCentavos: 1500, faturaCartaoCentavos: 11500 });
  });
});

describe("reserva de emergência", () => {
  it("guardar tira do saldo e põe na reserva, com um lançamento", () => {
    const mes = ok(guardarNaReserva(iniciarMes(inicio()), 30000));
    expect(mes.saldoCentavos).toBe(SOBRA - 30000);
    expect(mes.reservaCentavos).toBe(30000);
    expect(mes.lancamentos.at(-1)).toMatchObject({ tipo: "reserva", valorCentavos: -30000 });
    const balanco = fecharMes(mes);
    expect(balanco).toMatchObject({ guardadoNaReservaCentavos: 30000, reservaFinalCentavos: 30000, patrimonioCentavos: SOBRA });
    expect(inicioDoProximoMes(balanco).reservaCentavos).toBe(30000);
  });

  it.each([
    ["fração de centavo", 100.5, /inteiro de centavos/],
    ["zero", 0, /no mínimo 1/],
    ["negativo", -500, /no mínimo 1/],
    ["texto", "300", /inteiro de centavos/],
    ["mais que o saldo", SOBRA + 1, /saldo/],
  ])("recusa guardar %s, com mensagem em português, sem mudar o mês", (_nome, valor, mensagem) => {
    const mes = iniciarMes(inicio());
    const copia = structuredClone(mes);
    const guardado = guardarNaReserva(mes, valor);
    expect(guardado.ok).toBe(false);
    expect(guardado.erros.join("\n")).toMatch(mensagem);
    expect(mes).toEqual(copia);
    expect(ok(guardarNaReserva(mes, 100)).reservaCentavos).toBe(100);
  });

  it("guardar exatamente o saldo é aceito e deixa o saldo em zero", () => {
    const mes = ok(guardarNaReserva(iniciarMes(inicio()), SOBRA));
    expect(mes.saldoCentavos).toBe(0);
    expect(mes.reservaCentavos).toBe(SOBRA);
    expect(guardarNaReserva(mes, 1).ok).toBe(false);
  });

  it("dois depósitos no mesmo mês somam no guardado e na reserva", () => {
    let mes = ok(guardarNaReserva(iniciarMes(inicio()), 10000));
    mes = ok(guardarNaReserva(mes, 2500));
    expect(mes.reservaCentavos).toBe(12500);
    expect(mes.lancamentos.filter((l) => l.tipo === "reserva").map((l) => l.valorCentavos)).toEqual([-10000, -2500]);
    expect(fecharMes(mes)).toMatchObject({ guardadoNaReservaCentavos: 12500, reservaFinalCentavos: 12500 });
  });

  it("recusa guardar quando a reserva deixaria de ser um inteiro exato", () => {
    const mes = iniciarMes(inicio({ saldoCentavos: Number.MAX_SAFE_INTEGER - RENDA, reservaCentavos: 100_000_000_000_000 }));
    const guardado = guardarNaReserva(mes, mes.saldoCentavos);
    expect(guardado.ok).toBe(false);
    expect(guardado.erros[0]).toMatch(/reserva.*grande demais/);
  });

  it("com saldo negativo, não dá para guardar", () => {
    const mes = ok(aplicarResultado(iniciarMes(inicio()), resultado(-SOBRA - 1)));
    expect(mes.saldoCentavos).toBe(-1);
    expect(guardarNaReserva(mes, 1).ok).toBe(false);
  });
});

describe("rendimento da reserva", () => {
  it("a reserva rende 0,7% no começo do mês, para baixo, e o balanço mostra", () => {
    const mes = iniciarMes(inicio({ reservaCentavos: 30143 }));
    expect(mes.reservaCentavos).toBe(30354);
    expect(mes.saldoCentavos).toBe(SOBRA);
    const balanco = fecharMes(mes);
    expect(balanco).toMatchObject({ reservaInicialCentavos: 30143, rendimentoReservaCentavos: 211, reservaFinalCentavos: 30354 });
  });

  it("rende juros sobre juros, mês a mês", () => {
    let proximo = inicio({ reservaCentavos: 100000 });
    for (let i = 0; i < 3; i += 1) proximo = inicioDoProximoMes(fecharMes(iniciarMes(proximo)));
    // 100000 → 100700 → 101404 (101404,9) → 102113 (102113,828)
    expect(proximo.reservaCentavos).toBe(102113);
  });
});

describe("reserva antes do cartão", () => {
  it("a reserva cobre o negativo primeiro; com reserva suficiente, nada vai para o cartão", () => {
    const mes = ok(guardarNaReserva(iniciarMes(inicio()), 50000));
    const balanco = fecharMes(ok(aplicarResultado(mes, resultado(-mes.saldoCentavos - 30000))));
    expect(balanco).toMatchObject({
      saldoFinalCentavos: -30000,
      situacao: "coberto_pela_reserva",
      reservaCobriuCentavos: 30000,
      foiParaOCartaoCentavos: 0,
      reservaFinalCentavos: 20000,
      saldoSeguinteCentavos: 0,
      patrimonioCentavos: 20000,
    });
    expect(inicioDoProximoMes(balanco)).toMatchObject({ saldoCentavos: 0, reservaCentavos: 20000, dividaCartaoCentavos: 0 });
  });

  it("a situação diz quando a reserva cobriu o mês, e a mensagem explica", () => {
    const comReserva = ok(guardarNaReserva(iniciarMes(inicio()), 50000));
    const coberto = fecharMes(ok(aplicarResultado(comReserva, resultado(-comReserva.saldoCentavos - 30000))));
    expect(coberto.situacao).toBe("coberto_pela_reserva");
    expect(coberto.mensagemSituacao).toBe(
      "O mês fechou R$ 300,00 no vermelho e a reserva de emergência cobriu tudo: nada foi para o cartão. Sobram R$ 200,00 na reserva.",
    );
    const parcial = ok(guardarNaReserva(iniciarMes(inicio()), 20000));
    const negativo = fecharMes(ok(aplicarResultado(parcial, resultado(-parcial.saldoCentavos - 123456))));
    expect(negativo.situacao).toBe("negativo");
    expect(negativo.mensagemSituacao).toBe(
      "O mês fechou R$ 1.234,56 no vermelho. A reserva de emergência cobriu R$ 200,00 e R$ 1.034,56 foram para o cartão, que cobra juros no mês que vem.",
    );
    const semReserva = fecharMes(mesTerminandoEm(-500));
    expect(semReserva.mensagemSituacao).toBe("O mês fechou R$ 5,00 no vermelho e R$ 5,00 foram para o cartão, que cobra juros no mês que vem.");
    expect(fecharMes(mesTerminandoEm(0)).mensagemSituacao).toBe("O mês fechou zerado: tudo o que entrou saiu.");
    expect(fecharMes(mesTerminandoEm(12345)).mensagemSituacao).toBe("O mês fechou com R$ 123,45 de sobra.");
  });

  it("com reserva menor que o negativo, a reserva zera e só o que falta vai para o cartão", () => {
    const mes = ok(guardarNaReserva(iniciarMes(inicio()), 20000));
    const balanco = fecharMes(ok(aplicarResultado(mes, resultado(-mes.saldoCentavos - 50000))));
    expect(balanco).toMatchObject({ reservaCobriuCentavos: 20000, foiParaOCartaoCentavos: 30000, reservaFinalCentavos: 0 });
  });

  it("fecharNegativo é a regra pura do fechamento", () => {
    expect(fecharNegativo({ saldoCentavos: -100, reservaCentavos: 300 })).toEqual({
      reservaCobriuCentavos: 100,
      foiParaOCartaoCentavos: 0,
      reservaFinalCentavos: 200,
      saldoSeguinteCentavos: 0,
    });
    expect(fecharNegativo({ saldoCentavos: -500, reservaCentavos: 300 })).toEqual({
      reservaCobriuCentavos: 300,
      foiParaOCartaoCentavos: 200,
      reservaFinalCentavos: 0,
      saldoSeguinteCentavos: 0,
    });
    expect(fecharNegativo({ saldoCentavos: 700, reservaCentavos: 300 })).toEqual({
      reservaCobriuCentavos: 0,
      foiParaOCartaoCentavos: 0,
      reservaFinalCentavos: 300,
      saldoSeguinteCentavos: 700,
    });
  });
});

describe("imprevisto", () => {
  const geladeira = () => ({ descricao: "A geladeira quebrou.", valorCentavos: 60000 });

  it("o saldo cai pelo valor, com um lançamento do tipo imprevisto", () => {
    const mes = ok(aplicarImprevisto(iniciarMes(inicio()), geladeira()));
    expect(mes.saldoCentavos).toBe(SOBRA - 60000);
    expect(mes.lancamentos.at(-1)).toEqual({ tipo: "imprevisto", descricao: "A geladeira quebrou.", valorCentavos: -60000 });
    expect(fecharMes(mes).imprevistosCentavos).toBe(-60000);
  });

  it("com reserva, o imprevisto que o saldo não cobre é pago sem cartão", () => {
    let mes = ok(guardarNaReserva(iniciarMes(inicio()), 90000));
    mes = ok(aplicarResultado(mes, resultado(-mes.saldoCentavos)));
    mes = ok(aplicarImprevisto(mes, geladeira()));
    const balanco = fecharMes(mes);
    expect(balanco).toMatchObject({ reservaCobriuCentavos: 60000, foiParaOCartaoCentavos: 0, reservaFinalCentavos: 30000 });
    expect(iniciarMes(inicioDoProximoMes(balanco)).jurosCartaoCentavos).toBe(0);
  });

  it("sem reserva, o mesmo imprevisto vai para o cartão e paga juros no mês seguinte", () => {
    let mes = iniciarMes(inicio());
    mes = ok(aplicarResultado(mes, resultado(-mes.saldoCentavos)));
    const balanco = fecharMes(ok(aplicarImprevisto(mes, geladeira())));
    expect(balanco.foiParaOCartaoCentavos).toBe(60000);
    expect(iniciarMes(inicioDoProximoMes(balanco)).jurosCartaoCentavos).toBe(9000);
  });

  it.each([
    ["sem descrição", { descricao: "" }, "imprevisto.descricao"],
    ["valor fracionado", { valorCentavos: 10.5 }, "imprevisto.valorCentavos"],
    ["valor zero", { valorCentavos: 0 }, "imprevisto.valorCentavos"],
    ["campo desconhecido", { urgente: true }, "imprevisto.urgente"],
  ])("recusa imprevisto inválido (%s) sem mudar o mês", (_nome, mudanca, campo) => {
    const mes = iniciarMes(inicio());
    const copia = structuredClone(mes);
    const aplicado = aplicarImprevisto(mes, { ...geladeira(), ...mudanca });
    expect(aplicado.ok).toBe(false);
    expect(aplicado.erros.join("\n")).toContain(campo);
    expect(mes).toEqual(copia);
  });

  it("o mesmo imprevisto (o mesmo objeto) não é aplicado duas vezes no mês", () => {
    const imprevisto = geladeira();
    const mes = ok(aplicarImprevisto(iniciarMes(inicio()), imprevisto));
    expect(aplicarImprevisto(mes, imprevisto).erros[0]).toMatch(/já foi aplicado/);
  });
});

describe("energia pela saúde", () => {
  it("a faixa de saúde define a energia: ruim 60, regular 80, boa 100", () => {
    expect([0, 39, 40, 69, 70, 100].map(energiaPelaSaude)).toEqual([60, 60, 80, 80, 100, 100]);
  });

  it("cabem 3, 4 e 5 partidas de 20 nas faixas ruim, regular e boa", () => {
    expect([60, 80, 100].map((e) => partidasQueCabem(e))).toEqual([3, 4, 5]);
    expect(partidasQueCabem(19)).toBe(0);
  });

  it.each([
    [20, 60],
    [55, 80],
    [85, 100],
  ])("o mês seguinte começa com a energia da faixa (saúde %i → energia %i), não com a que sobrou", (saude, energia) => {
    const balanco = fecharMes(iniciarMes(inicio({ saude, energia: 7 })));
    expect(balanco.energia).toBe(7);
    expect(balanco.energiaDoProximoMes).toBe(energia);
    expect(inicioDoProximoMes(balanco).energia).toBe(energia);
  });

  it.each([
    [45, -10, 35, 60],
    [65, 10, 75, 100],
    [75, -10, 65, 80],
  ])("a energia segue a saúde do FIM do mês: de %i, com %i no mês, termina em %i e dá energia %i", (saude, variacao, saudeFinal, energia) => {
    // Com a cesta de referência comprada, o fechamento não tira saúde pela cesta (núcleo 5).
    const cesta = [{ produto: "Cesta do mês", quantidade: 1, precoUnitarioCentavos: CESTA_DE_REFERENCIA_CENTAVOS }];
    const mes = ok(aplicarResultado(iniciarMes(inicio({ saude })), resultado(-CESTA_DE_REFERENCIA_CENTAVOS, { variacaoSaude: variacao, itens: cesta })));
    const balanco = fecharMes(mes);
    expect(balanco.saudeFinal).toBe(saudeFinal);
    expect(balanco.energiaDoProximoMes).toBe(energia);
    expect(inicioDoProximoMes(balanco).energia).toBe(energia);
  });

  it("a partida com custo gasta energia; sem energia para o custo, é recusada e o mês não muda", () => {
    const custo = VALORES_DAS_CONSEQUENCIAS.custoEnergiaPartida.valor;
    let mes = iniciarMes(inicio({ saude: 20, energia: energiaPelaSaude(20) }));
    // A energia do mês (60) chega por semana (15 cada, núcleo 5): na semana 4 há 60.
    for (let i = 0; i < 3; i += 1) mes = ok(avancarSemana(mes));
    for (let i = 0; i < 3; i += 1) mes = ok(aplicarResultado(mes, resultado(0), { custoEnergia: custo }));
    expect(mes.energia).toBe(0);
    const copia = structuredClone(mes);
    const quarta = aplicarResultado(mes, resultado(0), { custoEnergia: custo });
    expect(quarta.ok).toBe(false);
    expect(quarta.erros[0]).toMatch(/energia/);
    expect(mes).toEqual(copia);
    expect(ok(aplicarResultado(mes, resultado(-1000))).energia).toBe(0); // sem custo, as compras seguem
  });

  it("recusa custo de energia inválido", () => {
    const mes = iniciarMes(inicio());
    expect(aplicarResultado(mes, resultado(0), { custoEnergia: -1 }).erros[0]).toMatch(/custoEnergia/);
    expect(aplicarResultado(mes, resultado(0), { custoEnergia: 1.5 }).erros[0]).toMatch(/custoEnergia/);
  });
});

describe("a linha do mês vale para reserva e imprevisto", () => {
  it("mês fechado recusa guardar e imprevisto; versão antiga também", () => {
    const comeco = iniciarMes(inicio());
    const depois = ok(guardarNaReserva(comeco, 100));
    expect(guardarNaReserva(comeco, 100).erros[0]).toMatch(/mais recente/);
    expect(aplicarImprevisto(comeco, { descricao: "Remédio.", valorCentavos: 100 }).erros[0]).toMatch(/mais recente/);
    fecharMes(depois);
    expect(guardarNaReserva(depois, 100).erros[0]).toMatch(/já foi fechado/);
    expect(aplicarImprevisto(depois, { descricao: "Remédio.", valorCentavos: 100 }).erros[0]).toMatch(/já foi fechado/);
  });

  it("a conta fecha: saldo inicial mais os lançamentos é o saldo final, com cartão, reserva e imprevisto", () => {
    let mes = iniciarMes(inicio({ saldoCentavos: 1234, dividaCartaoCentavos: 5000, reservaCentavos: 10000 }));
    mes = ok(guardarNaReserva(mes, 20000));
    mes = ok(aplicarResultado(mes, resultado(-99999)));
    mes = ok(aplicarImprevisto(mes, { descricao: "Remédio.", valorCentavos: 4321 }));
    const b = fecharMes(mes);
    expect(b.saldoInicialCentavos + b.lancamentos.reduce((s, l) => s + l.valorCentavos, 0)).toBe(b.saldoFinalCentavos);
    expect(b.saldoInicialCentavos + b.rendaCentavos - b.contasCentavos - b.pagoAoCartaoCentavos + b.gastosCentavos + b.ganhosCentavos
      - b.guardadoNaReservaCentavos + b.imprevistosCentavos).toBe(b.saldoFinalCentavos);
    expect(b.patrimonioCentavos).toBe(b.saldoSeguinteCentavos + b.reservaFinalCentavos - b.foiParaOCartaoCentavos - b.parceladoCentavos);
    for (const parte of [b, b.lancamentos, b.lancamentos.at(-1)]) expect(Object.isFrozen(parte)).toBe(true);
  });

  it("início com reserva ou dívida negativa ou fracionada é recusado", () => {
    expect(() => iniciarMes(inicio({ reservaCentavos: -1 }))).toThrow("inicioDoMes.reservaCentavos");
    expect(() => iniciarMes(inicio({ dividaCartaoCentavos: 0.5 }))).toThrow("inicioDoMes.dividaCartaoCentavos");
  });
});

describe("parcelamento da fatura e teto de juros (Resolução CMN 4.549/2017 e Lei 14.690/2023)", () => {
  it("juros do parcelado a 9,5%, para cima, e parcela fixa de 12 meses (tabela Price), em inteiros", () => {
    expect(jurosDoParcelado(89500)).toBe(8503); // 8502,5 vira 8503
    expect(parcelaDoParcelamento(10000)).toBe(1432);
    expect(parcelaDoParcelamento(89500)).toBe(12816);
    expect(parcelaDoParcelamento(100000)).toBe(14319);
    expect(parcelaDoParcelamento(0)).toBe(0);
    expect(Number.isSafeInteger(parcelaDoParcelamento(Number.MAX_SAFE_INTEGER))).toBe(true);
  });

  it("o rotativo dura um mês: o que da fatura não cabe na sobra vira parcelamento, e o saldo fica em zero", () => {
    const mes = iniciarMes(inicio({ dividaCartaoCentavos: 200000 }));
    expect(mes.jurosCartaoCentavos).toBe(30000);
    expect(mes.faturaCartaoCentavos).toBe(230000);
    expect(mes.saldoCentavos).toBe(0);
    expect(mes.lancamentos.filter((l) => l.tipo === "cartao").map((l) => l.valorCentavos)).toEqual([-30000, -(SOBRA - 30000)]);
    const balanco = fecharMes(mes);
    expect(balanco).toMatchObject({
      pagoAoCartaoCentavos: SOBRA,
      parceladoNoMesCentavos: 230000 - SOBRA,
      parceladoCentavos: 89500,
      parcelaCentavos: 12816,
      dividaOriginalCentavos: 200000,
      encargosCartaoCentavos: 30000,
      patrimonioCentavos: -89500,
    });
    expect(inicioDoProximoMes(balanco)).toMatchObject({ dividaCartaoCentavos: 0, parceladoCentavos: 89500, parcelaCentavos: 12816 });
  });

  it("no mês seguinte o parcelado paga 9,5% e a parcela fixa sai da sobra", () => {
    const mes = iniciarMes(inicioDoProximoMes(fecharMes(iniciarMes(inicio({ dividaCartaoCentavos: 200000 })))));
    expect(mes.jurosParceladoCentavos).toBe(8503);
    expect(mes.saldoCentavos).toBe(SOBRA - 12816);
    expect(mes.lancamentos.at(-1)).toEqual({ tipo: "cartao", descricao: "Parcela do cartão (parcelamento, 9,5% ao mês)", valorCentavos: -12816 });
    expect(fecharMes(mes)).toMatchObject({ parceladoCentavos: 89500 + 8503 - 12816, parcelaCentavos: 12816, encargosCartaoCentavos: 38503 });
  });

  it("parcela que a sobra não cobre fica no saldo do parcelamento; quando a dívida acaba, o teto zera", () => {
    const sem = iniciarMes(inicio({ parceladoCentavos: 300000, parcelaCentavos: 200000 }));
    expect(sem.parcelaPagaCentavos).toBe(SOBRA);
    expect(fecharMes(sem).parceladoCentavos).toBe(300000 + 28500 - SOBRA);
    const ultima = fecharMes(iniciarMes(inicio({ parceladoCentavos: 1000, parcelaCentavos: 12816, dividaOriginalCentavos: 5000, encargosCartaoCentavos: 700 })));
    expect(ultima).toMatchObject({ parcelaPagaCentavos: 1095, parceladoCentavos: 0, parcelaCentavos: 0, dividaOriginalCentavos: 0, encargosCartaoCentavos: 0 });
  });

  it("teto da lei: os juros de uma dívida param quando os encargos chegam a 100% do valor original", () => {
    const perto = iniciarMes(inicio({ dividaCartaoCentavos: 0, parceladoCentavos: 500000, parcelaCentavos: 71594, dividaOriginalCentavos: 300000, encargosCartaoCentavos: 290000 }));
    expect(perto.jurosParceladoCentavos).toBe(10000);
    const noTeto = iniciarMes(inicio({ dividaCartaoCentavos: 100000, parceladoCentavos: 500000, parcelaCentavos: 71594, dividaOriginalCentavos: 300000, encargosCartaoCentavos: 300000 }));
    expect([noTeto.jurosCartaoCentavos, noTeto.jurosParceladoCentavos]).toEqual([0, 0]);
  });

  it("há saída: quem para de gastar paga uma dívida de R$ 20.000,00 e nunca paga mais que o dobro", () => {
    let proximo = inicio({ dividaCartaoCentavos: 2000000 });
    let pago = 0;
    let meses = 0;
    while (proximo.dividaCartaoCentavos + proximo.parceladoCentavos > 0) {
      const balanco = fecharMes(iniciarMes(proximo));
      expect(balanco.encargosCartaoCentavos).toBeLessThanOrEqual(balanco.dividaOriginalCentavos);
      expect(balanco.foiParaOCartaoCentavos).toBe(0);
      pago += balanco.pagoAoCartaoCentavos;
      proximo = inicioDoProximoMes(balanco);
      meses += 1;
      expect(meses).toBeLessThan(40);
    }
    expect(pago).toBeLessThanOrEqual(2 * 2000000);
    expect(pago).toBeGreaterThan(2000000);
  });

  it.each([
    ["encargos acima da dívida original", { parceladoCentavos: 1000, parcelaCentavos: 100, dividaOriginalCentavos: 1000, encargosCartaoCentavos: 1001 }],
    ["dívida maior que original mais encargos", { dividaCartaoCentavos: 5000, dividaOriginalCentavos: 1000 }],
    ["parcelado sem parcela", { parceladoCentavos: 1000, parcelaCentavos: 0 }],
    ["sem dívida, com original ou encargos", { dividaOriginalCentavos: 1000 }],
  ])("recusa início do cartão incoerente (%s)", (_nome, mudanca) => {
    expect(() => iniciarMes(inicio(mudanca))).toThrow(/cartão/);
  });
});
