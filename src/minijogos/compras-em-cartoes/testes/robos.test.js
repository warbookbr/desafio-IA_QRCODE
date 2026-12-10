import { describe, expect, it } from "vitest";
import { validarResultado } from "../../../nucleo/contrato/index.js";
import { ROBOS, jogarComRobo } from "../robos/robos_compras.js";
import { avaliar } from "../robos/eval.js";
import { SEMENTES, estadoDeTeste } from "./apoio.js";

const media = (valores) => valores.reduce((a, b) => a + b, 0) / valores.length;

function jogarTodas(nome) {
  return SEMENTES.map((semente) => jogarComRobo(nome, estadoDeTeste(semente)));
}

describe("robôs jogadores (critério 10)", () => {
  const partidas = Object.fromEntries(Object.keys(ROBOS).map((nome) => [nome, jogarTodas(nome)]));
  const estrelas = (nome) => partidas[nome].map((p) => p.avaliacao.estrelas);
  const saude = (nome) => partidas[nome].map((p) => p.avaliacao.variacaoSaude);

  it("tem os três robôs", () => {
    expect(Object.keys(ROBOS).sort()).toEqual(["aleatorio", "comparador", "promocao"]);
  });

  it("o robô da promoção fica com no máximo uma estrela em todas as sementes", () => {
    expect(Math.max(...estrelas("promocao"))).toBeLessThanOrEqual(1);
  });

  it("o comparador fica com três estrelas em todas as sementes", () => {
    expect(Math.min(...estrelas("comparador"))).toBe(3);
  });

  it("o aleatório fica no meio, em estrelas e em saúde", () => {
    expect(media(estrelas("aleatorio"))).toBeGreaterThan(media(estrelas("promocao")));
    expect(media(estrelas("aleatorio"))).toBeLessThan(media(estrelas("comparador")));
    expect(media(saude("aleatorio"))).toBeGreaterThan(media(saude("promocao")));
    expect(media(saude("aleatorio"))).toBeLessThan(media(saude("comparador")));
  });

  it("todos os resultados passam no contrato e a mesma semente dá a mesma partida", () => {
    for (const lista of Object.values(partidas)) for (const p of lista) expect(validarResultado(p.resultado).ok).toBe(true);
    for (const nome of Object.keys(ROBOS)) {
      expect(jogarComRobo(nome, estadoDeTeste(17)).resultado).toEqual(jogarComRobo(nome, estadoDeTeste(17)).resultado);
    }
  });

  it("recusa robô desconhecido", () => {
    expect(() => jogarComRobo("guloso", estadoDeTeste(1))).toThrow(RangeError);
  });
});

describe("eval do minijogo (convenção da frente de Evals)", () => {
  it("devolve métricas no formato, todas as que têm limite dentro dele", () => {
    const { metricas } = avaliar({ semente: 1 });
    expect(Object.keys(metricas).length).toBeGreaterThan(0);
    for (const [nome, m] of Object.entries(metricas)) {
      expect(nome).toMatch(/^[a-z0-9]+(_[a-z0-9]+)*$/);
      expect(Number.isFinite(m.valor)).toBe(true);
      expect(typeof m.descricao).toBe("string");
      if (m.melhor !== undefined) expect(["maior", "menor"]).toContain(m.melhor);
      if (m.minimo !== undefined) expect(m.valor, nome).toBeGreaterThanOrEqual(m.minimo);
      if (m.maximo !== undefined) expect(m.valor, nome).toBeLessThanOrEqual(m.maximo);
    }
    expect(metricas.promocao_ate_1_estrela_fracao.minimo).toBe(1);
    expect(metricas.comparador_3_estrelas_fracao.minimo).toBe(1);
    expect(avaliar({ semente: 1 })).toEqual(avaliar({ semente: 1 }));
  });
});
