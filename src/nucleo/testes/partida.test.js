// Núcleo, módulo de partida (mundo 2a.1, critérios 1 a 5): a máquina de
// estados da semana sobre o mês do núcleo e o registro de ações.
import { describe, expect, it } from "vitest";
import { criarPartida, jogar, refazerPartida } from "../regras/partida.js";
import { ROTEIRO_DE_TESTE } from "./roteiro_de_teste.js";

const nova = () => {
  const r = criarPartida({ semente: 7 }, ROTEIRO_DE_TESTE);
  expect(r.ok).toBe(true);
  return r.partida;
};

/** Joga várias ações em ordem; falha o teste se uma for recusada. */
function jogarTudo(partida, acoes) {
  return acoes.reduce((p, acao) => {
    const r = jogar(p, acao);
    expect(r.erros ?? []).toEqual([]);
    return r.partida;
  }, partida);
}

const RANCHO_SIMPLES = [
  { tipo: "oferta", levar: false },
  ...[1, 2, 3, 4].map((semana) => ({ tipo: "prato", semana, prato: "simples" })),
];

describe("partida nova (critério 1)", () => {
  it("começa no mês 1, semana 1, na etapa do rancho, com o registro vazio e os números do núcleo", () => {
    const p = nova();
    expect(p).toMatchObject({ etapa: "rancho", dificuldade: "normal", acoes: [], balanco: null, resumo: null });
    expect(p.mes.mes).toBe(1);
    expect(p.mes.semana).toBe(1);
    // Normal: saldo 0 + R$ 3.000,00 de renda - R$ 1.595,00 de contas.
    expect(p.mes.saldoCentavos).toBe(140500);
    expect(p.mes.reservaCentavos).toBe(0);
    expect(p.roteiroDoMes.meta.nome).toBe("Vasinhos de temperos");
    expect(Object.isFrozen(p)).toBe(true);
  });

  it.each(["tranquila", "apertada"])("a dificuldade %s é recusada: está em desenvolvimento", (dificuldade) => {
    const r = criarPartida({ semente: 1, dificuldade }, ROTEIRO_DE_TESTE);
    expect(r.ok).toBe(false);
    expect(r.erros.join(" ")).toMatch(/em desenvolvimento/);
  });

  it("recusa semente que não é inteira e roteiro sem meses", () => {
    expect(criarPartida({ semente: 1.5 }, ROTEIRO_DE_TESTE).ok).toBe(false);
    expect(criarPartida({ semente: 1 }, { ...ROTEIRO_DE_TESTE, meses: [] }).ok).toBe(false);
  });
});

describe("rancho (critério 2)", () => {
  it("uma pergunta por vez; só na quarta resposta a compra entra no mês", () => {
    let p = nova();
    p = jogarTudo(p, RANCHO_SIMPLES.slice(0, 4));
    expect(p.etapa).toBe("rancho");
    expect(p.mes.saldoCentavos).toBe(140500);
    expect(p.rancho.pratos).toEqual(["simples", "simples", "simples"]);
    p = jogarTudo(p, RANCHO_SIMPLES.slice(4));
    expect(p.etapa).toBe("semana");
    // 4 x R$ 259,00 + R$ 9,00 da ida.
    expect(p.mes.saldoCentavos).toBe(140500 - 4 * 25900 - 900);
    expect(p.mes.energia).toBe(p.mes.energiaPorSemana[0] - 10);
    expect(p.mes.coberturaDaCestaPontosBase).toBe(10000);
  });

  it("a oferta levada soma o efeito: a boa abate, a ruim soma", () => {
    const p = jogarTudo(nova(), [{ tipo: "oferta", levar: true }, ...RANCHO_SIMPLES.slice(1)]);
    expect(p.mes.saldoCentavos).toBe(140500 - 4 * 25900 - 900 + 1200);
  });

  it("uma semana já respondida pode ser trocada antes da quarta", () => {
    const p = jogarTudo(nova(), [RANCHO_SIMPLES[0], RANCHO_SIMPLES[1], { tipo: "prato", semana: 1, prato: "colorido" }]);
    expect(p.rancho.pratos).toEqual(["colorido"]);
  });

  it.each([
    ["prato antes da oferta", [{ tipo: "prato", semana: 1, prato: "simples" }]],
    ["pergunta fora de ordem", [RANCHO_SIMPLES[0], { tipo: "prato", semana: 2, prato: "simples" }]],
    ["prato desconhecido", [RANCHO_SIMPLES[0], { tipo: "prato", semana: 1, prato: "pizza" }]],
    ["oferta duas vezes", [RANCHO_SIMPLES[0], RANCHO_SIMPLES[0]]],
    ["rancho já feito", [...RANCHO_SIMPLES, { tipo: "prato", semana: 1, prato: "simples" }]],
    ["ação desconhecida", [{ tipo: "voar" }]],
    ["campo a mais", [{ tipo: "oferta", levar: true, extra: 1 }]],
  ])("%s é recusado sem mudar nada", (_nome, acoes) => {
    let p = nova();
    for (const acao of acoes.slice(0, -1)) p = jogar(p, acao).partida;
    const r = jogar(p, acoes.at(-1));
    expect(r.ok).toBe(false);
    expect(r.erros.length).toBeGreaterThan(0);
  });
});

describe("avançar semana (critério 3)", () => {
  it("com o rancho por fazer, avançar é recusado", () => {
    const r = jogar(nova(), { tipo: "avancar" });
    expect(r.ok).toBe(false);
    expect(r.erros[0]).toMatch(/rancho/);
  });

  it("vai para a semana seguinte e guarda o resumo, sem linha de valor zero", () => {
    const p = jogarTudo(nova(), [...RANCHO_SIMPLES, { tipo: "avancar" }]);
    expect(p.mes.semana).toBe(2);
    expect(p.etapa).toBe("semana");
    expect(p.resumo.semana).toBe(1);
    expect(p.resumo.linhas).toEqual([
      { indicador: "dinheiro", causa: "Rancho no Mercadão", variacao: -(4 * 25900 + 900) },
      { indicador: "energia", causa: "Ida ao Mercadão", variacao: -10 },
      { indicador: "energia", causa: "Energia da semana 2", variacao: p.mes.energiaPorSemana[1] },
    ]);
    expect(p.resumo.linhas.every((l) => l.variacao !== 0)).toBe(true);
  });
});

describe("balanço e mês seguinte (critério 4)", () => {
  it("na semana 4 o mês fecha; começar o mês 2 volta ao rancho com o roteiro do mês 2", () => {
    let p = jogarTudo(nova(), [...RANCHO_SIMPLES, { tipo: "avancar" }, { tipo: "avancar" }, { tipo: "avancar" }]);
    expect(p.mes.semana).toBe(4);
    p = jogarTudo(p, [{ tipo: "avancar" }]);
    expect(p.etapa).toBe("balanco");
    expect(p.balanco.mes).toBe(1);
    expect(p.balanco.saldoFinalCentavos).toBe(140500 - 4 * 25900 - 900);
    expect(jogar(p, { tipo: "avancar" }).ok).toBe(false);
    p = jogarTudo(p, [{ tipo: "comecarMes" }]);
    expect(p).toMatchObject({ etapa: "rancho", balanco: null, resumo: null });
    expect(p.mes.mes).toBe(2);
    expect(p.mes.semana).toBe(1);
    expect(p.roteiroDoMes.meta.nome).toBe("Cortador de grama");
    expect(p.roteiroDoMes.oferta.id).toBe("pizza_l3p2");
  });
});

describe("cofrinho e melhoria (critério 5)", () => {
  const depoisDoRancho = () => jogarTudo(nova(), RANCHO_SIMPLES);
  const saldo = 140500 - 4 * 25900 - 900;

  it("guardar e tirar mudam o dinheiro e o cofrinho pelo núcleo e entram no resumo", () => {
    let p = jogarTudo(depoisDoRancho(), [{ tipo: "guardar", valorCentavos: 10000 }]);
    expect(p.mes.saldoCentavos).toBe(saldo - 10000);
    expect(p.mes.reservaCentavos).toBe(10000);
    p = jogarTudo(p, [{ tipo: "tirar", valorCentavos: 4000 }, { tipo: "avancar" }]);
    expect(p.mes.reservaCentavos).toBe(6000);
    expect(p.resumo.linhas).toContainEqual({ indicador: "cofrinho", causa: "Guardado no cofrinho", variacao: 6000 });
  });

  it("melhorar tira do dinheiro e, se faltar, do cofrinho; o nível fica na casa", () => {
    let p = jogarTudo(depoisDoRancho(), [{ tipo: "guardar", valorCentavos: 30000 }]);
    p = jogarTudo(p, [{ tipo: "melhorar", nome: "Cerca", alvos: ["cerca-1", "cerca-2"], nivel: 2, precoCentavos: saldo - 10000 }]);
    expect(p.mes.saldoCentavos).toBe(0);
    expect(p.mes.reservaCentavos).toBe(10000);
    expect(p.casa).toEqual({ "cerca-1": 2, "cerca-2": 2 });
  });

  it("recusa preço maior que o dinheiro mais o cofrinho e nível que não sobe", () => {
    const p = depoisDoRancho();
    expect(jogar(p, { tipo: "melhorar", nome: "Geladeira", alvos: ["g"], nivel: 2, precoCentavos: saldo + 1 }).ok).toBe(false);
    const melhorada = jogarTudo(p, [{ tipo: "melhorar", nome: "Geladeira", alvos: ["g"], nivel: 2, precoCentavos: 100 }]);
    expect(jogar(melhorada, { tipo: "melhorar", nome: "Geladeira", alvos: ["g"], nivel: 2, precoCentavos: 100 }).ok).toBe(false);
  });
});

describe("registro de ações", () => {
  it("cada ação aceita entra no registro; refazer o registro chega ao mesmo estado", () => {
    const acoes = [...RANCHO_SIMPLES, { tipo: "guardar", valorCentavos: 5000 }, { tipo: "avancar" }];
    const p = jogarTudo(nova(), acoes);
    expect(p.acoes).toEqual(acoes);
    const r = refazerPartida({ semente: 7, dificuldade: "normal", acoes }, ROTEIRO_DE_TESTE);
    expect(r.ok).toBe(true);
    expect(r.partida.mes.saldoCentavos).toBe(p.mes.saldoCentavos);
    expect(r.partida.mes.semana).toBe(2);
    expect(r.partida.resumo).toEqual(p.resumo);
  });

  it("refazer com uma ação que não vale é recusado e diz qual", () => {
    const r = refazerPartida({ semente: 7, dificuldade: "normal", acoes: [{ tipo: "avancar" }] }, ROTEIRO_DE_TESTE);
    expect(r.ok).toBe(false);
    expect(r.erros[0]).toMatch(/acoes\[0\]/);
  });
});
