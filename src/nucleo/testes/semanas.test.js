// Núcleo 5, critérios 1 (O mês em 4 semanas) e 2 (Energia por semana): o mês
// começa na semana 1, avança até a 4 e a energia do mês (a de hoje, pela faixa
// de saúde e pela cama) chega em 4 parcelas; a que sobra passa para a semana
// seguinte, nunca para o mês seguinte (plano da etapa 5).
import { describe, expect, it } from "vitest";
import {
  aplicarImprevisto,
  aplicarResultado,
  avancarSemana,
  comprarMelhoria,
  estadoParaMinijogo,
  fecharMes,
  guardarNaReserva,
  iniciarMes,
  inicioDoProximoMes,
} from "../regras/mes.js";
import { energiaDasSemanas, SEMANAS_DO_MES } from "../regras/semanas.js";
import { energiaPelaSaude, partidasQueCabem } from "../regras/consequencias.js";
import { VALORES_DAS_CONSEQUENCIAS } from "../regras/valores_das_consequencias.js";

const CUSTO = VALORES_DAS_CONSEQUENCIAS.custoEnergiaPartida.valor;

function inicio(mudanca = {}) {
  return {
    mes: 2,
    semente: 9,
    saldoCentavos: 0,
    saude: 80,
    energia: 100,
    reservaCentavos: 0,
    dividaCartaoCentavos: 0,
    parceladoCentavos: 0,
    parcelaCentavos: 0,
    dividaOriginalCentavos: 0,
    encargosCartaoCentavos: 0,
    ...mudanca,
  };
}

const partida = () => ({ minijogo: "corredor-da-feira", variacaoDinheiroCentavos: 0, variacaoSaude: 0, itens: [], resumo: "Correu pela feira." });
const compras = () => ({
  minijogo: "compras-em-cartoes",
  variacaoDinheiroCentavos: -10000,
  variacaoSaude: 0,
  itens: [{ produto: "Arroz", quantidade: 1, precoUnitarioCentavos: 10000 }],
  resumo: "Compras do mês.",
});

function ok(aplicado) {
  expect(aplicado.erros).toBeUndefined();
  expect(aplicado.ok).toBe(true);
  return aplicado.mes;
}

/** Joga toda partida de 20 que cabe em cada semana e avança até a semana 4. */
function jogarTudo(mes) {
  let partidas = 0;
  for (;;) {
    for (let n = partidasQueCabem(mes.energia, CUSTO); n > 0; n -= 1) {
      mes = ok(aplicarResultado(mes, partida(), { custoEnergia: CUSTO, tipo: "recuperacao" }));
      partidas += 1;
    }
    if (mes.semana === SEMANAS_DO_MES) return { mes, partidas };
    mes = ok(avancarSemana(mes));
  }
}

describe("o mês em 4 semanas (critério 1)", () => {
  it("o mês começa na semana 1 e avança até a 4, uma versão por vez", () => {
    expect(SEMANAS_DO_MES).toBe(4);
    let mes = iniciarMes(inicio());
    expect(mes.semana).toBe(1);
    const semanas = [mes.semana];
    for (let i = 0; i < 3; i += 1) {
      const anterior = mes;
      mes = ok(avancarSemana(mes));
      semanas.push(mes.semana);
      expect(avancarSemana(anterior).erros.join("\n")).toMatch(/mais recente/);
    }
    expect(semanas).toEqual([1, 2, 3, 4]);
    expect(Object.isFrozen(mes)).toBe(true);
  });

  it("na semana 4 não há próxima semana: o fim do mês é fecharMes", () => {
    let mes = iniciarMes(inicio());
    for (let i = 0; i < 3; i += 1) mes = ok(avancarSemana(mes));
    const recusa = avancarSemana(mes);
    expect(recusa.ok).toBe(false);
    expect(recusa.erros.join("\n")).toMatch(/semana 4.*feche o mês/);
    expect(fecharMes(mes).semana).toBe(4);
  });

  it("mês fechado e mês desconhecido recusam avançar a semana", () => {
    const mes = iniciarMes(inicio());
    fecharMes(mes);
    expect(avancarSemana(mes).erros.join("\n")).toMatch(/já foi fechado/);
    expect(avancarSemana({ ...mes }).erros.join("\n")).toMatch(/desconhecido/);
  });

  it("compras, partidas, reserva, imprevisto e melhoria valem em qualquer semana, e o resultado guarda a semana", () => {
    let mes = ok(avancarSemana(ok(avancarSemana(iniciarMes(inicio({ saldoCentavos: 200000 }))))));
    expect(mes.semana).toBe(3);
    mes = ok(aplicarResultado(mes, compras()));
    mes = ok(guardarNaReserva(mes, 1000));
    mes = ok(aplicarImprevisto(mes, { descricao: "O chuveiro queimou.", valorCentavos: 5000 }));
    mes = ok(comprarMelhoria(mes, { id: "ancora-horta", forma: "a_vista" }));
    mes = ok(avancarSemana(mes));
    mes = ok(aplicarResultado(mes, partida(), { custoEnergia: CUSTO, tipo: "recuperacao" }));
    expect(mes.resultados.map((r) => [r.minijogo, r.semana])).toEqual([
      ["compras-em-cartoes", 3],
      ["corredor-da-feira", 4],
    ]);
    const b = fecharMes(mes);
    expect(b.resultadosPorSemana).toEqual([0, 0, 1, 1]);
  });

  it("o mês pode fechar antes da semana 4: as semanas que faltam passam sem partidas", () => {
    const b = fecharMes(iniciarMes(inicio()));
    expect(b.semana).toBe(1);
    expect(b.energia).toBe(100); // a energia do mês que não foi gasta
    expect(inicioDoProximoMes(b).energia).toBe(energiaPelaSaude(b.saudeFinal));
  });

  it("o estado do minijogo continua no contrato, com a energia que dá para gastar agora", () => {
    const mes = iniciarMes(inicio());
    expect(estadoParaMinijogo(mes).energia).toBe(25);
    expect(estadoParaMinijogo(ok(avancarSemana(mes))).energia).toBe(50);
  });
});

describe("energia por semana (critério 2)", () => {
  it.each([
    [60, [15, 15, 15, 15]],
    [80, [20, 20, 20, 20]],
    [100, [25, 25, 25, 25]],
    [7, [1, 2, 2, 2]],
    [0, [0, 0, 0, 0]],
  ])("a energia do mês %i chega em 4 parcelas que somam o total: %j", (energiaDoMes, parcelas) => {
    expect(energiaDasSemanas(energiaDoMes)).toEqual(parcelas);
    expect(energiaDasSemanas(energiaDoMes).reduce((a, b) => a + b, 0)).toBe(energiaDoMes);
  });

  it("recusa energia do mês fora da escala", () => {
    expect(() => energiaDasSemanas(101)).toThrow(RangeError);
    expect(() => energiaDasSemanas(1.5)).toThrow(RangeError);
  });

  it.each([
    ["ruim", 20, 60, 3],
    ["regular", 50, 80, 4],
    ["boa", 80, 100, 5],
  ])("saúde %s: energia do mês %i, por semana %i/4, e quem joga tudo faz %i partidas, como no mês de hoje", (_faixa, saude, energiaDoMes, partidas) => {
    const mes = iniciarMes(inicio({ saude, energia: energiaPelaSaude(saude) }));
    expect(mes.energiaDoMes).toBe(energiaDoMes);
    expect(mes.energiaPorSemana).toEqual(energiaDasSemanas(energiaDoMes));
    expect(mes.energia).toBe(energiaDoMes / 4);
    const jogado = jogarTudo(mes);
    expect(jogado.partidas).toBe(partidas);
    expect(jogado.partidas).toBe(partidasQueCabem(energiaDoMes, CUSTO));
  });

  it("a cama continua dando +20 no mês (+5 por semana), até 100", () => {
    const mes = iniciarMes(inicio({ saude: 20, energia: 60, melhorias: ["ancora-cama"] }));
    expect([mes.energiaDoMes, mes.energia]).toEqual([80, 20]);
    expect(mes.vantagensDaCasa.energia).toBe(20);
    expect(jogarTudo(mes).partidas).toBe(4);
    const cheia = iniciarMes(inicio({ energia: 100, melhorias: ["ancora-cama"] }));
    expect([cheia.energiaDoMes, cheia.energia, cheia.vantagensDaCasa.energia]).toEqual([100, 25, 0]);
  });

  it("a energia que sobra passa para a semana seguinte, sem passar de 100", () => {
    let mes = iniciarMes(inicio({ saude: 20, energia: 60 }));
    expect(mes.energia).toBe(15);
    expect(aplicarResultado(mes, partida(), { custoEnergia: CUSTO, tipo: "recuperacao" }).erros.join("\n")).toMatch(/energia/);
    mes = ok(avancarSemana(mes));
    expect(mes.energia).toBe(30);
    mes = ok(aplicarResultado(mes, partida(), { custoEnergia: CUSTO, tipo: "recuperacao" }));
    expect(mes.energia).toBe(10);
    mes = ok(avancarSemana(ok(avancarSemana(mes))));
    expect(mes.energia).toBe(40);
    let cheia = iniciarMes(inicio());
    for (let i = 0; i < 3; i += 1) cheia = ok(avancarSemana(cheia));
    expect(cheia.energia).toBe(100);
  });

  it("a energia que sobra no mês não passa para o mês seguinte: ele começa pela faixa de saúde", () => {
    let mes = iniciarMes(inicio());
    for (let i = 0; i < 3; i += 1) mes = ok(avancarSemana(mes));
    const b = fecharMes(mes);
    expect(b.energia).toBe(100);
    const seguinte = iniciarMes(inicioDoProximoMes(b));
    expect(seguinte.energia).toBe(energiaPelaSaude(b.saudeFinal) / 4);
  });

  it("o balanço traz a energia do mês, a que foi gasta e a que sobrou", () => {
    const { mes } = jogarTudo(iniciarMes(inicio()));
    expect(fecharMes(mes)).toMatchObject({ energiaDoMes: 100, energiaGasta: 100, energia: 0 });
  });
});
