// Base técnica: o jogo só tenta o 3D com WebGL 2 (o Three.js 0.187 não roda em WebGL 1).
import { describe, expect, it } from "vitest";
import { temWebgl } from "../cena/suporte_webgl.js";

const documentoCom = (contextos) => ({
  createElement: () => ({ getContext: (tipo) => (contextos.includes(tipo) ? {} : null) }),
});

describe("suporte a WebGL", () => {
  it("com WebGL 2, sim", () => {
    expect(temWebgl(documentoCom(["webgl2", "webgl"]))).toBe(true);
  });

  it("só com WebGL 1, não", () => {
    expect(temWebgl(documentoCom(["webgl"]))).toBe(false);
  });

  it("se o canvas lança erro, não", () => {
    expect(temWebgl({ createElement: () => ({ getContext: () => { throw new Error("sem"); } }) })).toBe(false);
  });
});
