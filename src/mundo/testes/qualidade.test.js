import { describe, expect, it } from "vitest";
import { qualidade, renderizadorDeSoftware } from "../regras/qualidade.js";

describe("qualidade do desenho", () => {
  it.each([
    ["ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)", true],
    ["llvmpipe (LLVM 15.0.7, 256 bits)", true],
    ["ANGLE (Microsoft Basic Render Driver Direct3D11)", true],
    ["ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 Direct3D11 vs_5_0 ps_5_0)", false],
    ["Apple M1", false],
    ["", false],
    [undefined, false],
  ])("%s é de software: %s", (nome, esperado) => {
    expect(renderizadorDeSoftware(nome)).toBe(esperado);
  });

  it("com placa de vídeo: antisserrilhado, densidade da tela até 2 e sombra de 2048", () => {
    expect(qualidade({ densidadeDaTela: 3 })).toEqual({ antialias: true, densidade: 2, sombra: 2048 });
    expect(qualidade({ densidadeDaTela: 1 })).toEqual({ antialias: true, densidade: 1, sombra: 2048 });
  });

  it("sem placa de vídeo: menos pixels, sem antisserrilhado e sombra de 1024", () => {
    expect(qualidade({ software: true, densidadeDaTela: 2 })).toEqual({ antialias: false, densidade: 0.75, sombra: 1024 });
    expect(qualidade({ software: true, densidadeDaTela: 1 }).densidade).toBeLessThan(1);
  });

  it("densidade inválida vale 1", () => {
    expect(qualidade({ densidadeDaTela: Number.NaN }).densidade).toBe(1);
    expect(qualidade({ densidadeDaTela: 0 }).densidade).toBe(1);
  });
});
