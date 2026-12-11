// Save v2 da partida (mundo 2a.1, critério 6).
import { describe, expect, it } from "vitest";
import { criarPartida, jogar } from "../regras/partida.js";
import { AVISO_PARTIDA_ANTIGA, AVISO_PARTIDA_DANIFICADA, CHAVE_DA_PARTIDA, chavesAntigasDaPartida, gravarPartida, lerPartida } from "../regras/progresso_da_partida.js";
import { ROTEIRO_DE_TESTE } from "./roteiro_de_teste.js";

function partidaComAcoes() {
  let p = criarPartida({ semente: 3 }, ROTEIRO_DE_TESTE).partida;
  for (const acao of [{ tipo: "oferta", levar: true }, ...[1, 2, 3, 4].map((semana) => ({ tipo: "prato", semana, prato: "colorido" })), { tipo: "guardar", valorCentavos: 2500 }, { tipo: "avancar" }]) {
    p = jogar(p, acao).partida;
  }
  return p;
}

describe("save v2 da partida", () => {
  it("a chave é casa-em-dia.progresso.v2", () => {
    expect(CHAVE_DA_PARTIDA).toBe("casa-em-dia.progresso.v2");
  });

  it("gravar e ler refaz as mesmas ações e chega ao mesmo estado", () => {
    const p = partidaComAcoes();
    const lido = lerPartida({ texto: gravarPartida(p) }, ROTEIRO_DE_TESTE);
    expect(lido.aviso).toBeNull();
    expect(lido.apagar).toEqual([]);
    expect(lido.partida.acoes).toEqual(p.acoes);
    expect(lido.partida.mes.saldoCentavos).toBe(p.mes.saldoCentavos);
    expect(lido.partida.mes.reservaCentavos).toBe(2500);
    expect(lido.partida.mes.semana).toBe(2);
  });

  it("sem texto, jogo novo sem aviso", () => {
    expect(lerPartida({ texto: null }, ROTEIRO_DE_TESTE)).toEqual({ partida: null, aviso: null, apagar: [] });
  });

  it.each([
    ["JSON inválido", "{", AVISO_PARTIDA_DANIFICADA],
    ["outra versão", JSON.stringify({ versao: 1, inicio: {} }), AVISO_PARTIDA_ANTIGA],
    ["campo a mais", JSON.stringify({ versao: 2, semente: 1, dificuldade: "normal", acoes: [], x: 1 }), AVISO_PARTIDA_DANIFICADA],
    ["ação que não vale", JSON.stringify({ versao: 2, semente: 1, dificuldade: "normal", acoes: [{ tipo: "avancar" }] }), AVISO_PARTIDA_DANIFICADA],
    ["dificuldade em desenvolvimento", JSON.stringify({ versao: 2, semente: 1, dificuldade: "apertada", acoes: [] }), AVISO_PARTIDA_DANIFICADA],
  ])("%s: recomeça com aviso e manda apagar a chave", (_nome, texto, aviso) => {
    const lido = lerPartida({ texto }, ROTEIRO_DE_TESTE);
    expect(lido.partida).toBeNull();
    expect(lido.aviso).toBe(aviso);
    expect(lido.apagar).toContain(CHAVE_DA_PARTIDA);
  });

  it("as chaves de outras versões do jogo são apagadas", () => {
    expect(chavesAntigasDaPartida(["casa-em-dia.progresso.v1", CHAVE_DA_PARTIDA, "outra"])).toEqual(["casa-em-dia.progresso.v1"]);
    expect(lerPartida({ texto: null, chavesAntigas: ["casa-em-dia.progresso.v1"] }, ROTEIRO_DE_TESTE).aviso).toBe(AVISO_PARTIDA_ANTIGA);
  });
});
