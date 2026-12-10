// Critério 5 (Semente fixa): a mesma semente gera sempre a mesma sequência.
import { describe, expect, it } from "vitest";
import { criarAleatorio } from "../../src/regras/aleatorio.js";

function sequencia(semente, quantidade) {
  const aleatorio = criarAleatorio(semente);
  return Array.from({ length: quantidade }, () => aleatorio.proximo());
}

describe("criarAleatorio", () => {
  it("gera a mesma sequência para a mesma semente", () => {
    expect(sequencia(42, 20)).toEqual(sequencia(42, 20));
  });

  it("gera sequências diferentes para sementes diferentes", () => {
    expect(sequencia(1, 20)).not.toEqual(sequencia(2, 20));
  });

  it("não repete o mesmo número em sequência", () => {
    const numeros = sequencia(7, 50);
    expect(new Set(numeros).size).toBe(numeros.length);
  });

  it("fica no intervalo [0, 1)", () => {
    for (const numero of sequencia(123, 1000)) {
      expect(numero).toBeGreaterThanOrEqual(0);
      expect(numero).toBeLessThan(1);
    }
  });

  it("tem valores conhecidos para a semente 1 (protege contra mudança do algoritmo)", () => {
    const [primeiro, segundo] = sequencia(1, 2);
    expect(primeiro).toBeCloseTo(0.6270739405881613, 12);
    expect(segundo).toBeCloseTo(0.002735721180215478, 12);
  });

  it("sorteia inteiros entre mínimo e máximo, inclusive", () => {
    const aleatorio = criarAleatorio(99);
    const vistos = new Set();
    for (let i = 0; i < 500; i += 1) {
      const numero = aleatorio.inteiro(1, 6);
      expect(Number.isInteger(numero)).toBe(true);
      expect(numero).toBeGreaterThanOrEqual(1);
      expect(numero).toBeLessThanOrEqual(6);
      vistos.add(numero);
    }
    expect(vistos.size).toBe(6);
  });

  it("aceita só semente inteira", () => {
    expect(() => criarAleatorio(1.5)).toThrow(/semente/);
    expect(() => criarAleatorio("abc")).toThrow(/semente/);
  });
});
