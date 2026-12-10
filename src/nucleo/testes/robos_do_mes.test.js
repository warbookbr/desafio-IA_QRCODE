// Núcleo 2, critério 10 (Robôs do mês), o eval de equilíbrio do mês: três
// robôs recebem os mesmos sorteios e só a regra de decisão muda. Gastar sem
// planejar leva ao negativo; planejar sobre a sobra, não. Núcleo 3, critérios
// 10 (Robôs do mês) e 11 (Imprevisto nos robôs): as consequências aparecem.
import { describe, expect, it } from "vitest";
import { sementeDoMes } from "../regras/mes.js";
import { VALORES_DO_MES, totalContasCentavos } from "../regras/valores_do_mes.js";
import { VALORES_DAS_CONSEQUENCIAS } from "../regras/valores_das_consequencias.js";
import { IMPREVISTO_DOS_ROBOS, PARTIDA_DE_RECUPERACAO, RESERVA_DO_POUPADOR_CENTAVOS, ROBOS_DO_MES, jogarMeses, sortearMes } from "../robos/robos_do_mes.js";

const SEMENTES = Array.from({ length: 50 }, (_, i) => i + 1);
const MESES = 6;
const SOBRA = VALORES_DO_MES.renda.valorCentavos - totalContasCentavos(VALORES_DO_MES);
const DIVIDA = 100000; // R$ 1.000,00 de dívida do cartão antes da primeira renda

function jogarTodos(opcoes = {}) {
  return Object.fromEntries(
    Object.entries(ROBOS_DO_MES).map(([nome, robo]) => [nome, SEMENTES.map((semente) => jogarMeses(robo, { semente, meses: MESES, ...opcoes }))]),
  );
}

const normal = jogarTodos();
const apertado = jogarTodos({ dividaInicialCentavos: DIVIDA });
const comImprevisto = jogarTodos({ imprevistos: { 4: IMPREVISTO_DOS_ROBOS } });
const finais = (partidas, nome) => partidas[nome].map((balancos) => balancos.at(-1));
const media = (valores) => valores.reduce((a, b) => a + b, 0) / valores.length;
const disponivel = (b) => b.saldoInicialCentavos + b.rendaCentavos - b.contasCentavos - b.pagoAoCartaoCentavos;
const precoCesta = (semente, mes) => sortearMes(sementeDoMes(semente, mes)).precoCestaCentavos;

describe("robôs do mês", () => {
  it("são três: gastador sem planejamento, poupador e equilibrado", () => {
    expect(Object.keys(ROBOS_DO_MES).sort()).toEqual(["equilibrado", "gastador", "poupador"]);
  });

  it("cada partida tem seis balanços, um por mês, em sequência", () => {
    for (const balancos of [...Object.values(normal), ...Object.values(apertado)].flat()) {
      expect(balancos.map((b) => b.mes)).toEqual([1, 2, 3, 4, 5, 6]);
    }
  });

  it("os três recebem os mesmos sorteios: o mesmo mês da mesma semente tem a mesma cesta", () => {
    const valores = Object.values(ROBOS_DO_MES).map((robo) => {
      const [balanco] = jogarMeses(robo, { semente: 5, meses: 1, saldoInicialCentavos: 500000 });
      return -balanco.oQuePesou.dinheiro.find((p) => p.resumo.includes("cesta")).valorCentavos;
    });
    expect(new Set(valores)).toEqual(new Set([precoCesta(5, 1)]));
  });

  it("as faixas se cruzam: em parte das sementes a cesta do mês 1 custa mais que a sobra", () => {
    const caras = SEMENTES.filter((s) => precoCesta(s, 1) > SOBRA);
    expect(caras.length).toBeGreaterThan(0);
    expect(caras.length).toBeLessThan(SEMENTES.length);
    for (const s of caras) {
      expect(normal.equilibrado[s - 1][0].saldoFinalCentavos).toBe(0);
      expect(normal.poupador[s - 1][0].saldoFinalCentavos).toBe(0);
      expect(normal.poupador[s - 1][0].reservaFinalCentavos).toBe(RESERVA_DO_POUPADOR_CENTAVOS);
      expect(normal.gastador[s - 1][0].saldoFinalCentavos).toBeLessThan(0);
    }
  });

  it("o gastador sem planejamento termina negativo em todas as sementes, com ou sem dívida", () => {
    for (const partidas of [normal, apertado]) {
      expect(finais(partidas, "gastador").filter((b) => b.saldoFinalCentavos >= 0)).toEqual([]);
    }
  });

  it("o equilibrado nunca gasta num mês mais do que a sobra, nem com dívida", () => {
    for (const balancos of [...normal.equilibrado, ...apertado.equilibrado]) {
      for (const b of balancos) expect(-b.gastosCentavos).toBeLessThanOrEqual(Math.max(0, disponivel(b)));
    }
  });

  it("o poupador separa a reserva antes e só gasta o resto da sobra, nem com dívida", () => {
    for (const balancos of [...normal.poupador, ...apertado.poupador]) {
      for (const b of balancos) {
        expect(-b.gastosCentavos).toBeLessThanOrEqual(Math.max(0, disponivel(b) - RESERVA_DO_POUPADOR_CENTAVOS));
      }
    }
  });

  it("com saldo apertado, o planejamento decide: a dívida come a cesta do mês 1", () => {
    for (const nome of ["equilibrado", "poupador"]) {
      for (const balancos of apertado[nome]) {
        expect(balancos[0].jurosCartaoCentavos).toBe(15000);
        expect(-balancos[0].gastosCentavos).toBeLessThanOrEqual(SOBRA - DIVIDA - 15000);
        expect(balancos[0].saldoFinalCentavos).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("o poupador termina com patrimônio positivo e o equilibrado nunca negativo, em todas as sementes", () => {
    for (const partidas of [normal, apertado]) {
      expect(finais(partidas, "poupador").filter((b) => b.patrimonioCentavos <= 0)).toEqual([]);
      expect(finais(partidas, "equilibrado").filter((b) => b.saldoFinalCentavos < 0)).toEqual([]);
    }
  });

  it("patrimônio final médio (saldo mais reserva menos cartão): poupador > equilibrado > gastador", () => {
    const [poupador, equilibrado, gastador] = ["poupador", "equilibrado", "gastador"].map((n) => media(finais(normal, n).map((b) => b.patrimonioCentavos)));
    expect(poupador).toBeGreaterThan(equilibrado);
    expect(equilibrado).toBeGreaterThan(gastador);
  });

  it("a saúde vem da qualidade das compras e a média do gastador fica abaixo da dos outros dois", () => {
    const [gastador, poupador, equilibrado] = ["gastador", "poupador", "equilibrado"].map((n) => media(finais(normal, n).map((b) => b.saudeFinal)));
    expect(gastador).toBeLessThan(poupador);
    expect(gastador).toBeLessThan(equilibrado);
    const [cheio] = jogarMeses(ROBOS_DO_MES.equilibrado, { semente: 5, meses: 1, saldoInicialCentavos: 500000 });
    // Cesta completa dá +3; as 5 partidas de recuperação do mês 1 (energia 100)
    // não passam da saúde do começo do mês (núcleo 5): não dão nada.
    expect(cheio.variacaoSaudeDoMes).toBe(3);
    expect(cheio.saudeCortadaPelaRecuperacao).toBe(5);
    // Sem dinheiro para a cesta: -3 dela, a recuperação devolve os 3 e o
    // fechamento tira 10 pela cesta abaixo de 70% da referência (núcleo 5).
    const [vazio] = jogarMeses(ROBOS_DO_MES.equilibrado, { semente: 5, meses: 1, dividaInicialCentavos: 200000 });
    expect(vazio.variacaoSaudeDoMes).toBe(-3 + 3 - 10);
    expect(vazio.cestaDoMes).toMatchObject({ compradaCentavos: 0, saude: -10 });
  });

  it("margem do eval: com R$ 300,00 a mais de renda, o gastador ainda fecha negativo na média", () => {
    const valores = { ...VALORES_DO_MES, renda: { ...VALORES_DO_MES.renda, valorCentavos: VALORES_DO_MES.renda.valorCentavos + 30000 } };
    const saldos = SEMENTES.map((semente) => jogarMeses(ROBOS_DO_MES.gastador, { semente, meses: MESES, valores }).at(-1).saldoFinalCentavos);
    expect(media(saldos)).toBeLessThan(0);
  });

  it("a mesma semente repete a partida, e sementes diferentes variam", () => {
    expect(jogarMeses(ROBOS_DO_MES.gastador, { semente: 9, meses: 3 })).toEqual(jogarMeses(ROBOS_DO_MES.gastador, { semente: 9, meses: 3 }));
    expect(new Set(finais(normal, "gastador").map((b) => b.saldoFinalCentavos)).size).toBeGreaterThan(40);
  });
});

describe("robôs do mês com as consequências", () => {
  const jurosPorMes = (partidas, nome) => [0, 1, 2, 3, 4, 5].map((m) => media(partidas[nome].map((balancos) => balancos[m].jurosCartaoCentavos)));

  it("o gastador termina com dívida no cartão e paga juros, em todas as sementes, com ou sem dívida inicial", () => {
    for (const partidas of [normal, apertado]) {
      for (const balancos of partidas.gastador) {
        expect(balancos.at(-1).foiParaOCartaoCentavos).toBeGreaterThan(0);
        expect(balancos.reduce((soma, b) => soma + b.jurosCartaoCentavos, 0)).toBeGreaterThan(0);
        expect(balancos.at(-1).patrimonioCentavos).toBeLessThan(0);
      }
    }
  });

  it("juros sobre juros: a dívida do gastador passa da soma dos déficits mais os juros simples sobre eles", () => {
    // Déficit do mês: o que ele gastou além da sobra. Sem juros, a dívida do
    // mês 6 seria a soma dos déficits; com juros simples (a 9,5%, a taxa mais
    // baixa do cartão, sobre os déficits acumulados), um pouco mais. Juros
    // sobre juros (15% e 9,5% sobre a dívida que já tem juros) dão mais que isso.
    const taxaMinima = 0.095; // fixa no teste: o critério 1 confere que é a taxa dos valores
    for (const balancos of normal.gastador) {
      let deficits = 0;
      let jurosSimples = 0;
      for (const b of balancos) {
        jurosSimples += taxaMinima * Math.max(0, deficits);
        deficits += -b.gastosCentavos - SOBRA;
      }
      const ultimo = balancos.at(-1);
      const divida = ultimo.foiParaOCartaoCentavos + ultimo.parceladoCentavos;
      expect(divida).toBeGreaterThan(deficits + jurosSimples);
    }
  });

  it("os juros do gastador crescem do mês 2 ao mês 6, na média: juros sobre juros", () => {
    const juros = jurosPorMes(normal, "gastador");
    expect(juros[0]).toBe(0);
    for (let m = 2; m < 6; m += 1) expect(juros[m]).toBeGreaterThan(juros[m - 1]);
    expect(juros[5]).toBeGreaterThan(4 * juros[1]);
  });

  it("o poupador guarda todo mês, a reserva cresce e rende, e ele nunca usa o cartão", () => {
    for (const partidas of [normal, apertado]) {
      for (const balancos of partidas.poupador) {
        for (const b of balancos) {
          expect(b.foiParaOCartaoCentavos).toBe(0);
          // Com a dívida inicial, só o mês 1 paga juros: depois o poupador nunca usa o cartão.
          expect(b.jurosCartaoCentavos).toBe(partidas === apertado && b.mes === 1 ? 15000 : 0);
        }
        const reservas = balancos.map((b) => b.reservaFinalCentavos);
        for (let m = 1; m < reservas.length; m += 1) expect(reservas[m]).toBeGreaterThan(reservas[m - 1]);
        expect(balancos.slice(1).every((b) => b.rendimentoReservaCentavos > 0)).toBe(true);
      }
    }
    for (const balancos of normal.poupador) {
      expect(balancos.every((b) => b.guardadoNaReservaCentavos === RESERVA_DO_POUPADOR_CENTAVOS)).toBe(true);
    }
  });

  it("o equilibrado não guarda nem usa o cartão: fica sem dívida e sem reserva", () => {
    for (const balancos of normal.equilibrado) {
      expect(balancos.every((b) => b.foiParaOCartaoCentavos === 0 && b.reservaFinalCentavos === 0)).toBe(true);
    }
  });

  it("a saúde pesa na energia: a energia média do mês seguinte do gastador fica abaixo da dos outros dois", () => {
    const [gastador, poupador, equilibrado] = ["gastador", "poupador", "equilibrado"].map((n) => media(finais(normal, n).map((b) => b.energiaDoProximoMes)));
    expect(gastador).toBeLessThan(poupador);
    expect(gastador).toBeLessThan(equilibrado);
    expect(finais(normal, "gastador").every((b) => b.energiaDoProximoMes <= 80)).toBe(true);
    // Desde o núcleo 5 a recuperação não leva o poupador a 100: ele fica entre regular e boa.
    expect(finais(normal, "poupador").filter((b) => b.energiaDoProximoMes < 80)).toEqual([]);
  });

  it("num imprevisto de R$ 600,00 no mês 4, a reserva do poupador cobre e ele nunca vai para o cartão", () => {
    expect(IMPREVISTO_DOS_ROBOS.valorCentavos).toBe(60000);
    for (const balancos of comImprevisto.poupador) {
      expect(balancos[3].imprevistosCentavos).toBe(-60000);
      expect(balancos[3].reservaCobriuCentavos).toBeGreaterThan(0);
      expect(balancos.every((b) => b.foiParaOCartaoCentavos === 0 && b.jurosCartaoCentavos === 0)).toBe(true);
    }
  });

  it("no mês 1, com só R$ 300,00 guardados, a reserva cobre metade do imprevisto e o resto vai ao cartão", () => {
    for (const semente of SEMENTES) {
      const [mes1, mes2] = jogarMeses(ROBOS_DO_MES.poupador, { semente, meses: 2, imprevistos: { 1: IMPREVISTO_DOS_ROBOS } });
      expect(mes1).toMatchObject({ reservaCobriuCentavos: RESERVA_DO_POUPADOR_CENTAVOS, foiParaOCartaoCentavos: 60000 - RESERVA_DO_POUPADOR_CENTAVOS });
      expect(mes1.situacao).toBe("negativo");
      expect(mes2.jurosCartaoCentavos).toBe(4500); // 15% de R$ 300,00, não de R$ 600,00
    }
  });

  it("o mesmo imprevisto leva o equilibrado, sem reserva, ao cartão, e ele paga juros no mês 5, em todas as sementes", () => {
    for (const balancos of comImprevisto.equilibrado) {
      expect(balancos[3].foiParaOCartaoCentavos).toBeGreaterThan(0);
      expect(balancos[4].jurosCartaoCentavos).toBeGreaterThan(0);
    }
  });

  it("partida longa: 240 meses do gastador não quebram, a dívida cresce em linha e os encargos respeitam o teto da lei", () => {
    for (const semente of [1, 2, 3]) {
      const balancos = jogarMeses(ROBOS_DO_MES.gastador, { semente, meses: 240 });
      expect(balancos).toHaveLength(240);
      for (const b of balancos) {
        expect(b.encargosCartaoCentavos).toBeLessThanOrEqual(b.dividaOriginalCentavos);
        expect(Number.isSafeInteger(b.patrimonioCentavos)).toBe(true);
      }
      // Sem teto, 9,5% ao mês sobre a dívida inteira passaria de R$ 10 bilhões; com o teto, fica abaixo de R$ 1 milhão.
      expect(balancos.at(-1).patrimonioCentavos).toBeGreaterThan(-100_000_000);
      expect(balancos.at(-1).patrimonioCentavos).toBeLessThan(balancos[119].patrimonioCentavos);
    }
  });

  it("os robôs pagam energia pelas partidas de recuperação e só jogam as que cabem: o gastador nunca joga mais que o poupador", () => {
    expect(PARTIDA_DE_RECUPERACAO.custoEnergia).toBe(VALORES_DAS_CONSEQUENCIAS.custoEnergiaPartida.valor);
    const partidas = (balancos) => balancos.reduce((soma, b) => soma + b.resumos.filter((r) => r === PARTIDA_DE_RECUPERACAO.resumo).length, 0);
    for (let i = 0; i < SEMENTES.length; i += 1) {
      const [gastador, poupador] = [normal.gastador[i], normal.poupador[i]];
      for (const balancos of [gastador, poupador]) {
        let energiaDoMes = 100;
        for (const b of balancos) {
          // Cada partida desconta o custo, e o robô joga até a energia não dar outra.
          expect(b.energia).toBe(energiaDoMes - PARTIDA_DE_RECUPERACAO.custoEnergia * partidas([b]));
          expect(b.energia).toBeLessThan(PARTIDA_DE_RECUPERACAO.custoEnergia);
          energiaDoMes = b.energiaDoProximoMes;
        }
      }
      expect(partidas(gastador)).toBeLessThanOrEqual(partidas(poupador));
      // Mês 1: todos começam com energia 100, então jogam 5; depois, a saúde decide.
      expect(partidas([gastador[0]])).toBe(5);
    }
    const total = (nome) => normal[nome].reduce((soma, balancos) => soma + partidas(balancos), 0);
    expect(total("gastador")).toBeLessThan(total("poupador"));
  });
});
