// Núcleo 2, critério 10 (Robôs do mês), o eval de equilíbrio do mês: três
// robôs jogam seis meses com 50 sementes; gastar sem planejar leva ao negativo.
import { describe, expect, it } from "vitest";
import { ROBOS_DO_MES, jogarMeses } from "../robos/robos_do_mes.js";

const SEMENTES = Array.from({ length: 50 }, (_, i) => i + 1);
const MESES = 6;

const partidas = Object.fromEntries(
  Object.keys(ROBOS_DO_MES).map((nome) => [nome, SEMENTES.map((semente) => jogarMeses(ROBOS_DO_MES[nome], { semente, meses: MESES }))]),
);
const finais = (nome) => partidas[nome].map((balancos) => balancos.at(-1));
const media = (valores) => valores.reduce((a, b) => a + b, 0) / valores.length;

describe("robôs do mês", () => {
  it("são três: gastador sem planejamento, poupador e equilibrado", () => {
    expect(Object.keys(ROBOS_DO_MES).sort()).toEqual(["equilibrado", "gastador", "poupador"]);
  });

  it("cada partida tem seis balanços, um por mês, em sequência", () => {
    for (const balancos of Object.values(partidas).flat()) {
      expect(balancos.map((b) => b.mes)).toEqual([1, 2, 3, 4, 5, 6]);
    }
  });

  it("o gastador sem planejamento termina negativo em todas as sementes", () => {
    expect(finais("gastador").filter((b) => b.saldoFinalCentavos >= 0)).toEqual([]);
  });

  it("o poupador e o equilibrado terminam positivos em todas as sementes", () => {
    for (const nome of ["poupador", "equilibrado"]) {
      expect(finais(nome).filter((b) => b.saldoFinalCentavos <= 0)).toEqual([]);
    }
  });

  it("saldo final médio: poupador > equilibrado > gastador", () => {
    const [poupador, equilibrado, gastador] = ["poupador", "equilibrado", "gastador"].map((n) => media(finais(n).map((b) => b.saldoFinalCentavos)));
    expect(poupador).toBeGreaterThan(equilibrado);
    expect(equilibrado).toBeGreaterThan(gastador);
  });

  it("a saúde média do gastador fica abaixo da dos outros dois", () => {
    const [gastador, poupador, equilibrado] = ["gastador", "poupador", "equilibrado"].map((n) => media(finais(n).map((b) => b.saudeFinal)));
    expect(gastador).toBeLessThan(poupador);
    expect(gastador).toBeLessThan(equilibrado);
  });

  it("o equilibrado planeja: nunca gasta num mês mais do que tem no começo dele", () => {
    for (const balancos of partidas.equilibrado) {
      for (const b of balancos) {
        const disponivel = b.saldoInicialCentavos + b.rendaCentavos - b.contasCentavos;
        expect(-b.gastosCentavos).toBeLessThanOrEqual(Math.max(0, disponivel));
      }
    }
  });

  it("a mesma semente repete a partida, e sementes diferentes variam", () => {
    expect(jogarMeses(ROBOS_DO_MES.gastador, { semente: 9, meses: 3 })).toEqual(jogarMeses(ROBOS_DO_MES.gastador, { semente: 9, meses: 3 }));
    const saldos = new Set(finais("gastador").map((b) => b.saldoFinalCentavos));
    expect(saldos.size).toBeGreaterThan(40);
  });
});
