// Núcleo 5, critérios 5 (Dificuldade) e 6 (Limite do cartão): as três
// dificuldades mudam o salário, o dinheiro, a reserva e a casa iniciais, o
// limite do cartão e o parâmetro dos eventos; juros, contas e preços são os
// mesmos. A normal é o jogo de hoje (plano da etapa 5).
import { describe, expect, it } from "vitest";
import { dificuldadePeloId, dividaNoLimiteCentavos, limiteDisponivelCentavos, valoresDoMesDaDificuldade } from "../regras/dificuldade.js";
import { aplicarResultado, comprarMelhoria, fecharMes, iniciarMes, iniciarPartida, inicioDoProximoMes } from "../regras/mes.js";
import { DIFICULDADE_PADRAO, DIFICULDADES } from "../regras/valores_da_dificuldade.js";
import { VALORES_DAS_CONSEQUENCIAS } from "../regras/valores_das_consequencias.js";
import { COMPRAS_PLANEJADAS_CENTAVOS, VALORES_DO_MES, totalContasCentavos } from "../regras/valores_do_mes.js";

const CONTAS = totalContasCentavos(VALORES_DO_MES);

function ok(aplicado) {
  expect(aplicado.erros).toBeUndefined();
  expect(aplicado.ok).toBe(true);
  return aplicado.mes;
}

const gasto = (centavos) => ({ minijogo: "compras-em-cartoes", variacaoDinheiroCentavos: -centavos, variacaoSaude: 0, itens: [], resumo: "Compras." });

describe("as três dificuldades (critério 5)", () => {
  it("tranquila, normal e apertada, com os números do plano", () => {
    expect(Object.keys(DIFICULDADES)).toEqual(["tranquila", "normal", "apertada"]);
    expect(DIFICULDADE_PADRAO).toBe("normal");
    const tabela = Object.fromEntries(
      Object.entries(DIFICULDADES).map(([id, d]) => [
        id,
        [d.rendaCentavos, d.saldoInicialCentavos, d.reservaInicialCentavos, d.melhoriasIniciais, d.limiteCartaoCentavos, d.eventos.chancePorSemanaPontosBase, d.eventos.intensidadePontosBase],
      ]),
    );
    expect(tabela).toEqual({
      tranquila: [380000, 50000, 100000, ["ancora-fogao", "ancora-geladeira"], 800000, 500, 7500],
      normal: [300000, 0, 0, [], 600000, 1000, 10000],
      apertada: [260000, 0, 0, [], 200000, 1500, 12500],
    });
  });

  it("cada dificuldade tem nome e a origem de cada número, e tudo é congelado", () => {
    for (const d of Object.values(DIFICULDADES)) {
      expect(d.nome.length).toBeGreaterThan(3);
      for (const campo of ["renda", "dinheiroInicial", "casaInicial", "limiteCartao", "eventos"]) expect(d.origem[campo].length, campo).toBeGreaterThan(30);
      expect(Object.isFrozen(d)).toBe(true);
      expect(Object.isFrozen(d.melhoriasIniciais)).toBe(true);
      expect(Object.isFrozen(d.eventos)).toBe(true);
    }
  });

  it("o salário sobe da apertada à tranquila, e o limite do cartão também", () => {
    const { tranquila, normal, apertada } = DIFICULDADES;
    expect(apertada.rendaCentavos).toBeLessThan(normal.rendaCentavos);
    expect(normal.rendaCentavos).toBeLessThan(tranquila.rendaCentavos);
    expect(apertada.limiteCartaoCentavos).toBeLessThan(normal.limiteCartaoCentavos);
    expect(normal.limiteCartaoCentavos).toBeLessThan(tranquila.limiteCartaoCentavos);
  });

  it("a normal é o jogo de hoje: a renda e as contas são os valores do mês da etapa 2", () => {
    expect(valoresDoMesDaDificuldade("normal")).toBe(VALORES_DO_MES);
    expect(DIFICULDADES.normal.rendaCentavos).toBe(VALORES_DO_MES.renda.valorCentavos);
  });

  it("as contas e a cesta são as mesmas nas três; só a renda muda", () => {
    for (const id of Object.keys(DIFICULDADES)) {
      const valores = valoresDoMesDaDificuldade(id);
      expect(valores.contas).toBe(VALORES_DO_MES.contas);
      expect(valores.renda.valorCentavos).toBe(DIFICULDADES[id].rendaCentavos);
      expect(valores.renda.origem.length).toBeGreaterThan(30);
    }
    expect(COMPRAS_PLANEJADAS_CENTAVOS).toBe(127500);
    expect(VALORES_DAS_CONSEQUENCIAS.jurosCartao.pontosBase).toBe(1500);
  });

  it("dificuldade desconhecida é recusada com mensagem em português", () => {
    expect(() => dificuldadePeloId("dificil")).toThrow(/dificuldade.*"dificil".*tranquila.*normal.*apertada/);
    expect(() => iniciarPartida({ semente: 1, dificuldade: "dificil" })).toThrow(/dificuldade/);
    expect(() => iniciarMes({ ...iniciarPartida({ semente: 1 }), dificuldade: "dificil" })).toThrow(/dificuldade/);
  });
});

describe("a partida em cada dificuldade (critério 5)", () => {
  it("sem dificuldade, a partida é a normal, igual à de hoje", () => {
    const partida = iniciarPartida({ semente: 3 });
    expect(partida).toMatchObject({ dificuldade: "normal", saldoCentavos: 0, reservaCentavos: 0, melhorias: [] });
    const mes = iniciarMes(partida);
    expect(mes.saldoCentavos).toBe(300000 - CONTAS);
    expect(mes.limiteCartaoCentavos).toBe(600000);
  });

  it.each(Object.keys(DIFICULDADES))("%s: saldo, reserva e casa iniciais e o salário de cada mês", (id) => {
    const d = DIFICULDADES[id];
    const partida = iniciarPartida({ semente: 3, dificuldade: id });
    expect(partida).toMatchObject({ dificuldade: id, saldoCentavos: d.saldoInicialCentavos, reservaCentavos: d.reservaInicialCentavos, melhorias: d.melhoriasIniciais });
    const mes = iniciarMes(partida);
    expect(mes.dificuldade).toBe(id);
    expect(mes.renda.valorCentavos).toBe(d.rendaCentavos);
    expect(mes.lancamentos[0]).toMatchObject({ tipo: "renda", valorCentavos: d.rendaCentavos });
    // O mês seguinte continua na mesma dificuldade.
    const seguinte = iniciarMes(inicioDoProximoMes(fecharMes(mes)));
    expect(seguinte.dificuldade).toBe(id);
    expect(seguinte.renda.valorCentavos).toBe(d.rendaCentavos);
  });

  it("a casa inicial da tranquila já dá as vantagens no primeiro mês (geladeira e fogão)", () => {
    const mes = iniciarMes(iniciarPartida({ semente: 3, dificuldade: "tranquila" }));
    expect(mes.vantagensDaCasa).toEqual({ economiaCentavos: 3000, saude: 1, energia: 0 });
    expect(mes.parcelamentosDaCasa).toEqual([]);
  });

  it("valores do mês passados à mão ainda valem (os robôs e os testes usam)", () => {
    const valores = { ...VALORES_DO_MES, renda: { ...VALORES_DO_MES.renda, valorCentavos: 100000 } };
    expect(iniciarMes(iniciarPartida({ semente: 3, dificuldade: "apertada" }), valores).renda.valorCentavos).toBe(100000);
  });
});

describe("limite do cartão (critério 6)", () => {
  const apertada = (saldoCentavos = 0) => iniciarMes({ ...iniciarPartida({ semente: 3, dificuldade: "apertada" }), saldoCentavos });

  it("o limite disponível é o limite menos o parcelado da fatura e os planos da casa", () => {
    let mes = apertada();
    expect(limiteDisponivelCentavos(mes)).toBe(200000);
    mes = ok(comprarMelhoria(mes, { id: "ancora-fogao", forma: "parcelado" }));
    expect(limiteDisponivelCentavos(mes)).toBe(200000 - 89900);
    const comFatura = iniciarMes({ ...iniciarPartida({ semente: 3, dificuldade: "apertada" }), parceladoCentavos: 100000, parcelaCentavos: 14000, dividaOriginalCentavos: 100000 });
    expect(limiteDisponivelCentavos(comFatura)).toBeLessThan(200000 - 80000);
  });

  it("a compra parcelada que passa do disponível é recusada, com o disponível na mensagem, e o mês não muda", () => {
    let mes = apertada(300000);
    for (const id of ["ancora-fogao", "ancora-mesa"]) mes = ok(comprarMelhoria(mes, { id, forma: "parcelado" }));
    const copia = structuredClone(mes);
    const recusa = comprarMelhoria(mes, { id: "ancora-geladeira", forma: "parcelado" });
    expect(recusa.ok).toBe(false);
    expect(recusa.erros.join("\n")).toMatch(/limite do cartão.*R\$ 451,00 de R\$ 2\.000,00/);
    expect(mes).toEqual(copia);
    // À vista, o limite não conta.
    expect(ok(comprarMelhoria(mes, { id: "ancora-geladeira", forma: "a_vista" })).melhorias).toContain("ancora-geladeira");
  });

  it("na normal, a casa toda parcelada no mês 1 cabe no limite, como na etapa 4", () => {
    let mes = iniciarMes(iniciarPartida({ semente: 3 }));
    for (const id of ["ancora-horta", "ancora-fogao", "ancora-mesa", "ancora-cama", "ancora-geladeira"]) mes = ok(comprarMelhoria(mes, { id, forma: "parcelado" }));
    expect(limiteDisponivelCentavos(mes)).toBe(600000 - 507800);
  });

  // Revisão do PR #20, achado 8: as fronteiras do limite.
  describe("na fronteira do limite", () => {
    const FOGAO = 89900;
    /** Mês da apertada com um plano da geladeira cujo saldo devedor deixa `s` de dívida no limite. */
    const comPlano = (saldoCentavos) =>
      iniciarMes({
        ...iniciarPartida({ semente: 3, dificuldade: "apertada" }),
        saldoCentavos: 300000,
        melhorias: ["ancora-geladeira"],
        parcelamentosDaCasa: [{ id: "ancora-geladeira", precoCentavos: 249900, saldoCentavos, parcelaCentavos: 1000, parcelasRestantes: 10, encargosCentavos: 0 }],
      });
    /** O mês em que o limite que sobra é exatamente `alvo` (o disponível cai um centavo por centavo de saldo). */
    function comDisponivel(alvo) {
      let [baixo, alto] = [1, 249900];
      while (baixo < alto) {
        const meio = Math.floor((baixo + alto) / 2);
        if (limiteDisponivelCentavos(comPlano(meio)) > alvo) baixo = meio + 1;
        else alto = meio;
      }
      const mes = comPlano(baixo);
      expect(limiteDisponivelCentavos(mes)).toBe(alvo);
      return mes;
    }

    it("a compra parcelada de valor igual ao limite que sobra é aceita e zera o disponível", () => {
      const mes = ok(comprarMelhoria(comDisponivel(FOGAO), { id: "ancora-fogao", forma: "parcelado" }));
      expect(limiteDisponivelCentavos(mes)).toBe(0);
    });

    it("um centavo acima do que sobra, a compra parcelada é recusada", () => {
      const recusa = comprarMelhoria(comDisponivel(FOGAO - 1), { id: "ancora-fogao", forma: "parcelado" });
      expect(recusa.ok).toBe(false);
      expect(recusa.erros.join("\n")).toMatch(/limite do cartão.*R\$ 898,99/);
    });

    it("o plano ocupa o limite pelo saldo devedor, não pelo preço: pagar parcelas devolve limite", () => {
      const plano = { id: "ancora-geladeira", precoCentavos: 249900, saldoCentavos: 100000, parcelaCentavos: 1000, parcelasRestantes: 10, encargosCentavos: 0 };
      expect(dividaNoLimiteCentavos({ parceladoCentavos: 0, parcelamentosDaCasa: [plano] })).toBe(100000);
      let mes = ok(comprarMelhoria(iniciarMes(iniciarPartida({ semente: 3, dificuldade: "apertada" })), { id: "ancora-fogao", forma: "parcelado" }));
      const antes = limiteDisponivelCentavos(mes);
      mes = iniciarMes(inicioDoProximoMes(fecharMes(mes)));
      mes = iniciarMes(inicioDoProximoMes(fecharMes(mes)));
      expect(limiteDisponivelCentavos(mes)).toBeGreaterThan(antes);
    });
  });

  it("o negativo do fim do mês vai para o cartão mesmo acima do limite e bloqueia compras novas até baixar", () => {
    const mes = ok(aplicarResultado(apertada(), gasto(500000)));
    const b = fecharMes(mes);
    expect(b.foiParaOCartaoCentavos).toBeGreaterThan(DIFICULDADES.apertada.limiteCartaoCentavos);
    expect(b.limiteDisponivelCentavos).toBe(0);
    const seguinte = iniciarMes(inicioDoProximoMes(b));
    expect(limiteDisponivelCentavos(seguinte)).toBe(0);
    expect(comprarMelhoria(seguinte, { id: "ancora-horta", forma: "parcelado" }).erros.join("\n")).toMatch(/limite do cartão/);
  });
});
