// Mundo 1, critério 8 (contraste): os textos da interface e o anel de foco têm
// contraste de pelo menos 4,5:1, e todas as cores vêm da paleta v2 (ou branco).
import { describe, expect, it } from "vitest";
import { contraste, PALETA_V2 } from "../regras/paleta.js";
import { ICONES_VAZIOS, PARES_DE_CONTRASTE, PARES_DE_CONTRASTE_GRAFICO, TEMA } from "../regras/tema.js";

describe("cores da interface", () => {
  it.each(PARES_DE_CONTRASTE)("%s sobre %s tem contraste de 4,5:1 ou mais", (frente, fundo) => {
    expect(contraste(TEMA[frente], TEMA[fundo])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(PARES_DE_CONTRASTE_GRAFICO)("o ícone %s sobre %s tem contraste de 3:1 ou mais", (frente, fundo) => {
    expect(contraste(TEMA[frente], TEMA[fundo])).toBeGreaterThanOrEqual(3);
  });

  it("o ícone vazio é decorativo: não entra nos pares e fica bem mais claro que o cheio", () => {
    const [vazio, fundo] = ICONES_VAZIOS;
    for (const [frente] of PARES_DE_CONTRASTE_GRAFICO) expect(frente).not.toBe(vazio);
    expect(contraste(TEMA[vazio], TEMA[fundo])).toBeLessThan(2);
    for (const cheio of ["saude", "contornoDeIcone"]) expect(contraste(TEMA[cheio], TEMA[fundo]) / contraste(TEMA[vazio], TEMA[fundo])).toBeGreaterThan(2);
  });

  it("toda cor do tema é da paleta v2 ou branco", () => {
    const cores = new Set([...PALETA_V2.map((c) => c.cor), "#FFFFFF"]);
    for (const [nome, valor] of Object.entries(TEMA)) expect(cores.has(valor), nome).toBe(true);
  });

  it("o contraste segue a fórmula do WCAG", () => {
    expect(contraste("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contraste("#777777", "#777777")).toBeCloseTo(1, 5);
  });
});
