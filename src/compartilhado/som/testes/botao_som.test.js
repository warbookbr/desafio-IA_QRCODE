// Sons, etapa 1, critério 4: botão de som acessível, com um DOM falso mínimo.
// O teclado (Enter e Espaço) vem do <button> nativo, que dispara "click"; a
// conferência no Chromium está no plano.
import { describe, expect, it } from "vitest";
import { montarBotaoSom } from "../interface/botao_som.js";
import { criarMotorDeSom } from "../motor.js";
import { criarArmazenamentoFalso, criarFabricaDeAudioFalso } from "./audio_falso.js";

function criarDocumentoFalso() {
  const criarElemento = (tagName) => {
    const atributos = new Map();
    const ouvintes = new Map();
    const elemento = {
      tagName: tagName.toUpperCase(),
      filhos: [],
      textContent: "",
      className: "",
      setAttribute: (nome, valor) => atributos.set(nome, String(valor)),
      getAttribute: (nome) => (atributos.has(nome) ? atributos.get(nome) : null),
      addEventListener: (tipo, funcao) => ouvintes.set(tipo, [...(ouvintes.get(tipo) ?? []), funcao]),
      append: (...filhos) => elemento.filhos.push(...filhos),
      disparar: (tipo) => (ouvintes.get(tipo) ?? []).forEach((funcao) => funcao({ type: tipo })),
    };
    return elemento;
  };
  return { createElement: criarElemento, corpo: criarElemento("body") };
}

/** Nome acessível: o texto dos filhos que não estão escondidos do leitor de tela. */
function nomeAcessivel(elemento) {
  if (elemento.getAttribute?.("aria-label")) return elemento.getAttribute("aria-label");
  if (typeof elemento === "string") return elemento;
  if (elemento.getAttribute?.("aria-hidden") === "true") return "";
  return (elemento.textContent + elemento.filhos.map(nomeAcessivel).join("")).trim();
}

function montar() {
  const documento = criarDocumentoFalso();
  const audio = criarFabricaDeAudioFalso();
  const motor = criarMotorDeSom({ criarContexto: audio.criarContexto, armazenamento: criarArmazenamentoFalso() });
  const botao = montarBotaoSom(documento.corpo, motor, documento);
  return { audio, botao, documento, motor };
}

const textoNaTela = (botao) => botao.filhos.map((f) => (typeof f === "string" ? f : f.textContent)).join("");

describe("botão de som", () => {
  it("é um button nativo, na página, com nome acessível Som e estado desligado", () => {
    const { botao, documento } = montar();
    expect(documento.corpo.filhos).toContain(botao);
    expect(botao.tagName).toBe("BUTTON");
    expect(botao.getAttribute("type")).toBe("button");
    expect(nomeAcessivel(botao)).toBe("Som");
    expect(botao.getAttribute("aria-pressed")).toBe("false");
    expect(textoNaTela(botao)).toContain("desligado");
  });

  it("o clique (ou Enter e Espaço no button nativo) liga, toca a bolha e anuncia o estado", () => {
    const { audio, botao, motor } = montar();
    botao.disparar("click");
    expect(motor.ligado).toBe(true);
    expect(botao.getAttribute("aria-pressed")).toBe("true");
    expect(textoNaTela(botao)).toContain("ligado");
    expect(nomeAcessivel(botao)).toBe("Som");
    expect(audio.contextos[0].iniciadas.length).toBeGreaterThan(0);
  });

  it("o segundo clique desliga sem tocar nada novo", () => {
    const { audio, botao, motor } = montar();
    botao.disparar("click");
    const iniciadas = audio.contextos[0].iniciadas.length;
    botao.disparar("click");
    expect(motor.ligado).toBe(false);
    expect(botao.getAttribute("aria-pressed")).toBe("false");
    expect(textoNaTela(botao)).toContain("desligado");
    expect(audio.contextos[0].iniciadas).toHaveLength(iniciadas);
  });

  it("acompanha o motor quando o estado muda por fora do botão", () => {
    const { botao, motor } = montar();
    motor.ligar();
    expect(botao.getAttribute("aria-pressed")).toBe("true");
  });
});
