// Mundo 1, critério 4 (balão ancorado): a seta aponta para o objeto e o balão
// fica dentro da tela, abaixo da barra do topo.
import { describe, expect, it } from "vitest";
import { espacoQueFalta, posicionarBalao } from "../regras/balao.js";

const TELA = { largura: 390, altura: 844 };
const BALAO = { largura: 300, altura: 180 };
const OPCOES = { topo: 100, margem: 12, seta: 14, base: 12 };

describe("posição do balão", () => {
  it("fica acima do objeto, com a seta sobre ele", () => {
    const p = posicionarBalao({ x: 200, y: 500 }, BALAO, TELA, OPCOES);
    expect(p.lado).toBe("acima");
    expect(p.topo + BALAO.altura + OPCOES.seta).toBeCloseTo(500, 6);
    expect(p.esquerda + p.setaX).toBeCloseTo(200, 6);
  });

  it("perto do topo, vai para baixo do objeto", () => {
    const p = posicionarBalao({ x: 200, y: 150 }, BALAO, TELA, OPCOES);
    expect(p.lado).toBe("abaixo");
    expect(p.topo).toBeCloseTo(150 + OPCOES.seta, 6);
  });

  it("nunca sai pelos lados e a seta não passa da curva do canto", () => {
    for (const x of [-50, 0, 5, 385, 500]) {
      const p = posicionarBalao({ x, y: 500 }, BALAO, TELA, OPCOES);
      expect(p.esquerda).toBeGreaterThanOrEqual(OPCOES.margem);
      expect(p.esquerda + BALAO.largura).toBeLessThanOrEqual(TELA.largura - OPCOES.margem);
      expect(p.setaX).toBeGreaterThanOrEqual(24);
      expect(p.setaX).toBeLessThanOrEqual(BALAO.largura - 24);
    }
  });

  it("nunca passa da base nem sobe na barra, mesmo com o objeto fora da tela", () => {
    for (const y of [-200, 0, 900, 2000]) {
      const p = posicionarBalao({ x: 200, y }, BALAO, TELA, OPCOES);
      expect(p.topo).toBeGreaterThanOrEqual(OPCOES.topo);
      expect(p.topo + BALAO.altura).toBeLessThanOrEqual(TELA.altura - OPCOES.base);
    }
    expect(posicionarBalao({ x: 200, y: -200 }, BALAO, TELA, OPCOES).fora).toBe(true);
  });
});

describe("espaço que falta para o balão caber acima", () => {
  it("é zero quando já cabe e o que falta quando não cabe, sem passar do limite", () => {
    const balao = { largura: 300, altura: 200 };
    expect(espacoQueFalta({ x: 500, y: 500 }, balao, { topo: 80, seta: 12 })).toBe(0);
    expect(espacoQueFalta({ x: 500, y: 200 }, balao, { topo: 80, seta: 12 })).toBe(100);
    expect(espacoQueFalta({ x: 500, y: 200 }, balao, { topo: 80, seta: 12, limiteY: 260 })).toBe(60);
  });
});
