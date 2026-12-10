// Núcleo 2, critério 1 (Valores do mês): renda e contas fixas são inteiros
// positivos em centavos, com nome e origem, e a sobra é a do plano.
import { describe, expect, it } from "vitest";
import { ENERGIA_INICIAL, SAUDE_INICIAL, VALORES_DO_MES, totalContasCentavos } from "../regras/valores_do_mes.js";

describe("valores do mês", () => {
  const { renda, contas } = VALORES_DO_MES;

  it("renda e cada conta são inteiros positivos em centavos, com nome e origem", () => {
    for (const valor of [renda, ...contas]) {
      expect(Number.isSafeInteger(valor.valorCentavos)).toBe(true);
      expect(valor.valorCentavos).toBeGreaterThan(0);
      expect(valor.nome.trim()).not.toBe("");
      expect(valor.origem.trim().length).toBeGreaterThan(10);
    }
  });

  it("são os valores propostos no plano da etapa 2", () => {
    expect(renda.valorCentavos).toBe(300000);
    expect(contas.map((c) => [c.nome, c.valorCentavos])).toEqual([
      ["Aluguel", 90000],
      ["Energia elétrica", 16000],
      ["Água e esgoto", 9000],
      ["Gás de cozinha", 11500],
      ["Internet e celular", 11000],
      ["Transporte", 22000],
    ]);
  });

  it("a energia cita o Informativo Tarifário do MME e diz que o valor com tributos é estimativa", () => {
    const energia = contas.find((c) => c.nome === "Energia elétrica");
    expect(energia.origem).toMatch(/Informativo Tarifário do MME/);
    expect(energia.origem).toMatch(/estimativa/);
  });

  it("a renda cobre as contas e sobram R$ 1.405,00 para comida e o resto", () => {
    expect(totalContasCentavos(VALORES_DO_MES)).toBe(159500);
    expect(renda.valorCentavos - totalContasCentavos(VALORES_DO_MES)).toBe(140500);
  });

  it("os valores são congelados e a partida começa com saúde 60 e energia 100", () => {
    expect(Object.isFrozen(VALORES_DO_MES)).toBe(true);
    expect(Object.isFrozen(VALORES_DO_MES.contas)).toBe(true);
    expect(Object.isFrozen(VALORES_DO_MES.contas[0])).toBe(true);
    expect([SAUDE_INICIAL, ENERGIA_INICIAL]).toEqual([60, 100]);
  });
});
