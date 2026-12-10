// Núcleo 5, critérios 7 (A recuperação só devolve o que o mês tirou) e 8 (A
// cesta abaixo de 70% tira saúde): a decisão do orquestrador sobre o equilíbrio
// da saúde, pendente da etapa 4 (plano da etapa 5). Código e testes vêm do
// PR #17, fechado sem merge, adaptados às semanas.
import { describe, expect, it } from "vitest";
import { LIMITE_VARIACAO_SAUDE_MES } from "../contrato/index.js";
import {
  CESTA_DE_REFERENCIA_CENTAVOS,
  CESTA_INTEIRA_PONTOS_BASE,
  cestaMinimaCentavos,
  coberturaEmPontosBase,
  ganhoDaRecuperacao,
  parteDaCestaPeloDinheiro, saudePelaCesta, saudePelaCobertura, valorDosItens,
} from "../regras/equilibrio_da_saude.js";
import { aplicarResultado, avancarSemana, fecharMes, iniciarMes, inicioDoProximoMes } from "../regras/mes.js";
import { VALORES_DAS_CONSEQUENCIAS } from "../regras/valores_das_consequencias.js";
import { VALORES_DO_EQUILIBRIO } from "../regras/valores_do_equilibrio.js";
import { COMPRAS_PLANEJADAS_CENTAVOS } from "../regras/valores_do_mes.js";

const CUSTO = VALORES_DAS_CONSEQUENCIAS.custoEnergiaPartida.valor;
const MINIMA = cestaMinimaCentavos();

function inicio(mudanca = {}) {
  return {
    mes: 3,
    semente: 7,
    saldoCentavos: 0,
    saude: 50,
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

/** Compras que gastam `centavos` e levam um item desse valor. */
const compras = (centavos, variacaoSaude = 0) => ({
  minijogo: "compras-em-cartoes",
  variacaoDinheiroCentavos: -centavos,
  variacaoSaude,
  itens: centavos > 0 ? [{ produto: "Cesta do mês", quantidade: 1, precoUnitarioCentavos: centavos }] : [],
  resumo: "Compras do mês.",
});
const partida = (variacaoSaude) => ({ minijogo: "corredor-da-feira", variacaoDinheiroCentavos: 0, variacaoSaude, itens: [], resumo: "Correu pela feira." });

function ok(aplicado) {
  expect(aplicado.erros).toBeUndefined();
  return aplicado.mes;
}
/** Uma partida de recuperação; sem energia na semana, avança a semana antes (a energia chega por semana). */
function recuperar(mes, variacao) {
  while (mes.energia < CUSTO) mes = ok(avancarSemana(mes));
  return ok(aplicarResultado(mes, partida(variacao), { custoEnergia: CUSTO, tipo: "recuperacao" }));
}
const cheia = (mes) => ok(aplicarResultado(mes, compras(CESTA_DE_REFERENCIA_CENTAVOS)));

describe("valores do equilíbrio", () => {
  it("a cesta de referência é a das compras planejadas e a mínima é 70% dela, com origem", () => {
    expect(CESTA_DE_REFERENCIA_CENTAVOS).toBe(COMPRAS_PLANEJADAS_CENTAVOS);
    expect(MINIMA).toBe(89250);
    expect(VALORES_DO_EQUILIBRIO.cestaMinima.pontosBase).toBe(7000);
    expect(VALORES_DO_EQUILIBRIO.saudeSemCesta.valor).toBe(10);
    for (const chave of ["cestaMinima", "saudeSemCesta"]) expect(VALORES_DO_EQUILIBRIO[chave].origem.length).toBeGreaterThan(40);
    // Fora de valores_das_consequencias.js: lá, cada taxa em pontos-base tem um assunto educativo no conteúdo.
    expect(Object.keys(VALORES_DAS_CONSEQUENCIAS)).not.toContain("cestaMinima");
  });

  it("o valor dos itens soma quantidade vezes preço; item de graça não conta", () => {
    expect(valorDosItens([])).toBe(0);
    expect(
      valorDosItens([
        { produto: "a", quantidade: 3, precoUnitarioCentavos: 899 },
        { produto: "b", quantidade: 2, precoUnitarioCentavos: 0 },
      ]),
    ).toBe(2697);
  });
});

describe("recuperação só devolve o que o mês tirou (critério 7)", () => {
  it("o ganho não passa da saúde do começo do mês: perdas passam inteiras", () => {
    expect(ganhoDaRecuperacao(50, 50, 5)).toBe(0);
    expect(ganhoDaRecuperacao(44, 50, 5)).toBe(5);
    expect(ganhoDaRecuperacao(47, 50, 5)).toBe(3);
    expect(ganhoDaRecuperacao(50, 50, -4)).toBe(-4);
    expect(ganhoDaRecuperacao(55, 50, 2)).toBe(0); // as compras já subiram a saúde: a recuperação não soma
  });

  it("num mês sem perdas, a partida de recuperação não dá saúde e o corte aparece no mês", () => {
    let mes = cheia(iniciarMes(inicio()));
    mes = recuperar(mes, 5);
    expect(mes.saude).toBe(50);
    expect(mes.saudeCortadaPelaRecuperacao).toBe(5);
    expect(mes.variacaoSaudeDoMes).toBe(0);
    expect(mes.resultados.at(-1)).toMatchObject({ recuperacao: true, variacaoSaude: 5, variacaoSaudeAplicada: 0 });
    const b = fecharMes(mes);
    expect(b).toMatchObject({ saudeFinal: 50, saudeCortadaPelaRecuperacao: 5, saudeCortadaPeloTeto: 0, saudeMaximaDaRecuperacao: 50 });
  });

  it("devolve o que as compras tiraram, até a saúde do começo do mês", () => {
    let mes = ok(aplicarResultado(iniciarMes(inicio()), compras(CESTA_DE_REFERENCIA_CENTAVOS, -8)));
    expect(mes.saude).toBe(42);
    mes = recuperar(mes, 5);
    expect(mes.saude).toBe(47);
    mes = recuperar(mes, 5);
    expect(mes.saude).toBe(50);
    expect(mes.saudeCortadaPelaRecuperacao).toBe(2);
    mes = recuperar(mes, -3);
    expect(mes.saude).toBe(47); // perder numa partida de recuperação continua possível
    expect(fecharMes(mes).saudeFinal).toBe(47);
  });

  it("o teto da recuperação inclui o bônus de saúde da casa aplicado no começo do mês", () => {
    const comCasa = iniciarMes(inicio({ melhorias: ["ancora-fogao", "ancora-mesa"] }));
    expect([comCasa.saude, comCasa.saudeMaximaDaRecuperacao]).toEqual([52, 52]);
    let mes = ok(aplicarResultado(comCasa, compras(CESTA_DE_REFERENCIA_CENTAVOS, -6)));
    mes = recuperar(recuperar(mes, 4), 4);
    expect(mes.saude).toBe(52);
    const cheio = iniciarMes(inicio({ saude: 99, melhorias: ["ancora-fogao", "ancora-mesa"] }));
    expect(cheio.saudeMaximaDaRecuperacao).toBe(100);
  });

  it("as compras (sem custo de energia) continuam subindo a saúde, só com o teto de ±20", () => {
    let mes = ok(aplicarResultado(iniciarMes(inicio()), compras(CESTA_DE_REFERENCIA_CENTAVOS, 10)));
    mes = ok(aplicarResultado(mes, compras(1000, 10)));
    mes = ok(aplicarResultado(mes, compras(1000, 10)));
    expect(mes.saude).toBe(50 + LIMITE_VARIACAO_SAUDE_MES);
    expect(mes.resultados.every((r) => r.recuperacao === false)).toBe(true);
    expect(fecharMes(mes).saudeCortadaPeloTeto).toBe(10);
  });

  it("no mês seguinte, o teto da recuperação é a saúde do começo dele", () => {
    const b = fecharMes(ok(aplicarResultado(iniciarMes(inicio()), compras(CESTA_DE_REFERENCIA_CENTAVOS, 6))));
    const seguinte = iniciarMes(inicioDoProximoMes(b));
    expect(seguinte.saudeMaximaDaRecuperacao).toBe(56);
  });
});

describe("cesta abaixo de 70% tira saúde (critério 8)", () => {
  it.each([
    [CESTA_DE_REFERENCIA_CENTAVOS, 0],
    [MINIMA, 0],
    [MINIMA - 1, -1],
    [Math.round(MINIMA / 2), -5],
    [1, -10],
    [0, -10],
  ])("comida de %i centavos: saúde %i", (comprada, saude) => {
    expect(saudePelaCesta(comprada)).toBe(saude);
  });

  it("no fechamento, a comida abaixo da mínima tira saúde e o balanço mostra a cesta", () => {
    const mes = ok(aplicarResultado(iniciarMes(inicio()), compras(Math.round(MINIMA / 2))));
    const b = fecharMes(mes);
    expect(b.saudeFinal).toBe(45);
    expect(b.variacaoSaudeDoMes).toBe(-5);
    expect(b.cestaDoMes).toEqual({
      medida: "dinheiro",
      compradaCentavos: Math.round(MINIMA / 2),
      referenciaCentavos: CESTA_DE_REFERENCIA_CENTAVOS,
      minimaCentavos: MINIMA,
      coberturaPontosBase: null,
      partePontosBase: Math.floor((10000 * Math.round(MINIMA / 2)) / CESTA_DE_REFERENCIA_CENTAVOS),
      saudePedida: -5,
      saude: -5,
    });
  });

  it("soma os itens de todos os resultados do mês", () => {
    let mes = ok(aplicarResultado(iniciarMes(inicio()), compras(MINIMA - 10000)));
    mes = ok(aplicarResultado(mes, compras(10000)));
    expect(fecharMes(mes).cestaDoMes).toMatchObject({ compradaCentavos: MINIMA, saude: 0 });
  });

  it("entra no teto de ±20 do mês: depois de -20, a cesta não tira mais nada, e o corte aparece", () => {
    let mes = iniciarMes(inicio());
    mes = ok(aplicarResultado(mes, compras(0, -10)));
    mes = ok(aplicarResultado(mes, compras(0, -10)));
    const b = fecharMes(mes);
    expect(b.saudeFinal).toBe(30);
    expect(b.cestaDoMes).toMatchObject({ saudePedida: -10, saude: 0 });
    expect(b.saudeCortadaPeloTeto).toBe(-10);
  });

  it("a recuperação no mesmo mês não devolve o que a cesta tira, que vem no fechamento", () => {
    let mes = iniciarMes(inicio());
    for (let i = 0; i < 5; i += 1) mes = recuperar(mes, 1);
    const b = fecharMes(mes);
    expect(b.saudeFinal).toBe(40);
    expect(b.saudeCortadaPelaRecuperacao).toBe(5);
  });

  it("a saúde não sai da escala: com saúde 3 e nada comprado, termina em 0", () => {
    expect(fecharMes(iniciarMes(inicio({ saude: 3 }))).saudeFinal).toBe(0);
  });
});

describe("o teto do mês conta só a saúde que entrou de fato (revisão do PR #20, achado 4)", () => {
  it("com saúde 100, dois +10 não gastam o teto e o mês não cai mais de 20", () => {
    let mes = cheia(iniciarMes(inicio({ saude: 100 })));
    for (const v of [10, 10, -10, -10, -10, -10]) mes = ok(aplicarResultado(mes, compras(100, v)));
    expect(mes.resultados.map((r) => r.variacaoSaudeAplicada)).toEqual([0, 0, 0, -10, -10, 0, 0]);
    const b = fecharMes(mes);
    expect(b).toMatchObject({ saudeFinal: 80, variacaoSaudeDoMes: -20 });
  });

  it("com saúde 0, dois -10 não gastam o teto e o mês não sobe mais de 20", () => {
    let mes = cheia(iniciarMes(inicio({ saude: 0 })));
    for (const v of [-10, -10, 10, 10, 10, 10]) mes = ok(aplicarResultado(mes, compras(100, v)));
    const b = fecharMes(mes);
    expect(b).toMatchObject({ saudeFinal: 20, variacaoSaudeDoMes: 20 });
  });

  it("com saúde 95, o +10 aplica 5 e o resto aparece como cortado", () => {
    const mes = ok(aplicarResultado(cheia(iniciarMes(inicio({ saude: 95 }))), compras(100, 10)));
    expect(mes.resultados.at(-1).variacaoSaudeAplicada).toBe(5);
    expect(mes.variacaoSaudeDoMes).toBe(5);
    expect(fecharMes(mes)).toMatchObject({ saudeFinal: 100, saudeCortadaPeloTeto: 5 });
  });

  it("a cesta do fechamento também: em saúde 0, o que ela pede não ocupa o teto", () => {
    const b = fecharMes(iniciarMes(inicio({ saude: 0 })));
    expect(b).toMatchObject({ saudeFinal: 0, variacaoSaudeDoMes: 0 });
    expect(b.cestaDoMes).toMatchObject({ saudePedida: -10, saude: 0 });
  });
});

describe("quem decide a recuperação é o tipo do minijogo (revisão do PR #20, achado 11)", () => {
  it("uma partida de recuperação sem custo de energia continua com o teto da recuperação", () => {
    let mes = cheia(iniciarMes(inicio()));
    mes = ok(aplicarResultado(mes, partida(10), { tipo: "recuperacao" }));
    mes = ok(aplicarResultado(mes, partida(10), { tipo: "recuperacao" }));
    expect(mes.saude).toBe(50);
    expect(mes.resultados.at(-1)).toMatchObject({ recuperacao: true, tipo: "recuperacao", variacaoSaudeAplicada: 0 });
  });

  it("o custo de energia sozinho não faz a partida ser de recuperação: sem tipo, é das compras", () => {
    const mes = ok(aplicarResultado(cheia(iniciarMes(inicio())), compras(1000, 5), { custoEnergia: CUSTO }));
    expect(mes.saude).toBe(55);
    expect(mes.resultados.at(-1)).toMatchObject({ recuperacao: false, tipo: "compras" });
  });

  it("recusa um tipo desconhecido, sem mudar o mês", () => {
    const aplicado = aplicarResultado(iniciarMes(inicio()), partida(1), { tipo: "corrida" });
    expect(aplicado.ok).toBe(false);
    expect(aplicado.erros.join("\n")).toMatch(/opcoes\.tipo.*compras.*recuperacao/);
  });

  it("os itens de uma partida de recuperação não contam como comida", () => {
    const comItens = { ...compras(CESTA_DE_REFERENCIA_CENTAVOS), minijogo: "corredor-da-feira" };
    const mes = ok(aplicarResultado(iniciarMes(inicio()), comItens, { tipo: "recuperacao" }));
    expect(mes.comidaCompradaCentavos).toBe(0);
    expect(fecharMes(mes).cestaDoMes.saude).toBe(-10);
  });

  it("itens sem pagamento não contam como comida: conta no máximo o que saiu do dinheiro", () => {
    const deGraca = { ...compras(CESTA_DE_REFERENCIA_CENTAVOS), variacaoDinheiroCentavos: 0 };
    expect(ok(aplicarResultado(iniciarMes(inicio()), deGraca)).comidaCompradaCentavos).toBe(0);
    const metade = { ...compras(CESTA_DE_REFERENCIA_CENTAVOS), variacaoDinheiroCentavos: -MINIMA };
    expect(ok(aplicarResultado(iniciarMes(inicio()), metade)).comidaCompradaCentavos).toBe(MINIMA);
    const ganhou = { ...compras(CESTA_DE_REFERENCIA_CENTAVOS), variacaoDinheiroCentavos: 5000 };
    expect(ok(aplicarResultado(iniciarMes(inicio()), ganhou)).comidaCompradaCentavos).toBe(0);
  });
});

describe("a cesta pela cobertura da lista (revisão do PR #20, achado 1)", () => {
  /** Compras do minijogo: gasta pouco, mas informa a parte da lista que comprou. */
  const comCobertura = (cobertura, centavos = 18900) => ({ ...compras(centavos), coberturaDaCesta: cobertura });

  it.each([
    [10000, 0],
    [7000, 0],
    [6999, -1],
    [3500, -5],
    [1, -10],
    [0, -10],
  ])("cobertura de %i pontos-base: saúde %i", (pontosBase, saude) => {
    expect(saudePelaCobertura(pontosBase)).toBe(saude);
  });

  it("com a lista inteira comprada, o mês não perde saúde, mesmo gastando bem menos que a referência", () => {
    const b = fecharMes(ok(aplicarResultado(iniciarMes(inicio()), comCobertura(1))));
    expect(b.cestaDoMes).toMatchObject({ medida: "cobertura", compradaCentavos: 18900, coberturaPontosBase: 10000, partePontosBase: 10000, saude: 0 });
    expect(b.saudeFinal).toBe(50);
  });

  it("com 35% da lista (metade da parte mínima), perde metade da saúde da cesta", () => {
    const b = fecharMes(ok(aplicarResultado(iniciarMes(inicio()), comCobertura(0.35))));
    expect(b.cestaDoMes).toMatchObject({ medida: "cobertura", partePontosBase: 3500, saudePedida: -5 });
  });

  it("as coberturas das idas ao mercado somam, até a lista inteira; as compras sem cobertura entram pelo dinheiro", () => {
    let mes = ok(aplicarResultado(iniciarMes(inicio()), comCobertura(0.4)));
    mes = ok(aplicarResultado(mes, comCobertura(0.4)));
    expect(fecharMes(mes).cestaDoMes).toMatchObject({ coberturaPontosBase: 8000, partePontosBase: 8000, saude: 0 });
    let misto = ok(aplicarResultado(iniciarMes(inicio()), comCobertura(0.5)));
    misto = ok(aplicarResultado(misto, compras(Math.round(CESTA_DE_REFERENCIA_CENTAVOS / 5))));
    expect(fecharMes(misto).cestaDoMes).toMatchObject({ medida: "cobertura", partePontosBase: 7000, saude: 0 });
    let cheio = ok(aplicarResultado(iniciarMes(inicio()), comCobertura(1)));
    cheio = ok(aplicarResultado(cheio, comCobertura(1)));
    expect(fecharMes(cheio).cestaDoMes.partePontosBase).toBe(10000);
  });

  it("a cobertura de uma partida de recuperação não conta", () => {
    const mes = ok(aplicarResultado(iniciarMes(inicio()), { ...partida(0), coberturaDaCesta: 1 }, { tipo: "recuperacao" }));
    expect(fecharMes(mes).cestaDoMes).toMatchObject({ medida: "dinheiro", coberturaPontosBase: null, saude: -10 });
  });
});

describe("as conversões da cesta em pontos-base", () => {
  it("a cobertura arredonda para o ponto-base mais perto: 69,996% conta como 70% e não tira saúde", () => {
    expect(coberturaEmPontosBase(0.69996)).toBe(7000);
    expect(saudePelaCobertura(coberturaEmPontosBase(0.69996))).toBe(0);
    expect(coberturaEmPontosBase(0.69994)).toBe(6999);
  });

  it("a parte paga pelo dinheiro para na cesta inteira, mesmo comprando o dobro", () => {
    expect(parteDaCestaPeloDinheiro(2 * CESTA_DE_REFERENCIA_CENTAVOS)).toBe(CESTA_INTEIRA_PONTOS_BASE);
    expect(parteDaCestaPeloDinheiro(CESTA_DE_REFERENCIA_CENTAVOS - 1)).toBe(CESTA_INTEIRA_PONTOS_BASE - 1);
  });
});
