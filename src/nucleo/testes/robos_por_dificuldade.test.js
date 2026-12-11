// Núcleo 5, critério 11 (Robôs em cada dificuldade): os robôs do mês (6 meses)
// e os da casa (24 meses), nas 50 sementes da etapa 2, em cada dificuldade.
// Em todas, quem guarda e planeja termina melhor; na apertada, quem planeja
// fica no azul com esforço e quem parcela tudo afunda; na tranquila, há folga;
// e a normal dá os números de dinheiro da etapa 4 (plano da etapa 5).
import { describe, expect, it } from "vitest";
import { ROBOS_DA_CASA } from "../robos/robos_da_casa.js";
import { IMPREVISTO_DOS_ROBOS, ROBOS_DO_MES, jogarMeses, reservaDoPoupador } from "../robos/robos_do_mes.js";
import { DIFICULDADES } from "../regras/valores_da_dificuldade.js";

const SEMENTES = Array.from({ length: 50 }, (_, i) => i + 1);
const media = (valores) => valores.reduce((a, b) => a + b, 0) / valores.length;
const juros = (b) => b.jurosCartaoCentavos + b.jurosParceladoCentavos + b.jurosDaCasaCentavos;
const usouCartao = (bs) => bs.some((b) => juros(b) + b.foiParaOCartaoCentavos + b.parceladoCentavos + b.parceladoDaCasaCentavos > 0);
const comACasa = (b) => b.patrimonioCentavos + b.valorDasMelhoriasCentavos;
const parteDaCesta = (b) => Number(b.resumos.find((r) => r.includes("cesta"))?.match(/(\d+)%/)?.[1] ?? 0);

/** { dificuldade: { robô: [balanços de cada semente] } }, sem e com o imprevisto de R$ 600,00 no mês 6 na casa. */
const jogos = Object.fromEntries(
  Object.keys(DIFICULDADES).map((dificuldade) => {
    const jogar = (robo, meses, opcoes = {}) => SEMENTES.map((semente) => jogarMeses(robo, { semente, meses, dificuldade, ...opcoes }));
    return [
      dificuldade,
      {
        ...Object.fromEntries(Object.entries(ROBOS_DO_MES).map(([nome, robo]) => [nome, jogar(robo, 6)])),
        apressado: jogar(ROBOS_DA_CASA.apressado, 24),
        paciente: jogar(ROBOS_DA_CASA.paciente, 24),
        pacienteComImprevisto: jogar(ROBOS_DA_CASA.paciente, 24, { imprevistos: { 6: IMPREVISTO_DOS_ROBOS } }),
        apressadoComImprevisto: jogar(ROBOS_DA_CASA.apressado, 24, { imprevistos: { 6: IMPREVISTO_DOS_ROBOS } }),
      },
    ];
  }),
);

describe.each(Object.keys(DIFICULDADES))("dificuldade %s: quem guarda e planeja termina melhor", (dificuldade) => {
  const r = jogos[dificuldade];

  it("cada partida joga com a renda da dificuldade", () => {
    expect(r.gastador.every((bs) => bs.every((b) => b.rendaCentavos === DIFICULDADES[dificuldade].rendaCentavos && b.dificuldade === dificuldade))).toBe(true);
  });

  it("no sexto mês, o poupador tem mais patrimônio que o gastador, em todas as sementes", () => {
    for (let i = 0; i < SEMENTES.length; i += 1) expect(r.poupador[i].at(-1).patrimonioCentavos).toBeGreaterThan(r.gastador[i].at(-1).patrimonioCentavos);
  });

  it("no mês 24, o paciente tem mais patrimônio somado à casa que o apressado, na média, sem e com o imprevisto", () => {
    expect(media(r.paciente.map((bs) => comACasa(bs.at(-1))))).toBeGreaterThan(media(r.apressado.map((bs) => comACasa(bs.at(-1)))));
    expect(media(r.pacienteComImprevisto.map((bs) => comACasa(bs.at(-1))))).toBeGreaterThan(media(r.apressadoComImprevisto.map((bs) => comACasa(bs.at(-1)))));
  });

  it("quem planeja nunca fecha um mês no negativo e o paciente nunca usa o cartão, nem com o imprevisto", () => {
    for (const nome of ["equilibrado", "poupador"]) expect(r[nome].flat().filter((b) => b.saldoFinalCentavos < 0)).toEqual([]);
    expect([...r.paciente, ...r.pacienteComImprevisto].filter(usouCartao)).toEqual([]);
  });

  it("o poupador e o paciente guardam 10% da renda da dificuldade", () => {
    const reserva = reservaDoPoupador(DIFICULDADES[dificuldade].rendaCentavos);
    expect(r.poupador.every((bs) => bs.every((b) => b.guardadoNaReservaCentavos === reserva))).toBe(true);
  });

  it("o apressado paga em juros mais de 60% do preço que parcelou, em todas as sementes", () => {
    for (const bs of r.apressado) {
      const parcelado = bs.flatMap((b) => b.melhoriasCompradas).filter((c) => c.forma === "parcelado").reduce((s, c) => s + c.precoCentavos, 0);
      expect(parcelado).toBeGreaterThan(0);
      expect(bs.reduce((s, b) => s + juros(b), 0) / parcelado).toBeGreaterThan(0.6);
    }
  });

});

// A parcela pesa no bem-estar pelo tamanho (revisão do PR #20, achado 7). Na
// tranquila e na normal, o apressado parcela muito e fica atrás do paciente no
// mês 12. Na apertada, o limite de R$ 2.000,00 só deixa parcelar parte da
// casa: a parcela é pequena (-1 por mês) e a mesa chega antes, então o
// bem-estar dela fica só acompanhado no eval (plano da etapa 5).
it.each(["tranquila", "normal"])("na %s, a dívida pesa no bem-estar: no mês 12, o paciente tem mais bem-estar que o apressado, na média", (dificuldade) => {
  const r = jogos[dificuldade];
  expect(media(r.paciente.map((bs) => bs[11].bemEstarFinal))).toBeGreaterThan(media(r.apressado.map((bs) => bs[11].bemEstarFinal)));
});

describe("apertada: quem planeja fica no azul com esforço e quem parcela fica para trás", () => {
  const r = jogos.apertada;

  it("o gastador fecha o sexto mês no negativo em todas as sementes", () => {
    expect(r.gastador.every((bs) => bs.at(-1).saldoFinalCentavos < 0)).toBe(true);
  });

  it("com esforço: o equilibrado, o poupador e o paciente compram menos que a cesta inteira, na média", () => {
    for (const nome of ["equilibrado", "poupador"]) expect(media(r[nome].flat().map(parteDaCesta))).toBeLessThan(100);
    expect(media(r.paciente.flatMap((bs) => bs.slice(0, 12)).map(parteDaCesta))).toBeLessThan(100);
  });

  // Revisão do PR #20, achados 2 e 6: na apertada a lição é de dinheiro. A
  // saúde dela depende da margem sobre a cesta mínima e fica só acompanhada.
  it("o apressado tem menos patrimônio somado à casa no mês 24 que o paciente em todas as sementes, sem e com o imprevisto", () => {
    for (let i = 0; i < SEMENTES.length; i += 1) {
      expect(comACasa(r.apressado[i].at(-1))).toBeLessThan(comACasa(r.paciente[i].at(-1)));
      expect(comACasa(r.apressadoComImprevisto[i].at(-1))).toBeLessThan(comACasa(r.pacienteComImprevisto[i].at(-1)));
    }
  });

  it("pela medida da regra (cestaDoMes), o apressado come abaixo de 70% da cesta de referência no primeiro ano, na média", () => {
    expect(media(r.apressado.flatMap((bs) => bs.slice(0, 12)).map((b) => b.cestaDoMes.partePontosBase))).toBeLessThan(7000);
  });

  it("o limite do cartão segura o apressado: no mês 1 ele não compra a casa toda", () => {
    expect(r.apressado.every((bs) => bs[0].melhoriasCompradas.length < 5)).toBe(true);
    expect(r.apressado.every((bs) => bs.every((b) => b.limiteDisponivelCentavos >= 0))).toBe(true);
  });
});

describe("tranquila: há folga", () => {
  const r = jogos.tranquila;

  it("o gastador nunca fecha um mês no negativo, e o equilibrado compra a cesta inteira todo mês", () => {
    expect(r.gastador.flat().filter((b) => b.saldoFinalCentavos < 0)).toEqual([]);
    expect(r.equilibrado.flat().every((b) => parteDaCesta(b) === 100)).toBe(true);
  });

  it("a folga não apaga a lição: o gastador fecha o sexto mês com menos patrimônio que o equilibrado, na média", () => {
    expect(media(r.gastador.map((bs) => bs.at(-1).patrimonioCentavos))).toBeLessThan(media(r.equilibrado.map((bs) => bs.at(-1).patrimonioCentavos)));
  });
});

describe("normal: os números de dinheiro da etapa 4", () => {
  const r = jogos.normal;

  it("patrimônio mais a casa no mês 24 e juros do apressado, como no plano da etapa 4", () => {
    expect(Math.round(media(r.apressado.map((bs) => comACasa(bs.at(-1)))))).toBe(601892);
    expect(Math.round(media(r.paciente.map((bs) => comACasa(bs.at(-1)))))).toBe(741557);
    expect(Math.round(media(r.apressado.map((bs) => bs.reduce((s, b) => s + juros(b), 0))))).toBe(364753);
  });

  it("sem dificuldade, os robôs jogam a normal", () => {
    expect(jogarMeses(ROBOS_DO_MES.gastador, { semente: 3, meses: 6 })).toEqual(r.gastador[2]);
  });
});
