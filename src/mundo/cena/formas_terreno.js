// Formas simples do terreno do lote (cena v3 do Modelar): placa de grama de
// 2 x 2 m, tufo de grama alta, placa de terreno baldio, caminho de pedra com
// curva (da porta ao portão), árvore seca e portão de carro de 3 m.
import { criarAleatorio } from "../../compartilhado/regras/aleatorio.js";
import { bloco, cilindro, esfera, grupo, tubo } from "./pecas.js";

function sementeDe(texto) {
  let h = 2166136261;
  for (const letra of texto) h = Math.imul(h ^ letra.charCodeAt(0), 16777619);
  return h | 0;
}

export function placaDeGrama([l, a, p]) {
  return grupo([bloco("grama", [l - 0.02, a, p - 0.02], [0, 0, 0], 0.02), bloco("grama-clara", [l * 0.3, 0.01, p * 0.22], [l * 0.18, a, -p * 0.2], 0.01)]);
}

/** Tufo de grama alta: três a cinco folhas pontudas (cones achatados). */
export function gramaAlta([l, a, p], _nivel, { id = "grama-alta" } = {}) {
  const sorte = criarAleatorio(sementeDe(id));
  const folhas = [];
  const quantas = 3 + Math.floor(sorte.proximo() * 3);
  for (let i = 0; i < quantas; i++) {
    const angulo = (i / quantas) * Math.PI * 2 + sorte.proximo();
    const x = Math.cos(angulo) * l * 0.22;
    const z = Math.sin(angulo) * p * 0.22;
    const altura = a * (0.65 + sorte.proximo() * 0.35);
    folhas.push(cilindro(i % 2 ? "grama-clara" : "grama", 0.06, altura, [x, 0, z], { lados: 5, chanfro: 0.01 }));
    folhas.push(esfera(i % 2 ? "grama-clara" : "grama", 0.05, [x, altura, z], [1, 1.6, 1], 4));
  }
  return grupo(folhas);
}

/** Placa de terra batida com pedrinhas e um graveto: a área do lote que ainda não é do jogador. */
export function terrenoBaldio([l, a, p], _nivel, { id = "baldio" } = {}) {
  const sorte = criarAleatorio(sementeDe(id));
  const partes = [bloco("bege", [l - 0.02, a * 0.6, p - 0.02], [0, 0, 0], 0.02)];
  for (let i = 0; i < 4; i++) partes.push(esfera("pedra", 0.08, [(sorte.proximo() - 0.5) * l * 0.8, a * 0.6, (sorte.proximo() - 0.5) * p * 0.8], [1.3, 0.6, 1], 6));
  partes.push(tubo("madeira-clara", [-l * 0.2, a * 0.7, p * 0.1], [l * 0.15, a * 0.7, p * 0.25], 0.025));
  return grupo(partes);
}

/**
 * Caminho de pedras da porta ao portão: reto saindo da porta e com uma curva
 * suave para +x no fim. Medidas locais do encaixe (largura l, comprimento p).
 */
export function caminhoCurvo([l, a, p]) {
  const pedras = [];
  const passos = 11;
  const desvio = l - 0.7;
  for (let i = 0; i < passos; i++) {
    const t = i / (passos - 1);
    const z = -p / 2 + 0.3 + t * (p - 0.6);
    const curva = t < 0.45 ? 0 : (1 - Math.cos(((t - 0.45) / 0.55) * Math.PI)) / 2;
    const x = -l / 2 + 0.35 + curva * desvio;
    pedras.push(bloco(i % 3 === 1 ? "pedra" : "pedra-clara", [0.7, a, 0.55], [x, 0, z], 0.03));
  }
  return grupo(pedras);
}

export function arvoreSeca([l, a, p]) {
  return grupo([
    cilindro("madeira-escura", 0.14, a * 0.62, [0, 0, 0], { lados: 8 }),
    tubo("madeira", [0, a * 0.5, 0], [-l * 0.45, a * 0.95, p * 0.1], 0.06),
    tubo("madeira", [0, a * 0.58, 0], [l * 0.45, a * 0.88, -p * 0.2], 0.05),
    tubo("madeira-clara", [0, a * 0.62, 0], [l * 0.05, a - 0.04, p * 0.45], 0.045),
    tubo("madeira-clara", [-l * 0.2, a * 0.7, p * 0.04], [-l * 0.3, a * 0.98, -p * 0.45], 0.035),
  ]);
}

/** Portão de carro: duas folhas de ripas com mão-francesa, na cor do portão de pedestre. */
export function portaoCarro([l, a, p]) {
  const partes = [bloco("azul-escuro", [0.1, a, p], [-l / 2 + 0.05, 0, 0], 0.03), bloco("azul-escuro", [0.1, a, p], [l / 2 - 0.05, 0, 0], 0.03), bloco("azul-escuro", [0.06, a - 0.1, p], [0, 0, 0], 0.02)];
  for (const lado of [-1, 1]) {
    const centro = (lado * l) / 4;
    partes.push(bloco("azul", [l / 2 - 0.16, 0.07, 0.05], [centro, 0.15, 0], 0.02), bloco("azul", [l / 2 - 0.16, 0.07, 0.05], [centro, a - 0.2, 0], 0.02));
    for (let i = 0; i < 6; i++) partes.push(bloco("azul", [0.12, a - 0.14, 0.04], [centro + (i - 2.5) * 0.22, 0.04, 0.02], 0.04));
    partes.push(tubo("azul-escuro", [centro - lado * (l / 4 - 0.12), 0.2, -0.02], [centro + lado * (l / 4 - 0.12), a - 0.22, -0.02], 0.025));
  }
  return grupo(partes);
}
