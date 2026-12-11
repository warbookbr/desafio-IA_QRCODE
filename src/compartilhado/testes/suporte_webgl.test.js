// Base técnica: o jogo só tenta o 3D com WebGL 2 (o Three.js 0.187 não roda em WebGL 1).
import { describe, expect, it } from "vitest";
import { nomeDoRenderizador, temWebgl } from "../cena/suporte_webgl.js";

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

describe("nome do renderizador", () => {
  const contexto = ({ comInfo = true, perder = () => {} } = {}) => ({
    RENDERER: 7937,
    getExtension: (nome) => {
      if (nome === "WEBGL_debug_renderer_info") return comInfo ? { UNMASKED_RENDERER_WEBGL: 37446 } : null;
      if (nome === "WEBGL_lose_context") return { loseContext: perder };
      return null;
    },
    getParameter: (codigo) => ({ 37446: "SwiftShader driver", 7937: "WebKit WebGL" })[codigo],
  });
  const documento = (ctx) => ({ createElement: () => ({ getContext: (tipo) => (tipo === "webgl2" ? ctx : null) }) });

  it("lê o nome de verdade e solta o contexto de teste", () => {
    let soltou = false;
    expect(nomeDoRenderizador(documento(contexto({ perder: () => (soltou = true) })))).toBe("SwiftShader driver");
    expect(soltou).toBe(true);
  });

  it("sem a extensão, usa o nome genérico; sem WebGL 2 ou com erro, vazio", () => {
    expect(nomeDoRenderizador(documento(contexto({ comInfo: false })))).toBe("WebKit WebGL");
    expect(nomeDoRenderizador(documento(null))).toBe("");
    expect(nomeDoRenderizador({ createElement: () => { throw new Error("sem"); } })).toBe("");
  });
});
