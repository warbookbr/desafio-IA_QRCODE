// Núcleo 4, critérios 1 a 8: o catálogo da casa, as vantagens das melhorias,
// a compra à vista e parcelada, a retirada da reserva e o que as etapas 2 e 3
// garantiram (plano da etapa 4).
import { describe, expect, it } from "vitest";
import { LIMITE_VARIACAO_SAUDE, LIMITE_VARIACAO_SAUDE_MES } from "../contrato/index.js";
import { custoDoParcelamento, vantagensDaCasa, valorDasMelhorias } from "../regras/casa.js";
import { jurosDoParcelado, parcelaDoParcelamento } from "../regras/consequencias.js";
import {
  aplicarImprevisto,
  aplicarResultado,
  comprarMelhoria,
  fecharMes,
  guardarNaReserva,
  iniciarMes,
  iniciarPartida,
  inicioDoProximoMes,
  retirarDaReserva,
} from "../regras/mes.js";
import { CATALOGO_DA_CASA, TETOS_DA_CASA } from "../regras/valores_da_casa.js";
import { VALORES_DO_MES, totalContasCentavos } from "../regras/valores_do_mes.js";

const SOBRA = VALORES_DO_MES.renda.valorCentavos - totalContasCentavos(VALORES_DO_MES);
const ANCORAS = ["ancora-horta", "ancora-fogao", "ancora-mesa", "ancora-cama", "ancora-geladeira"];
const preco = (id) => CATALOGO_DA_CASA.find((m) => m.id === id).precoCentavos;

function inicio(mudanca = {}) {
  const base = {
    mes: 2,
    semente: 41,
    saldoCentavos: 0,
    saude: 60,
    energia: 80,
    reservaCentavos: 0,
    dividaCartaoCentavos: 0,
    parceladoCentavos: 0,
    parcelaCentavos: 0,
    encargosCartaoCentavos: 0,
    ...mudanca,
  };
  return { dividaOriginalCentavos: base.dividaCartaoCentavos + base.parceladoCentavos, ...base };
}

const resultado = (variacaoDinheiroCentavos, variacaoSaude = 0) => ({
  minijogo: "compras-em-cartoes",
  variacaoDinheiroCentavos,
  variacaoSaude,
  itens: [],
  resumo: "Compras do mês.",
});

function ok(aplicado) {
  expect(aplicado.erros).toBeUndefined();
  expect(aplicado.ok).toBe(true);
  return aplicado.mes;
}

function recusado(aplicado, padrao) {
  expect(aplicado.ok).toBe(false);
  expect(aplicado.erros.join("\n")).toMatch(padrao);
}

const somaDosLancamentos = (b) => b.lancamentos.reduce((s, l) => s + l.valorCentavos, b.saldoInicialCentavos);

describe("catálogo da casa", () => {
  it("cinco melhorias com id de âncora do nos-modelar, preço em centavos e origem", () => {
    expect(CATALOGO_DA_CASA.map((m) => m.id)).toEqual(ANCORAS);
    for (const m of CATALOGO_DA_CASA) {
      expect(m.nome.trim()).not.toBe("");
      expect(Number.isSafeInteger(m.precoCentavos) && m.precoCentavos > 0).toBe(true);
      expect(m.origemPreco).toMatch(/estimativa/i);
      expect(["economia", "saude", "energia"]).toContain(m.vantagem.tipo);
      expect(Number.isSafeInteger(m.vantagem.valor) && m.vantagem.valor > 0).toBe(true);
      expect(m.vantagem.descricao.trim()).not.toBe("");
      expect(m.vantagem.origem.length).toBeGreaterThan(20);
    }
    expect(Object.isFrozen(CATALOGO_DA_CASA)).toBe(true);
    expect(Object.isFrozen(CATALOGO_DA_CASA[0].vantagem)).toBe(true);
  });

  it("os preços e as vantagens são os do plano", () => {
    expect(CATALOGO_DA_CASA.map((m) => [m.id, m.precoCentavos, m.vantagem.tipo, m.vantagem.valor])).toEqual([
      ["ancora-horta", 18000, "economia", 2000],
      ["ancora-fogao", 89900, "saude", 1],
      ["ancora-mesa", 65000, "saude", 1],
      ["ancora-cama", 85000, "energia", 20],
      ["ancora-geladeira", 279900, "economia", 4500],
    ]);
    expect(CATALOGO_DA_CASA.find((m) => m.id === "ancora-mesa").vantagem.origem).toMatch(/Guia Alimentar/);
    expect(CATALOGO_DA_CASA.find((m) => m.id === "ancora-fogao").vantagem.origem).toMatch(/Guia Alimentar/);
  });

  it("a soma das vantagens cabe nos tetos da casa, e a saúde da casa fica abaixo do limite de uma partida", () => {
    expect(TETOS_DA_CASA).toMatchObject({ economiaCentavos: 6500, saude: 2, energia: 20 });
    const soma = (tipo) => CATALOGO_DA_CASA.filter((m) => m.vantagem.tipo === tipo).reduce((s, m) => s + m.vantagem.valor, 0);
    expect(soma("economia")).toBeLessThanOrEqual(TETOS_DA_CASA.economiaCentavos);
    expect(soma("saude")).toBeLessThanOrEqual(TETOS_DA_CASA.saude);
    expect(soma("energia")).toBeLessThanOrEqual(TETOS_DA_CASA.energia);
    expect(TETOS_DA_CASA.saude).toBeLessThan(LIMITE_VARIACAO_SAUDE);
    expect(TETOS_DA_CASA.economiaCentavos * 20).toBeLessThan(SOBRA); // menos de 5% da sobra
  });
});

describe("vantagens da casa", () => {
  it("casa vazia não dá vantagem", () => {
    expect(vantagensDaCasa([])).toEqual({ economiaCentavos: 0, saude: 0, energia: 0, lancamentos: [] });
  });

  it("casa completa dá R$ 65,00 de economia, +2 de saúde e +20 de energia, com um lançamento por economia", () => {
    const v = vantagensDaCasa(ANCORAS);
    expect(v).toMatchObject({ economiaCentavos: 6500, saude: 2, energia: 20 });
    expect(v.lancamentos.map((l) => [l.tipo, l.valorCentavos])).toEqual([
      ["casa", 2000],
      ["casa", 4500],
    ]);
  });

  it("um catálogo que passa dos tetos é cortado no teto, na ordem das melhorias", () => {
    const exagerado = [
      { id: "a", vantagem: { tipo: "economia", valor: 5000, descricao: "A" } },
      { id: "b", vantagem: { tipo: "economia", valor: 5000, descricao: "B" } },
      { id: "c", vantagem: { tipo: "economia", valor: 5000, descricao: "C" } },
      { id: "d", vantagem: { tipo: "saude", valor: 5, descricao: "D" } },
      { id: "e", vantagem: { tipo: "energia", valor: 50, descricao: "E" } },
    ];
    const v = vantagensDaCasa(["a", "b", "c", "d", "e"], exagerado);
    expect(v).toMatchObject({ economiaCentavos: 6500, saude: 2, energia: 20 });
    expect(v.lancamentos.map((l) => l.valorCentavos)).toEqual([5000, 1500]);
  });

  it("no começo do mês: lançamento de economia, saúde e energia sobem e o bônus conta no teto de saúde do mês", () => {
    const mes = iniciarMes(inicio({ melhorias: ANCORAS }));
    const casa = mes.lancamentos.filter((l) => l.tipo === "casa");
    expect(casa.map((l) => l.valorCentavos)).toEqual([2000, 4500]);
    expect(casa[0].descricao).toMatch(/horta/i);
    expect(mes.saldoCentavos).toBe(SOBRA + 6500);
    expect(mes.saude).toBe(62);
    expect(mes.energia).toBe(100);
    expect(mes.variacaoSaudeDoMes).toBe(2);
    expect(mes.vantagensDaCasa).toEqual({ economiaCentavos: 6500, saude: 2, energia: 20 });
    // Os minijogos só somam mais 18 no mês: o bônus da casa já usou 2 dos 20.
    let m = ok(aplicarResultado(mes, resultado(0, 10)));
    m = ok(aplicarResultado(m, resultado(0, 10)));
    expect(m.saude).toBe(60 + LIMITE_VARIACAO_SAUDE_MES);
    const b = fecharMes(m);
    expect(b.variacaoSaudeDoMes).toBe(LIMITE_VARIACAO_SAUDE_MES);
    expect(b.saudeCortadaPeloTeto).toBe(2);
  });

  it("a economia entra antes do cartão e ajuda a pagar a fatura", () => {
    const sem = iniciarMes(inicio({ dividaCartaoCentavos: 200000 }));
    const com = iniciarMes(inicio({ dividaCartaoCentavos: 200000, melhorias: ["ancora-geladeira"] }));
    expect(com.pagoAoCartaoCentavos - sem.pagoAoCartaoCentavos).toBe(4500);
    expect(com.lancamentos.findIndex((l) => l.tipo === "casa")).toBeLessThan(com.lancamentos.findIndex((l) => l.tipo === "cartao"));
  });

  it("saúde e energia não passam de 100", () => {
    const mes = iniciarMes(inicio({ saude: 100, energia: 100, melhorias: ANCORAS }));
    expect(mes.saude).toBe(100);
    expect(mes.energia).toBe(100);
    expect(iniciarMes(inicio({ saude: 99, energia: 90, melhorias: ANCORAS })).energia).toBe(100);
  });

  it("o colchão dá uma partida a mais quando a saúde não está boa", () => {
    expect(iniciarMes(inicio({ energia: 60, melhorias: ["ancora-cama"] })).energia).toBe(80);
  });

  it("a melhoria comprada no mês só dá vantagem do mês seguinte em diante", () => {
    const mes = ok(comprarMelhoria(iniciarMes(inicio()), { id: "ancora-fogao", forma: "a_vista" }));
    expect(mes.saude).toBe(60);
    const b = fecharMes(mes);
    expect(b.vantagensDaCasa).toEqual({ economiaCentavos: 0, saude: 0, energia: 0 });
    expect(b.saudeFinal).toBe(60);
    expect(iniciarMes(inicioDoProximoMes(b)).saude).toBe(61);
  });

  it("início com melhoria desconhecida ou repetida é recusado", () => {
    expect(() => iniciarMes(inicio({ melhorias: ["ancora-piscina"] }))).toThrow(/ancora-piscina/);
    expect(() => iniciarMes(inicio({ melhorias: ["ancora-mesa", "ancora-mesa"] }))).toThrow(/repetida/);
    expect(() => iniciarMes(inicio({ melhorias: "ancora-mesa" }))).toThrow(RangeError);
  });

  it("sem o campo melhorias, a casa está vazia; a partida começa com a casa vazia", () => {
    expect(iniciarMes(inicio()).melhorias).toEqual([]);
    expect(iniciarPartida({ semente: 1 }).melhorias).toEqual([]);
  });
});

describe("comprar à vista", () => {
  it("o saldo cai pelo preço, com um lançamento, e a melhoria entra na casa", () => {
    const mes = ok(comprarMelhoria(iniciarMes(inicio()), { id: "ancora-mesa", forma: "a_vista" }));
    expect(mes.saldoCentavos).toBe(SOBRA - 65000);
    expect(mes.melhorias).toEqual(["ancora-mesa"]);
    expect(mes.lancamentos.at(-1)).toEqual({ tipo: "melhoria", descricao: "Compra à vista: Mesa com 4 cadeiras", valorCentavos: -65000 });
    expect(mes.melhoriasCompradas).toEqual([{ id: "ancora-mesa", nome: "Mesa com 4 cadeiras", forma: "a_vista", precoCentavos: 65000 }]);
    expect(mes.parceladoCentavos).toBe(0);
  });

  it("dá para comprar com o saldo exato", () => {
    const mes = ok(aplicarResultado(iniciarMes(inicio()), resultado(18000 - SOBRA)));
    expect(ok(comprarMelhoria(mes, { id: "ancora-horta", forma: "a_vista" })).saldoCentavos).toBe(0);
  });

  it.each([
    ["saldo menor que o preço", { id: "ancora-geladeira", forma: "a_vista" }, /saldo/],
    ["id desconhecido", { id: "ancora-piscina", forma: "a_vista" }, /ancora-piscina/],
    ["forma inválida", { id: "ancora-mesa", forma: "fiado" }, /forma/],
    ["campo a mais", { id: "ancora-mesa", forma: "a_vista", desconto: 10 }, /desconhecido/],
    ["pedido que não é objeto", "ancora-mesa", /objeto/],
  ])("recusa %s, sem mudar o mês", (_nome, pedido, padrao) => {
    const mes = iniciarMes(inicio());
    recusado(comprarMelhoria(mes, pedido), padrao);
    expect(ok(guardarNaReserva(mes, 100)).saldoCentavos).toBe(SOBRA - 100); // o mês segue usável
  });

  it("não compra no vermelho nem o que já tem", () => {
    const vermelho = ok(aplicarResultado(iniciarMes(inicio()), resultado(-SOBRA - 1)));
    recusado(comprarMelhoria(vermelho, { id: "ancora-horta", forma: "a_vista" }), /saldo/);
    const comMesa = iniciarMes(inicio({ melhorias: ["ancora-mesa"] }));
    recusado(comprarMelhoria(comMesa, { id: "ancora-mesa", forma: "a_vista" }), /já/);
    recusado(comprarMelhoria(comMesa, { id: "ancora-mesa", forma: "parcelado" }), /já/);
  });
});

describe("comprar parcelado no cartão", () => {
  it("o saldo não muda; o parcelado, a dívida original e a parcela sobem pelas regras da etapa 3", () => {
    const antes = iniciarMes(inicio());
    const mes = ok(comprarMelhoria(antes, { id: "ancora-geladeira", forma: "parcelado" }));
    expect(mes.saldoCentavos).toBe(antes.saldoCentavos);
    expect(mes.parceladoCentavos).toBe(279900);
    expect(mes.dividaOriginalCentavos).toBe(279900);
    expect(mes.parcelaCentavos).toBe(parcelaDoParcelamento(279900));
    expect(mes.melhorias).toEqual(["ancora-geladeira"]);
    expect(mes.melhoriasCompradas.at(-1)).toMatchObject({ forma: "parcelado", precoCentavos: 279900 });
    expect(mes.lancamentos).toEqual(antes.lancamentos); // nada sai do saldo agora
    const b = fecharMes(mes);
    expect(b.patrimonioCentavos).toBe(SOBRA - 279900);
    // Mês seguinte: juros de 9,5% e a parcela, pelo cartão da etapa 3.
    const seguinte = iniciarMes(inicioDoProximoMes(b));
    expect(seguinte.jurosParceladoCentavos).toBe(jurosDoParcelado(279900));
    expect(seguinte.parcelaPagaCentavos).toBe(parcelaDoParcelamento(279900));
    expect(seguinte.parceladoCentavos).toBe(279900 + jurosDoParcelado(279900) - parcelaDoParcelamento(279900));
  });

  it("todo o parcelado é refeito em 12 parcelas quando entra uma melhoria nova", () => {
    const mes = iniciarMes(inicio({ parceladoCentavos: 100000, parcelaCentavos: parcelaDoParcelamento(100000) }));
    const depois = ok(comprarMelhoria(mes, { id: "ancora-cama", forma: "parcelado" }));
    expect(depois.parceladoCentavos).toBe(mes.parceladoCentavos + 85000);
    expect(depois.parcelaCentavos).toBe(parcelaDoParcelamento(mes.parceladoCentavos + 85000));
    expect(depois.dividaOriginalCentavos).toBe(mes.dividaOriginalCentavos + 85000);
  });

  it("parcela até no vermelho (é crédito), mas a dívida paga juros", () => {
    const vermelho = ok(aplicarResultado(iniciarMes(inicio()), resultado(-SOBRA - 5000)));
    const mes = ok(comprarMelhoria(vermelho, { id: "ancora-horta", forma: "parcelado" }));
    expect(mes.saldoCentavos).toBe(-5000);
  });

  it("o custo do parcelamento: parcela, total em 12 parcelas e juros, em centavos inteiros", () => {
    const custo = custoDoParcelamento(279900);
    expect(custo.parcelaCentavos).toBe(parcelaDoParcelamento(279900));
    expect(custo.parcelas).toBe(12);
    expect(custo.totalCentavos).toBe(12 * custo.parcelaCentavos);
    expect(custo.jurosCentavos).toBe(custo.totalCentavos - 279900);
    // Conferência independente pela fórmula da tabela Price (com ponto flutuante, só para o teste).
    const fator = 1.095 ** 12;
    expect(Math.abs(custo.parcelaCentavos - (279900 * 0.095 * fator) / (fator - 1))).toBeLessThan(1);
    expect(custo.jurosCentavos).toBeGreaterThan(190000); // em 12 parcelas, a geladeira custa uns 70% a mais
    expect(Object.values(custo).every(Number.isSafeInteger)).toBe(true);
    expect(() => custoDoParcelamento(10.5)).toThrow(RangeError);
  });
});

describe("retirada voluntária da reserva", () => {
  it("a reserva cai e o saldo sobe no mesmo valor, sem custo, com um lançamento", () => {
    const antes = iniciarMes(inicio({ reservaCentavos: 100000 }));
    const mes = ok(retirarDaReserva(antes, 40000));
    expect(mes.reservaCentavos).toBe(antes.reservaCentavos - 40000);
    expect(mes.saldoCentavos).toBe(antes.saldoCentavos + 40000);
    expect(mes.retiradoDaReservaCentavos).toBe(40000);
    expect(mes.lancamentos.at(-1)).toEqual({ tipo: "reserva", descricao: "Retirado da reserva de emergência", valorCentavos: 40000 });
    const semRetirar = iniciarMes(inicio({ reservaCentavos: 100000 }));
    expect(fecharMes(mes).patrimonioCentavos).toBe(fecharMes(semRetirar).patrimonioCentavos);
  });

  it("dá para retirar a reserva inteira e pagar à vista com ela", () => {
    const antes = iniciarMes(inicio({ reservaCentavos: 300000 }));
    let mes = ok(retirarDaReserva(antes, antes.reservaCentavos));
    expect(mes.reservaCentavos).toBe(0);
    mes = ok(comprarMelhoria(mes, { id: "ancora-geladeira", forma: "a_vista" }));
    expect(mes.saldoCentavos).toBe(antes.saldoCentavos + antes.reservaCentavos - 279900);
  });

  it.each([
    ["fração de centavo", 100.5, /inteiro de centavos/],
    ["zero", 0, /no mínimo 1/],
    ["negativo", -500, /no mínimo 1/],
    ["maior que a reserva", 100701, /reserva/],
  ])("recusa %s, sem mudar o mês", (_nome, valor, padrao) => {
    const mes = iniciarMes(inicio({ reservaCentavos: 100000 })); // rende 700: reserva de 100.700
    recusado(retirarDaReserva(mes, valor), padrao);
    expect(ok(retirarDaReserva(mes, 100700)).reservaCentavos).toBe(0);
  });
});

describe("guardar com parcelas pendentes e no vermelho", () => {
  it("com parcelado no cartão, guardar na reserva é aceito", () => {
    const mes = iniciarMes(inicio({ parceladoCentavos: 100000, parcelaCentavos: parcelaDoParcelamento(100000) }));
    expect(mes.parceladoCentavos).toBeGreaterThan(0);
    expect(ok(guardarNaReserva(mes, 30000)).reservaCentavos).toBe(30000);
  });

  it("guardar tudo e gastar no vermelho dá o mesmo patrimônio de não guardar, e a reserva cobre antes do cartão", () => {
    const gasto = resultado(-50000);
    const semGuardar = fecharMes(ok(aplicarResultado(iniciarMes(inicio()), { ...gasto })));
    const guardouTudo = ok(guardarNaReserva(iniciarMes(inicio()), SOBRA));
    const b = fecharMes(ok(aplicarResultado(guardouTudo, { ...gasto })));
    expect(b.situacao).toBe("coberto_pela_reserva");
    expect(b.foiParaOCartaoCentavos).toBe(0);
    expect(b.reservaCobriuCentavos).toBe(50000);
    expect(semGuardar.situacao).toBe("positivo");
    expect(b.patrimonioCentavos).toBe(semGuardar.patrimonioCentavos);
  });
});

describe("balanço e mês seguinte", () => {
  function mesCheio() {
    let mes = iniciarMes(inicio({ reservaCentavos: 100000, melhorias: ["ancora-horta", "ancora-fogao"] }));
    mes = ok(retirarDaReserva(mes, 65000));
    mes = ok(comprarMelhoria(mes, { id: "ancora-mesa", forma: "a_vista" }));
    mes = ok(comprarMelhoria(mes, { id: "ancora-cama", forma: "parcelado" }));
    return ok(aplicarResultado(mes, resultado(-120000, 3)));
  }

  it("traz as melhorias, as compras, as vantagens, o retirado e o valor da casa, e a conta fecha", () => {
    const b = fecharMes(mesCheio());
    expect(b.melhorias).toEqual(["ancora-horta", "ancora-fogao", "ancora-mesa", "ancora-cama"]);
    expect(b.melhoriasCompradas.map((c) => [c.id, c.forma])).toEqual([
      ["ancora-mesa", "a_vista"],
      ["ancora-cama", "parcelado"],
    ]);
    expect(b.vantagensDaCasa).toEqual({ economiaCentavos: 2000, saude: 1, energia: 0 });
    expect(b.retiradoDaReservaCentavos).toBe(65000);
    expect(b.valorDasMelhoriasCentavos).toBe(18000 + 89900 + 65000 + 85000);
    expect(b.valorDasMelhoriasCentavos).toBe(valorDasMelhorias(b.melhorias));
    expect(somaDosLancamentos(b)).toBe(b.saldoFinalCentavos);
    expect(b.variacaoSaudeDoMes).toBe(4);
    expect(b.saudeCortadaPeloTeto).toBe(0);
    expect(b.patrimonioCentavos).toBe(b.saldoSeguinteCentavos + b.reservaFinalCentavos - b.foiParaOCartaoCentavos - b.parceladoCentavos);
  });

  it("o mês seguinte herda as melhorias e já recebe as vantagens delas", () => {
    const b = fecharMes(mesCheio());
    const proximo = inicioDoProximoMes(b);
    expect(proximo.melhorias).toEqual(b.melhorias);
    const mes = iniciarMes(proximo);
    expect(mes.vantagensDaCasa).toEqual({ economiaCentavos: 2000, saude: 2, energia: 20 });
  });
});

describe("o que as etapas 2 e 3 garantiram continua", () => {
  it("mês fechado recusa compra e retirada", () => {
    const mes = iniciarMes(inicio({ reservaCentavos: 100000 }));
    fecharMes(mes);
    recusado(comprarMelhoria(mes, { id: "ancora-horta", forma: "a_vista" }), /já foi fechado/);
    recusado(retirarDaReserva(mes, 100), /já foi fechado/);
  });

  it("uma versão antiga do mês recusa compra e retirada", () => {
    const mes = iniciarMes(inicio({ reservaCentavos: 100000 }));
    ok(comprarMelhoria(mes, { id: "ancora-horta", forma: "a_vista" }));
    recusado(comprarMelhoria(mes, { id: "ancora-mesa", forma: "a_vista" }), /mais recente/);
    recusado(retirarDaReserva(mes, 100), /mais recente/);
  });

  it("mês desconhecido é recusado", () => {
    recusado(comprarMelhoria({ ...iniciarMes(inicio()) }, { id: "ancora-horta", forma: "a_vista" }), /desconhecido/);
    recusado(retirarDaReserva({ ...iniciarMes(inicio()) }, 1), /desconhecido/);
  });

  it("o mesmo início e as mesmas ações dão o mesmo balanço, congelado", () => {
    const jogar = () => {
      let mes = iniciarMes(inicio({ reservaCentavos: 90000, melhorias: ["ancora-geladeira"] }));
      mes = ok(retirarDaReserva(mes, 18000));
      mes = ok(comprarMelhoria(mes, { id: "ancora-horta", forma: "a_vista" }));
      mes = ok(comprarMelhoria(mes, { id: "ancora-fogao", forma: "parcelado" }));
      mes = ok(aplicarImprevisto(mes, { descricao: "O botijão acabou antes.", valorCentavos: 11500 }));
      return fecharMes(mes);
    };
    const a = jogar();
    expect(jogar()).toEqual(a);
    for (const parte of [a, a.melhorias, a.melhoriasCompradas, a.melhoriasCompradas[0], a.vantagensDaCasa]) {
      expect(Object.isFrozen(parte)).toBe(true);
    }
  });

  it("o que entra nas regras não é alterado", () => {
    const melhorias = ["ancora-horta"];
    const pedido = { id: "ancora-mesa", forma: "a_vista" };
    const mes = iniciarMes(inicio({ melhorias }));
    ok(comprarMelhoria(mes, pedido));
    expect(melhorias).toEqual(["ancora-horta"]);
    expect(pedido).toEqual({ id: "ancora-mesa", forma: "a_vista" });
    expect(preco("ancora-mesa")).toBe(65000);
  });
});
