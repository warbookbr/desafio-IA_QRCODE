// Núcleo 2, critério 7 (Balanço): o fim do mês traz o que entrou, o que saiu,
// a saúde e o que mais pesou, e a conta fecha.
import { describe, expect, it } from "vitest";
import { CESTA_DE_REFERENCIA_CENTAVOS } from "../regras/equilibrio_da_saude.js";
import { aplicarResultado, fecharMes, iniciarMes } from "../regras/mes.js";
import { VALORES_DO_MES, totalContasCentavos } from "../regras/valores_do_mes.js";

const RENDA = VALORES_DO_MES.renda.valorCentavos;
const CONTAS = totalContasCentavos(VALORES_DO_MES);

// O que se gasta vira um item do mesmo valor: a comida comprada do mês (núcleo 5).
const resultado = (minijogo, variacaoDinheiroCentavos, variacaoSaude, resumo) => ({
  minijogo,
  variacaoDinheiroCentavos,
  variacaoSaude,
  itens: variacaoDinheiroCentavos < 0 ? [{ produto: "Compras", quantidade: 1, precoUnitarioCentavos: -variacaoDinheiroCentavos }] : [],
  resumo,
});
const cesta = () => resultado("compras-em-cartoes", -CESTA_DE_REFERENCIA_CENTAVOS, 0, "Cesta do mês.");

function mesCom(inicio, resultados) {
  const base = { mes: 2, semente: 11, saldoCentavos: 0, saude: 50, energia: 80, reservaCentavos: 0, dividaCartaoCentavos: 0, ...inicio };
  let mes = iniciarMes({ parceladoCentavos: 0, parcelaCentavos: 0, encargosCartaoCentavos: 0, dividaOriginalCentavos: base.dividaCartaoCentavos, ...base });
  for (const r of resultados) mes = aplicarResultado(mes, r).mes;
  return mes;
}

const RESULTADOS = [
  resultado("compras-em-cartoes", -98000, 6, "Compras do mês com lista."),
  resultado("corrida-do-carrinho", -21000, -3, "Levou três promoções."),
  resultado("tabuleiro-de-financas", 5000, 0, "Achou um desconto na conta."),
  resultado("corredor-da-feira", 0, 4, "Correu pela feira."),
  resultado("jogo-da-memoria", -1500, 1, "Comprou um lanche."),
];

describe("balanço do mês", () => {
  const balanco = fecharMes(mesCom({}, RESULTADOS));

  it("traz renda, contas, gastos, ganhos e saldos", () => {
    expect(balanco).toMatchObject({
      mes: 2,
      semente: 11,
      saldoInicialCentavos: 0,
      rendaCentavos: RENDA,
      contasCentavos: CONTAS,
      gastosCentavos: -120500,
      ganhosCentavos: 5000,
      saldoFinalCentavos: RENDA - CONTAS - 120500 + 5000,
      situacao: "positivo",
      saudeInicial: 50,
      saudeFinal: 58,
      faixaSaude: "regular",
      energia: 80,
    });
    expect(balanco.contas).toEqual(VALORES_DO_MES.contas.map((c) => ({ nome: c.nome, valorCentavos: c.valorCentavos })));
  });

  it("a conta fecha: saldo inicial + renda - contas + gastos + ganhos = saldo final", () => {
    for (const inicio of [{}, { dividaCartaoCentavos: 250000 }, { saldoCentavos: 123456 }]) {
      const b = fecharMes(mesCom(inicio, RESULTADOS));
      expect(b.saldoInicialCentavos + b.rendaCentavos - b.contasCentavos - b.pagoAoCartaoCentavos + b.gastosCentavos + b.ganhosCentavos).toBe(
        b.saldoFinalCentavos,
      );
      expect(b.lancamentos.reduce((soma, l) => soma + l.valorCentavos, b.saldoInicialCentavos)).toBe(b.saldoFinalCentavos);
    }
  });

  it("mostra a variação de saúde do mês e o que o teto de ±20 cortou", () => {
    expect(balanco).toMatchObject({ variacaoSaudeDoMes: 8, saudeCortadaPeloTeto: 0 });
    const mais = () => resultado("corredor-da-feira", 0, 10, "Correu pela feira.");
    const menos = () => resultado("corrida-do-carrinho", 0, -10, "Levou promoções.");
    expect(fecharMes(mesCom({}, [cesta(), mais(), mais(), mais()]))).toMatchObject({ variacaoSaudeDoMes: 20, saudeCortadaPeloTeto: 10 });
    expect(fecharMes(mesCom({}, [cesta(), menos(), menos(), menos(), menos()]))).toMatchObject({ variacaoSaudeDoMes: -20, saudeCortadaPeloTeto: -20 });
    // Sem a cesta, a saúde pela cesta (-10) também entra no teto: o corte cresce.
    expect(fecharMes(mesCom({}, [menos(), menos()]))).toMatchObject({ variacaoSaudeDoMes: -20, saudeCortadaPeloTeto: -10 });
  });

  it("o que mais pesou: até três resultados por efeito absoluto, no dinheiro e na saúde", () => {
    expect(balanco.oQuePesou.dinheiro).toEqual([
      { minijogo: "compras-em-cartoes", resumo: "Compras do mês com lista.", valorCentavos: -98000 },
      { minijogo: "corrida-do-carrinho", resumo: "Levou três promoções.", valorCentavos: -21000 },
      { minijogo: "tabuleiro-de-financas", resumo: "Achou um desconto na conta.", valorCentavos: 5000 },
    ]);
    expect(balanco.oQuePesou.saude).toEqual([
      { minijogo: "compras-em-cartoes", resumo: "Compras do mês com lista.", variacao: 6 },
      { minijogo: "corredor-da-feira", resumo: "Correu pela feira.", variacao: 4 },
      { minijogo: "corrida-do-carrinho", resumo: "Levou três promoções.", variacao: -3 },
    ]);
  });

  it("o que não mexeu em nada não pesa", () => {
    const b = fecharMes(mesCom({}, [resultado("corredor-da-feira", 0, 0, "Só passeou.")]));
    expect(b.oQuePesou).toEqual({ dinheiro: [], saude: [], bemEstar: [] });
  });

  it("guarda o resumo de cada minijogo na ordem em que foram jogados", () => {
    expect(balanco.resumos).toEqual(RESULTADOS.map((r) => r.resumo));
  });

  it.each([
    [0, "zerado"],
    [-1, "negativo"],
    [1, "positivo"],
  ])("situação pelo saldo final (%i): %s", (saldoFinal, situacao) => {
    const gasto = resultado("compras-em-cartoes", saldoFinal - (RENDA - CONTAS), 0, "Compras do mês.");
    expect(fecharMes(mesCom({}, [gasto])).situacao).toBe(situacao);
  });

  it("mês sem minijogos: sem gastos nem ganhos, e a cesta que faltou tira 10 de saúde (núcleo 5)", () => {
    const b = fecharMes(mesCom({ saude: 20 }, []));
    expect([b.gastosCentavos, b.ganhosCentavos, b.saudeFinal, b.faixaSaude]).toEqual([0, 0, 10, "ruim"]);
    expect(b.cestaDoMes).toMatchObject({ compradaCentavos: 0, saude: -10 });
    expect(b.resumos).toEqual([]);
  });
});
