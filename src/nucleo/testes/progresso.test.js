// Núcleo 5, critérios 10 (Progresso salvo) e 11 (Dado corrompido ou de versão
// antiga): o progresso é o início do mês, numa chave versionada; o que não
// serve recomeça a partida com aviso, sem quebrar. Regras puras: o texto do
// localStorage entra e sai como texto.
import { describe, expect, it } from "vitest";
import { fecharMes, iniciarMes, iniciarPartida, inicioDoProximoMes } from "../regras/mes.js";
import {
  AVISO_PROGRESSO_ANTIGO,
  AVISO_PROGRESSO_DANIFICADO,
  CHAVE_DO_PROGRESSO,
  VERSAO_DO_PROGRESSO,
  chavesAntigasDoProgresso,
  gravarProgresso,
  lerProgresso,
} from "../regras/progresso.js";

const inicioDoMes3 = () => {
  let inicio = iniciarPartida({ semente: 77 });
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

  it("o que foi gravado volta igual e congelado: o mesmo mês começa com o mesmo saldo, saúde, energia, reserva, cartão e casa", () => {
    const inicio = inicioDoMes3();
    const lido = lerProgresso({ texto: gravarProgresso(inicio) });
    expect(lido.aviso).toBeNull();
    expect(lido.inicio).toEqual(inicio);
    expect(Object.isFrozen(lido.inicio)).toBe(true);
    const [a, b] = [iniciarMes(inicio), iniciarMes(lido.inicio)];
    expect(fecharMes(a)).toEqual(fecharMes(b));
  });

  it("guarda a casa e os planos de parcelamento", () => {
    const inicio = { ...inicioDoMes3(), melhorias: ["ancora-horta"], parcelamentosDaCasa: [] };
    expect(lerProgresso({ texto: gravarProgresso(inicio) }).inicio.melhorias).toEqual(["ancora-horta"]);
  });
});

describe("dado corrompido ou de versão antiga (critério 11)", () => {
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
  ])("%s: recomeça com o aviso de progresso danificado e apaga a chave", (_nome, texto) => {
    expect(lerProgresso({ texto })).toEqual({ inicio: null, aviso: AVISO_PROGRESSO_DANIFICADO, apagar: [CHAVE_DO_PROGRESSO] });
  });

  it("outra versão dentro da chave atual: recomeça com o aviso de versão antiga", () => {
    const texto = JSON.stringify({ ...valido(), versao: 0 });
    expect(lerProgresso({ texto })).toEqual({ inicio: null, aviso: AVISO_PROGRESSO_ANTIGO, apagar: [CHAVE_DO_PROGRESSO] });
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
    expect(AVISO_PROGRESSO_ANTIGO).toMatch(/versão antiga/);
  });
});
