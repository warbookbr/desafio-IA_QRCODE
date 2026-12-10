import { describe, expect, it } from "vitest";
import { nivelDe } from "../regras/necessidades.js";
import { montarLista } from "../regras/lista.js";
import { avaliarPartida, criarPartida, escolher, resultadoDaPartida } from "../regras/partida.js";
import { SEMENTES, estadoDeTeste } from "./apoio.js";

const cartoesComPromocao = (lista) => lista.itens.flatMap((item) => item.cartoes.filter((c) => c.promocao).map((cartao) => ({ item, cartao })));
const armadilha = ({ cartao }) => nivelDe(cartao) > 0;

describe("promoções boas e armadilhas (critério 3)", () => {
  it("toda lista tem 2 armadilhas, nos destaques de comida de maior custo, com leve 3 pague 2", () => {
    for (const semente of SEMENTES) {
      const lista = montarLista(semente);
      const armadilhas = cartoesComPromocao(lista).filter(armadilha);
      expect(armadilhas).toHaveLength(2);
      for (const { item, cartao } of armadilhas) {
        expect(item.tipo).toBe("comida");
        expect(cartao.destaque).toBe(true);
        expect(cartao.promocao).toEqual({ tipo: "leve3pague2" });
      }
      const custos = lista.itens.filter((i) => i.tipo === "comida").map((i) => i.cartoes.find((c) => c.destaque).custoDaListaCentavos);
      const terceiro = [...custos].sort((a, b) => b - a)[2];
      for (const { cartao } of armadilhas) expect(cartao.custoDaListaCentavos).toBeGreaterThanOrEqual(terceiro);
      for (const item of lista.itens.filter((i) => i.tipo === "comida")) {
        const destaque = item.cartoes.find((c) => c.destaque);
        if (destaque.custoDaListaCentavos > terceiro) expect(destaque.promocao?.tipo).toBe("leve3pague2");
      }
    }
  });

  it("toda lista tem 1 ou 2 promoções boas, num cartão menos processado de outro item", () => {
    const quantas = new Set();
    for (const semente of SEMENTES) {
      const lista = montarLista(semente);
      const boas = cartoesComPromocao(lista).filter((p) => !armadilha(p));
      quantas.add(boas.length);
      expect(boas.length).toBeGreaterThanOrEqual(1);
      expect(boas.length).toBeLessThanOrEqual(2);
      for (const { cartao } of boas) expect(nivelDe(cartao)).toBe(0);
      for (const item of lista.itens) expect(item.cartoes.filter((c) => c.promocao).length).toBeLessThanOrEqual(1);
    }
    expect(quantas).toEqual(new Set([1, 2]));
  });

  it("leve 3 pague 2 bom só no que não estraga; lá, metade das vezes é leve 3 e metade é desconto", () => {
    let leve3NoEstocavel = 0;
    let descontoNoEstocavel = 0;
    const porcentagens = new Set();
    for (const semente of SEMENTES) {
      for (const { item, cartao } of cartoesComPromocao(montarLista(semente)).filter((p) => !armadilha(p))) {
        if (cartao.promocao.tipo === "desconto") porcentagens.add(cartao.promocao.porcentagem);
        if (!item.estocavel) {
          expect(cartao.promocao.tipo).toBe("desconto");
        } else if (cartao.promocao.tipo === "leve3pague2") {
          leve3NoEstocavel += 1;
        } else {
          descontoNoEstocavel += 1;
        }
      }
    }
    const parte = leve3NoEstocavel / (leve3NoEstocavel + descontoNoEstocavel);
    expect(parte).toBeGreaterThan(0.3);
    expect(parte).toBeLessThan(0.7);
    expect(porcentagens).toEqual(new Set([20, 30]));
  });
});

describe("promoção calculada certo em centavos (critério 3)", () => {
  it("leve 3 pague 2 leva o triplo da lista e paga o dobro; desconto baixa a porcentagem exata", () => {
    let leve = 0;
    let desconto = 0;
    for (const semente of SEMENTES) {
      for (const { cartao } of cartoesComPromocao(montarLista(semente))) {
        for (const valor of [cartao.precoPagoUnitarioCentavos, cartao.custoCentavos]) expect(Number.isSafeInteger(valor)).toBe(true);
        if (cartao.promocao.tipo === "leve3pague2") {
          leve += 1;
          expect(cartao.quantidadeLevada).toBe(3 * cartao.quantidade);
          expect(cartao.quantidadePaga).toBe(2 * cartao.quantidade);
          expect(cartao.precoPagoUnitarioCentavos).toBe(cartao.precoUnitarioCentavos);
          expect(cartao.custoCentavos).toBe(2 * cartao.custoDaListaCentavos);
          expect(cartao.precoPorUnidadeLevadaCentavos).toBe(Math.round((2 * cartao.precoUnitarioCentavos) / 3));
        } else {
          desconto += 1;
          const { porcentagem } = cartao.promocao;
          expect(cartao.quantidadeLevada).toBe(cartao.quantidade);
          expect(cartao.quantidadePaga).toBe(cartao.quantidade);
          expect(cartao.precoPagoUnitarioCentavos * 100).toBe(cartao.precoUnitarioCentavos * (100 - porcentagem));
          expect(cartao.custoCentavos).toBe(cartao.quantidade * cartao.precoPagoUnitarioCentavos);
          expect(cartao.precoPorUnidadeLevadaCentavos).toBe(cartao.precoPagoUnitarioCentavos);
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
        expect(cartao.precoPorUnidadeLevadaCentavos).toBe(cartao.precoUnitarioCentavos);
      }
    }
  });

  it("no resultado, o leve 3 pague 2 vira as unidades pagas e as levadas de graça, e a soma fecha", () => {
    for (const semente of SEMENTES.slice(0, 30)) {
      let partida = criarPartida(estadoDeTeste(semente)).partida;
      partida.lista.itens.forEach((item, i) => {
        const indice = item.cartoes.findIndex((c) => c.promocao);
        if (indice >= 0) partida = escolher(partida, i, indice);
      });
      const resultado = resultadoDaPartida(partida);
      const gratis = resultado.itens.filter((i) => i.precoUnitarioCentavos === 0);
      expect(gratis.length).toBeGreaterThanOrEqual(2);
      for (const item of gratis) expect(item.produto).toMatch(/\(grátis no leve 3 pague 2\)$/);
      const soma = resultado.itens.reduce((total, i) => total + i.quantidade * i.precoUnitarioCentavos, 0);
      expect(resultado.variacaoDinheiroCentavos).toBe(-soma);
      expect(soma).toBe(avaliarPartida(partida).gastoCentavos);
    }
  });
});
