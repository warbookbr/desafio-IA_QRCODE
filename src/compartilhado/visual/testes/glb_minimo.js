// Gera GLBs mínimos para os testes (sem peça real): um triângulo por vez numa
// malha só, com as cores, a textura e o tamanho que o teste pedir.
// Usado pelos testes deste módulo e pelo de tools/verificar_modelos.mjs.

const MAGICO = 0x46546c67; // "glTF"
const BLOCO_JSON = 0x4e4f534a;
const BLOCO_BIN = 0x004e4942;
const FLOAT = 5126;
const UNSIGNED_BYTE = 5121;
const UNSIGNED_SHORT = 5123;

const alinhar = (n) => Math.ceil(n / 4) * 4;

/**
 * Monta um GLB em memória.
 * - triangulos: quantos triângulos a malha tem (padrão 1);
 * - indexado: usa índices (UNSIGNED_SHORT) em vez de vértices soltos;
 * - cor: baseColorFactor do material, em linear ([r, g, b, a]); null tira o fator;
 * - coresVertice: lista de cores lineares [r, g, b] por vértice (COLOR_0), repetida até cobrir os vértices;
 * - tipoCorVertice: "float" (padrão) ou "byte" (UNSIGNED_BYTE normalizado);
 * - textura: embute uma imagem e liga o baseColorTexture;
 * - ancoras: nomes de nós vazios;
 * - bytesExtras: bytes a mais no buffer, para chegar a um tamanho.
 * Devolve um Uint8Array.
 */
export function criarGlb({
  triangulos = 1,
  indexado = false,
  cor = [1, 1, 1, 1],
  coresVertice = null,
  tipoCorVertice = "float",
  textura = false,
  ancoras = [],
  bytesExtras = 0,
} = {}) {
  const vertices = triangulos * 3;
  const partes = [];
  const bufferViews = [];
  const accessors = [];
  let deslocamento = 0;

  const acrescentar = (bytes, acessor) => {
    bufferViews.push({ buffer: 0, byteOffset: deslocamento, byteLength: bytes.byteLength });
    partes.push({ bytes, deslocamento });
    deslocamento = alinhar(deslocamento + bytes.byteLength);
    if (acessor) accessors.push({ bufferView: bufferViews.length - 1, ...acessor });
    return accessors.length - 1;
  };

  const posicoes = new Float32Array(vertices * 3);
  for (let i = 0; i < vertices; i++) {
    posicoes[i * 3] = (i % 3) * 0.1;
    posicoes[i * 3 + 1] = Math.floor(i / 3) * 0.01;
    posicoes[i * 3 + 2] = i % 3 === 2 ? 0.1 : 0;
  }
  const atributos = {
    POSITION: acrescentar(new Uint8Array(posicoes.buffer), {
      componentType: FLOAT,
      count: vertices,
      type: "VEC3",
      min: [0, 0, 0],
      max: [0.2, (triangulos - 1) * 0.01, 0.1],
    }),
  };
  const primitiva = { attributes: atributos, mode: 4 };

  if (coresVertice) {
    if (tipoCorVertice === "byte") {
      const dados = new Uint8Array(alinhar(vertices * 4));
      for (let i = 0; i < vertices; i++) {
        const c = coresVertice[i % coresVertice.length];
        for (let k = 0; k < 3; k++) dados[i * 4 + k] = Math.round(c[k] * 255);
        dados[i * 4 + 3] = 255;
      }
      atributos.COLOR_0 = acrescentar(dados, { componentType: UNSIGNED_BYTE, normalized: true, count: vertices, type: "VEC4" });
    } else {
      const dados = new Float32Array(vertices * 3);
      for (let i = 0; i < vertices; i++) dados.set(coresVertice[i % coresVertice.length], i * 3);
      atributos.COLOR_0 = acrescentar(new Uint8Array(dados.buffer), { componentType: FLOAT, count: vertices, type: "VEC3" });
    }
  }

  if (indexado) {
    const indices = new Uint16Array(alinhar(vertices * 2) / 2);
    for (let i = 0; i < vertices; i++) indices[i] = i;
    primitiva.indices = acrescentar(new Uint8Array(indices.buffer), { componentType: UNSIGNED_SHORT, count: vertices, type: "SCALAR" });
  }

  const material = { name: "material", pbrMetallicRoughness: {} };
  if (cor) material.pbrMetallicRoughness.baseColorFactor = cor;
  const json = {
    asset: { version: "2.0", generator: "glb_minimo (teste)" },
    scene: 0,
    scenes: [{ nodes: [0, ...ancoras.map((_, i) => i + 1)] }],
    nodes: [{ name: "corpo", mesh: 0 }, ...ancoras.map((name) => ({ name }))],
    meshes: [{ name: "corpo", primitives: [{ ...primitiva, material: 0 }] }],
    materials: [material],
    accessors,
    bufferViews,
    buffers: [],
  };

  if (textura) {
    // PNG de 1x1 pixel.
    const png = Uint8Array.from(
      atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="),
      (c) => c.charCodeAt(0),
    );
    acrescentar(png);
    json.images = [{ bufferView: bufferViews.length - 1, mimeType: "image/png" }];
    json.samplers = [{}];
    json.textures = [{ source: 0, sampler: 0 }];
    material.pbrMetallicRoughness.baseColorTexture = { index: 0 };
    primitiva.attributes.TEXCOORD_0 = acrescentar(new Uint8Array(new Float32Array(vertices * 2).buffer), {
      componentType: FLOAT,
      count: vertices,
      type: "VEC2",
    });
    json.meshes[0].primitives[0].attributes = primitiva.attributes;
  }

  if (bytesExtras > 0) acrescentar(new Uint8Array(bytesExtras));

  const bin = new Uint8Array(alinhar(deslocamento));
  for (const { bytes, deslocamento: inicio } of partes) bin.set(bytes, inicio);
  json.buffers.push({ byteLength: bin.byteLength });

  const textoJson = new TextEncoder().encode(JSON.stringify(json));
  const tamanhoJson = alinhar(textoJson.byteLength);
  const total = 12 + 8 + tamanhoJson + 8 + bin.byteLength;
  const glb = new Uint8Array(total);
  const vista = new DataView(glb.buffer);
  vista.setUint32(0, MAGICO, true);
  vista.setUint32(4, 2, true);
  vista.setUint32(8, total, true);
  vista.setUint32(12, tamanhoJson, true);
  vista.setUint32(16, BLOCO_JSON, true);
  glb.fill(0x20, 20, 20 + tamanhoJson);
  glb.set(textoJson, 20);
  const inicioBin = 20 + tamanhoJson;
  vista.setUint32(inicioBin, bin.byteLength, true);
  vista.setUint32(inicioBin + 4, BLOCO_BIN, true);
  glb.set(bin, inicioBin + 8);
  return glb;
}
