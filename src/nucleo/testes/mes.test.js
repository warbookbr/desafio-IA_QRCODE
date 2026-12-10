// Núcleo 2, critérios 2 (Início do mês), 3 (Estado para o minijogo),
// 4 (Resultado aplicado), 8 (Mês seguinte) e 9 (Regras puras e reproduzíveis);
// núcleo 3, critérios 8 (Energia pela saúde) e 9 (o que a etapa 2 garantiu continua).
import { describe, expect, it } from "vitest";
import { LIMITE_VARIACAO_SAUDE_MES, VERSAO_CONTRATO, validarEstadoDoMes } from "../contrato/index.js";
import { CESTA_DE_REFERENCIA_CENTAVOS } from "../regras/equilibrio_da_saude.js";
import { aplicarResultado, estadoParaMinijogo, fecharMes, iniciarMes, iniciarPartida, inicioDoProximoMes } from "../regras/mes.js";
import { VALORES_DO_MES, totalContasCentavos } from "../regras/valores_do_mes.js";

const RENDA = VALORES_DO_MES.renda.valorCentavos;
const CONTAS = totalContasCentavos(VALORES_DO_MES);

/** Início do mês; sem dizer o contrário, a dívida original é a dívida que está no cartão. */
function inicio(mudanca = {}) {
  const base = {
    mes: 1,
    semente: 2026,
    saldoCentavos: 5000,
    saude: 60,
    energia: 100,
    reservaCentavos: 0,
    dividaCartaoCentavos: 0,
    parceladoCentavos: 0,
    parcelaCentavos: 0,
    encargosCartaoCentavos: 0,
    ...mudanca,
  };
  return { dividaOriginalCentavos: base.dividaCartaoCentavos + base.parceladoCentavos, ...base };
}

const resultado = (mudanca = {}) => ({
  minijogo: "compras-em-cartoes",
  variacaoDinheiroCentavos: -45000,
  variacaoSaude: 4,
  itens: [{ produto: "Arroz (5 kg)", quantidade: 1, precoUnitarioCentavos: 2500 }],
  resumo: "Compras da semana com lista.",
  ...mudanca,
});

/** A cesta de referência inteira: com ela, o fechamento não tira saúde pela cesta (núcleo 5). */
const cesta = () =>
  resultado({
    variacaoDinheiroCentavos: -CESTA_DE_REFERENCIA_CENTAVOS,
    variacaoSaude: 0,
    itens: [{ produto: "Cesta do mês", quantidade: 1, precoUnitarioCentavos: CESTA_DE_REFERENCIA_CENTAVOS }],
  });

function aplicar(mes, ...resultados) {
  for (const r of resultados) {
    const aplicado = aplicarResultado(mes, r);
    expect(aplicado.ok).toBe(true);
    mes = aplicado.mes;
  }
  return mes;
}

describe("início do mês", () => {
  it("o saldo é o anterior mais a renda menos as contas fixas", () => {
    const mes = iniciarMes(inicio());
    expect(mes.saldoInicialCentavos).toBe(5000);
    expect(mes.saldoCentavos).toBe(5000 + RENDA - CONTAS);
    expect([mes.mes, mes.saude, mes.energiaDoMes]).toEqual([1, 60, 100]);
    expect([mes.semana, mes.energia]).toEqual([1, 25]); // a energia chega por semana (núcleo 5)
  });

  it("cada movimento é um lançamento em centavos: renda positiva, contas negativas", () => {
    const { lancamentos } = iniciarMes(inicio());
    expect(lancamentos[0]).toEqual({ tipo: "renda", descricao: "Renda da família", valorCentavos: RENDA });
    expect(lancamentos.slice(1)).toEqual(VALORES_DO_MES.contas.map((c) => ({ tipo: "conta", descricao: c.nome, valorCentavos: -c.valorCentavos })));
    expect(lancamentos.every((l) => Number.isSafeInteger(l.valorCentavos))).toBe(true);
  });

  it("saldo anterior negativo é recusado: dívida entra como dívida do cartão, que paga juros", () => {
    expect(() => iniciarMes(inicio({ saldoCentavos: -80000 }))).toThrow("inicioDoMes.saldoCentavos");
    expect(iniciarMes(inicio({ saldoCentavos: 0, dividaCartaoCentavos: 80000 })).jurosCartaoCentavos).toBe(12000);
  });

  it("recusa um início em que a renda levaria o saldo a um número inexato", () => {
    expect(() => iniciarMes(inicio({ saldoCentavos: Number.MAX_SAFE_INTEGER }))).toThrow(/grande demais/);
  });

  it.each([
    ["renda com fração de centavo", { renda: { ...VALORES_DO_MES.renda, valorCentavos: 1000.5 } }, "valoresDoMes.renda.valorCentavos"],
    [
      "conta com fração de centavo",
      { contas: [{ ...VALORES_DO_MES.contas[0], valorCentavos: 0.5 }] },
      "valoresDoMes.contas[0].valorCentavos",
    ],
    ["conta negativa", { contas: [{ ...VALORES_DO_MES.contas[0], valorCentavos: -1 }] }, "valoresDoMes.contas[0].valorCentavos"],
    ["conta sem nome", { contas: [{ ...VALORES_DO_MES.contas[0], nome: "" }] }, "valoresDoMes.contas[0].nome"],
  ])("recusa valores do mês inválidos (%s)", (_nome, mudanca, campo) => {
    expect(() => iniciarMes(inicio(), { ...VALORES_DO_MES, ...mudanca })).toThrow(campo);
  });

  it("a partida começa no mês 1, sem saldo, reserva nem dívida, com saúde 60 e energia 100", () => {
    expect(iniciarPartida({ semente: 7 })).toEqual({
      mes: 1,
      semente: 7,
      dificuldade: "normal",
      saldoCentavos: 0,
      saude: 60,
      energia: 100,
      bemEstar: 60,
      quebradosSemConserto: 0,
      reservaCentavos: 0,
      dividaCartaoCentavos: 0,
      parceladoCentavos: 0,
      parcelaCentavos: 0,
      dividaOriginalCentavos: 0,
      encargosCartaoCentavos: 0,
      melhorias: [],
      parcelamentosDaCasa: [],
    });
  });

  it.each([
    ["fração de centavo", { saldoCentavos: 10.5 }, "inicioDoMes.saldoCentavos"],
    ["saúde acima de 100", { saude: 101 }, "inicioDoMes.saude"],
    ["saúde negativa", { saude: -1 }, "inicioDoMes.saude"],
    ["energia fora da escala", { energia: 150 }, "inicioDoMes.energia"],
    ["mês zero", { mes: 0 }, "inicioDoMes.mes"],
    ["semente fracionada", { semente: 1.5 }, "inicioDoMes.semente"],
    ["campo desconhecido", { dinheiro: 10 }, "inicioDoMes.dinheiro"],
  ])("recusa início inválido (%s) com mensagem em português", (_nome, mudanca, campo) => {
    expect(() => iniciarMes(inicio(mudanca))).toThrow(campo);
    expect(() => iniciarMes(inicio(mudanca))).toThrow(/precisa|desconhecido/);
  });
});

describe("estado para o minijogo", () => {
  it("passa pela validação do contrato", () => {
    const estado = estadoParaMinijogo(iniciarMes(inicio()));
    expect(validarEstadoDoMes(estado).ok).toBe(true);
    expect(estado).toMatchObject({ versaoContrato: VERSAO_CONTRATO, mes: 1, saldoCentavos: 5000 + RENDA - CONTAS, saude: 60, energia: 25 });
    expect(Object.isFrozen(estado)).toBe(true);
  });

  it("a semente do mês é a mesma para a mesma partida e o mesmo mês", () => {
    const a = estadoParaMinijogo(iniciarMes(inicio({ mes: 3 })));
    const b = estadoParaMinijogo(iniciarMes(inicio({ mes: 3, saldoCentavos: 0 })));
    expect(a.semente).toBe(b.semente);
  });

  it("a semente muda de um mês para o outro e de uma partida para a outra", () => {
    const sementes = new Set();
    for (let mes = 1; mes <= 24; mes += 1) sementes.add(estadoParaMinijogo(iniciarMes(inicio({ mes }))).semente);
    expect(sementes.size).toBe(24);
    const outraPartida = estadoParaMinijogo(iniciarMes(inicio({ semente: 2027 }))).semente;
    expect(outraPartida).not.toBe(estadoParaMinijogo(iniciarMes(inicio())).semente);
  });

  it("traz o bem-estar e a semana do mês (núcleo 5, campos opcionais do contrato)", () => {
    const mes = iniciarMes(inicio({ bemEstar: 45 }));
    expect(estadoParaMinijogo(mes)).toMatchObject({ bemEstar: mes.bemEstar, semana: 1 });
    expect(estadoParaMinijogo(aplicar(mes, resultado({ variacaoBemEstar: 5 })))).toMatchObject({ bemEstar: mes.bemEstar + 5 });
  });
});

describe("resultado aplicado", () => {
  it("o estado entregue ao minijogo seguinte já traz o saldo e a saúde depois do resultado", () => {
    const mes = aplicar(iniciarMes(inicio({ saude: 50, energia: 42 })), resultado({ variacaoDinheiroCentavos: -12345, variacaoSaude: -7 }));
    // A energia do mês, 42, chega por semana: 10 na primeira (núcleo 5).
    expect(estadoParaMinijogo(mes)).toMatchObject({ saldoCentavos: 5000 + RENDA - CONTAS - 12345, saude: 43, energia: 10 });
  });

  it("muda o saldo pela variação de dinheiro e a saúde pela variação de saúde", () => {
    const mes = aplicar(iniciarMes(inicio()), resultado(), resultado({ variacaoDinheiroCentavos: 3000, variacaoSaude: -2 }));
    expect(mes.saldoCentavos).toBe(5000 + RENDA - CONTAS - 45000 + 3000);
    expect(mes.saude).toBe(62);
    expect(mes.lancamentos.at(-1)).toEqual({ tipo: "minijogo", descricao: "Compras da semana com lista.", valorCentavos: 3000 });
    expect(mes.resultados).toHaveLength(2);
  });

  it("a saúde não passa de 100 nem de 0", () => {
    expect(aplicar(iniciarMes(inicio({ saude: 95 })), resultado({ variacaoSaude: 10 })).saude).toBe(100);
    expect(aplicar(iniciarMes(inicio({ saude: 3 })), resultado({ variacaoSaude: -10 })).saude).toBe(0);
  });

  it("o saldo pode ficar negativo", () => {
    expect(aplicar(iniciarMes(inicio()), resultado({ variacaoDinheiroCentavos: -500000 })).saldoCentavos).toBeLessThan(0);
  });

  it.each([
    ["dinheiro fracionado", { variacaoDinheiroCentavos: -10.5 }, "resultado.variacaoDinheiroCentavos"],
    ["saúde acima do limite", { variacaoSaude: 11 }, "resultado.variacaoSaude"],
    ["sem resumo", { resumo: undefined }, "resultado.resumo"],
  ])("recusa resultado inválido (%s) com os erros do contrato e não muda o mês", (_nome, mudanca, campo) => {
    const mes = iniciarMes(inicio());
    const copia = structuredClone(mes);
    const aplicado = aplicarResultado(mes, resultado(mudanca));
    expect(aplicado.ok).toBe(false);
    expect(aplicado.erros.join("\n")).toContain(campo);
    expect(mes).toEqual(copia);
  });

  it("recusa um resultado que levaria o saldo a um número inexato", () => {
    const mes = iniciarMes(inicio({ saldoCentavos: Number.MAX_SAFE_INTEGER - RENDA }));
    const aplicado = aplicarResultado(mes, resultado({ variacaoDinheiroCentavos: Number.MAX_SAFE_INTEGER }));
    expect(aplicado.ok).toBe(false);
    expect(aplicado.erros[0]).toMatch(/saldo/);
  });
});

describe("teto de saúde por mês", () => {
  const mais10 = () => resultado({ variacaoDinheiroCentavos: 0, variacaoSaude: 10 });
  const menos10 = () => resultado({ variacaoDinheiroCentavos: 0, variacaoSaude: -10 });

  it("a soma das variações de saúde de um mês fica entre -20 e +20", () => {
    expect(LIMITE_VARIACAO_SAUDE_MES).toBe(20);
    expect(aplicar(iniciarMes(inicio({ saude: 0 })), ...Array.from({ length: 10 }, mais10)).saude).toBe(20);
    expect(aplicar(iniciarMes(inicio({ saude: 80 })), ...Array.from({ length: 5 }, menos10)).saude).toBe(60);
  });

  it("o que passa do teto é cortado na ordem em que os resultados chegam", () => {
    const mes = aplicar(iniciarMes(inicio({ saude: 50 })), mais10(), mais10(), mais10(), menos10());
    expect(mes.saude).toBe(60);
    expect(mes.resultados.map((r) => [r.variacaoSaude, r.variacaoSaudeAplicada])).toEqual([
      [10, 10],
      [10, 10],
      [10, 0],
      [-10, -10],
    ]);
  });

  it("o teto vale por mês: o mês seguinte começa de novo", () => {
    let mes = aplicar(iniciarMes(inicio({ saude: 0 })), cesta(), mais10(), mais10(), mais10());
    mes = aplicar(iniciarMes(inicioDoProximoMes(fecharMes(mes))), mais10(), mais10(), mais10());
    expect(mes.saude).toBe(40);
  });
});

describe("mês fechado e resultado repetido", () => {
  it("depois de fechado, o mês recusa resultados com mensagem clara", () => {
    const mes = aplicar(iniciarMes(inicio({ mes: 3 })), resultado());
    const balanco = fecharMes(mes);
    const aplicado = aplicarResultado(mes, resultado());
    expect(aplicado.ok).toBe(false);
    expect(aplicado.erros[0]).toMatch(/mês 3 já foi fechado/);
    expect(fecharMes(mes)).toEqual(balanco);
  });

  it("fechar vale para o mês inteiro: uma versão anterior do mesmo mês também recusa", () => {
    const comeco = iniciarMes(inicio());
    fecharMes(aplicar(comeco, resultado()));
    expect(aplicarResultado(comeco, resultado()).erros[0]).toMatch(/já foi fechado/);
  });

  it("o mesmo resultado não é aplicado duas vezes no mesmo mês", () => {
    const r = resultado();
    const mes = aplicar(iniciarMes(inicio()), r);
    const repetido = aplicarResultado(mes, r);
    expect(repetido.ok).toBe(false);
    expect(repetido.erros[0]).toMatch(/já foi aplicado/);
    expect(aplicarResultado(mes, resultado()).ok).toBe(true);
  });

  it("um mês que já recebeu resultado não recebe outro: só o mais recente segue", () => {
    const comeco = iniciarMes(inicio());
    aplicar(comeco, resultado());
    const outro = aplicarResultado(comeco, resultado({ variacaoDinheiroCentavos: -100000 }));
    expect(outro.ok).toBe(false);
    expect(outro.erros[0]).toMatch(/mais recente/);
    expect(() => fecharMes(comeco)).toThrow(/mais recente/);
  });

  it("recusa um mês que não veio de iniciarMes nem de aplicarResultado", () => {
    const copia = structuredClone(iniciarMes(inicio()));
    expect(aplicarResultado(copia, resultado()).erros[0]).toMatch(/desconhecido/);
    expect(() => fecharMes(copia)).toThrow(/desconhecido/);
  });
});

describe("mês seguinte", () => {
  it("herda o saldo final, a saúde final, a reserva e a dívida, com o mês mais um; a energia vem da saúde", () => {
    const mes = aplicar(iniciarMes(inicio({ mes: 4, energia: 37, saldoCentavos: 100000 })), resultado(), cesta());
    const proximo = inicioDoProximoMes(fecharMes(mes));
    expect(proximo).toEqual({
      mes: 5,
      semente: 2026,
      dificuldade: "normal",
      saldoCentavos: mes.saldoCentavos,
      saude: 64,
      energia: 80,
      bemEstar: 60,
      quebradosSemConserto: 0,
      reservaCentavos: 0,
      dividaCartaoCentavos: 0,
      parceladoCentavos: 0,
      parcelaCentavos: 0,
      dividaOriginalCentavos: 0,
      encargosCartaoCentavos: 0,
      melhorias: [],
      parcelamentosDaCasa: [],
    });
  });

  it("fechar negativo todo mês (dívida no cartão) e saúde 0 não encerram o jogo", () => {
    let mes = iniciarMes(inicio({ saude: 5 }));
    for (let i = 0; i < 12; i += 1) {
      mes = aplicar(mes, resultado({ variacaoDinheiroCentavos: -300000, variacaoSaude: -10 }));
      mes = iniciarMes(inicioDoProximoMes(fecharMes(mes)));
    }
    expect(mes.mes).toBe(13);
    expect(mes.saude).toBe(0);
    expect(mes.saldoCentavos).toBe(0);
    expect(mes.parceladoCentavos).toBeGreaterThan(0);
    expect(mes.energiaDoMes).toBe(60);
    expect(validarEstadoDoMes(estadoParaMinijogo(mes)).ok).toBe(true);
  });
});

describe("regras puras e reproduzíveis", () => {
  const jogar = () => fecharMes(aplicar(iniciarMes(inicio()), resultado(), resultado({ variacaoDinheiroCentavos: 1200 })));

  it("o mesmo início e os mesmos resultados geram o mesmo balanço", () => {
    expect(jogar()).toEqual(jogar());
  });

  it("devolve objetos congelados e não muda o que recebeu", () => {
    const entrada = inicio();
    const mes = iniciarMes(entrada);
    expect(entrada).toEqual(inicio());
    expect(Object.isFrozen(mes)).toBe(true);
    expect(Object.isFrozen(mes.lancamentos)).toBe(true);
    expect(Object.isFrozen(mes.lancamentos[0])).toBe(true);
    const r = resultado();
    const depois = aplicarResultado(mes, r).mes;
    expect(r).toEqual(resultado());
    expect(mes.resultados).toHaveLength(0);
    expect(Object.isFrozen(depois.resultados[0])).toBe(true);
    const balanco = fecharMes(depois);
    for (const parte of [balanco, balanco.lancamentos, balanco.lancamentos[0], balanco.contas, balanco.contas[0], balanco.oQuePesou]) {
      expect(Object.isFrozen(parte)).toBe(true);
    }
    for (const parte of [balanco.oQuePesou.dinheiro, balanco.oQuePesou.dinheiro[0], balanco.oQuePesou.saude, balanco.resumos]) {
      expect(Object.isFrozen(parte)).toBe(true);
    }
    expect(Object.isFrozen(iniciarPartida({ semente: 3 }))).toBe(true);
    expect(Object.isFrozen(inicioDoProximoMes(balanco))).toBe(true);
  });
});
