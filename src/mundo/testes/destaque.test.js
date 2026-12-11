// Mundo 1, revisão (item 19): o pulso do destaque para depois de poucos ciclos.
import { describe, expect, it } from "vitest";
import { CICLOS_DO_PULSO, PERIODO_DO_PULSO_MS, pulso } from "../regras/destaque.js";

describe("pulso do destaque", () => {
  it("começa e termina cada ciclo no valor fixo e varia no meio", () => {
    expect(pulso(0)).toMatchObject({ intensidade: 0.22, opacidadeAnel: 0.85 });
    expect(pulso(PERIODO_DO_PULSO_MS / 2).intensidade).toBeCloseTo(0.16, 6);
    expect(pulso(PERIODO_DO_PULSO_MS / 2).acabou).toBe(false);
  });

  it("para depois de poucos ciclos", () => {
    expect(CICLOS_DO_PULSO).toBeLessThanOrEqual(3);
    expect(pulso(PERIODO_DO_PULSO_MS * CICLOS_DO_PULSO).acabou).toBe(true);
    expect(pulso(60_000)).toEqual({ intensidade: 0.22, opacidadeAnel: 0.85, acabou: true });
  });

  it("com movimento reduzido, não pulsa", () => {
    expect(pulso(PERIODO_DO_PULSO_MS / 2, { reduzido: true }).acabou).toBe(true);
  });
});
