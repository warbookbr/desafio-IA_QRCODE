// Formas simples das vizinhas: uma casa simples e dois sobrados chiques, cada
// peça com o próprio lote (grama, cerca, piscina e jardim).
import { ConeGeometry, Mesh } from "three";
import { material } from "./materiais.js";
import { telhadoDuasAguas } from "./formas_casa.js";
import { bloco, cilindro, esfera, grupo } from "./pecas.js";

function arvorezinha(x, z, altura, cor = "folha") {
  return [cilindro("madeira-escura", 0.16, altura * 0.45, [x, 0, z], { lados: 8 }), esfera(cor, altura * 0.28, [x, altura * 0.68, z], [1, 1.1, 1], 10)];
}

function janelas(x0, x1, y, z, cor = "agua-clara", largura = 0.9, altura = 0.9) {
  const lista = [];
  for (let x = x0; x <= x1 + 1e-6; x += largura * 2) lista.push(bloco(cor, [largura, altura, 0.06], [x, y, z], 0.03));
  return lista;
}

export function vizinhaSimples([l, a, p]) {
  const telhado = telhadoDuasAguas([8.6, 1.7, 6.8], { cor: "telha-escura", escura: "terra", parede: "rosa" });
  telhado.position.set(0, 2.8, -2);
  return grupo([
    bloco("grama-clara", [l, 0.04, p], [0, 0, 0], 0.02),
    bloco("pedra", [8.2, 0.1, 6.2], [0, 0.04, -2], 0.02),
    bloco("rosa", [8, 2.66, 6], [0, 0.14, -2], 0.05),
    bloco("madeira", [1, 2, 0.08], [-1.5, 0.14, 1.0], 0.03),
    ...janelas(1, 3, 1.1, 1.0),
    telhado,
    bloco("pedra-clara", [1.1, 0.05, 6.8], [-1.5, 0.04, 4.6], 0.02),
    ...[-1, 1].flatMap((lado) => [bloco("madeira-clara", [7.4, 0.08, 0.06], [lado * 4.95, 0.5, p / 2 - 0.1], 0.02), bloco("madeira-clara", [7.4, 0.08, 0.06], [lado * 4.95, 0.25, p / 2 - 0.1], 0.02)]),
    ...arvorezinha(5.5, -5, a * 0.75),
    bloco("terra", [3, 0.12, 1.2], [5, 0.04, 2.5], 0.03),
  ]);
}

function piscina(x, z, l, p) {
  return [bloco("pedra-clara", [l + 1.4, 0.14, p + 1.4], [x, 0.04, z], 0.06), bloco("agua", [l, 0.06, p], [x, 0.14, z], 0.1)];
}

export function vizinhaChique1([l, a, p]) {
  return grupo([
    bloco("grama", [l, 0.04, p], [0, 0, 0], 0.02),
    bloco("branco-quente", [11, 3, 7], [-2, 0.04, -4], 0.06),
    bloco("madeira", [4, 2.6, 0.1], [-5.4, 0.3, -0.48], 0.04),
    bloco("carvao", [11.6, 0.22, 7.6], [-2, 3.04, -4], 0.05),
    bloco("branco-quente", [8, 2.8, 6.5], [-3.4, 3.26, -4.3], 0.06),
    bloco("carvao", [8.6, 0.28, 7.1], [-3.4, 6.06, -4.3], 0.05),
    bloco("agua-clara", [5, 1.8, 0.08], [0.6, 0.6, -0.48], 0.05),
    ...janelas(-6, -0.8, 4.0, -1.02, "agua-clara", 1.3, 1.4),
    ...piscina(4.6, 5, 5, 2.6),
    bloco("pedra", [3.2, 0.06, 6], [-6, 0.04, 8], 0.02),
    bloco("folha-escura", [l - 0.4, 0.9, 0.6], [0, 0.04, -p / 2 + 0.3], 0.25),
    ...arvorezinha(7.2, -7, a),
    ...arvorezinha(-8.2, 4, a * 0.8, "folha-escura"),
    ...[-2, 0.5, 3].map((x) => esfera("folha", 0.45, [x, 0.4, 1.2], [1, 0.8, 1], 8)),
  ]);
}

export function vizinhaChique2([l, a, p]) {
  const cobertura = new Mesh(new ConeGeometry(6.6, 1.3, 4, 1), material("telha"));
  cobertura.rotation.y = Math.PI / 4;
  cobertura.scale.set(1.25, 1, 0.85);
  cobertura.position.set(1.5, 6.34 + 0.65, -4);
  return grupo([
    bloco("grama", [l, 0.04, p], [0, 0, 0], 0.02),
    bloco("creme", [10, 6.3, 7.4], [1.5, 0.04, -4], 0.06),
    bloco("bege", [10.4, 0.2, 7.8], [1.5, 3.1, -4], 0.04),
    cobertura,
    bloco("madeira-escura", [1.4, 2.4, 0.1], [1.5, 0.04, -0.27], 0.04),
    ...janelas(-2.5, 5.5, 1.0, -0.27, "agua-clara", 1, 1.3).flatMap((j) => [j, bloco("azul-escuro", [0.25, 1.3, 0.08], [j.position.x - 0.65, 1.0, -0.25], 0.03)]),
    ...janelas(-2.5, 5.5, 4.2, -0.27, "agua-clara", 1, 1.3),
    bloco("azul-escuro", [4, 0.1, 1.6], [1.5, 3.0, 0.5], 0.04),
    ...piscina(-4.5, 5.5, 3.6, 4.4),
    bloco("pedra-clara", [1.6, 0.06, 7.4], [1.5, 0.04, 7.3], 0.02),
    ...[-1, 1].map((lado) => bloco("folha", [l / 2 - 1.2, 1.1, 0.7], [lado * (l / 4 + 0.6), 0.04, p / 2 - 0.4], 0.3)),
    ...arvorezinha(-7.5, -7.5, a, "folha-escura"),
    ...arvorezinha(7.8, -2, a * 0.85),
    ...arvorezinha(7.8, 4.5, a * 0.7, "folha-escura"),
  ]);
}
