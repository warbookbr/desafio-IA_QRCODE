// Núcleo 4, critério 9 (Robôs da casa), o eval da casa: a lição é de dinheiro.
// Numa grade de cenários (24 meses, 50 sementes, sem imprevisto e com o
// imprevisto nos meses 2, 6 e 10), com o apressado, o paciente e quatro robôs
// de controle, todos com a mesma regra de comida: quem parcela paga juros, a
// parcela come a cesta, o paciente nunca usa o cartão e, no mês 24, tem mais
// patrimônio somado ao valor da casa. Núcleo 5, critérios 7 e 8 (equilíbrio
// da saúde): com o equilíbrio da saúde da etapa 5, a recuperação só devolve o que
// o mês tirou e a cesta abaixo de 70% tira saúde; o paciente fica à frente na
// saúde do mês 12 e o bônus de saúde da casa deixa de ser anulado.
import { describe, expect, it } from "vitest";
import { CATALOGO_DA_CASA } from "../regras/valores_da_casa.js";
import { LISTA_DE_DESEJOS, RESERVA_MINIMA_CENTAVOS, ROBOS_DA_CASA, ROBOS_DE_CONTROLE_DA_CASA } from "../robos/robos_da_casa.js";
import {
  GARANTIA_DA_GELADEIRA_MESES,
  IMPREVISTOS_NO_LUGAR_DA_GELADEIRA,
  IMPREVISTO_DOS_ROBOS,
  imprevistoDoMes,
  jogarMeses,
} from "../robos/robos_do_mes.js";

const SEMENTES = Array.from({ length: 50 }, (_, i) => i + 1);
const MESES = 24;
const ROBOS = { ...ROBOS_DA_CASA, ...ROBOS_DE_CONTROLE_DA_CASA };
const NO_CARTAO = ["apressado", "cartaoSemGeladeira", "umaPorMes"];
const CENARIOS = {
  semImprevisto: {},
  imprevistoNoMes2: { imprevistos: { 2: IMPREVISTO_DOS_ROBOS } },
  imprevistoNoMes6: { imprevistos: { 6: IMPREVISTO_DOS_ROBOS } },
  imprevistoNoMes10: { imprevistos: { 10: IMPREVISTO_DOS_ROBOS } },
};

const grade = Object.fromEntries(
  Object.entries(CENARIOS).map(([cenario, opcoes]) => [
    cenario,
    Object.fromEntries(Object.entries(ROBOS).map(([nome, robo]) => [nome, SEMENTES.map((semente) => jogarMeses(robo, { semente, meses: MESES, ...opcoes }))])),
  ]),
);
const normal = grade.semImprevisto;

const media = (valores) => valores.reduce((a, b) => a + b, 0) / valores.length;
const juros = (balancos) => balancos.reduce((soma, b) => soma + b.jurosCartaoCentavos + b.jurosParceladoCentavos + b.jurosDaCasaCentavos, 0);
const precoParcelado = (balancos) =>
  balancos.flatMap((b) => b.melhoriasCompradas).filter((c) => c.forma === "parcelado").reduce((soma, c) => soma + c.precoCentavos, 0);
const parteDaCesta = (b) => Number(b.resumos.find((r) => r.includes("cesta")).match(/(\d+)%/)[1]);
const cestaDoAno = (balancos) => media(balancos.slice(0, 12).map(parteDaCesta));
const comACasa = (balancos, mes) => balancos[mes - 1].patrimonioCentavos + balancos[mes - 1].valorDasMelhoriasCentavos;
const contar = (teste) => SEMENTES.filter((_, i) => teste(i)).length;

describe("robôs da casa", () => {
  it("são o apressado e o paciente, mais quatro de controle, e querem as melhorias na ordem do catálogo", () => {
    expect(Object.keys(ROBOS_DA_CASA).sort()).toEqual(["apressado", "paciente"]);
    expect(Object.keys(ROBOS_DE_CONTROLE_DA_CASA).sort()).toEqual(["aVistaSemReserva", "cartaoSemGeladeira", "naoGuardaNaoCompra", "umaPorMes"]);
    expect(LISTA_DE_DESEJOS).toEqual(CATALOGO_DA_CASA.map((m) => m.id));
    expect(RESERVA_MINIMA_CENTAVOS).toBe(IMPREVISTO_DOS_ROBOS.valorCentavos);
  });

  it("o apressado compra a casa toda no cartão no mês 1; o sem geladeira, as outras quatro; o uma por mês, uma por mês", () => {
    for (const balancos of normal.apressado) {
      expect(balancos[0].melhoriasCompradas.map((c) => [c.id, c.forma])).toEqual(LISTA_DE_DESEJOS.map((id) => [id, "parcelado"]));
      expect(balancos.slice(1).every((b) => b.melhoriasCompradas.length === 0)).toBe(true);
    }
    for (const balancos of normal.cartaoSemGeladeira) expect(balancos[0].melhorias).toEqual(LISTA_DE_DESEJOS.slice(0, 4));
    for (const balancos of normal.umaPorMes) expect(balancos.slice(0, 5).map((b) => b.melhoriasCompradas.length)).toEqual([1, 1, 1, 1, 1]);
  });

  it("quem parcela paga em juros mais de 60% do preço parcelado, em todas as sementes e cenários", () => {
    for (const partidas of Object.values(grade)) {
      for (const nome of NO_CARTAO) {
        for (const balancos of partidas[nome]) expect(juros(balancos) / precoParcelado(balancos)).toBeGreaterThan(0.6);
      }
    }
  });

  it("o paciente compra só à vista, com a reserva, deixa a reserva mínima e nunca usa o cartão, em todos os cenários", () => {
    for (const partidas of Object.values(grade)) {
      for (const balancos of partidas.paciente) {
        for (const b of balancos) {
          expect(b.melhoriasCompradas.every((c) => c.forma === "a_vista")).toBe(true);
          expect(juros([b]) + b.foiParaOCartaoCentavos + b.parceladoCentavos + b.parceladoDaCasaCentavos).toBe(0);
          if (b.melhoriasCompradas.length > 0) {
            expect(b.retiradoDaReservaCentavos).toBe(b.melhoriasCompradas[0].precoCentavos);
            // Depois da compra sobra a reserva mínima (o que o imprevisto do mês levou conta).
            expect(b.reservaFinalCentavos + b.reservaCobriuCentavos).toBeGreaterThanOrEqual(RESERVA_MINIMA_CENTAVOS);
          }
        }
        expect(balancos[11].melhorias.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("a parcela come a cesta: no primeiro ano, quem parcela compra menos da cesta que o paciente e que quem não compra, em todas as sementes", () => {
    for (const partidas of Object.values(grade)) {
      for (const nome of NO_CARTAO) {
        expect(contar((i) => cestaDoAno(partidas[nome][i]) < cestaDoAno(partidas.paciente[i]))).toBe(SEMENTES.length);
        expect(contar((i) => cestaDoAno(partidas[nome][i]) < cestaDoAno(partidas.naoGuardaNaoCompra[i]))).toBe(SEMENTES.length);
      }
    }
  });

  it("no mês 24, o paciente tem mais patrimônio somado ao valor da casa que todos os outros, em todas as sementes, sem imprevisto", () => {
    for (const nome of Object.keys(ROBOS).filter((n) => n !== "paciente")) {
      expect(contar((i) => comACasa(normal.paciente[i], 24) > comACasa(normal[nome][i], 24)), nome).toBe(SEMENTES.length);
    }
  });

  it("com imprevisto, no mês 24 o paciente fica à frente na média de todos e em pelo menos 45 sementes contra cada um", () => {
    for (const [cenario, partidas] of Object.entries(grade).filter(([c]) => c !== "semImprevisto")) {
      for (const nome of Object.keys(ROBOS).filter((n) => n !== "paciente")) {
        const pac = partidas.paciente.map((b) => comACasa(b, 24));
        const outro = partidas[nome].map((b) => comACasa(b, 24));
        expect(media(pac), `${cenario} ${nome}`).toBeGreaterThan(media(outro));
        expect(contar((i) => pac[i] > outro[i]), `${cenario} ${nome}`).toBeGreaterThanOrEqual(45);
      }
    }
  });

  it("o preço da paciência: no mês 12 o apressado ainda está à frente com a casa somada e usou a casa por mais meses", () => {
    expect(media(normal.apressado.map((b) => comACasa(b, 12)))).toBeGreaterThan(media(normal.paciente.map((b) => comACasa(b, 12))));
    const mesesDeUso = (nome) => media(normal[nome].map((bs) => bs.reduce((s, b) => s + b.melhorias.length, 0)));
    expect(mesesDeUso("apressado")).toBeGreaterThan(mesesDeUso("paciente"));
  });

  it("no imprevisto, a reserva do paciente cobre tudo; quem parcelou vai para o rotativo e paga juros no mês seguinte", () => {
    for (const mes of [2, 6, 10]) {
      const partidas = grade[`imprevistoNoMes${mes}`];
      for (const balancos of partidas.paciente) {
        expect(balancos[mes - 1].reservaCobriuCentavos).toBeGreaterThan(0);
        expect(balancos[mes - 1].foiParaOCartaoCentavos).toBe(0);
      }
      for (const nome of NO_CARTAO) {
        for (const balancos of partidas[nome]) {
          expect(balancos[mes - 1].foiParaOCartaoCentavos).toBeGreaterThan(0);
          expect(balancos[mes].jurosCartaoCentavos).toBeGreaterThan(0);
        }
      }
    }
  });

  it("fronteira do paciente: compra quando a reserva fica exatamente na mínima, não com um centavo a menos; uma por mês", () => {
    const estado = { saldoCentavos: 140500 };
    const sorteio = { precoCestaCentavos: 127500 };
    const guardar = 30000;
    const exata = { reservaCentavos: RESERVA_MINIMA_CENTAVOS + 18000 - guardar, melhorias: [], rendaCentavos: 300000 };
    expect(ROBOS_DA_CASA.paciente(estado, sorteio, exata).acoesDaCasa).toEqual([{ retirarCentavos: 18000 }, { comprar: { id: "ancora-horta", forma: "a_vista" } }]);
    expect(ROBOS_DA_CASA.paciente(estado, sorteio, { ...exata, reservaCentavos: exata.reservaCentavos - 1 }).acoesDaCasa).toEqual([]);
    const rica = { reservaCentavos: 10_000_000, melhorias: [], rendaCentavos: 300000 };
    expect(ROBOS_DA_CASA.paciente(estado, sorteio, rica).acoesDaCasa.filter((a) => a.comprar)).toHaveLength(1);
    for (const balancos of normal.paciente) expect(balancos.every((b) => b.melhoriasCompradas.length <= 1)).toBe(true);
    for (const nome of ["apressado", ...Object.keys(ROBOS_DE_CONTROLE_DA_CASA)]) {
      for (const balancos of normal[nome]) expect(balancos.every((b) => b.guardadoNaReservaCentavos === 0)).toBe(true);
    }
  });

  it("a mesma semente repete a partida", () => {
    expect(jogarMeses(ROBOS_DA_CASA.paciente, { semente: 9, meses: MESES })).toEqual(normal.paciente[8]);
  });
});

describe("imprevisto da geladeira com geladeira nova", () => {
  const descricaoDoImprevisto = (b) => b.lancamentos.find((l) => l.tipo === "imprevisto")?.descricao;

  it("a geladeira na garantia (menos de 12 meses) não quebra: cai outro imprevisto, do mesmo valor", () => {
    const outros = IMPREVISTOS_NO_LUGAR_DA_GELADEIRA.map((i) => i.descricao);
    for (const balancos of grade.imprevistoNoMes6.apressado) {
      expect(outros).toContain(descricaoDoImprevisto(balancos[5]));
      expect(balancos[5].imprevistosCentavos).toBe(-IMPREVISTO_DOS_ROBOS.valorCentavos);
    }
    // Quem não tem geladeira nova continua com a geladeira quebrada.
    for (const balancos of grade.imprevistoNoMes6.paciente) expect(descricaoDoImprevisto(balancos[5])).toBe(IMPREVISTO_DOS_ROBOS.descricao);
  });

  it("depois dos 12 meses, ou para outro imprevisto, nada muda; a escolha é determinística e varia com a semente", () => {
    expect(GARANTIA_DA_GELADEIRA_MESES).toBe(12);
    const compradasNoMes = { "ancora-geladeira": 1 };
    expect(imprevistoDoMes(IMPREVISTO_DOS_ROBOS, { semente: 1, mes: 13, compradasNoMes })).toEqual(IMPREVISTO_DOS_ROBOS);
    expect(imprevistoDoMes(IMPREVISTO_DOS_ROBOS, { semente: 1, mes: 12, compradasNoMes })).not.toEqual(IMPREVISTO_DOS_ROBOS);
    const telhado = IMPREVISTOS_NO_LUGAR_DA_GELADEIRA[0];
    expect(imprevistoDoMes(telhado, { semente: 1, mes: 2, compradasNoMes })).toEqual(telhado);
    const escolha = (semente) => imprevistoDoMes(IMPREVISTO_DOS_ROBOS, { semente, mes: 6, compradasNoMes }).descricao;
    const escolhas = SEMENTES.map(escolha);
    expect(escolhas).toEqual(SEMENTES.map(escolha));
    expect(new Set(escolhas).size).toBe(IMPREVISTOS_NO_LUGAR_DA_GELADEIRA.length);
  });
});

describe("saúde que não satura (núcleo 5, critérios 7 e 8)", () => {
  const bonusDaCasa = (balancos) => balancos.reduce((soma, b) => soma + b.vantagensDaCasa.saude, 0);
  const perdidaPelaCesta = (balancos) => -balancos.reduce((soma, b) => soma + b.cestaDoMes.saude, 0);

  it("no mês 12, a saúde do paciente fica à frente da do apressado em todas as sementes de todos os cenários", () => {
    for (const [cenario, robos] of Object.entries(grade)) {
      const atras = contar((i) => robos.paciente[i][11].saudeFinal <= robos.apressado[i][11].saudeFinal);
      expect(atras, cenario).toBe(0);
    }
    // Margem: hoje perto de 27 pontos na média, sem imprevisto.
    const diferenca = media(normal.paciente.map((bs) => bs[11].saudeFinal)) - media(normal.apressado.map((bs) => bs[11].saudeFinal));
    expect(diferenca).toBeGreaterThan(13);
  });

  it("ninguém satura no primeiro ano: a saúde do paciente fica abaixo de 100 no mês 6 em todas as sementes", () => {
    expect(contar((i) => normal.paciente[i][5].saudeFinal === 100)).toBe(0);
  });

  it("o bônus de saúde da casa deixa de ser anulado: o paciente recebe mais de 10 pontos em 24 meses, na média", () => {
    for (const robos of Object.values(grade)) expect(media(robos.paciente.map(bonusDaCasa))).toBeGreaterThan(10);
  });

  it("a parcela que come a comida tira saúde: o apressado perde pela cesta e o paciente nunca", () => {
    for (const robos of Object.values(grade)) {
      expect(media(robos.apressado.map(perdidaPelaCesta))).toBeGreaterThan(11);
      expect(robos.paciente.every((bs) => perdidaPelaCesta(bs) === 0)).toBe(true);
    }
  });
});
