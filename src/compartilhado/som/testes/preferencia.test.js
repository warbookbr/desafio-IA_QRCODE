// Sons, etapa 1, critérios 2 e 3: o som começa desligado e a preferência é lida
// e gravada como texto simples, com qualquer valor estranho virando "desligado".
import { describe, expect, it } from "vitest";
import { CHAVE_PREFERENCIA, lerPreferencia, valorDaPreferencia } from "../regras/preferencia.js";
import { estadoDoBotao } from "../regras/botao.js";

describe("preferência de som", () => {
  it("sem preferência salva, o som começa desligado", () => {
    expect(lerPreferencia(null)).toBe(false);
    expect(lerPreferencia(undefined)).toBe(false);
  });

  it("só o valor gravado de ligado liga o som", () => {
    expect(lerPreferencia(valorDaPreferencia(true))).toBe(true);
    expect(lerPreferencia(valorDaPreferencia(false))).toBe(false);
    for (const estranho of ["", "true", "1", "LIGADO", " ligado", "{}", 1, true]) {
      expect(lerPreferencia(estranho)).toBe(false);
    }
  });

  it("grava texto simples numa chave própria do jogo", () => {
    expect(valorDaPreferencia(true)).toBe("ligado");
    expect(valorDaPreferencia(false)).toBe("desligado");
    expect(CHAVE_PREFERENCIA).toMatch(/^corrida-do-carrinho\./);
  });
});

describe("estado do botão", () => {
  it("anuncia o estado por aria-pressed e o escreve na tela", () => {
    expect(estadoDoBotao(false)).toEqual({ pressionado: "false", texto: "desligado" });
    expect(estadoDoBotao(true)).toEqual({ pressionado: "true", texto: "ligado" });
  });
});
