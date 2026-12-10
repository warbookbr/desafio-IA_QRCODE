import { describe, expect, it } from "vitest";
import produtos from "../../../conteudo/dados/produtos.json" with { type: "json" };
import precos from "../../../conteudo/dados/precos.json" with { type: "json" };
import { NECESSIDADES, nivelDe } from "../regras/necessidades.js";
import { FOLGA_DO_ORCAMENTO_PORCENTO, TAMANHO_DA_LISTA, montarLista, orcamentoSugerido } from "../regras/lista.js";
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

  it("sorteia as necessidades: todas aparecem e a primeira da lista varia", () => {
    const listas = SEMENTES.map((s) => montarLista(s));
    const vistas = new Set(listas.flatMap((l) => l.itens.map((i) => i.necessidade)));
    expect(vistas).toEqual(new Set(NECESSIDADES.map((n) => n.id)));
    const primeiras = new Set(listas.map((l) => l.itens[0].necessidade));
    expect(primeiras.size).toBe(NECESSIDADES.length);
  });

  it("embaralha os cartões: o destaque cai em todas as posições, perto de um terço em cada", () => {
    const posicoes = [0, 0, 0];
    for (const semente of SEMENTES) {
      for (const item of montarLista(semente).itens) posicoes[item.cartoes.findIndex((c) => c.destaque)] += 1;
    }
    const total = posicoes.reduce((a, b) => a + b, 0);
    for (const quantas of posicoes) expect(quantas / total).toBeGreaterThan(0.25);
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
        // O destaque de comida é o mais processado: é nele que cai a armadilha.
        expect(produtoPorId.get(necessidade.destaque).grupoNova).not.toBe("in_natura");
        expect(COMIDA_BOA.has(produtoPorId.get(necessidade.destaque).grupoNova)).toBe(false);
      } else {
        expect(necessidade.tipo).toBe("limpeza");
        for (const id of ids) expect(produtoPorId.get(id).categoria).toBe("limpeza_higiene");
      }
    }
  });

  it("só o que não estraga é estocável: arroz ou massa e limpeza", () => {
    expect(NECESSIDADES.filter((n) => n.estocavel).map((n) => n.id)).toEqual(["base_do_prato", "limpeza"]);
    const base = NECESSIDADES.find((n) => n.id === "base_do_prato");
    for (const cartao of base.cartoes) expect(produtoPorId.get(cartao.produto).categoria).toBe("alimentacao_basica");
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
          expect(cartao.precoPorUnidadeLevadaCentavos).toBe(Math.round(cartao.custoCentavos / cartao.quantidadeLevada));
          expect(cartao.custoPelaListaCentavos).toBe(Math.round((cartao.custoCentavos * cartao.quantidade) / cartao.quantidadeLevada));
        }
      }
    }
  });

  it("a loja sem promoção monta a mesma lista, sem nenhuma promoção", () => {
    for (const semente of SEMENTES.slice(0, 50)) {
      const com = montarLista(semente);
      const sem = montarLista(semente, { lojaSemPromocao: true });
      expect(sem.itens.map((i) => i.cartoes.map((c) => c.produto))).toEqual(com.itens.map((i) => i.cartoes.map((c) => c.produto)));
      for (const item of sem.itens) for (const cartao of item.cartoes) expect(cartao.promocao).toBeNull();
    }
  });

  it("o orçamento sugerido é a média dos cartões menos processados a preço cheio, mais 10%, e não depende das promoções", () => {
    expect(FOLGA_DO_ORCAMENTO_PORCENTO).toBe(10);
    for (const semente of SEMENTES) {
      const lista = montarLista(semente);
      const base = lista.itens.reduce((total, item) => {
        const menos = item.cartoes.filter((c) => nivelDe(c) === 0);
        return total + menos.reduce((s, c) => s + c.custoDaListaCentavos, 0) / menos.length;
      }, 0);
      const orcamento = orcamentoSugerido(lista);
      expect(orcamento % 100).toBe(0);
      expect(orcamento).toBeGreaterThanOrEqual(base * 1.1 - 1e-6);
      expect(orcamento).toBeLessThan(base * 1.1 + 100);
      expect(orcamentoSugerido(montarLista(semente, { lojaSemPromocao: true }))).toBe(orcamento);
    }
  });

  it("a lista é congelada", () => {
    const lista = montarLista(3);
    expect(Object.isFrozen(lista)).toBe(true);
    expect(Object.isFrozen(lista.itens[0].cartoes[0])).toBe(true);
  });
});
