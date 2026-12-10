// Núcleo 2, critério 10 (Robôs do mês), o eval de equilíbrio do mês: três
// robôs recebem os mesmos sorteios e só a regra de decisão muda. Gastar sem
// planejar leva ao negativo; planejar sobre a sobra, não.
import { describe, expect, it } from "vitest";
import { sementeDoMes } from "../regras/mes.js";
import { VALORES_DO_MES, totalContasCentavos } from "../regras/valores_do_mes.js";
import { RESERVA_DO_POUPADOR_CENTAVOS, ROBOS_DO_MES, jogarMeses, sortearMes } from "../robos/robos_do_mes.js";

const SEMENTES = Array.from({ length: 50 }, (_, i) => i + 1);
const MESES = 6;
const SOBRA = VALORES_DO_MES.renda.valorCentavos - totalContasCentavos(VALORES_DO_MES);
const DIVIDA = -100000; // R$ 1.000,00 de saldo negativo antes da primeira renda

function jogarTodos(opcoes = {}) {
  return Object.fromEntries(
    Object.entries(ROBOS_DO_MES).map(([nome, robo]) => [nome, SEMENTES.map((semente) => jogarMeses(robo, { semente, meses: MESES, ...opcoes }))]),
  );
}

const normal = jogarTodos();
const apertado = jogarTodos({ saldoInicialCentavos: DIVIDA });
const finais = (partidas, nome) => partidas[nome].map((balancos) => balancos.at(-1));
const media = (valores) => valores.reduce((a, b) => a + b, 0) / valores.length;
const disponivel = (b) => b.saldoInicialCentavos + b.rendaCentavos - b.contasCentavos;
const precoCesta = (semente, mes) => sortearMes(sementeDoMes(semente, mes)).precoCestaCentavos;

describe("robôs do mês", () => {
  it("são três: gastador sem planejamento, poupador e equilibrado", () => {
    expect(Object.keys(ROBOS_DO_MES).sort()).toEqual(["equilibrado", "gastador", "poupador"]);
  });

  it("cada partida tem seis balanços, um por mês, em sequência", () => {
    for (const balancos of [...Object.values(normal), ...Object.values(apertado)].flat()) {
      expect(balancos.map((b) => b.mes)).toEqual([1, 2, 3, 4, 5, 6]);
    }
  });

  it("os três recebem os mesmos sorteios: o mesmo mês da mesma semente tem a mesma cesta", () => {
    const valores = Object.values(ROBOS_DO_MES).map((robo) => {
      const [balanco] = jogarMeses(robo, { semente: 5, meses: 1, saldoInicialCentavos: 500000 });
      return -balanco.oQuePesou.dinheiro.find((p) => p.resumo.includes("cesta")).valorCentavos;
    });
    expect(new Set(valores)).toEqual(new Set([precoCesta(5, 1)]));
  });

  it("as faixas se cruzam: em parte das sementes a cesta do mês 1 custa mais que a sobra", () => {
    const caras = SEMENTES.filter((s) => precoCesta(s, 1) > SOBRA);
    expect(caras.length).toBeGreaterThan(0);
    expect(caras.length).toBeLessThan(SEMENTES.length);
    for (const s of caras) {
      expect(normal.equilibrado[s - 1][0].saldoFinalCentavos).toBe(0);
      expect(normal.poupador[s - 1][0].saldoFinalCentavos).toBe(RESERVA_DO_POUPADOR_CENTAVOS);
      expect(normal.gastador[s - 1][0].saldoFinalCentavos).toBeLessThan(0);
    }
  });

  it("o gastador sem planejamento termina negativo em todas as sementes, com ou sem dívida", () => {
    for (const partidas of [normal, apertado]) {
      expect(finais(partidas, "gastador").filter((b) => b.saldoFinalCentavos >= 0)).toEqual([]);
    }
  });

  it("o equilibrado nunca gasta num mês mais do que a sobra, nem com dívida", () => {
    for (const balancos of [...normal.equilibrado, ...apertado.equilibrado]) {
      for (const b of balancos) expect(-b.gastosCentavos).toBeLessThanOrEqual(Math.max(0, disponivel(b)));
    }
  });

  it("o poupador separa a reserva antes e só gasta o resto da sobra, nem com dívida", () => {
    for (const balancos of [...normal.poupador, ...apertado.poupador]) {
      for (const b of balancos) {
        expect(-b.gastosCentavos).toBeLessThanOrEqual(Math.max(0, disponivel(b) - RESERVA_DO_POUPADOR_CENTAVOS));
      }
    }
  });

  it("com saldo apertado, o planejamento decide: a dívida come a cesta do mês 1", () => {
    for (const nome of ["equilibrado", "poupador"]) {
      for (const balancos of apertado[nome]) {
        expect(-balancos[0].gastosCentavos).toBeLessThan(SOBRA + DIVIDA + 1);
        expect(balancos[0].saldoFinalCentavos).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("o poupador termina positivo e o equilibrado nunca negativo, em todas as sementes", () => {
    for (const partidas of [normal, apertado]) {
      expect(finais(partidas, "poupador").filter((b) => b.saldoFinalCentavos <= 0)).toEqual([]);
      expect(finais(partidas, "equilibrado").filter((b) => b.saldoFinalCentavos < 0)).toEqual([]);
    }
  });

  it("saldo final médio: poupador > equilibrado > gastador", () => {
    const [poupador, equilibrado, gastador] = ["poupador", "equilibrado", "gastador"].map((n) => media(finais(normal, n).map((b) => b.saldoFinalCentavos)));
    expect(poupador).toBeGreaterThan(equilibrado);
    expect(equilibrado).toBeGreaterThan(gastador);
  });

  it("a saúde vem da qualidade das compras e a média do gastador fica abaixo da dos outros dois", () => {
    const [gastador, poupador, equilibrado] = ["gastador", "poupador", "equilibrado"].map((n) => media(finais(normal, n).map((b) => b.saudeFinal)));
    expect(gastador).toBeLessThan(poupador);
    expect(gastador).toBeLessThan(equilibrado);
    const [cheio] = jogarMeses(ROBOS_DO_MES.equilibrado, { semente: 5, meses: 1, saldoInicialCentavos: 500000 });
    expect(cheio.variacaoSaudeDoMes).toBe(3);
    const [vazio] = jogarMeses(ROBOS_DO_MES.equilibrado, { semente: 5, meses: 1, saldoInicialCentavos: -SOBRA });
    expect(vazio.variacaoSaudeDoMes).toBe(-3);
  });

  it("margem do eval: com R$ 300,00 a mais de renda, o gastador ainda fecha negativo na média", () => {
    const valores = { ...VALORES_DO_MES, renda: { ...VALORES_DO_MES.renda, valorCentavos: VALORES_DO_MES.renda.valorCentavos + 30000 } };
    const saldos = SEMENTES.map((semente) => jogarMeses(ROBOS_DO_MES.gastador, { semente, meses: MESES, valores }).at(-1).saldoFinalCentavos);
    expect(media(saldos)).toBeLessThan(0);
  });

  it("a mesma semente repete a partida, e sementes diferentes variam", () => {
    expect(jogarMeses(ROBOS_DO_MES.gastador, { semente: 9, meses: 3 })).toEqual(jogarMeses(ROBOS_DO_MES.gastador, { semente: 9, meses: 3 }));
    expect(new Set(finais(normal, "gastador").map((b) => b.saldoFinalCentavos)).size).toBeGreaterThan(40);
  });
});
