// Save v2 da partida (mundo 2a.1, critério 6).
import { describe, expect, it } from "vitest";
import { VERSAO_DAS_REGRAS, criarPartida, jogar } from "../regras/partida.js";
import { AVISO_PARTIDA_ANTIGA, AVISO_PARTIDA_DANIFICADA, CHAVE_DA_PARTIDA, gravarPartida, lerPartida, versaoDoJogo } from "../regras/progresso_da_partida.js";
import { ROTEIRO_DE_TESTE } from "./roteiro_de_teste.js";

function partidaComAcoes() {
  let p = criarPartida({ semente: 3 }, ROTEIRO_DE_TESTE).partida;
  for (const acao of [{ tipo: "oferta", levar: true }, ...[1, 2, 3, 4].map((semana) => ({ tipo: "prato", semana, prato: "colorido" })), { tipo: "pagar" }, { tipo: "guardar", valorCentavos: 2500 }, { tipo: "avancar" }]) {
    p = jogar(p, acao).partida;
  }
  return p;
}

const salvo = (mudancas = {}) => JSON.stringify({ versao: 2, versaoDoJogo: versaoDoJogo(ROTEIRO_DE_TESTE), semente: 1, dificuldade: "normal", acoes: [], ...mudancas });

describe("save v2 da partida", () => {
  it("a chave é casa-em-dia.progresso.v2", () => {
    expect(CHAVE_DA_PARTIDA).toBe("casa-em-dia.progresso.v2");
  });

  it("grava a versão das regras e a do roteiro junto do registro", () => {
    const gravado = JSON.parse(gravarPartida(partidaComAcoes()));
    expect(gravado.versaoDoJogo).toBe(`${VERSAO_DAS_REGRAS}/${ROTEIRO_DE_TESTE.versao}`);
    expect(Object.keys(gravado).sort()).toEqual(["acoes", "dificuldade", "semente", "versao", "versaoDoJogo"]);
  });

  it("gravar e ler refaz as mesmas ações e chega ao mesmo estado", () => {
    const p = partidaComAcoes();
    const lido = lerPartida({ texto: gravarPartida(p) }, ROTEIRO_DE_TESTE);
    expect(lido.aviso).toBeNull();
    expect(JSON.parse(JSON.stringify(lido.partida))).toEqual(JSON.parse(JSON.stringify(p)));
  });

  it("sem texto, jogo novo sem aviso", () => {
    expect(lerPartida({ texto: null }, ROTEIRO_DE_TESTE)).toEqual({ partida: null, aviso: null });
  });

  it("com o roteiro ou as regras de outra versão, avisa e deixa o save onde está até a pessoa recomeçar", () => {
    const texto = gravarPartida(partidaComAcoes());
    const lido = lerPartida({ texto }, { ...ROTEIRO_DE_TESTE, versao: "teste-2" });
    expect(lido).toEqual({ partida: null, aviso: AVISO_PARTIDA_ANTIGA });
    expect(AVISO_PARTIDA_ANTIGA).toMatch(/Ao começar/);
  });

  it.each([
    ["JSON inválido", "{", AVISO_PARTIDA_DANIFICADA],
    ["formato antigo", JSON.stringify({ versao: 1, inicio: {} }), AVISO_PARTIDA_ANTIGA],
    ["sem a versão do jogo", JSON.stringify({ versao: 2, semente: 1, dificuldade: "normal", acoes: [] }), AVISO_PARTIDA_ANTIGA],
    ["campo a mais", salvo({ x: 1 }), AVISO_PARTIDA_DANIFICADA],
    ["ação que não vale", salvo({ acoes: [{ tipo: "avancar" }] }), AVISO_PARTIDA_DANIFICADA],
    ["dificuldade em desenvolvimento", salvo({ dificuldade: "apertada" }), AVISO_PARTIDA_DANIFICADA],
  ])("%s: jogo novo com aviso, sem apagar nada em silêncio", (_nome, texto, aviso) => {
    expect(lerPartida({ texto }, ROTEIRO_DE_TESTE)).toEqual({ partida: null, aviso });
  });
});
