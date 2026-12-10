// Núcleo 5, critério 10 (Progresso salvo): o progresso é o início do mês,
// numa chave versionada; o que não serve (dado corrompido ou de outra versão)
// recomeça a partida com aviso, sem quebrar. Regras puras: o texto do
// localStorage entra e sai como texto; quem grava é a interface. Testes do
// PR #17, fechado sem merge, com a dificuldade e o bem-estar.
import { describe, expect, it } from "vitest";
import { aplicarResultado, avancarSemana, estadoParaMinijogo, fecharMes, iniciarMes, iniciarPartida, inicioDoProximoMes } from "../regras/mes.js";
import {
  AVISO_PROGRESSO_ANTIGO,
  AVISO_PROGRESSO_DANIFICADO,
  CHAVE_DO_PROGRESSO,
  VERSAO_DO_PROGRESSO,
  chavesAntigasDoProgresso,
  gravarProgresso,
  lerProgresso,
} from "../regras/progresso.js";

const inicioDoMes3 = (dificuldade = "normal") => {
  let inicio = iniciarPartida({ semente: 77, dificuldade });
  for (let i = 0; i < 2; i += 1) inicio = inicioDoProximoMes(fecharMes(iniciarMes(inicio)));
  return inicio;
};

describe("chave e formato", () => {
  it("a chave tem a versão e o texto gravado é um JSON { versao, inicio }", () => {
    expect(VERSAO_DO_PROGRESSO).toBe(1);
    expect(CHAVE_DO_PROGRESSO).toBe("corrida-do-carrinho.progresso.v1");
    const inicio = inicioDoMes3();
    expect(JSON.parse(gravarProgresso(inicio))).toEqual({ versao: 1, inicio: JSON.parse(JSON.stringify(inicio)) });
  });

  it("gravar um início inválido lança erro em português, para não salvar lixo", () => {
    expect(() => gravarProgresso({ ...inicioDoMes3(), saude: 101 })).toThrow(/saude/);
  });

  it("acha as chaves de versões antigas e ignora as outras", () => {
    const chaves = ["corrida-do-carrinho.progresso.v0", CHAVE_DO_PROGRESSO, "corrida-do-carrinho.som", "outra.coisa", "corrida-do-carrinho.progresso.beta"];
    expect(chavesAntigasDoProgresso(chaves)).toEqual(["corrida-do-carrinho.progresso.v0", "corrida-do-carrinho.progresso.beta"]);
  });
});

describe("ler o progresso (critério 10)", () => {
  it("sem nada salvo, começa um jogo novo, sem aviso", () => {
    expect(lerProgresso({ texto: null })).toEqual({ inicio: null, aviso: null, apagar: [] });
  });

  it("sem argumento, também começa um jogo novo, sem lançar erro (revisão do PR #20, achado 15)", () => {
    expect(lerProgresso()).toEqual({ inicio: null, aviso: null, apagar: [] });
  });

  it("o que foi gravado volta igual e congelado: o mesmo mês começa com o mesmo saldo, saúde, energia, reserva, cartão e casa", () => {
    const inicio = inicioDoMes3();
    const lido = lerProgresso({ texto: gravarProgresso(inicio) });
    expect(lido.aviso).toBeNull();
    expect(lido.inicio).toEqual(inicio);
    expect(Object.isFrozen(lido.inicio)).toBe(true);
    const [a, b] = [iniciarMes(inicio), iniciarMes(lido.inicio)];
    expect(fecharMes(a)).toEqual(fecharMes(b));
  });

  it.each(["tranquila", "normal", "apertada"])("guarda a dificuldade, o bem-estar e as coisas quebradas (%s)", (dificuldade) => {
    const inicio = { ...inicioDoMes3(dificuldade), bemEstar: 47, quebradosSemConserto: 2 };
    const lido = lerProgresso({ texto: gravarProgresso(inicio) }).inicio;
    expect(lido).toEqual(inicio);
    expect(iniciarMes(lido)).toMatchObject({ dificuldade, bemEstarInicial: 47, quebradosSemConserto: 2, semana: 1 });
  });

  it("guarda a casa e os planos de parcelamento", () => {
    const inicio = { ...inicioDoMes3(), melhorias: ["ancora-horta"], parcelamentosDaCasa: [] };
    expect(lerProgresso({ texto: gravarProgresso(inicio) }).inicio.melhorias).toEqual(["ancora-horta"]);
  });
});

describe("dado corrompido ou de outra versão (critério 10)", () => {
  const valido = () => JSON.parse(gravarProgresso(inicioDoMes3()));
  it.each([
    ["JSON inválido", "{ isto não é json"],
    ["vazio", ""],
    ["número solto", "42"],
    ["null", "null"],
    ["lista", "[]"],
    ["sem início", JSON.stringify({ versao: 1 })],
    ["campo a mais", JSON.stringify({ ...valido(), extra: true })],
    ["saúde fora da escala", JSON.stringify({ versao: 1, inicio: { ...valido().inicio, saude: 140 } })],
    ["saldo em fração de centavo", JSON.stringify({ versao: 1, inicio: { ...valido().inicio, saldoCentavos: 10.5 } })],
    ["melhoria desconhecida", JSON.stringify({ versao: 1, inicio: { ...valido().inicio, melhorias: ["ancora-piscina"] } })],
    ["mês zero", JSON.stringify({ versao: 1, inicio: { ...valido().inicio, mes: 0 } })],
    ["dificuldade desconhecida", JSON.stringify({ versao: 1, inicio: { ...valido().inicio, dificuldade: "impossivel" } })],
    ["bem-estar fora da escala", JSON.stringify({ versao: 1, inicio: { ...valido().inicio, bemEstar: -1 } })],
    ["versão em texto", JSON.stringify({ ...valido(), versao: "1" })],
  ])("%s: recomeça com o aviso de progresso danificado e apaga a chave", (_nome, texto) => {
    expect(lerProgresso({ texto })).toEqual({ inicio: null, aviso: AVISO_PROGRESSO_DANIFICADO, apagar: [CHAVE_DO_PROGRESSO] });
  });

  it.each([0, 2])("outra versão (%i) dentro da chave atual: recomeça com o aviso de outra versão", (versao) => {
    const texto = JSON.stringify({ ...valido(), versao });
    expect(lerProgresso({ texto })).toEqual({ inicio: null, aviso: AVISO_PROGRESSO_ANTIGO, apagar: [CHAVE_DO_PROGRESSO] });
  });

  it("ler nunca lança erro, mesmo com um texto que não é texto", () => {
    expect(() => lerProgresso({ texto: 42 })).not.toThrow();
    expect(lerProgresso({ texto: 42 }).inicio).toBeNull();
  });

  it("só a chave de uma versão antiga: recomeça com o aviso e apaga a chave antiga", () => {
    const antigas = ["corrida-do-carrinho.progresso.v0"];
    expect(lerProgresso({ texto: null, chavesAntigas: antigas })).toEqual({ inicio: null, aviso: AVISO_PROGRESSO_ANTIGO, apagar: antigas });
  });

  it("progresso atual válido e uma chave antiga esquecida: carrega o atual e apaga a antiga sem aviso", () => {
    const antigas = ["corrida-do-carrinho.progresso.v0"];
    const lido = lerProgresso({ texto: gravarProgresso(inicioDoMes3()), chavesAntigas: antigas });
    expect(lido.aviso).toBeNull();
    expect(lido.inicio.mes).toBe(3);
    expect(lido.apagar).toEqual(antigas);
  });

  it("os avisos dizem o que aconteceu e que o jogo recomeçou do mês 1", () => {
    for (const aviso of [AVISO_PROGRESSO_ANTIGO, AVISO_PROGRESSO_DANIFICADO]) expect(aviso).toMatch(/recomeçou do mês 1/);
    expect(AVISO_PROGRESSO_DANIFICADO).toMatch(/danificado/);
    expect(AVISO_PROGRESSO_ANTIGO).toMatch(/outra versão/);
  });
});

// Revisão do PR #20, achado 12: recarregar não é atalho. O progresso é gravado
// no começo do mês e os sorteios do mês vêm só da semente da partida e do
// número do mês; a etapa 6 sorteia o evento de cada semana pela semente do mês
// mais a semana (plano da etapa 5). O que dá para testar hoje: recarregar
// devolve o mesmo mês, e nada que o jogador faz no mês muda a semente.
describe("recarregar não é atalho", () => {
  const compras = { minijogo: "compras-em-cartoes", variacaoDinheiroCentavos: -50000, variacaoSaude: -3, itens: [], resumo: "Compras ruins." };

  it("depois de uma compra ruim, recarregar volta ao começo do mesmo mês, com a mesma semente para os sorteios", () => {
    const inicio = inicioDoMes3();
    const gravado = gravarProgresso(inicio);
    const jogado = aplicarResultado(iniciarMes(inicio), { ...compras }).mes;
    const recarregado = iniciarMes(lerProgresso({ texto: gravado }).inicio);
    expect(recarregado).toEqual(iniciarMes(inicio));
    expect(estadoParaMinijogo(recarregado).semente).toBe(estadoParaMinijogo(jogado).semente);
  });

  it("a semente do mês não muda com a semana nem com as ações: os sorteios não dependem do que o jogador fez", () => {
    let mes = iniciarMes(inicioDoMes3());
    const semente = estadoParaMinijogo(mes).semente;
    mes = aplicarResultado(mes, { ...compras }).mes;
    for (let semana = 2; semana <= 4; semana += 1) {
      mes = avancarSemana(mes).mes;
      expect(estadoParaMinijogo(mes)).toMatchObject({ semente, semana });
    }
  });

  it("fechar o mês cedo não muda o mês seguinte: a semente da partida e o número do mês seguem iguais", () => {
    const cedo = fecharMes(iniciarMes(inicioDoMes3()));
    let mes = iniciarMes(inicioDoMes3());
    for (let i = 0; i < 3; i += 1) mes = avancarSemana(mes).mes;
    const tarde = fecharMes(mes);
    expect(inicioDoProximoMes(cedo)).toEqual(inicioDoProximoMes(tarde));
  });
});
