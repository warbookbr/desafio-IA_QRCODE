// Luz e cor do mundo iguais às pranchas do Modelar (critério 7 da etapa 2 dos modelos).
import { describe, expect, it } from "vitest";
import { LUZ, direcaoDoSol } from "../regras/luz.js";

describe("luz das pranchas", () => {
  it("renderizador: saída sRGB, ACES Filmic com exposição 1,0 e sombra PCF", () => {
    // regras/ não importa o three: os nomes viram constantes do three em cena/mundo3d.js.
    expect(LUZ.saida).toBe("srgb");
    expect(LUZ.tom).toBe("aces-filmic");
    expect(LUZ.exposicao).toBe(1);
    expect(LUZ.tipoDeSombra).toBe("pcf");
  });

  it("ambiente RoomEnvironment pelo PMREM (0,04) com intensidade 0,6", () => {
    expect(LUZ.ambiente).toEqual({ desfoque: 0.04, intensidade: 0.6 });
  });

  it("hemisfério #ffffff/#cfc6b4 a 0,5 e sol #fff6ea a 2,2 com sombra macia", () => {
    expect(LUZ.hemisferio).toEqual({ ceu: "#ffffff", chao: "#cfc6b4", intensidade: 0.5 });
    expect(LUZ.sol.cor).toBe("#fff6ea");
    expect(LUZ.sol.intensidade).toBe(2.2);
    expect(LUZ.sol.sombra).toEqual({ raio: 6, bias: -0.0005, normalBias: 0.02 });
  });

  it("o sol vem de cima e da esquerda de quem olha, na proporção das pranchas (-0,8; 2; 0,6)", () => {
    const [x, y, z] = direcaoDoSol(10);
    expect(y).toBeGreaterThan(0);
    expect(x).toBeLessThan(0);
    expect(x / y).toBeCloseTo(-0.4, 5);
    expect(z / y).toBeCloseTo(0.3, 5);
    expect(Math.hypot(x, y, z)).toBeCloseTo(10, 5);
  });
});
