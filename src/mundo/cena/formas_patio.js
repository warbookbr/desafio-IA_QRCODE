// Formas simples do pátio e da rua: grama, cerca (três níveis), canto, portão,
// caminho, canteiros, carro, árvore, arbusto, calçada e rua.
import { criarAleatorio } from "../../compartilhado/regras/aleatorio.js";
import { bloco, cilindro, esfera, grupo, tubo } from "./pecas.js";

/** Semente inteira a partir do id, para as tábuas tortas não mudarem entre recargas. */
function sementeDe(texto) {
  let h = 2166136261;
  for (const letra of texto) h = Math.imul(h ^ letra.charCodeAt(0), 16777619);
  return h | 0;
}

export function patio([l, a, p], _nivel, { id = "patio" } = {}) {
  const sorte = criarAleatorio(sementeDe(id));
  const partes = [bloco("grama", [l, 0.04, p], [0, 0, 0], 0.02)];
  // Tufos de grama nas bordas do lote, longe da casa, do caminho e do carro.
  for (let i = 0; i < 46; i++) {
    const x = (sorte.proximo() - 0.5) * (l - 1.2);
    const z = (sorte.proximo() - 0.5) * (p - 1.2);
    const livre = !(x < -0.4 && x > -8.6 && z < -0.9) && Math.abs(x + 2.5) > 1 && !(x > 5.6 && z > 0.6) && !(x > 1.6 && x < 4.8 && z < -2);
    if (livre) partes.push(esfera(i % 3 === 0 ? "grama-clara" : "folha", 0.14, [x, 0.04, z], [1, (a - 0.04) / 0.14, 1], 6));
  }
  partes.push(esfera("folha", 0.14, [-l / 2 + 0.5, 0.04, p / 2 - 0.5], [1, (a - 0.04) / 0.14, 1], 6));
  return grupo(partes);
}

/** Módulo de cerca: 1 com tábuas tortas e cor gasta, 2 reta e pintada, 3 com acabamento fino. */
export function cerca([l, a, p], nivel, { id = "cerca" } = {}) {
  const sorte = criarAleatorio(sementeDe(id));
  const partes = [];
  if (nivel === 1) {
    for (const x of [-0.33, 0, 0.33]) {
      const altura = a - 0.06 - sorte.proximo() * 0.12;
      const tabua = bloco(sorte.proximo() < 0.5 ? "madeira" : "bege", [0.2, altura, 0.04], [x, 0, 0], 0.02);
      tabua.rotation.z = (sorte.proximo() - 0.5) * 0.18;
      partes.push(tabua);
    }
    for (const y of [0.18, 0.46]) {
      const travessa = bloco("madeira-escura", [l, 0.07, 0.04], [0, y, -p / 2 + 0.02], 0.015);
      travessa.rotation.z = (sorte.proximo() - 0.5) * 0.06;
      partes.push(travessa);
    }
    partes.push(bloco("madeira", [0.05, a, 0.05], [l / 2 - 0.03, 0, 0], 0.015));
    return grupo(partes);
  }
  const tabuas = nivel === 3 ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.375, -0.125, 0.125, 0.375];
  for (const x of tabuas) {
    partes.push(bloco("branco-quente", [0.13, a - (nivel === 3 ? 0.1 : 0.02), 0.045], [x, 0, 0], 0.05));
    if (nivel === 3) partes.push(esfera("branco-quente", 0.05, [x, a - 0.05, 0]));
  }
  for (const y of [0.18, 0.5]) partes.push(bloco(nivel === 3 ? "creme" : "branco-quente", [l, 0.07, 0.04], [0, y, -p / 2 + 0.02], 0.02));
  if (nivel === 3) partes.push(bloco("pedra-clara", [l, 0.08, p], [0, 0, 0], 0.03));
  return grupo(partes);
}

export function cercaCanto([l, a, p], nivel) {
  const cor = nivel === 1 ? "madeira" : "branco-quente";
  const partes = [bloco(cor, [l, a - (nivel === 1 ? 0 : 0.06), p], [0, 0, 0], 0.03)];
  if (nivel === 2) partes.push(bloco("creme", [l, 0.06, p], [0, a - 0.06, 0], 0.025));
  if (nivel === 3) partes.push(esfera("creme", l * 0.42, [0, a - 0.06, 0]), bloco("pedra-clara", [l, 0.1, p], [0, 0, 0], 0.03));
  return grupo(partes);
}

export function portao([l, a, p]) {
  const partes = [
    bloco("azul-escuro", [0.08, a, p], [-l / 2 + 0.04, 0, 0], 0.03),
    bloco("azul-escuro", [0.08, a, p], [l / 2 - 0.04, 0, 0], 0.03),
    bloco("azul", [l - 0.1, 0.07, 0.05], [0, 0.15, 0], 0.02),
    bloco("azul", [l - 0.1, 0.07, 0.05], [0, a - 0.2, 0], 0.02),
    ...[-0.27, -0.09, 0.09, 0.27].map((x) => bloco("azul", [0.12, a - 0.12, 0.04], [x, 0.04, 0.02], 0.04)),
  ];
  const diagonal = tubo("azul-escuro", [-l / 2 + 0.12, 0.2, -0.02], [l / 2 - 0.12, a - 0.22, -0.02], 0.025);
  partes.push(diagonal);
  return grupo(partes);
}

export function caminho([l, a, p]) {
  const pedras = [];
  const passos = 9;
  for (let i = 0; i < passos; i++) {
    const z = -p / 2 + 0.38 + (i * (p - 0.76)) / (passos - 1);
    const x = i % 2 === 0 ? -0.12 : 0.12;
    pedras.push(bloco(i % 3 === 1 ? "pedra" : "pedra-clara", [0.8, a, 0.62], [x, 0, z], 0.03));
  }
  pedras.push(bloco("pedra-clara", [l, a * 0.6, 0.4], [0, 0, p / 2 - 0.2], 0.03), bloco("pedra-clara", [l, a * 0.6, 0.4], [0, 0, -p / 2 + 0.2], 0.03));
  return grupo(pedras);
}

export function canteiro([l, a, p], _nivel, { horta = false } = {}) {
  const borda = horta ? 0.3 : a;
  const partes = [
    bloco("madeira", [l, borda, 0.1], [0, 0, p / 2 - 0.05], 0.03),
    bloco("madeira", [l, borda, 0.1], [0, 0, -p / 2 + 0.05], 0.03),
    bloco("madeira", [0.1, borda, p - 0.2], [l / 2 - 0.05, 0, 0], 0.03),
    bloco("madeira", [0.1, borda, p - 0.2], [-l / 2 + 0.05, 0, 0], 0.03),
    bloco("terra", [l - 0.2, borda - 0.06, p - 0.2], [0, 0, 0], 0.03),
  ];
  if (horta) {
    for (const z of [-0.3, 0, 0.3]) {
      for (let i = 0; i < 5; i++) {
        const x = -0.84 + i * 0.42;
        const alto = (i + Math.round(z * 10)) % 2 === 0;
        partes.push(esfera(alto ? "folha" : "grama-clara", 0.13, [x, borda + 0.06, z], [1, alto ? (a - borda - 0.06) / 0.13 : 0.9, 1], 8));
        if (z === 0 && i % 2 === 1) partes.push(esfera("vermelho", 0.05, [x + 0.08, borda + 0.12, z + 0.08]));
      }
    }
  } else {
    for (const z of [-0.3, 0, 0.3]) partes.push(bloco("terra", [l - 0.4, 0.04, 0.12], [0, a - 0.06, z], 0.02));
  }
  return grupo(partes);
}

export function carro([l, a, p]) {
  const roda = (x, z) => {
    const r = cilindro("carvao", 0.32, 0.22, [0, 0, 0], { lados: 18, chanfro: 0.06 });
    r.rotation.z = Math.PI / 2;
    r.position.set(x + 0.11, 0.32, z);
    const calota = cilindro("pedra-clara", 0.14, 0.24, [0, 0, 0], { lados: 12 });
    calota.rotation.z = Math.PI / 2;
    calota.position.set(x + 0.12, 0.32, z);
    return [r, calota];
  };
  return grupo([
    bloco("amarelo", [l, 0.55, p - 0.1], [0, 0.28, 0], 0.16),
    bloco("creme", [l - 0.2, 0.52, 1.9], [0, 0.8, -0.25], 0.2),
    bloco("agua-clara", [l - 0.16, 0.34, 1.6], [0, 0.88, -0.22], 0.12),
    bloco("creme", [l - 0.24, 0.1, 1.95], [0, a - 0.1, -0.25], 0.05),
    bloco("pedra-clara", [l - 0.1, 0.14, 0.12], [0, 0.3, p / 2 - 0.06], 0.05),
    bloco("pedra-clara", [l - 0.1, 0.14, 0.12], [0, 0.3, -p / 2 + 0.06], 0.05),
    esfera("branco-quente", 0.09, [-0.52, 0.62, p / 2 - 0.08]),
    esfera("branco-quente", 0.09, [0.52, 0.62, p / 2 - 0.08]),
    esfera("vermelho", 0.07, [-0.55, 0.62, -p / 2 + 0.07]),
    esfera("vermelho", 0.07, [0.55, 0.62, -p / 2 + 0.07]),
    ...roda(-l / 2 + 0.11, 1.15),
    ...roda(l / 2 - 0.11, 1.15),
    ...roda(-l / 2 + 0.11, -1.15),
    ...roda(l / 2 - 0.11, -1.15),
  ]);
}

export function arvore([l, a]) {
  const r = l / 2;
  return grupo([
    cilindro("madeira-escura", 0.2, a * 0.5, [0, 0, 0], { lados: 10 }),
    esfera("folha", r * 0.85, [0, a - r * 0.85, 0], [1, 1, 1], 14),
    esfera("folha-escura", r * 0.62, [-r * 0.38, a * 0.55, r * 0.3], [1, 0.9, 1], 12),
    esfera("folha", r * 0.6, [r * 0.38, a * 0.52, -r * 0.3], [1, 0.9, 1], 12),
    esfera("folha-escura", r * 0.5, [r * 0.3, a * 0.62, r * 0.45], [1, 0.9, 1], 10),
  ]);
}

export function arbusto([l, a]) {
  const r = l / 2;
  return grupo([
    esfera("folha", r * 0.75, [0, r * 0.7, 0], [1, (a - 0.05) / (r * 1.45), 1], 10),
    esfera("folha-escura", r * 0.55, [-r * 0.35, r * 0.5, r * 0.3], [1, 0.9, 1], 8),
    esfera("folha", r * 0.5, [r * 0.4, r * 0.45, -r * 0.2], [1, 0.9, 1], 8),
  ]);
}

export function calcada([l, a, p]) {
  return grupo([bloco("pedra-clara", [l / 2 - 0.03, a, p], [-l / 4, 0, 0], 0.03), bloco("pedra-clara", [l / 2 - 0.03, a, p], [l / 4, 0, 0], 0.03), bloco("pedra", [l, a * 0.8, 0.14], [0, 0, p / 2 - 0.07], 0.03)]);
}

export function rua([l, a, p]) {
  return grupo([bloco("asfalto", [l, a * 0.7, p], [0, 0, 0], 0.01), bloco("amarelo", [l * 0.45, a * 0.3, 0.14], [0, a * 0.7, 0], 0.02)]);
}
