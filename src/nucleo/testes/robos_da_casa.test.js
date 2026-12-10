// Núcleo 4, critério 9 (Robôs da casa), o eval da casa: com a mesma regra de
// comida e a mesma lista de desejos, juntar antes e comprar à vista termina
// melhor, em patrimônio e em saúde, que comprar tudo cedo no cartão.
import { describe, expect, it } from "vitest";
import { custoDoParcelamento, valorDasMelhorias } from "../regras/casa.js";
import { CATALOGO_DA_CASA } from "../regras/valores_da_casa.js";
import { LISTA_DE_DESEJOS, RESERVA_MINIMA_CENTAVOS, ROBOS_DA_CASA } from "../robos/robos_da_casa.js";
import { IMPREVISTO_DOS_ROBOS, jogarMeses } from "../robos/robos_do_mes.js";

const SEMENTES = Array.from({ length: 50 }, (_, i) => i + 1);
const MESES = 12;
const MES_DO_IMPREVISTO = 6;

function jogarTodos(opcoes = {}) {
  return Object.fromEntries(
    Object.entries(ROBOS_DA_CASA).map(([nome, robo]) => [nome, SEMENTES.map((semente) => jogarMeses(robo, { semente, meses: MESES, ...opcoes }))]),
  );
}

const normal = jogarTodos();
const semRecuperacao = jogarTodos({ comRecuperacao: false });
const comImprevisto = jogarTodos({ imprevistos: { [MES_DO_IMPREVISTO]: IMPREVISTO_DOS_ROBOS } });
const media = (valores) => valores.reduce((a, b) => a + b, 0) / valores.length;
const juros = (balancos) => balancos.reduce((soma, b) => soma + b.jurosCartaoCentavos + b.jurosParceladoCentavos, 0);
const parteDaCesta = (balancos) => media(balancos.map((b) => Number(b.resumos.find((r) => r.includes("cesta")).match(/(\d+)%/)[1])));
const PRECO_DA_CASA = valorDasMelhorias(LISTA_DE_DESEJOS);

describe("robôs da casa", () => {
  it("são dois, o apressado e o paciente, e querem as melhorias na ordem do catálogo", () => {
    expect(Object.keys(ROBOS_DA_CASA).sort()).toEqual(["apressado", "paciente"]);
    expect(LISTA_DE_DESEJOS).toEqual(CATALOGO_DA_CASA.map((m) => m.id));
    expect(RESERVA_MINIMA_CENTAVOS).toBe(IMPREVISTO_DOS_ROBOS.valorCentavos);
  });

  it("o apressado compra a casa toda no cartão no mês 1 e paga juros em todas as sementes", () => {
    for (const balancos of normal.apressado) {
      expect(balancos[0].melhoriasCompradas.map((c) => [c.id, c.forma])).toEqual(LISTA_DE_DESEJOS.map((id) => [id, "parcelado"]));
      expect(balancos.slice(1).every((b) => b.melhoriasCompradas.length === 0)).toBe(true);
      expect(balancos[1].jurosParceladoCentavos).toBeGreaterThan(0);
      // Em 12 meses, os juros passam de 60% do preço da casa (o custo que o parcelamento mostra antes).
      expect(juros(balancos)).toBeGreaterThan(PRECO_DA_CASA * 0.6);
    }
    expect(custoDoParcelamento(PRECO_DA_CASA).jurosCentavos).toBeGreaterThan(PRECO_DA_CASA * 0.6);
  });

  it("o paciente compra só à vista, com a reserva, deixa a reserva mínima e nunca usa o cartão", () => {
    for (const balancos of [...normal.paciente, ...comImprevisto.paciente]) {
      for (const b of balancos) {
        expect(b.melhoriasCompradas.every((c) => c.forma === "a_vista")).toBe(true);
        expect(b.jurosCartaoCentavos + b.jurosParceladoCentavos + b.foiParaOCartaoCentavos + b.parceladoCentavos).toBe(0);
        if (b.melhoriasCompradas.length > 0) {
          expect(b.retiradoDaReservaCentavos).toBe(b.melhoriasCompradas[0].precoCentavos);
          // Depois da compra sobra a reserva mínima (o que o imprevisto do mês levou conta).
          expect(b.reservaFinalCentavos + b.reservaCobriuCentavos).toBeGreaterThanOrEqual(RESERVA_MINIMA_CENTAVOS);
        }
      }
      expect(balancos.at(-1).melhorias.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("o paciente termina com patrimônio maior em todas as sementes, com e sem imprevisto", () => {
    for (const partidas of [normal, comImprevisto]) {
      SEMENTES.forEach((_, i) => {
        expect(partidas.paciente[i].at(-1).patrimonioCentavos).toBeGreaterThan(partidas.apressado[i].at(-1).patrimonioCentavos);
      });
    }
    expect(Math.max(...normal.apressado.map((p) => p.at(-1).patrimonioCentavos))).toBeLessThan(0);
  });

  it("as parcelas comem a comida: o paciente compra, em média, mais da cesta do mês", () => {
    SEMENTES.forEach((_, i) => {
      expect(parteDaCesta(normal.paciente[i])).toBeGreaterThan(parteDaCesta(normal.apressado[i]));
    });
  });

  it("sem as partidas de recuperação, a saúde do paciente no mês 12 é maior em todas as sementes", () => {
    SEMENTES.forEach((_, i) => {
      expect(semRecuperacao.paciente[i].at(-1).saudeFinal).toBeGreaterThan(semRecuperacao.apressado[i].at(-1).saudeFinal);
    });
  });

  it("com as partidas de recuperação, os dois chegam ao teto de saúde (100) no mês 12", () => {
    for (const balancos of [...normal.apressado, ...normal.paciente]) expect(balancos.at(-1).saudeFinal).toBe(100);
  });

  it("no imprevisto do mês 6, a reserva do paciente cobre tudo e o apressado vai para o rotativo", () => {
    for (const balancos of comImprevisto.paciente) {
      expect(balancos[MES_DO_IMPREVISTO - 1].reservaCobriuCentavos).toBeGreaterThan(0);
      expect(balancos[MES_DO_IMPREVISTO - 1].foiParaOCartaoCentavos).toBe(0);
    }
    for (const balancos of comImprevisto.apressado) {
      expect(balancos[MES_DO_IMPREVISTO - 1].foiParaOCartaoCentavos).toBe(IMPREVISTO_DOS_ROBOS.valorCentavos);
      expect(balancos[MES_DO_IMPREVISTO].jurosCartaoCentavos).toBeGreaterThan(0);
    }
  });

  it("a mesma semente repete a partida", () => {
    expect(jogarMeses(ROBOS_DA_CASA.paciente, { semente: 9, meses: MESES })).toEqual(normal.paciente[8]);
  });
});
