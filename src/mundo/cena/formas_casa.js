// Formas simples da casa do jogador: casa (piso, paredes, banheiro e bancada),
// fachada, telhado, portas, janelas e rodapé. Medidas locais da casa (ver
// dados/casa-interior.json); a parede interna e o piso usam os materiais de
// nível da casa.
import { ExtrudeGeometry, Mesh, Shape } from "three";
import { materialDeNivel, material } from "./materiais.js";
import { bloco, cilindro, esfera, grupo, tubo } from "./pecas.js";

export function casa(_tamanho, _nivel, { niveis = {} } = {}) {
  const parede = materialDeNivel("parede-interna", niveis["parede-interna"] ?? 1);
  const piso = materialDeNivel("piso", niveis.piso ?? 1);
  const partes = [
    // O piso fica acima das placas de grama do lote (0,16 m), que passam por baixo da casa.
    bloco("pedra", [7.08, 0.13, 5.58], [0, 0, 0], 0.02),
    bloco(piso, [6.68, 0.04, 5.18], [0, 0.13, 0], 0.01),
    // Paredes de fora: inteiras atrás e à esquerda; muretas na frente e à direita.
    bloco("creme", [7.08, 2.6, 0.2], [0, 0.1, -2.69], 0.03),
    bloco("creme", [0.2, 2.6, 5.18], [-3.44, 0.1, 0], 0.03),
    bloco("creme", [4.84, 0.5, 0.2], [-1.12, 0.1, 2.69], 0.03),
    bloco("creme", [1.24, 0.5, 0.2], [2.92, 0.1, 2.69], 0.03),
    bloco("creme", [0.2, 0.5, 5.18], [3.44, 0.1, 0], 0.03),
    // Corte das paredes, visto de cima.
    bloco("bege", [4.84, 0.03, 0.22], [-1.12, 0.6, 2.69], 0.01),
    bloco("bege", [1.24, 0.03, 0.22], [2.92, 0.6, 2.69], 0.01),
    bloco("bege", [0.22, 0.03, 5.18], [3.44, 0.6, 0], 0.01),
    // Faces de dentro (material de nível).
    bloco(parede, [6.68, 2.58, 0.03], [0, 0.1, -2.575], 0.005),
    bloco(parede, [0.03, 2.58, 5.18], [-3.325, 0.1, 0], 0.005),
    bloco(parede, [4.64, 0.5, 0.03], [-1.02, 0.1, 2.575], 0.005),
    bloco(parede, [1.04, 0.5, 0.03], [2.82, 0.1, 2.575], 0.005),
    bloco(parede, [0.03, 0.5, 5.18], [3.325, 0.1, 0], 0.005),
    // Banheiro no canto de trás à esquerda, com a porta em x = -2,3 (âncora da casa).
    bloco(parede, [0.54, 2.6, 0.1], [-3.07, 0.1, -0.5], 0.02),
    bloco(parede, [0.5, 2.6, 0.1], [-1.55, 0.1, -0.5], 0.02),
    bloco(parede, [1.0, 0.4, 0.1], [-2.3, 2.2, -0.5], 0.02),
    bloco(parede, [0.1, 2.6, 2.08], [-1.3, 0.1, -1.54], 0.02),
    bloco("agua-clara", [0.8, 0.03, 0.8], [-1.85, 0.1, -2.1], 0.02),
    bloco("branco-quente", [0.38, 0.4, 0.5], [-3.05, 0.1, -2.25], 0.12),
    bloco("branco-quente", [0.4, 0.35, 0.14], [-3.05, 0.5, -2.48], 0.05),
    // Bancada da cozinha com a pia, entre o fogão e a geladeira.
    bloco("madeira-clara", [1.2, 0.82, 0.58], [1.68, 0.1, -2.28], 0.04),
    bloco("pedra-clara", [1.26, 0.05, 0.62], [1.68, 0.92, -2.27], 0.02),
    bloco("pedra", [0.5, 0.02, 0.36], [1.8, 0.965, -2.25], 0.02),
    tubo("pedra", [1.8, 0.97, -2.47], [1.8, 1.2, -2.47], 0.025),
  ];
  return grupo(partes);
}

/** Tampa do vão da parede de trás (porta da expansão), enquanto o cômodo não existe. */
export function tampa(tamanho) {
  const [largura, altura, profundidade] = tamanho;
  return grupo([bloco("creme", [largura, altura, profundidade], [0, 0, 0], 0.02)]);
}

export function fachada() {
  return grupo([
    bloco("creme", [4.8, 2.1, 0.2], [-1.1, 0, 2.525], 0.03),
    bloco("creme", [1.2, 2.1, 0.2], [2.9, 0, 2.525], 0.03),
    bloco("creme", [1.0, 0.6, 0.2], [1.8, 1.5, 2.525], 0.03),
    bloco("creme", [0.2, 2.1, 5.05], [3.4, 0, -0.1], 0.03),
    bloco("bege", [7.0, 0.14, 0.24], [0, 1.96, 2.52], 0.03),
    bloco("bege", [0.24, 0.14, 5.25], [3.4, 1.96, 0], 0.03),
  ]);
}

function empena(largura, altura, profundidade) {
  const forma = new Shape();
  forma.moveTo(-largura / 2, 0);
  forma.lineTo(largura / 2, 0);
  forma.lineTo(0, altura);
  forma.closePath();
  const geometria = new ExtrudeGeometry(forma, { depth: profundidade, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  geometria.rotateY(Math.PI / 2);
  geometria.translate(-profundidade / 2, 0, 0);
  return geometria;
}

/** Telhado de duas águas com a cumeeira no eixo x; usado também na vizinha simples. */
export function telhadoDuasAguas([l, a, p], { cor = "telha", escura = "telha-escura", parede = "creme" } = {}) {
  const meia = p / 2;
  const inclinacao = Math.atan2(a, meia);
  const comprimento = Math.hypot(a, meia);
  const partes = [];
  for (const lado of [1, -1]) {
    const agua = grupo([
      bloco(cor, [l, 0.12, comprimento], [0, 0, 0], 0.04),
      bloco(escura, [l - 0.1, 0.05, comprimento - 0.05], [0, -0.05, 0], 0.02),
      ...[0.22, 0.45, 0.68].map((f) => bloco(escura, [l - 0.04, 0.04, 0.06], [0, 0.11, (f - 0.5) * comprimento], 0.02)),
    ]);
    agua.position.set(0, a / 2, (lado * meia) / 2);
    agua.rotation.x = lado * inclinacao;
    partes.push(agua);
  }
  const ponta = new Mesh(empena(p - 0.5, a - 0.25, 0.12), material(parede));
  const ponta1 = ponta.clone();
  ponta.position.x = l / 2 - 0.3;
  ponta1.position.x = -l / 2 + 0.3;
  partes.push(ponta, ponta1, tubo(escura, [-l / 2 + 0.02, a - 0.02, 0], [l / 2 - 0.02, a - 0.02, 0], 0.08));
  return grupo(partes);
}

export const telhado = (tamanho) => telhadoDuasAguas(tamanho);

const CORES_PORTA = [
  { folha: "madeira", batente: "madeira-escura", macaneta: "pedra" },
  { folha: "branco-quente", batente: "madeira-clara", macaneta: "amarelo" },
  { folha: "azul", batente: "branco-quente", macaneta: "amarelo" },
];

export function porta([l, a, p], nivel) {
  const c = CORES_PORTA[nivel - 1];
  const folha = l - 0.16;
  const partes = [
    bloco(c.batente, [0.08, a, p], [-l / 2 + 0.04, 0, 0], 0.02),
    bloco(c.batente, [0.08, a, p], [l / 2 - 0.04, 0, 0], 0.02),
    bloco(c.batente, [l, 0.08, p], [0, a - 0.08, 0], 0.02),
    bloco(c.folha, [folha, a - 0.1, 0.05], [0, 0, 0], 0.03),
    esfera(c.macaneta, 0.04, [folha / 2 - 0.1, 1.0, 0.05]),
  ];
  if (nivel === 1) partes.push(bloco("madeira-escura", [folha - 0.1, 0.06, 0.06], [0, 0.5, 0], 0.02), bloco("madeira-escura", [folha - 0.1, 0.06, 0.06], [0, 1.4, 0], 0.02));
  if (nivel === 3) partes.push(bloco("agua-clara", [folha * 0.5, 0.5, 0.06], [0, 1.25, 0], 0.04));
  return grupo(partes);
}

const CORES_JANELA = ["madeira", "branco-quente", "branco-quente"];

export function janela([l, a, p], nivel) {
  const moldura = CORES_JANELA[nivel - 1];
  const fundo = nivel === 3 ? 0.16 : p;
  const partes = [
    bloco("agua-clara", [l - 0.16, a - 0.16, 0.04], [0, 0.08, 0], 0.01),
    bloco(moldura, [l, 0.08, fundo], [0, 0, 0], 0.02),
    bloco(moldura, [l, 0.08, fundo], [0, a - 0.08, 0], 0.02),
    bloco(moldura, [0.08, a, fundo], [-l / 2 + 0.04, 0, 0], 0.02),
    bloco(moldura, [0.08, a, fundo], [l / 2 - 0.04, 0, 0], 0.02),
    bloco(moldura, [0.05, a - 0.1, 0.06], [0, 0.05, 0], 0.01),
  ];
  if (nivel === 1) partes.push(bloco("madeira-escura", [l * 0.4, 0.05, 0.05], [-l * 0.2, a * 0.6, 0.02], 0.01));
  if (nivel === 3) {
    partes.push(bloco("madeira-clara", [l, 0.14, p - fundo], [0, -0.02, -fundo / 2 - (p - fundo) / 2 + 0.001], 0.03));
    for (const [x, c] of [[-0.35, "vermelho"], [-0.1, "rosa"], [0.15, "amarelo"], [0.38, "lilas"]]) {
      partes.push(esfera("folha", 0.07, [x * l, 0.14, -p / 2 + 0.05]), esfera(c, 0.05, [x * l + 0.03, 0.19, -p / 2 + 0.05]));
    }
  }
  return grupo(partes);
}

const CORES_RODAPE = ["pedra", "branco-quente", "madeira"];

export function rodape([l, a, p], nivel) {
  const cor = CORES_RODAPE[nivel - 1];
  const fundo = nivel === 3 ? 0.04 : 0.03;
  return grupo([bloco(cor, [l, a, fundo], [0, 0, -p / 2 + fundo / 2], 0.01), bloco(cor, [fundo, a, p], [-l / 2 + fundo / 2, 0, 0], 0.01)]);
}

export { cilindro };
