// Núcleo 1, critério 4 (Contrato validado): o resultado correto de um minijogo
// é aceito; campo faltando, tipo errado, dinheiro que não seja inteiro em
// centavos ou variação de saúde fora do limite é recusado com mensagem clara.
import { describe, expect, it } from "vitest";
import {
  LIMITE_VARIACAO_BEM_ESTAR,
  LIMITE_VARIACAO_BEM_ESTAR_MES,
  LIMITE_VARIACAO_SAUDE,
  VERSAO_CONTRATO,
  validarEstadoDoMes,
  validarResultado,
} from "../contrato/index.js";

const resultadoValido = () => ({
  minijogo: "compras-em-cartoes",
  variacaoDinheiroCentavos: -15990,
  variacaoSaude: 5,
  itens: [
    { produto: "Arroz branco 5 kg", quantidade: 1, precoUnitarioCentavos: 2899 },
    { produto: "Feijão carioca 1 kg", quantidade: 2, precoUnitarioCentavos: 845 },
  ],
  resumo: "Comprou o básico do mês e gastou menos que o previsto.",
});

const estadoValido = () => ({
  versaoContrato: VERSAO_CONTRATO,
  mes: 1,
  semente: 2026,
  saldoCentavos: 250000,
  saude: 70,
  energia: 80,
});

function recusa(validacao, trechos) {
  expect(validacao.ok).toBe(false);
  const texto = validacao.erros.join("\n");
  for (const trecho of trechos) expect(texto).toContain(trecho);
}

describe("validarResultado", () => {
  it("aceita um resultado correto e devolve uma cópia congelada", () => {
    const original = resultadoValido();
    const validacao = validarResultado(original);
    expect(validacao).toEqual({ ok: true, valor: original });
    expect(validacao.valor).not.toBe(original);
    expect(Object.isFrozen(validacao.valor)).toBe(true);
    expect(Object.isFrozen(validacao.valor.itens[0])).toBe(true);
  });

  it("aceita lista de itens vazia e ganho de dinheiro (por exemplo, no tabuleiro)", () => {
    expect(validarResultado({ ...resultadoValido(), itens: [], variacaoDinheiroCentavos: 5000 }).ok).toBe(true);
  });

  it.each(Object.keys(resultadoValido()))("recusa quando falta o campo %s", (campo) => {
    const resultado = resultadoValido();
    delete resultado[campo];
    recusa(validarResultado(resultado), [`resultado.${campo}`, "campo obrigatório faltando"]);
  });

  it.each([
    ["minijogo", 42, "texto"],
    ["variacaoDinheiroCentavos", "-159,90", "número inteiro de centavos"],
    ["variacaoSaude", "5", "número inteiro"],
    ["itens", "arroz", "lista"],
    ["resumo", null, "texto"],
  ])("recusa tipo errado em %s", (campo, valor, trecho) => {
    recusa(validarResultado({ ...resultadoValido(), [campo]: valor }), [`resultado.${campo}`, trecho]);
  });

  it.each([
    ["fração de centavo", -159.9],
    ["reais com vírgula decimal", 12.5],
    ["NaN", Number.NaN],
    ["infinito", Number.POSITIVE_INFINITY],
    ["inteiro grande demais para ser exato", 2 ** 60],
  ])("recusa dinheiro que não é inteiro em centavos: %s", (_nome, valor) => {
    recusa(validarResultado({ ...resultadoValido(), variacaoDinheiroCentavos: valor }), [
      "resultado.variacaoDinheiroCentavos",
      "número inteiro de centavos",
      "1250 para R$ 12,50",
    ]);
  });

  it("recusa preço de item que não é inteiro em centavos ou é negativo", () => {
    const resultado = resultadoValido();
    resultado.itens[1].precoUnitarioCentavos = 8.45;
    recusa(validarResultado(resultado), ["resultado.itens[1].precoUnitarioCentavos", "número inteiro de centavos"]);
    resultado.itens[1].precoUnitarioCentavos = -1;
    recusa(validarResultado(resultado), ["resultado.itens[1].precoUnitarioCentavos", "no mínimo 0"]);
  });

  it.each([LIMITE_VARIACAO_SAUDE + 1, -LIMITE_VARIACAO_SAUDE - 1, 1000])("recusa variação de saúde fora do limite: %i", (valor) => {
    recusa(validarResultado({ ...resultadoValido(), variacaoSaude: valor }), [
      "resultado.variacaoSaude",
      `entre -${LIMITE_VARIACAO_SAUDE} e ${LIMITE_VARIACAO_SAUDE}`,
      `recebi ${valor}`,
    ]);
  });

  // Núcleo 2, critério 5 (Limite de saúde por partida): ±10, fechado no plano da etapa 2.
  it("o limite por partida é 10: 11 e -11 são recusados, 10 e -10 aceitos", () => {
    expect(LIMITE_VARIACAO_SAUDE).toBe(10);
    for (const valor of [11, -11]) expect(validarResultado({ ...resultadoValido(), variacaoSaude: valor }).ok).toBe(false);
    for (const valor of [10, -10]) expect(validarResultado({ ...resultadoValido(), variacaoSaude: valor }).ok).toBe(true);
  });

  it("aceita a variação de saúde no limite", () => {
    expect(validarResultado({ ...resultadoValido(), variacaoSaude: LIMITE_VARIACAO_SAUDE }).ok).toBe(true);
    expect(validarResultado({ ...resultadoValido(), variacaoSaude: -LIMITE_VARIACAO_SAUDE }).ok).toBe(true);
  });

  it("recusa item com campo faltando, quantidade zero e campo desconhecido", () => {
    const resultado = resultadoValido();
    resultado.itens[0] = { produto: "Arroz", quantidade: 0, precoUnitarioCentavos: 100, marca: "X" };
    resultado.itens.push({ produto: "Leite" });
    recusa(validarResultado(resultado), [
      "resultado.itens[0].quantidade: precisa ser no mínimo 1",
      "resultado.itens[0].marca: campo desconhecido",
      "resultado.itens[2].quantidade: campo obrigatório faltando",
    ]);
  });

  it("recusa texto vazio, identificador fora do formato e campo desconhecido na raiz", () => {
    recusa(validarResultado({ ...resultadoValido(), resumo: "   ", minijogo: "Compras em Cartões", extra: 1 }), [
      "resultado.resumo: não pode ficar vazio",
      "resultado.minijogo",
      "letras minúsculas",
      "resultado.extra: campo desconhecido",
    ]);
  });

  // Revisão do PR #4, achado 5: posição vazia numa lista não passa.
  it.each([
    ["lista só de buracos", () => new Array(3), "resultado.itens[0]"],
    // eslint-disable-next-line no-sparse-arrays
    ["buraco antes de um item válido", () => [, { produto: "Leite", quantidade: 1, precoUnitarioCentavos: 500 }], "resultado.itens[0]"],
  ])("recusa %s", (_nome, itens, trecho) => {
    recusa(validarResultado({ ...resultadoValido(), itens: itens() }), [trecho, "precisa ser um objeto"]);
  });

  // Revisão do PR #4, achado 10: a validação e a cópia veem o mesmo valor.
  it("recusa campo obrigatório não enumerável (ele não iria para a cópia)", () => {
    const resultado = resultadoValido();
    delete resultado.itens;
    Object.defineProperty(resultado, "itens", { value: [], enumerable: false });
    recusa(validarResultado(resultado), ["resultado.itens: campo obrigatório faltando"]);
  });

  it("lê cada campo uma vez só: um getter que muda de valor não engana a validação", () => {
    let leituras = 0;
    const resultado = resultadoValido();
    Object.defineProperty(resultado, "variacaoDinheiroCentavos", {
      enumerable: true,
      get: () => (leituras++ === 0 ? -100 : 0.5),
    });
    const validacao = validarResultado(resultado);
    expect(validacao.ok).toBe(true);
    expect(validacao.valor.variacaoDinheiroCentavos).toBe(-100);
    expect(leituras).toBe(1);
  });

  it("recusa, sem lançar erro, um objeto que não deixa ler as chaves", () => {
    const traicoeiro = new Proxy(resultadoValido(), {
      ownKeys() {
        throw new Error("sem chaves");
      },
    });
    recusa(validarResultado(traicoeiro), ["resultado: não foi possível ler o valor", "sem chaves"]);
  });

  it.each([null, undefined, [], "texto", 10])("recusa o que não é um objeto: %j", (valor) => {
    recusa(validarResultado(valor), ["resultado: precisa ser um objeto"]);
  });

  it("junta todos os erros, um por linha, em português", () => {
    const validacao = validarResultado({ minijogo: "x", variacaoDinheiroCentavos: 1.5 });
    expect(validacao.ok).toBe(false);
    expect(validacao.erros.length).toBeGreaterThanOrEqual(4);
    for (const erro of validacao.erros) expect(erro).toMatch(/^resultado[.[\w\]]*: .+\.$/);
  });
});

// Núcleo 5, critério 4: o bem-estar entra no resultado como campo opcional,
// compatível com os minijogos que já existem (sem ele, vale 0).
describe("variacaoBemEstar no resultado (núcleo 5)", () => {
  it("o campo é opcional: o resultado sem ele continua válido e a cópia não ganha o campo", () => {
    const validacao = validarResultado(resultadoValido());
    expect(validacao.ok).toBe(true);
    expect(Object.hasOwn(validacao.valor, "variacaoBemEstar")).toBe(false);
  });

  it("a versão do contrato continua 1 e os limites são os da saúde: 10 por partida e 20 por mês", () => {
    expect(VERSAO_CONTRATO).toBe(1);
    expect(LIMITE_VARIACAO_BEM_ESTAR).toBe(10);
    expect(LIMITE_VARIACAO_BEM_ESTAR_MES).toBe(20);
  });

  it.each([-10, -1, 0, 3, 10])("aceita %i", (variacao) => {
    const validacao = validarResultado({ ...resultadoValido(), variacaoBemEstar: variacao });
    expect(validacao.ok).toBe(true);
    expect(validacao.valor.variacaoBemEstar).toBe(variacao);
  });

  it.each([
    [11, "entre -10 e 10"],
    [-11, "entre -10 e 10"],
    [1.5, "número inteiro"],
    ["2", "número inteiro"],
    [null, "número inteiro"],
  ])("recusa %s com o caminho do campo", (variacao, trecho) => {
    recusa(validarResultado({ ...resultadoValido(), variacaoBemEstar: variacao }), ["resultado.variacaoBemEstar", trecho]);
  });

  it("um campo desconhecido parecido continua recusado (erro de digitação)", () => {
    recusa(validarResultado({ ...resultadoValido(), variacaoBemestar: 2 }), ["resultado.variacaoBemestar", "campo desconhecido"]);
  });
});

// Revisão do PR #20, achado 1: o minijogo de compras informa a parte da lista
// que comprou (de 0 a 1), e a cesta do mês passa a ser medida por ela.
describe("coberturaDaCesta no resultado (núcleo 5)", () => {
  it("o campo é opcional: sem ele o resultado continua válido e a cópia não ganha o campo", () => {
    const validacao = validarResultado(resultadoValido());
    expect(Object.hasOwn(validacao.valor, "coberturaDaCesta")).toBe(false);
  });

  it.each([0, 0.5, 5 / 7, 1])("aceita %f", (cobertura) => {
    const validacao = validarResultado({ ...resultadoValido(), coberturaDaCesta: cobertura });
    expect(validacao.ok).toBe(true);
    expect(validacao.valor.coberturaDaCesta).toBe(cobertura);
  });

  it.each([
    [-0.1, "entre 0 e 1"],
    [1.01, "entre 0 e 1"],
    [Number.NaN, "número"],
    [Number.POSITIVE_INFINITY, "número"],
    ["0.5", "número"],
    [null, "número"],
  ])("recusa %s com o caminho do campo", (cobertura, trecho) => {
    recusa(validarResultado({ ...resultadoValido(), coberturaDaCesta: cobertura }), ["resultado.coberturaDaCesta", trecho]);
  });
});

describe("validarEstadoDoMes", () => {
  it("aceita um estado correto, com saldo negativo", () => {
    const estado = { ...estadoValido(), saldoCentavos: -3000 };
    expect(validarEstadoDoMes(estado)).toEqual({ ok: true, valor: estado });
  });

  it.each([
    ["saldoCentavos", 2500.5, "número inteiro de centavos"],
    ["saude", 101, "entre 0 e 100"],
    ["energia", -1, "entre 0 e 100"],
    ["mes", 0, "no mínimo 1"],
    ["semente", 1.5, "número inteiro"],
    ["versaoContrato", 99, `precisa ser ${VERSAO_CONTRATO}`],
  ])("recusa %s inválido", (campo, valor, trecho) => {
    recusa(validarEstadoDoMes({ ...estadoValido(), [campo]: valor }), [`estadoDoMes.${campo}`, trecho]);
  });

  it("bemEstar e semana são opcionais (núcleo 5): sem eles o estado continua válido, e com eles vêm validados", () => {
    expect(validarEstadoDoMes(estadoValido()).ok).toBe(true);
    const estado = { ...estadoValido(), bemEstar: 72, semana: 4 };
    expect(validarEstadoDoMes(estado)).toEqual({ ok: true, valor: estado });
    recusa(validarEstadoDoMes({ ...estadoValido(), bemEstar: 101 }), ["estadoDoMes.bemEstar", "entre 0 e 100"]);
    recusa(validarEstadoDoMes({ ...estadoValido(), semana: 5 }), ["estadoDoMes.semana", "entre 1 e 4"]);
    recusa(validarEstadoDoMes({ ...estadoValido(), semana: 0 }), ["estadoDoMes.semana", "entre 1 e 4"]);
  });

  it("recusa campo faltando", () => {
    const estado = estadoValido();
    delete estado.semente;
    recusa(validarEstadoDoMes(estado), ["estadoDoMes.semente: campo obrigatório faltando"]);
  });
});
