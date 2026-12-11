// Leitura de GLB sem navegador, para os gates: cabeçalho, bloco JSON e bloco
// binário, contagem de triângulos e a caixa da peça pelos nós (com translação,
// giro, escala ou matriz de cada nó), lida no min e no max do POSITION.
const MAGICO = 0x46546c67;
const BLOCO_JSON = 0x4e4f534a;
const BLOCO_BIN = 0x004e4942;

/** Lê o GLB: { json, bin } (bin é um DataView do bloco binário, ou null). */
export function lerGlb(bytes) {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || vista.getUint32(0, true) !== MAGICO || vista.getUint32(4, true) !== 2) {
    throw new Error("não é um GLB (glTF 2.0 binário)");
  }
  const tamanhoJson = vista.getUint32(12, true);
  if (vista.getUint32(16, true) !== BLOCO_JSON || 20 + tamanhoJson > bytes.byteLength) {
    throw new Error("GLB sem o bloco JSON");
  }
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + tamanhoJson)));
  let bin = null;
  const inicio = 20 + tamanhoJson;
  if (inicio + 8 <= bytes.byteLength && vista.getUint32(inicio + 4, true) === BLOCO_BIN) {
    bin = new DataView(bytes.buffer, bytes.byteOffset + inicio + 8, vista.getUint32(inicio, true));
  }
  return { json, bin };
}

function triangulosDaPrimitiva(json, primitiva) {
  const modo = primitiva.mode ?? 4;
  const acessor = json.accessors?.[primitiva.indices ?? primitiva.attributes?.POSITION];
  const n = acessor?.count ?? 0;
  if (modo === 4) return Math.floor(n / 3);
  if (modo === 5 || modo === 6) return Math.max(0, n - 2);
  return 0; // pontos e linhas
}

/** Triângulos desenhados: soma das malhas de cada nó que usa uma (instâncias contam de novo). */
export function contarTriangulos(json) {
  const daMalha = (indice) => (json.meshes?.[indice]?.primitives ?? []).reduce((t, p) => t + triangulosDaPrimitiva(json, p), 0);
  const nosComMalha = (json.nodes ?? []).filter((no) => no.mesh !== undefined);
  if (nosComMalha.length === 0) return (json.meshes ?? []).reduce((t, _, i) => t + daMalha(i), 0);
  return nosComMalha.reduce((t, no) => t + daMalha(no.mesh), 0);
}

// Matrizes 4x4 em coluna (como no glTF).
const IDENTIDADE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function multiplicar(a, b) {
  const r = new Array(16).fill(0);
  for (let coluna = 0; coluna < 4; coluna++) {
    for (let linha = 0; linha < 4; linha++) {
      for (let k = 0; k < 4; k++) r[coluna * 4 + linha] += a[k * 4 + linha] * b[coluna * 4 + k];
    }
  }
  return r;
}

/** Matriz local do nó: `matrix`, ou translação, giro (quatérnio) e escala. */
function matrizDoNo(no) {
  if (Array.isArray(no.matrix)) return no.matrix;
  const [tx, ty, tz] = no.translation ?? [0, 0, 0];
  const [x, y, z, w] = no.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = no.scale ?? [1, 1, 1];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

const aplicar = (m, [x, y, z]) => [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);

/**
 * Caixa da peça no espaço da cena ({ min: [x, y, z], max: [x, y, z] }), pelos
 * oito cantos do min e max do POSITION de cada primitiva, levados por cada nó
 * que usa a malha. Sem malha, min e max ficam em 0.
 */
export function caixaDoGlb(json) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const visitar = (indice, pai, caminho) => {
    if (caminho.has(indice)) throw new Error(`o nó ${indice} é filho dele mesmo`);
    const no = json.nodes?.[indice];
    if (!no) throw new Error(`o nó ${indice} não existe`);
    const matriz = multiplicar(pai, matrizDoNo(no));
    for (const primitiva of no.mesh === undefined ? [] : (json.meshes?.[no.mesh]?.primitives ?? [])) {
      const acessor = json.accessors?.[primitiva.attributes?.POSITION];
      if (!Array.isArray(acessor?.min) || !Array.isArray(acessor?.max)) throw new Error("POSITION sem min e max");
      for (let canto = 0; canto < 8; canto++) {
        const ponto = [0, 1, 2].map((i) => ((canto >> i) & 1 ? acessor.max[i] : acessor.min[i]));
        aplicar(matriz, ponto).forEach((v, i) => {
          min[i] = Math.min(min[i], v);
          max[i] = Math.max(max[i], v);
        });
      }
    }
    for (const filho of no.children ?? []) visitar(filho, matriz, new Set([...caminho, indice]));
  };
  const cena = json.scenes?.[json.scene ?? 0];
  const raizes = cena?.nodes ?? (json.nodes ?? []).map((_, i) => i);
  for (const raiz of raizes) visitar(raiz, IDENTIDADE, new Set());
  if (min[0] === Infinity) return { min: [0, 0, 0], max: [0, 0, 0] };
  return { min, max };
}
