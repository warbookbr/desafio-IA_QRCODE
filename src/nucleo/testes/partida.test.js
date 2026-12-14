// Núcleo, módulo de partida (mundo 2a.1, critérios 1 a 5): a máquina de
// estados da semana sobre o mês do núcleo e o registro de ações.
import { describe, expect, it } from "vitest";
import { criarPartida, jogar, refazerPartida, totalDoRancho } from "../regras/partida.js";
import { gravarPartida, lerPartida } from "../regras/progresso_da_partida.js";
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
  { tipo: "pagar" },
];
const SALDO_DEPOIS_DO_RANCHO = 140500 - 4 * 25900 - 900;
const recusada = (p, acao) => {
  const r = jogar(p, acao);
  expect(r.ok).toBe(false);
  return r.erros.join(" ");
};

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
  it("uma pergunta por vez; a compra só entra no mês ao pagar, depois das quatro", () => {
    let p = nova();
    p = jogarTudo(p, RANCHO_SIMPLES.slice(0, 4));
    expect(p.etapa).toBe("rancho");
    expect(p.mes.saldoCentavos).toBe(140500);
    expect(p.rancho.pratos).toEqual(["simples", "simples", "simples"]);
    expect(recusada(p, { tipo: "pagar" })).toMatch(/4 semanas/);
    p = jogarTudo(p, RANCHO_SIMPLES.slice(4, 5));
    expect(p.etapa).toBe("rancho");
    expect(p.mes.saldoCentavos).toBe(140500);
    // Com as quatro respondidas, ainda dá para trocar qualquer semana antes de pagar.
    expect(jogar(p, { tipo: "prato", semana: 4, prato: "colorido" }).ok).toBe(true);
    expect(jogar(p, { tipo: "prato", semana: 5, prato: "colorido" }).ok).toBe(false);
    p = jogarTudo(p, RANCHO_SIMPLES.slice(5));
    expect(p.etapa).toBe("semana");
    // 4 x R$ 259,00 + R$ 9,00 da ida.
    expect(p.mes.saldoCentavos).toBe(SALDO_DEPOIS_DO_RANCHO);
    expect(p.mes.energia).toBe(p.mes.energiaPorSemana[0] - 10);
    expect(p.mes.coberturaDaCestaPontosBase).toBe(10000);
  });

  it("o total do rancho soma os pratos escolhidos, a ida e a oferta, e diz se o dinheiro cobre", () => {
    const p = jogarTudo(nova(), [{ tipo: "oferta", levar: true }, { tipo: "prato", semana: 1, prato: "colorido" }]);
    expect(totalDoRancho(p)).toEqual({ totalCentavos: 31300 + 900 - 1200, cabe: true });
  });

  it("a oferta levada soma o efeito: a boa abate", () => {
    const p = jogarTudo(nova(), [{ tipo: "oferta", levar: true }, ...RANCHO_SIMPLES.slice(1)]);
    expect(p.mes.saldoCentavos).toBe(SALDO_DEPOIS_DO_RANCHO + 1200);
  });

  it("a oferta ruim levada soma ao rancho (mês 2)", () => {
    const mes2 = jogarTudo(nova(), [...RANCHO_SIMPLES, ...Array(4).fill({ tipo: "avancar" }), { tipo: "comecarMes" }]);
    const saldo = mes2.mes.saldoCentavos;
    const p = jogarTudo(mes2, [{ tipo: "oferta", levar: true }, ...RANCHO_SIMPLES.slice(1)]);
    expect(p.mes.saldoCentavos).toBe(saldo - 4 * 25900 - 900 - 3000);
  });

  it("num mês sem oferta, as perguntas começam direto e a oferta é recusada (mês 3)", () => {
    let p = jogarTudo(nova(), [...RANCHO_SIMPLES, ...Array(4).fill({ tipo: "avancar" }), { tipo: "comecarMes" }]);
    p = jogarTudo(p, [...RANCHO_SIMPLES, ...Array(4).fill({ tipo: "avancar" }), { tipo: "comecarMes" }]);
    expect(p.roteiroDoMes.oferta).toBeNull();
    expect(recusada(p, { tipo: "oferta", levar: true })).toMatch(/não tem oferta/);
    p = jogarTudo(p, RANCHO_SIMPLES.slice(1));
    expect(p.etapa).toBe("semana");
  });

  it("o rancho que passa do dinheiro diz que não cabe, é aceito e deixa o saldo negativo", () => {
    const caro = { ...ROTEIRO_DE_TESTE, pratos: ROTEIRO_DE_TESTE.pratos.map((p) => ({ ...p, precoSemanaCentavos: 50000 })) };
    let p = criarPartida({ semente: 7 }, caro).partida;
    p = jogarTudo(p, RANCHO_SIMPLES.slice(0, 5));
    expect(totalDoRancho(p)).toEqual({ totalCentavos: 4 * 50000 + 900, cabe: false });
    p = jogarTudo(p, [{ tipo: "pagar" }]);
    expect(p.mes.saldoCentavos).toBe(140500 - 4 * 50000 - 900);
  });

  it.each([
    ["prato antes da oferta", [{ tipo: "prato", semana: 1, prato: "simples" }]],
    ["pergunta fora de ordem", [RANCHO_SIMPLES[0], { tipo: "prato", semana: 2, prato: "simples" }]],
    ["prato desconhecido", [RANCHO_SIMPLES[0], { tipo: "prato", semana: 1, prato: "pizza" }]],
    ["oferta duas vezes", [RANCHO_SIMPLES[0], RANCHO_SIMPLES[0]]],
    ["rancho já feito", [...RANCHO_SIMPLES, { tipo: "prato", semana: 1, prato: "simples" }]],
    ["pagar duas vezes", [...RANCHO_SIMPLES, { tipo: "pagar" }]],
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
      { indicador: "energia", causa: "Descanso do fim de semana", variacao: p.mes.energiaPorSemana[1] },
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
    expect(p.balanco.saldoFinalCentavos).toBe(SALDO_DEPOIS_DO_RANCHO);
    // Sem nada na semana 4, não há resumo antes do balanço.
    expect(p.resumo).toBeNull();
    expect(jogar(p, { tipo: "avancar" }).ok).toBe(false);
    p = jogarTudo(p, [{ tipo: "comecarMes" }]);
    expect(p).toMatchObject({ etapa: "rancho", balanco: null, resumo: null });
    expect(p.mes.mes).toBe(2);
    expect(p.mes.semana).toBe(1);
    expect(p.roteiroDoMes.meta.nome).toBe("Cortador de grama");
    expect(p.roteiroDoMes.oferta.id).toBe("pizza_l3p2");
  });

  it("o que acontece na semana 4 aparece num resumo antes do balanço", () => {
    const p = jogarTudo(nova(), [...RANCHO_SIMPLES, ...Array(3).fill({ tipo: "avancar" }), { tipo: "guardar", valorCentavos: 5000 }, { tipo: "avancar" }]);
    expect(p.etapa).toBe("balanco");
    expect(p.resumo).toEqual({
      semana: 4,
      linhas: [
        { indicador: "dinheiro", causa: "Guardado no cofrinho", variacao: -5000 },
        { indicador: "cofrinho", causa: "Guardado no cofrinho", variacao: 5000 },
      ],
    });
  });
});

describe("cofrinho e melhoria (critério 5)", () => {
  const depoisDoRancho = () => jogarTudo(nova(), RANCHO_SIMPLES);
  const saldo = SALDO_DEPOIS_DO_RANCHO;
  const sofa = (nivel) => ({ tipo: "melhorar", objeto: "sofa", alvos: ["movel-sofa"], nivel });

  it("guardar e tirar mudam o dinheiro e o cofrinho pelo núcleo; o resumo mostra cada um com o seu nome", () => {
    let p = jogarTudo(depoisDoRancho(), [{ tipo: "guardar", valorCentavos: 10000 }]);
    expect(p.mes.saldoCentavos).toBe(saldo - 10000);
    expect(p.mes.reservaCentavos).toBe(10000);
    p = jogarTudo(p, [{ tipo: "tirar", valorCentavos: 4000 }, { tipo: "avancar" }]);
    expect(p.mes.reservaCentavos).toBe(6000);
    expect(p.resumo.linhas).toEqual(
      expect.arrayContaining([
        { indicador: "dinheiro", causa: "Guardado no cofrinho", variacao: -10000 },
        { indicador: "cofrinho", causa: "Guardado no cofrinho", variacao: 10000 },
        { indicador: "dinheiro", causa: "Tirado do cofrinho", variacao: 4000 },
        { indicador: "cofrinho", causa: "Tirado do cofrinho", variacao: -4000 },
      ]),
    );
  });

  it("melhorar sem cofrinho: uma linha do dinheiro com o preço da tabela e o nome com gênero", () => {
    const p = jogarTudo(depoisDoRancho(), [sofa(2), { tipo: "avancar" }]);
    expect(p.mes.saldoCentavos).toBe(saldo - 21000);
    expect(p.casa).toEqual({ "movel-sofa": 2 });
    const doSofa = p.resumo.linhas.filter((l) => l.causa === "Sofá novo");
    expect(doSofa).toEqual([{ indicador: "dinheiro", causa: "Sofá novo", variacao: -21000 }]);
  });

  it("melhorar com o cofrinho: o dinheiro e o cofrinho somam o preço, sem contar duas vezes", () => {
    let p = jogarTudo(depoisDoRancho(), [{ tipo: "guardar", valorCentavos: saldo - 6000 }]);
    p = jogarTudo(p, [sofa(2), { tipo: "avancar" }]);
    expect(p.mes.saldoCentavos).toBe(0);
    expect(p.mes.reservaCentavos).toBe(saldo - 6000 - 15000);
    const doSofa = p.resumo.linhas.filter((l) => l.causa === "Sofá novo");
    expect(doSofa).toEqual([
      { indicador: "dinheiro", causa: "Sofá novo", variacao: -6000 },
      { indicador: "cofrinho", causa: "Sofá novo", variacao: -15000 },
    ]);
    expect(doSofa.reduce((s, l) => s + l.variacao, 0)).toBe(-21000);
  });

  it("o preço vem da tabela do roteiro, por peça; o conjunto paga as peças que sobem", () => {
    const p = jogarTudo(depoisDoRancho(), [{ tipo: "melhorar", objeto: "cerca", alvos: ["cerca-1", "cerca-2"], nivel: 2 }]);
    expect(p.mes.saldoCentavos).toBe(saldo - 2 * 6000);
    expect(p.casa).toEqual({ "cerca-1": 2, "cerca-2": 2 });
  });

  it.each([
    ["salto de nível", sofa(3), /nível 2/],
    ["objeto desconhecido", { tipo: "melhorar", objeto: "piscina", alvos: ["x"], nivel: 2 }, /desconhecido/],
    ["alvo que não é peça do objeto", { tipo: "melhorar", objeto: "sofa", alvos: ["cerca-1"], nivel: 2 }, /não é peça/],
    ["alvo repetido", { tipo: "melhorar", objeto: "cerca", alvos: ["cerca-1", "cerca-1"], nivel: 2 }, /sem repetição/],
    ["peça só de um objeto que só melhora em conjunto", { tipo: "melhorar", objeto: "janelas", alvos: ["janela-1"], nivel: 2 }, /só dá para melhorar o conjunto/],
    ["campo de preço vindo de fora", { ...sofa(2), precoCentavos: 1 }, /campos/],
  ])("recusa %s", (_nome, acao, motivo) => {
    expect(recusada(depoisDoRancho(), acao)).toMatch(motivo);
  });

  it("compra do nível 0 para o 1 (o micro-ondas): o objeto começa fora da casa e só tem o nível 1 (mundo 2a.3)", () => {
    const micro = (nivel) => ({ tipo: "melhorar", objeto: "micro-ondas", alvos: ["movel-micro-ondas"], nivel });
    const p = jogarTudo(depoisDoRancho(), [micro(1), { tipo: "avancar" }]);
    expect(p.casa).toEqual({ "movel-micro-ondas": 1 });
    expect(p.mes.saldoCentavos).toBe(saldo - 30000);
    expect(p.resumo.linhas.filter((l) => l.causa === "Micro-ondas")).toEqual([{ indicador: "dinheiro", causa: "Micro-ondas", variacao: -30000 }]);
    expect(recusada(p, micro(2))).toMatch(/de 1 a 1/);
    expect(recusada(p, micro(1))).toMatch(/nível 0/);
    expect(recusada(depoisDoRancho(), micro(2))).toMatch(/de 1 a 1/);
    // Nos objetos que começam no nível 1, o nível 1 continua recusado.
    expect(recusada(depoisDoRancho(), sofa(1))).toMatch(/de 2 a 3/);
  });

  it("recusa um roteiro com o preço de um nível que falta, também no nível 1 de quem começa no 0", () => {
    const semPreco = { ...ROTEIRO_DE_TESTE, melhorias: { ...ROTEIRO_DE_TESTE.melhorias, "micro-ondas": { novo: "Micro-ondas", alvos: ["movel-micro-ondas"], nivelInicial: 0, nivelMaximo: 1, precos: {} } } };
    const r = criarPartida({ semente: 7 }, semPreco);
    expect(r.ok).toBe(false);
    expect(r.erros.join(" ")).toMatch(/micro-ondas\.precos\[1\]/);
  });

  it("recusa preço maior que o dinheiro mais o cofrinho e nível que não sobe", () => {
    const p = depoisDoRancho();
    const caro = jogarTudo(p, [sofa(2)]);
    expect(recusada(caro, sofa(3))).toMatch(/passa do dinheiro/);
    expect(recusada(caro, sofa(2))).toMatch(/nível 1/);
  });

  it.each([
    ["guardar", { tipo: "guardar", valorCentavos: 100 }],
    ["tirar", { tipo: "tirar", valorCentavos: 100 }],
    ["melhorar", sofa(2)],
  ])("%s é recusado no rancho e no balanço", (_nome, acao) => {
    expect(recusada(nova(), acao)).toMatch(/rancho do mês antes/);
    const noBalanco = jogarTudo(nova(), [...RANCHO_SIMPLES, ...Array(4).fill({ tipo: "avancar" })]);
    expect(recusada(noBalanco, acao)).toMatch(/já fechou/);
  });
});

describe("registro de ações", () => {
  it("cada ação aceita entra no registro; refazer o registro chega à mesma partida, com melhoria e mês 2", () => {
    const acoes = [
      ...RANCHO_SIMPLES,
      { tipo: "guardar", valorCentavos: 5000 },
      { tipo: "melhorar", objeto: "sofa", alvos: ["movel-sofa"], nivel: 2 },
      ...Array(4).fill({ tipo: "avancar" }),
      { tipo: "comecarMes" },
      { tipo: "oferta", levar: false },
      { tipo: "prato", semana: 1, prato: "colorido" },
    ];
    const p = jogarTudo(nova(), acoes);
    expect(p.acoes).toEqual(acoes);
    const r = refazerPartida({ semente: 7, dificuldade: "normal", acoes }, ROTEIRO_DE_TESTE);
    expect(r.ok).toBe(true);
    // A partida inteira (o mês do núcleo, a casa, o rancho, o resumo e o registro).
    expect(JSON.parse(JSON.stringify(r.partida))).toEqual(JSON.parse(JSON.stringify(p)));
  });

  it("refazer com uma ação que não vale é recusado e diz qual", () => {
    const r = refazerPartida({ semente: 7, dificuldade: "normal", acoes: [{ tipo: "avancar" }] }, ROTEIRO_DE_TESTE);
    expect(r.ok).toBe(false);
    expect(r.erros[0]).toMatch(/acoes\[0\]/);
  });
});

describe("cortar a grama, a tarefa provisória (mundo 2a.2, critério 4)", () => {
  const depoisDoRancho = () => jogarTudo(nova(), RANCHO_SIMPLES);

  it("gasta a energia do roteiro e dá bem-estar, uma vez por semana, com a linha no resumo", () => {
    const antes = depoisDoRancho();
    const r = jogar(antes, { tipo: "cortarGrama" });
    expect(r.ok).toBe(true);
    expect(r.partida.mes.energia).toBe(antes.mes.energia - 8);
    expect(r.partida.mes.bemEstar).toBe(antes.mes.bemEstar + 3);
    expect(r.partida.mes.saldoCentavos).toBe(antes.mes.saldoCentavos);
    expect(r.partida.gramaCortadaNaSemana).toBe(1);
    expect(recusada(r.partida, { tipo: "cortarGrama" })).toMatch(/já foi cortada nesta semana/);
    const semana2 = jogarTudo(r.partida, [{ tipo: "avancar" }]);
    expect(semana2.resumo.linhas).toEqual(
      expect.arrayContaining([
        { indicador: "energia", causa: "Cortar a grama", variacao: -8 },
        { indicador: "bemEstar", causa: "Cortar a grama", variacao: 3 },
      ]),
    );
    expect(jogar(semana2, { tipo: "cortarGrama" }).ok).toBe(true);
  });

  it("é recusada no rancho, no balanço, sem energia ou num roteiro sem a tarefa", () => {
    expect(recusada(nova(), { tipo: "cortarGrama" })).toMatch(/rancho/);
    let p = depoisDoRancho();
    p = jogarTudo(p, [{ tipo: "avancar" }, { tipo: "avancar" }, { tipo: "avancar" }, { tipo: "avancar" }]);
    expect(p.etapa).toBe("balanco");
    expect(recusada(p, { tipo: "cortarGrama" })).toMatch(/fechou/);
    const { cortarGrama: _, ...semTarefa } = ROTEIRO_DE_TESTE;
    const sem = jogarTudo(criarPartida({ semente: 7 }, semTarefa).partida, RANCHO_SIMPLES);
    expect(recusada(sem, { tipo: "cortarGrama" })).toMatch(/não tem a tarefa/);
    const cansado = { ...depoisDoRancho(), roteiro: { ...ROTEIRO_DE_TESTE, cortarGrama: { nome: "Cortar a grama", energia: 100, bemEstar: 3 } } };
    expect(recusada(cansado, { tipo: "cortarGrama" })).toMatch(/energia/i);
  });

  // Revisão do PR #43, achado 7: a partida inteira, e pelo caminho real do save v2.
  it("entra no registro e o save refaz a mesma partida", () => {
    const p = jogarTudo(depoisDoRancho(), [{ tipo: "cortarGrama" }, { tipo: "avancar" }, { tipo: "cortarGrama" }]);
    const refeita = refazerPartida({ semente: 7, dificuldade: "normal", acoes: p.acoes }, ROTEIRO_DE_TESTE);
    expect(refeita.ok).toBe(true);
    expect(refeita.partida).toEqual(p);
    const lida = lerPartida({ texto: gravarPartida(p) }, ROTEIRO_DE_TESTE);
    expect(lida.aviso).toBeNull();
    expect(lida.partida).toEqual(p);
  });

  // Revisão do PR #43, achado 6: a grama não é partida de minijogo nem lançamento de dinheiro.
  it("fica nas tarefas do mês, fora dos lançamentos e dos resultados de minijogo", () => {
    const antes = depoisDoRancho();
    const p = jogarTudo(antes, [{ tipo: "cortarGrama" }]);
    expect(p.mes.lancamentos).toEqual(antes.mes.lancamentos);
    expect(p.mes.resultados).toEqual(antes.mes.resultados);
    expect(p.mes.tarefas).toEqual([{ nome: "Cortar a grama", semana: 1, energia: 8, bemEstarPedido: 3, bemEstarAplicado: 3 }]);
  });

  // Revisão do PR #43, achado 5: perto do teto, a grama não cobra energia por nada.
  it("com o bem-estar do mês no máximo, é recusada sem gastar energia; com ganho parcial, o resumo mostra o ganho real", () => {
    const tarefa = (bemEstar) => ({ ...ROTEIRO_DE_TESTE, cortarGrama: { nome: "Cortar a grama", energia: 1, bemEstar } });
    let p = { ...depoisDoRancho(), roteiro: tarefa(1000) };
    p = jogarTudo(p, [{ tipo: "cortarGrama" }]);
    const ganho = p.mes.tarefas[0].bemEstarAplicado;
    expect(ganho).toBeGreaterThan(0);
    expect(ganho).toBeLessThan(1000);
    p = jogarTudo(p, [{ tipo: "avancar" }]);
    expect(p.resumo.linhas).toContainEqual({ indicador: "bemEstar", causa: "Cortar a grama", variacao: ganho });
    expect(recusada(p, { tipo: "cortarGrama" })).toBe("A grama já está em dia: o bem-estar deste mês chegou ao máximo.");
  });
});
