import { describe, expect, it } from "vitest";
import produtos from "../../../conteudo/dados/produtos.json" with { type: "json" };
import precos from "../../../conteudo/dados/precos.json" with { type: "json" };
import { NECESSIDADES } from "../regras/necessidades.js";
import { TAMANHO_DA_LISTA, montarLista, orcamentoSugerido, custoPlanejado } from "../regras/lista.js";
import { SEMENTES } from "./apoio.js";

const produtoPorId = new Map(produtos.produtos.map((p) => [p.id, p]));
const precoPorId = new Map(precos.precos.map((p) => [p.id, p]));
const COMIDA_BOA = new Set(["in_natura", "ingrediente_culinario"]);

describe("mesma semente, mesma lista (critério 1)", () => {
  it("monta a mesma lista com a mesma semente", () => {
    expect(montarLista(42)).toEqual(montarLista(42));
    expect(montarLista(-7)).toEqual(montarLista(-7));
  });

  it("varia com a semente e usa todos os tamanhos de 6 a 8", () => {
    const listas = SEMENTES.slice(0, 50).map((s) => montarLista(s));
    const formas = new Set(listas.map((l) => JSON.stringify(l)));
    expect(formas.size).toBeGreaterThan(40);
    expect(new Set(listas.map((l) => l.itens.length))).toEqual(new Set([6, 7, 8]));
    expect(TAMANHO_DA_LISTA).toEqual({ minimo: 6, maximo: 8 });
  });

  it("recusa semente que não é inteira", () => {
    expect(() => montarLista(1.5)).toThrow(TypeError);
  });
});

describe("opções coerentes com o conteúdo (critério 2)", () => {
  it("o catálogo aponta para produtos do conteúdo, com 3 cartões diferentes", () => {
    expect(NECESSIDADES.length).toBe(11);
    expect(new Set(NECESSIDADES.map((n) => n.id)).size).toBe(NECESSIDADES.length);
    for (const necessidade of NECESSIDADES) {
      expect(necessidade.cartoes).toHaveLength(3);
      const ids = necessidade.cartoes.map((c) => c.produto);
      expect(new Set(ids).size).toBe(3);
      for (const cartao of necessidade.cartoes) {
        expect(produtoPorId.has(cartao.produto), cartao.produto).toBe(true);
        expect(Number.isSafeInteger(cartao.quantidade) && cartao.quantidade >= 1).toBe(true);
      }
      expect(ids).toContain(necessidade.destaque);
      const grupos = ids.map((id) => produtoPorId.get(id).grupoNova);
      if (necessidade.tipo === "comida") {
        expect(grupos.some((g) => COMIDA_BOA.has(g)), necessidade.id).toBe(true);
        expect(grupos).not.toContain("nao_alimento");
      } else {
        expect(necessidade.tipo).toBe("limpeza");
        for (const id of ids) expect(produtoPorId.get(id).categoria).toBe("limpeza_higiene");
      }
    }
  });

  it("cada lista traz nome, grupo e preço do conteúdo, sem repetir necessidade, com um destaque por item", () => {
    for (const semente of SEMENTES) {
      const lista = montarLista(semente);
      expect(lista.itens.length).toBeGreaterThanOrEqual(6);
      expect(lista.itens.length).toBeLessThanOrEqual(8);
      expect(new Set(lista.itens.map((i) => i.necessidade)).size).toBe(lista.itens.length);
      for (const item of lista.itens) {
        expect(item.cartoes).toHaveLength(3);
        expect(item.cartoes.filter((c) => c.destaque)).toHaveLength(1);
        for (const cartao of item.cartoes) {
          const produto = produtoPorId.get(cartao.produto);
          expect(cartao.nome).toBe(produto.nome);
          expect(cartao.grupoNova).toBe(produto.grupoNova);
          expect(cartao.precoUnitarioCentavos).toBe(precoPorId.get(cartao.produto).precoCentavos);
          expect(cartao.custoDaListaCentavos).toBe(cartao.quantidade * cartao.precoUnitarioCentavos);
        }
      }
    }
  });

  it("o orçamento sugerido é o custo planejado com 10% de folga, arredondado para cima ao real", () => {
    for (const semente of SEMENTES) {
      const lista = montarLista(semente);
      const planejado = custoPlanejado(lista);
      const orcamento = orcamentoSugerido(lista);
      expect(orcamento % 100).toBe(0);
      expect(orcamento * 100).toBeGreaterThanOrEqual(planejado * 110);
      expect(orcamento * 100 - planejado * 110).toBeLessThan(100 * 100);
    }
  });

  it("a lista é congelada", () => {
    const lista = montarLista(3);
    expect(Object.isFrozen(lista)).toBe(true);
    expect(Object.isFrozen(lista.itens[0].cartoes[0])).toBe(true);
  });
});
