// Luz e cor do mundo iguais às pranchas do Modelar (critério 7 da etapa 2 dos modelos).
import { describe, expect, it } from "vitest";
import { LUZ, direcaoDoSol } from "../regras/luz.js";

describe("luz das pranchas", () => {
  it("renderizador: saída sRGB, ACES Filmic com exposição 1,0 e sombra PCF", () => {
    // regras/ não importa o three: os nomes viram constantes do three em cena/iluminacao.js.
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

// Revisão do PR #24, achado 3: o mundo lê LUZ de verdade; o teste confere o que
// fica configurado no renderizador, na cena e nas luzes, não só as constantes.
describe("o mundo aplica a luz das pranchas", () => {
  it("o renderizador fica com a saída, o tom, a exposição, a sombra e a densidade pedidos", async () => {
    const { ACESFilmicToneMapping, PCFShadowMap, SRGBColorSpace } = await import("three");
    const { configurarRenderizador } = await import("../cena/iluminacao.js");
    const densidades = [];
    const renderizador = { shadowMap: {}, setPixelRatio: (d) => densidades.push(d) };
    configurarRenderizador(renderizador, { densidade: 0.75 });
    expect(renderizador).toMatchObject({
      outputColorSpace: SRGBColorSpace,
      toneMapping: ACESFilmicToneMapping,
      toneMappingExposure: LUZ.exposicao,
      shadowMap: { enabled: true, type: PCFShadowMap },
    });
    expect(densidades).toEqual([0.75]);
  });

  it("um nome de saída, tom ou sombra que o three não conhece é erro, não um padrão calado", async () => {
    const { constanteDoThree } = await import("../cena/iluminacao.js");
    expect(() => constanteDoThree("tom", "filmico-inventado")).toThrow(/tom "filmico-inventado"/);
  });

  it("a cena ganha o hemisfério e o sol das pranchas, com sombra macia e o mapa do lado pedido, e a intensidade do ambiente", async () => {
    const { Color, DirectionalLight, HemisphereLight, Scene } = await import("three");
    const { montarLuz } = await import("../cena/iluminacao.js");
    const cena = new Scene();
    const sol = montarLuz(cena, 1024);
    const ceu = cena.children.find((f) => f instanceof HemisphereLight);
    expect(ceu.color.getHex()).toBe(new Color(LUZ.hemisferio.ceu).getHex());
    expect(ceu.groundColor.getHex()).toBe(new Color(LUZ.hemisferio.chao).getHex());
    expect(ceu.intensity).toBe(LUZ.hemisferio.intensidade);
    expect(sol).toBeInstanceOf(DirectionalLight);
    expect(cena.children).toContain(sol);
    expect(sol.color.getHex()).toBe(new Color(LUZ.sol.cor).getHex());
    expect(sol.intensity).toBe(LUZ.sol.intensidade);
    expect(sol.castShadow).toBe(true);
    expect(sol.shadow.mapSize.toArray()).toEqual([1024, 1024]);
    expect([sol.shadow.radius, sol.shadow.bias, sol.shadow.normalBias]).toEqual([LUZ.sol.sombra.raio, LUZ.sol.sombra.bias, LUZ.sol.sombra.normalBias]);
    expect(cena.environmentIntensity).toBe(LUZ.ambiente.intensidade);
  });
});
