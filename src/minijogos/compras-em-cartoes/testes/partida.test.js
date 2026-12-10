import { describe, expect, it } from "vitest";
import { LIMITE_VARIACAO_SAUDE, TAMANHO_MAXIMO_RESUMO, validarResultado } from "../../../nucleo/contrato/index.js";
import { criarAleatorio } from "../../../compartilhado/regras/aleatorio.js";
import {
  ID_MINIJOGO,
  PARTE_MAXIMA_ULTRAPROCESSADOS,
  avaliarPartida,
  criarPartida,
  escolher,
  resultadoDaPartida,
} from "../regras/partida.js";
import { cartaoPlanejado } from "../regras/lista.js";
import { SEMENTES, estadoDeTeste } from "./apoio.js";

const nova = (partida) => criarPartida(estadoDeTeste(partida)).partida;

/** Escolhe, em cada item, o primeiro cartão que passa no filtro (ou pula, se nenhum passa). */
function escolherPor(partida, filtro) {
  return partida.lista.itens.reduce((p, item, i) => {
    const indice = item.cartoes.findIndex((c) => filtro(c, item));
    return escolher(p, i, indice >= 0 ? indice : null);
  }, partida);
}

const BOM = ["in_natura", "ingrediente_culinario", "nao_alimento"];
/** O cartão da lista planejada: menos processado e mais barato. */
const planejado = (c, item) => c === cartaoPlanejado(item);

describe("criar a partida", () => {
  it("usa a semente do estado e o orçamento sugerido quando o núcleo não manda um", () => {
    const { ok, partida } = criarPartida(estadoDeTeste(9));
    expect(ok).toBe(true);
    expect(partida.escolhas).toEqual(partida.lista.itens.map(() => null));
    expect(partida.orcamentoCentavos).toBeGreaterThan(0);
    expect(criarPartida(estadoDeTeste(9), { orcamentoCentavos: 12345 }).partida.orcamentoCentavos).toBe(12345);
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
      const soma = resultado.itens.reduce((t, i) => t + i.quantidade * i.precoUnitarioCentavos, 0);
      expect(soma).toBe(avaliacao.gastoCentavos);
      expect(Math.abs(resultado.variacaoSaude)).toBeLessThanOrEqual(LIMITE_VARIACAO_SAUDE);
      expect(resultado.resumo.length).toBeLessThanOrEqual(TAMANHO_MAXIMO_RESUMO);
      if (modo === 0) expect(resultado.itens).toEqual([]);
    }
  });
});

describe("saúde da compra (critério 5)", () => {
  it("tudo in natura ou ingrediente dá +10 e tudo ultraprocessado (ou pulado) dá -10", () => {
    for (const semente of SEMENTES.slice(0, 40)) {
      const boa = escolherPor(nova(semente), (c) => BOM.includes(c.grupoNova));
      expect(avaliarPartida(boa).variacaoSaude).toBe(10);
      const ruim = escolherPor(nova(semente), (c, item) => (item.tipo === "limpeza" ? true : c.grupoNova === "ultraprocessado"));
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
    expect(avaliarPartida(partida).variacaoSaude).toBe(Math.round((10 * soma) / comida));
  });
});

describe("estrelas (critério 6)", () => {
  it("compra planejada completa: três estrelas", () => {
    const partida = escolherPor(nova(2), planejado);
    const avaliacao = avaliarPartida(partida);
    expect(avaliacao.criterios).toEqual({ listaCompleta: true, dentroDoOrcamento: true, poucoUltraprocessado: true });
    expect(avaliacao.estrelas).toBe(3);
  });

  it("cada critério vale uma estrela", () => {
    const partida = escolherPor(nova(2), planejado);
    const pulada = escolher(partida, 0, null);
    expect(avaliarPartida(pulada).criterios.listaCompleta).toBe(false);
    expect(avaliarPartida(pulada).estrelas).toBe(2);

    const apertada = criarPartida(estadoDeTeste(2), { orcamentoCentavos: 100 }).partida;
    const semFolga = escolherPor(apertada, planejado);
    expect(avaliarPartida(semFolga).criterios.dentroDoOrcamento).toBe(false);
    expect(avaliarPartida(semFolga).estrelas).toBe(2);

    // Troca um item de comida do planejado pelo ultraprocessado mais caro do item.
    const base = escolherPor(nova(2), planejado);
    const indice = base.lista.itens.findIndex((i) => i.tipo === "comida" && i.cartoes.some((c) => c.grupoNova === "ultraprocessado"));
    const caro = base.lista.itens[indice].cartoes.findIndex((c) => c.grupoNova === "ultraprocessado");
    const generosa = criarPartida(estadoDeTeste(2), { orcamentoCentavos: 10_000_000 }).partida;
    const comUltra = escolher(escolherPor(generosa, planejado), indice, caro);
    const avaliacao = avaliarPartida(comUltra);
    expect(avaliacao.parteUltraprocessado).toBeGreaterThan(0.2);
    expect(avaliacao.criterios).toEqual({ listaCompleta: true, dentroDoOrcamento: true, poucoUltraprocessado: false });
    expect(avaliacao.estrelas).toBe(2);
  });

  it("o limite de ultraprocessados é 20% do gasto em comida", () => {
    expect(PARTE_MAXIMA_ULTRAPROCESSADOS).toBe(0.2);
    for (const semente of SEMENTES.slice(0, 60)) {
      const aleatorio = criarAleatorio(semente);
      let partida = nova(semente);
      partida.lista.itens.forEach((_, i) => (partida = escolher(partida, i, aleatorio.inteiro(0, 2))));
      const a = avaliarPartida(partida);
      expect(a.parteUltraprocessado).toBeCloseTo(a.gastoComidaCentavos === 0 ? 0 : a.gastoUltraprocessadoCentavos / a.gastoComidaCentavos);
      expect(a.criterios.poucoUltraprocessado).toBe(a.gastoComidaCentavos > 0 && a.gastoUltraprocessadoCentavos <= 0.2 * a.gastoComidaCentavos);
      expect(a.estrelas).toBe(Object.values(a.criterios).filter(Boolean).length);
    }
  });

  it("compra vazia não ganha a estrela dos ultraprocessados", () => {
    const vazia = avaliarPartida(nova(3));
    expect(vazia.gastoCentavos).toBe(0);
    expect(vazia.criterios).toEqual({ listaCompleta: false, dentroDoOrcamento: true, poucoUltraprocessado: false });
    expect(vazia.estrelas).toBe(1);
  });
});

describe("escolha fora do orçamento não é bloqueada (critério 7)", () => {
  it("aceita a escolha que estoura e mostra o estouro na avaliação e no resumo", () => {
    const apertada = criarPartida(estadoDeTeste(6), { orcamentoCentavos: 1000 }).partida;
    const cheia = escolherPor(apertada, () => true);
    expect(cheia.escolhas.every((e) => e === 0)).toBe(true);
    const avaliacao = avaliarPartida(cheia);
    expect(avaliacao.estouroCentavos).toBe(avaliacao.gastoCentavos - 1000);
    expect(avaliacao.estouroCentavos).toBeGreaterThan(0);
    expect(resultadoDaPartida(cheia).resumo).toMatch(/passou R\$ [\d.]+,\d\d do orçamento/);
  });

  it("dentro do orçamento, o estouro é zero", () => {
    const partida = escolherPor(nova(6), planejado);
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
