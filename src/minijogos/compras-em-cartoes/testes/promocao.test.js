import { describe, expect, it } from "vitest";
import { montarLista } from "../regras/lista.js";
import { avaliarPartida, criarPartida, escolher, resultadoDaPartida } from "../regras/partida.js";
import { SEMENTES, estadoDeTeste } from "./apoio.js";

const cartoesComPromocao = (lista) => lista.itens.flatMap((item) => item.cartoes.filter((c) => c.promocao));

describe("promoção calculada certo em centavos (critério 3)", () => {
  it("toda lista tem de 2 a 4 promoções, no destaque, e ao menos duas são leve 3 pague 2", () => {
    const tipos = new Set();
    for (const semente of SEMENTES) {
      const lista = montarLista(semente);
      const promocoes = cartoesComPromocao(lista);
      expect(promocoes.length).toBeGreaterThanOrEqual(2);
      expect(promocoes.length).toBeLessThanOrEqual(4);
      for (const cartao of promocoes) {
        expect(cartao.destaque).toBe(true);
        tipos.add(cartao.promocao.tipo === "desconto" ? `desconto ${cartao.promocao.porcentagem}` : cartao.promocao.tipo);
      }
      expect(promocoes.filter((c) => c.promocao.tipo === "leve3pague2").length).toBeGreaterThanOrEqual(2);
    }
    expect(tipos).toEqual(new Set(["leve3pague2", "desconto 20", "desconto 30"]));
  });

  it("os dois destaques de maior custo da lista sempre têm leve 3 pague 2", () => {
    for (const semente of SEMENTES) {
      const destaques = montarLista(semente).itens.map((item) => item.cartoes.find((c) => c.destaque));
      const terceiroMaior = [...destaques].sort((a, b) => b.custoDaListaCentavos - a.custoDaListaCentavos)[2].custoDaListaCentavos;
      const leve3 = destaques.filter((c) => c.promocao?.tipo === "leve3pague2");
      const acimaDoTerceiro = destaques.filter((c) => c.custoDaListaCentavos > terceiroMaior);
      for (const cartao of acimaDoTerceiro) expect(cartao.promocao?.tipo).toBe("leve3pague2");
      expect(leve3.filter((c) => c.custoDaListaCentavos >= terceiroMaior).length).toBeGreaterThanOrEqual(2);
    }
  });

  it("leve 3 pague 2 leva o triplo da lista e paga o dobro; desconto baixa a porcentagem exata", () => {
    let leve = 0;
    let desconto = 0;
    for (const semente of SEMENTES) {
      for (const cartao of cartoesComPromocao(montarLista(semente))) {
        for (const valor of [cartao.precoPagoUnitarioCentavos, cartao.custoCentavos]) expect(Number.isSafeInteger(valor)).toBe(true);
        if (cartao.promocao.tipo === "leve3pague2") {
          leve += 1;
          expect(cartao.quantidadeLevada).toBe(3 * cartao.quantidade);
          expect(cartao.quantidadePaga).toBe(2 * cartao.quantidade);
          expect(cartao.precoPagoUnitarioCentavos).toBe(cartao.precoUnitarioCentavos);
          expect(cartao.custoCentavos).toBe(2 * cartao.custoDaListaCentavos);
        } else {
          desconto += 1;
          const { porcentagem } = cartao.promocao;
          expect(cartao.quantidadeLevada).toBe(cartao.quantidade);
          expect(cartao.quantidadePaga).toBe(cartao.quantidade);
          expect(cartao.precoPagoUnitarioCentavos * 100).toBe(cartao.precoUnitarioCentavos * (100 - porcentagem));
          expect(cartao.custoCentavos).toBe(cartao.quantidade * cartao.precoPagoUnitarioCentavos);
        }
      }
    }
    expect(leve).toBeGreaterThan(0);
    expect(desconto).toBeGreaterThan(0);
  });

  it("cartão sem promoção custa a quantidade da lista pelo preço de referência", () => {
    for (const item of montarLista(5).itens) {
      for (const cartao of item.cartoes.filter((c) => !c.promocao)) {
        expect(cartao.promocao).toBeNull();
        expect(cartao.quantidadeLevada).toBe(cartao.quantidade);
        expect(cartao.custoCentavos).toBe(cartao.custoDaListaCentavos);
      }
    }
  });

  it("no resultado, o leve 3 pague 2 vira as unidades pagas e as levadas de graça, e a soma fecha", () => {
    let conferidos = 0;
    for (const semente of SEMENTES.slice(0, 30)) {
      let partida = criarPartida(estadoDeTeste(semente)).partida;
      partida.lista.itens.forEach((item, i) => {
        const indice = item.cartoes.findIndex((c) => c.promocao?.tipo === "leve3pague2");
        if (indice >= 0) partida = escolher(partida, i, indice);
      });
      const resultado = resultadoDaPartida(partida);
      const gratis = resultado.itens.filter((i) => i.precoUnitarioCentavos === 0);
      expect(gratis.length).toBeGreaterThanOrEqual(2);
      for (const item of gratis) expect(item.produto).toMatch(/leve 3 pague 2/);
      const soma = resultado.itens.reduce((total, i) => total + i.quantidade * i.precoUnitarioCentavos, 0);
      expect(resultado.variacaoDinheiroCentavos).toBe(-soma);
      expect(soma).toBe(avaliarPartida(partida).gastoCentavos);
      conferidos += 1;
    }
    expect(conferidos).toBe(30);
  });
});
