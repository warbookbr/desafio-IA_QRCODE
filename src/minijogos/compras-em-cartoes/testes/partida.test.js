import { describe, expect, it } from "vitest";
import { LIMITE_VARIACAO_SAUDE, TAMANHO_MAXIMO_RESUMO, validarResultado } from "../../../nucleo/contrato/index.js";
import { criarAleatorio } from "../../../compartilhado/regras/aleatorio.js";
import { nivelDe } from "../regras/necessidades.js";
import {
  ID_MINIJOGO,
  PORCENTO_MAXIMO_ULTRAPROCESSADOS,
  avaliarPartida,
  criarPartida,
  escolher,
  poucoUltraprocessado,
  resultadoDaPartida,
} from "../regras/partida.js";
import { ROBOS } from "../robos/robos_compras.js";
import { SEMENTES, estadoDeTeste } from "./apoio.js";

const nova = (semente, opcoes) => criarPartida(estadoDeTeste(semente), opcoes).partida;

/** Escolhe, em cada item, o índice que `estrategia(item)` devolve (ou pula, com null ou -1). */
function escolherPor(partida, estrategia) {
  return partida.lista.itens.reduce((p, item, i) => {
    const indice = estrategia(item);
    return escolher(p, i, indice === null || indice < 0 ? null : indice);
  }, partida);
}
const primeiro = (filtro) => (item) => item.cartoes.findIndex((c) => filtro(c, item));
const BOM = ["in_natura", "ingrediente_culinario", "nao_alimento"];
const comparador = (item) => ROBOS.comparador(item);

describe("criar a partida", () => {
  it("usa a semente do estado e o orçamento sugerido quando o núcleo não manda um", () => {
    const { ok, partida } = criarPartida(estadoDeTeste(9));
    expect(ok).toBe(true);
    expect(partida.escolhas).toEqual(partida.lista.itens.map(() => null));
    expect(partida.orcamentoCentavos).toBeGreaterThan(0);
    expect(nova(9, { orcamentoCentavos: 12345 }).orcamentoCentavos).toBe(12345);
  });

  it("recusa estado do mês inválido com os erros do contrato (critério 4)", () => {
    const recusa = criarPartida(estadoDeTeste(1, { saude: 101 }));
    expect(recusa.ok).toBe(false);
    expect(recusa.erros.join(" ")).toMatch(/estadoDoMes\.saude/);
    expect(criarPartida(estadoDeTeste(1), { orcamentoCentavos: 10.5 }).ok).toBe(false);
    expect(criarPartida(estadoDeTeste(1), { orcamentoCentavos: -1 }).ok).toBe(false);
  });

  it("recusa item ou cartão fora da lista", () => {
    const partida = nova(1);
    expect(() => escolher(partida, 99, 0)).toThrow(RangeError);
    expect(() => escolher(partida, 0, 3)).toThrow(RangeError);
    expect(() => escolher(partida, 0, -1)).toThrow(RangeError);
  });
});

describe("resultado sempre válido pelo contrato (critério 4)", () => {
  it("qualquer combinação de escolhas, inclusive pular e não escolher nada, passa no contrato", () => {
    for (const semente of SEMENTES) {
      const aleatorio = criarAleatorio(semente * 31 + 7);
      let partida = nova(semente);
      const modo = semente % 3; // 0: nada escolhido; 1: tudo sorteado; 2: sorteado com pulos
      if (modo > 0) {
        partida.lista.itens.forEach((_, i) => {
          const sorteio = aleatorio.inteiro(modo === 2 ? -1 : 0, 2);
          partida = escolher(partida, i, sorteio < 0 ? null : sorteio);
        });
      }
      const resultado = resultadoDaPartida(partida);
      expect(validarResultado(resultado).ok).toBe(true);
      expect(Object.isFrozen(resultado)).toBe(true);
      expect(resultado.minijogo).toBe(ID_MINIJOGO);
      expect(ID_MINIJOGO).toBe("compras-em-cartoes");
      const avaliacao = avaliarPartida(partida);
      expect(resultado.variacaoDinheiroCentavos).toBe(avaliacao.gastoCentavos === 0 ? 0 : -avaliacao.gastoCentavos);
      expect(Object.is(resultado.variacaoDinheiroCentavos, -0)).toBe(false);
      expect(Object.is(resultado.variacaoSaude, -0)).toBe(false);
      const soma = resultado.itens.reduce((t, i) => t + i.quantidade * i.precoUnitarioCentavos, 0);
      expect(soma).toBe(avaliacao.gastoCentavos);
      expect(Math.abs(resultado.variacaoSaude)).toBeLessThanOrEqual(LIMITE_VARIACAO_SAUDE);
      expect(resultado.resumo.length).toBeLessThanOrEqual(TAMANHO_MAXIMO_RESUMO);
      const comprados = partida.escolhas.filter((e) => e !== null).length;
      expect(resultado.resumo).toContain(`; ${comprados} de ${partida.lista.itens.length} itens, `);
      if (modo === 0) expect(resultado.itens).toEqual([]);
    }
  });
});

describe("saúde da compra (critério 5)", () => {
  it("tudo in natura ou ingrediente dá +10 e tudo ultraprocessado (ou pulado) dá -10", () => {
    for (const semente of SEMENTES.slice(0, 40)) {
      expect(avaliarPartida(escolherPor(nova(semente), primeiro((c) => BOM.includes(c.grupoNova)))).variacaoSaude).toBe(10);
      const ruim = escolherPor(nova(semente), primeiro((c, item) => item.tipo === "limpeza" || c.grupoNova === "ultraprocessado"));
      expect(avaliarPartida(ruim).variacaoSaude).toBe(-10);
    }
  });

  it("processado vale 0, limpeza não conta e item de comida pulado vale -1", () => {
    let partida = nova(4);
    const comida = partida.lista.itens.filter((i) => i.tipo === "comida").length;
    const pontos = [];
    partida.lista.itens.forEach((item, i) => {
      if (item.tipo === "limpeza") {
        partida = escolher(partida, i, 0);
        return;
      }
      const indice = item.cartoes.findIndex((c) => c.grupoNova === "processado");
      if (indice >= 0) {
        partida = escolher(partida, i, indice);
        pontos.push(0);
      } else if (pontos.length % 2 === 0) {
        partida = escolher(partida, i, null);
        pontos.push(-1);
      } else {
        partida = escolher(partida, i, item.cartoes.findIndex((c) => BOM.includes(c.grupoNova)));
        pontos.push(1);
      }
    });
    const soma = pontos.reduce((a, b) => a + b, 0);
    expect(pontos).toHaveLength(comida);
    expect(Math.abs(avaliarPartida(partida).variacaoSaude)).toBe(Math.round((10 * Math.abs(soma)) / comida));
    expect(Math.sign(avaliarPartida(partida).variacaoSaude)).toBe(Math.sign(soma));
  });

  it("o arredondamento é simétrico: soma +2 e -2 em 8 itens de comida dão +3 e -3", () => {
    const semente = SEMENTES.find((s) => {
      const itens = nova(s).lista.itens;
      return itens.length === 8 && itens.every((i) => i.tipo === "comida");
    });
    expect(semente).toBeDefined();
    const jogar = (bons) =>
      nova(semente).lista.itens.reduce((p, item, i) => escolher(p, i, i < bons ? item.cartoes.findIndex((c) => nivelDe(c) === 0) : null), nova(semente));
    expect(avaliarPartida(jogar(5)).variacaoSaude).toBe(3); // 5 - 3 = +2 → 2,5
    expect(avaliarPartida(jogar(3)).variacaoSaude).toBe(-3); // 3 - 5 = -2 → -2,5
    expect(avaliarPartida(jogar(4)).variacaoSaude).toBe(0);
  });
});

describe("estrelas (critério 6)", () => {
  it("compra completa, menos processada e comparando preço: três estrelas", () => {
    const avaliacao = avaliarPartida(escolherPor(nova(2), comparador));
    expect(avaliacao.criterios).toEqual({ listaCompleta: true, dentroDoOrcamento: true, poucoUltraprocessado: true });
    expect(avaliacao.estrelas).toBe(3);
  });

  it("cada critério vale uma estrela; a do orçamento exige a lista completa", () => {
    const completa = escolherPor(nova(2), comparador);
    const pulada = escolher(completa, 0, null);
    expect(avaliarPartida(pulada).criterios).toEqual({ listaCompleta: false, dentroDoOrcamento: false, poucoUltraprocessado: true });
    expect(avaliarPartida(pulada).estrelas).toBe(1);

    const semFolga = escolherPor(nova(2, { orcamentoCentavos: 100 }), comparador);
    expect(avaliarPartida(semFolga).criterios.dentroDoOrcamento).toBe(false);
    expect(avaliarPartida(semFolga).estrelas).toBe(2);

    const indice = completa.lista.itens.findIndex((i) => i.tipo === "comida" && i.cartoes.some((c) => c.grupoNova === "ultraprocessado"));
    const ultra = completa.lista.itens[indice].cartoes.findIndex((c) => c.grupoNova === "ultraprocessado");
    const comUltra = escolher(escolherPor(nova(2, { orcamentoCentavos: 10_000_000 }), comparador), indice, ultra);
    const avaliacao = avaliarPartida(comUltra);
    expect(avaliacao.parteUltraprocessado).toBeGreaterThan(0.2);
    expect(avaliacao.criterios).toEqual({ listaCompleta: true, dentroDoOrcamento: true, poucoUltraprocessado: false });
    expect(avaliacao.estrelas).toBe(2);
  });

  it("gasto exatamente igual ao orçamento ganha a estrela; um centavo a mais, não", () => {
    const gasto = avaliarPartida(escolherPor(nova(7), comparador)).gastoCentavos;
    expect(avaliarPartida(escolherPor(nova(7, { orcamentoCentavos: gasto }), comparador)).criterios.dentroDoOrcamento).toBe(true);
    expect(avaliarPartida(escolherPor(nova(7, { orcamentoCentavos: gasto }), comparador)).estouroCentavos).toBe(0);
    const apertada = avaliarPartida(escolherPor(nova(7, { orcamentoCentavos: gasto - 1 }), comparador));
    expect(apertada.criterios.dentroDoOrcamento).toBe(false);
    expect(apertada.estouroCentavos).toBe(1);
  });

  it("ultraprocessados exatamente em 20% do gasto em comida ganham a estrela; acima, não", () => {
    expect(PORCENTO_MAXIMO_ULTRAPROCESSADOS).toBe(20);
    expect(poucoUltraprocessado(1000, 200)).toBe(true);
    expect(poucoUltraprocessado(1000, 201)).toBe(false);
    expect(poucoUltraprocessado(1000, 0)).toBe(true);
    expect(poucoUltraprocessado(0, 0)).toBe(false);
    for (const semente of SEMENTES.slice(0, 60)) {
      const aleatorio = criarAleatorio(semente);
      const a = avaliarPartida(escolherPor(nova(semente), () => aleatorio.inteiro(0, 2)));
      expect(a.parteUltraprocessado).toBeCloseTo(a.gastoComidaCentavos === 0 ? 0 : a.gastoUltraprocessadoCentavos / a.gastoComidaCentavos);
      expect(a.criterios.poucoUltraprocessado).toBe(poucoUltraprocessado(a.gastoComidaCentavos, a.gastoUltraprocessadoCentavos));
      expect(a.estrelas).toBe(Object.values(a.criterios).filter(Boolean).length);
    }
  });

  it("não comprar nada fica com zero estrelas", () => {
    const vazia = avaliarPartida(nova(3));
    expect(vazia.gastoCentavos).toBe(0);
    expect(vazia.criterios).toEqual({ listaCompleta: false, dentroDoOrcamento: false, poucoUltraprocessado: false });
    expect(vazia.estrelas).toBe(0);
    expect(resultadoDaPartida(nova(3)).resumo).toMatch(/0 de \d itens, 0 estrelas\.$/);
  });
});

describe("escolha fora do orçamento não é bloqueada (critério 7)", () => {
  it("aceita a escolha que estoura e mostra o estouro na avaliação e no resumo", () => {
    const cheia = escolherPor(nova(6, { orcamentoCentavos: 1000 }), () => 0);
    expect(cheia.escolhas.every((e) => e === 0)).toBe(true);
    const avaliacao = avaliarPartida(cheia);
    expect(avaliacao.estouroCentavos).toBe(avaliacao.gastoCentavos - 1000);
    expect(avaliacao.estouroCentavos).toBeGreaterThan(0);
    expect(resultadoDaPartida(cheia).resumo).toMatch(/passou R\$ [\d.]+,\d\d do orçamento/);
  });

  it("dentro do orçamento, o estouro é zero", () => {
    const partida = escolherPor(nova(6), comparador);
    expect(avaliarPartida(partida).estouroCentavos).toBe(0);
    expect(resultadoDaPartida(partida).resumo).not.toMatch(/passou/);
  });
});

describe("regras puras (critério 9)", () => {
  it("escolher devolve uma partida nova congelada e não muda a anterior", () => {
    const partida = nova(8);
    const copia = JSON.stringify(partida);
    const depois = escolher(partida, 0, 1);
    expect(depois).not.toBe(partida);
    expect(JSON.stringify(partida)).toBe(copia);
    expect(Object.isFrozen(depois)).toBe(true);
    expect(Object.isFrozen(depois.escolhas)).toBe(true);
    expect(depois.escolhas[0]).toBe(1);
    expect(escolher(depois, 0, null).escolhas[0]).toBeNull();
  });

  it("avaliar não muda a partida e devolve objeto congelado; o mesmo estado dá o mesmo resultado", () => {
    const partida = escolher(nova(8), 1, 2);
    const copia = JSON.stringify(partida);
    const avaliacao = avaliarPartida(partida);
    expect(JSON.stringify(partida)).toBe(copia);
    expect(Object.isFrozen(avaliacao)).toBe(true);
    expect(Object.isFrozen(avaliacao.explicacoes)).toBe(true);
    expect(resultadoDaPartida(partida)).toEqual(resultadoDaPartida(escolher(nova(8), 1, 2)));
  });
});
