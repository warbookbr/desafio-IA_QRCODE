// Núcleo 2, critério 6 (Faixas de saúde) e o limite da escala (critério 4).
import { describe, expect, it } from "vitest";
import { FAIXAS_SAUDE, faixaDaSaude, somarSaude } from "../regras/saude.js";

describe("saúde", () => {
  it.each([
    [0, "ruim"],
    [39, "ruim"],
    [40, "regular"],
    [69, "regular"],
    [70, "boa"],
    [100, "boa"],
  ])("saúde %i é %s", (saude, faixa) => {
    expect(faixaDaSaude(saude)).toBe(faixa);
  });

  it("toda saúde de 0 a 100 cai em exatamente uma faixa", () => {
    for (let saude = 0; saude <= 100; saude += 1) {
      expect(FAIXAS_SAUDE.filter((f) => saude >= f.minimo && saude <= f.maximo)).toHaveLength(1);
    }
  });

  it.each([-1, 101, 50.5, Number.NaN, "60"])("recusa saúde fora da escala: %s", (saude) => {
    expect(() => faixaDaSaude(saude)).toThrow(/saúde/);
  });

  it("somar saúde não passa de 0 nem de 100", () => {
    expect(somarSaude(95, 10)).toBe(100);
    expect(somarSaude(5, -10)).toBe(0);
    expect(somarSaude(60, -7)).toBe(53);
  });
});
