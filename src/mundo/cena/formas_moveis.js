// Formas simples dos móveis e eletrodomésticos, em três níveis com a mesma
// pegada: o 1 gasto e amarelado, o 2 novo e o 3 caprichado. A frente é +z.
import { bloco, cilindro, esfera, grupo, tubo } from "./pecas.js";

export function geladeira([l, a, p], nivel) {
  if (nivel === 1) {
    const corpo = bloco("eletro-velho", [l, a - 0.05, p - 0.04], [0, 0.05, -0.02], 0.12);
    const porta = bloco("eletro-velho", [l - 0.04, a * 0.62, 0.05], [0.015, 0.1, p / 2 - 0.04], 0.06);
    porta.rotation.y = 0.04;
    return grupo([
      corpo,
      porta,
      bloco("eletro-velho-sombra", [l - 0.1, 0.03, 0.04], [0, a * 0.7, p / 2 - 0.03], 0.01),
      tubo("carvao", [l / 2 - 0.12, a * 0.75, p / 2], [l / 2 - 0.12, a * 0.88, p / 2], 0.025),
      tubo("carvao", [l / 2 - 0.12, a * 0.4, p / 2 + 0.01], [l / 2 - 0.12, a * 0.6, p / 2 + 0.01], 0.025),
      bloco("eletro-velho-sombra", [l - 0.1, 0.05, p - 0.1], [0, 0, 0], 0.02),
      bloco("madeira-escura", [0.1, 0.04, 0.1], [l / 2 - 0.1, 0, p / 2 - 0.1], 0.01),
    ]);
  }
  const duplex = nivel === 3;
  const partes = [
    bloco("eletro-novo", [l, a - 0.04, p - 0.05], [0, 0.04, -0.025], 0.05),
    bloco("eletro-novo-sombra", [l - 0.06, 0.04, p - 0.06], [0, 0, 0], 0.01),
    bloco("eletro-novo-sombra", duplex ? [0.02, a - 0.12, 0.03] : [l - 0.06, 0.02, 0.03], duplex ? [0, 0.08, p / 2 - 0.02] : [0, a * 0.66, p / 2 - 0.02], 0.005),
  ];
  if (duplex) {
    partes.push(
      tubo("eletro-novo-sombra", [-0.06, a * 0.35, p / 2 + 0.01], [-0.06, a * 0.75, p / 2 + 0.01], 0.022),
      tubo("eletro-novo-sombra", [0.06, a * 0.35, p / 2 + 0.01], [0.06, a * 0.75, p / 2 + 0.01], 0.022),
      bloco("carvao", [0.18, 0.28, 0.03], [-0.17, a * 0.55, p / 2 - 0.01], 0.03),
      bloco("azul", [0.1, 0.03, 0.035], [-0.17, a * 0.55 + 0.22, p / 2 - 0.01], 0.01),
    );
  } else {
    partes.push(
      tubo("eletro-novo-sombra", [l / 2 - 0.1, a * 0.72, p / 2 + 0.005], [l / 2 - 0.1, a * 0.86, p / 2 + 0.005], 0.022),
      tubo("eletro-novo-sombra", [l / 2 - 0.1, a * 0.36, p / 2 + 0.005], [l / 2 - 0.1, a * 0.58, p / 2 + 0.005], 0.022),
      bloco("azul", [0.14, 0.03, 0.03], [-l / 2 + 0.14, a * 0.9, p / 2 - 0.01], 0.01),
    );
  }
  return grupo(partes);
}

export function fogao([l, a, p], nivel) {
  if (nivel === 1) {
    return grupo([
      bloco("madeira", [l, 0.06, p], [0, 0.6, 0], 0.02),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => tubo("madeira-escura", [sx * (l / 2 - 0.05), 0.02, sz * (p / 2 - 0.05)], [sx * (l / 2 - 0.05), 0.62, sz * (p / 2 - 0.05)], 0.025)),
      bloco("eletro-velho", [l * 0.8, 0.12, p * 0.55], [0, 0.66, 0], 0.03),
      cilindro("carvao", 0.08, 0.04, [-0.12, 0.78, 0]),
      cilindro("carvao", 0.08, 0.04, [0.12, 0.78, 0]),
      bloco("eletro-velho-sombra", [l * 0.7, 0.06, 0.04], [0, 0.82, p / 2 - 0.08], 0.015),
      bloco("laranja", [0.2, 0.28, 0.2], [0, 0, 0], 0.06),
      cilindro("pedra", 0.1, 0.12, [0.12, 0.82, 0]),
    ]);
  }
  const corpo = nivel === 3 ? "eletro-novo" : "eletro-novo-sombra";
  const bocas = nivel === 3 ? [[-0.15, -0.12], [0.15, -0.12], [0, 0], [-0.15, 0.12], [0.15, 0.12]] : [[-0.13, -0.11], [0.13, -0.11], [-0.13, 0.11], [0.13, 0.11]];
  return grupo([
    bloco(corpo, [l, a - 0.1, p - 0.04], [0, 0.04, 0], 0.04),
    bloco("carvao", [l - 0.04, 0.04, p - 0.06], [0, a - 0.06, 0], 0.02),
    ...bocas.map(([x, z]) => cilindro("pedra", 0.065, 0.03, [x, a - 0.03, z])),
    bloco("carvao", [l - 0.14, a * 0.38, 0.03], [0, 0.18, p / 2 - 0.02], 0.03),
    tubo(nivel === 3 ? "azul" : "pedra", [-l / 2 + 0.1, a * 0.64, p / 2 + 0.01], [l / 2 - 0.1, a * 0.64, p / 2 + 0.01], 0.015),
    ...[-0.18, -0.06, 0.06, 0.18].map((x) => cilindro("carvao", 0.025, 0.03, [x, a * 0.74, p / 2 - 0.02])),
    bloco("carvao", [l - 0.06, 0.04, p - 0.08], [0, 0, 0], 0.01),
  ]);
}

function cadeira(cor, [x, z], giro, { encosto = 0.9, almofada = null } = {}) {
  const partes = [
    bloco(cor, [0.42, 0.05, 0.4], [0, 0.42, 0], 0.02),
    bloco(cor, [0.42, encosto - 0.47, 0.05], [0, 0.47, -0.18], 0.02),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => tubo(cor, [sx * 0.17, 0.02, sz * 0.16], [sx * 0.17, 0.42, sz * 0.16], 0.022)),
  ];
  if (almofada) partes.push(bloco(almofada, [0.36, 0.05, 0.34], [0, 0.47, 0.02], 0.025));
  return grupo(partes, { pos: [x, 0, z], rotY: giro });
}

export function mesa([l, a, p], nivel) {
  if (nivel === 1) {
    return grupo([
      bloco("bege", [l, 0.015, p], [0, 0, 0], 0.01),
      bloco("madeira-clara", [0.8, 0.05, 0.6], [0, 0.7, 0], 0.03),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => tubo("madeira-clara", [sx * 0.34, 0.02, sz * 0.24], [sx * 0.34, 0.7, sz * 0.24], 0.025)),
      cilindro("madeira", 0.17, 0.45, [-0.6, 0, 0.1]),
      cilindro("madeira", 0.17, 0.45, [0.6, 0, -0.1]),
      cilindro("agua-clara", 0.05, a - 0.75, [0.18, 0.75, 0.05], { lados: 10 }),
    ]);
  }
  const madeira = nivel === 3 ? "madeira-escura" : "madeira";
  const almofada = nivel === 3 ? "azul" : null;
  const partes = [
    bloco(madeira, [1.0, 0.06, 0.7], [0, 0.72, 0], 0.03),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => tubo(madeira, [sx * 0.44, 0.02, sz * 0.29], [sx * 0.44, 0.72, sz * 0.29], 0.03)),
    cadeira(madeira, [0, -p / 2 + 0.2], 0, { almofada }),
    cadeira(madeira, [0, p / 2 - 0.2], 180, { almofada }),
    cadeira(madeira, [-l / 2 + 0.2, 0], 90, { almofada }),
    cadeira(madeira, [l / 2 - 0.2, 0], -90, { almofada }),
  ];
  if (nivel === 3) partes.push(bloco("lilas", [l, 0.015, p], [0, 0, 0], 0.01), cilindro("branco-quente", 0.06, 0.12, [0, 0.78, 0]), esfera("vermelho", 0.05, [0, 0.9, 0]), esfera("amarelo", 0.045, [0.05, 0.88, 0.03]));
  return grupo(partes);
}

export function cama([l, a, p], nivel) {
  if (nivel === 1) {
    const colchao = bloco("bege", [l - 0.1, 0.2, p - 0.2], [0, 0.12, 0.08], 0.08);
    return grupo([
      bloco("madeira", [l, 0.12, p - 0.1], [0, 0, 0.05], 0.02),
      colchao,
      bloco("lilas", [l - 0.2, 0.06, (p - 0.2) * 0.55], [0.03, 0.3, 0.3], 0.04),
      bloco("creme", [0.5, 0.1, 0.3], [-0.2, 0.32, -p / 2 + 0.35], 0.05),
      ...[-0.45, -0.15, 0.15, 0.45].map((x) => bloco("madeira", [0.22, a, 0.06], [x, 0, -p / 2 + 0.03], 0.02)),
    ]);
  }
  const madeira = nivel === 3 ? "madeira-escura" : "madeira";
  const coberta = nivel === 3 ? "azul-escuro" : "azul";
  const partes = [
    bloco(madeira, [l, 0.25, p - 0.06], [0, 0.02, 0.03], 0.04),
    bloco("branco-quente", [l - 0.1, 0.16, p - 0.18], [0, 0.27, 0.06], 0.07),
    bloco(coberta, [l - 0.06, 0.06, (p - 0.2) * 0.6], [0, 0.4, 0.3], 0.04),
    bloco("branco-quente", [0.5, 0.09, 0.3], [-0.3, 0.43, -p / 2 + 0.3], 0.045),
    bloco("branco-quente", [0.5, 0.09, 0.3], [0.3, 0.43, -p / 2 + 0.3], 0.045),
    bloco(nivel === 3 ? "rosa" : madeira, [l, a, 0.1], [0, 0, -p / 2 + 0.05], nivel === 3 ? 0.05 : 0.03),
  ];
  if (nivel === 3) partes.push(bloco("amarelo", [l - 0.04, 0.03, 0.18], [0, 0.46, 0.25], 0.015));
  return grupo(partes);
}

export function sofa([l, a, p], nivel) {
  const cor = ["bege", "azul", "azul-escuro"][nivel - 1];
  const assento = bloco(cor, [l - 0.3, 0.16, p - 0.25], [0, 0.22, 0.1], 0.07);
  const partes = [
    bloco(cor, [l, 0.22, p], [0, 0.06, 0], 0.06),
    assento,
    bloco(cor, [l - 0.1, a - 0.26, 0.22], [0, 0.26, -p / 2 + 0.11], 0.08),
    bloco(cor, [0.18, 0.4, p], [-l / 2 + 0.09, 0.06, 0], 0.08),
    bloco(cor, [0.18, 0.4, p], [l / 2 - 0.09, 0.06, 0], 0.08),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => cilindro(nivel === 1 ? "madeira-escura" : "madeira", 0.035, 0.06, [sx * (l / 2 - 0.1), 0, sz * (p / 2 - 0.1)])),
  ];
  if (nivel === 1) {
    assento.rotation.z = 0.03;
    partes.push(bloco("terra", [0.24, 0.02, 0.2], [0.35, 0.38, 0.12], 0.01));
  }
  if (nivel === 3) {
    const a1 = bloco("amarelo", [0.4, 0.34, 0.12], [-0.5, 0.38, -0.12], 0.06);
    const a2 = bloco("rosa", [0.4, 0.34, 0.12], [0.5, 0.38, -0.12], 0.06);
    a1.rotation.z = 0.15;
    a2.rotation.z = -0.15;
    partes.push(a1, a2);
  }
  return grupo(partes);
}
