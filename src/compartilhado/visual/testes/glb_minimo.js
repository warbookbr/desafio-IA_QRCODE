// Gera GLBs mínimos para os testes (sem peça real): uma malha só, com as cores,
// o modo de desenho, as instâncias e o tamanho que o teste pedir.
// Usado pelos testes deste módulo e pelo de tools/verificar_modelos.mjs.
import { corDaPaleta } from "../regras/cores.js";

const MAGICO = 0x46546c67; // "glTF"
const BLOCO_JSON = 0x4e4f534a;
const BLOCO_BIN = 0x004e4942;
const FLOAT = 5126;
const UNSIGNED_BYTE = 5121;
const UNSIGNED_SHORT = 5123;
const TIPOS_DE_COR = {
  float: { componentType: FLOAT, bytes: 4, max: 1, type: "VEC3", escrever: (v, o, x) => v.setFloat32(o, x, true) },
  byte: { componentType: UNSIGNED_BYTE, bytes: 1, max: 255, type: "VEC4", escrever: (v, o, x) => v.setUint8(o, x) },
  short: { componentType: UNSIGNED_SHORT, bytes: 2, max: 65535, type: "VEC4", escrever: (v, o, x) => v.setUint16(o, x, true) },
};

const alinhar = (n) => Math.ceil(n / 4) * 4;

/** Vértices de uma malha com `triangulos` triângulos no modo dado (4 soltos, 5 tira, 6 leque). */
export const verticesPara = (triangulos, modo = 4) => (modo === 4 ? triangulos * 3 : triangulos + 2);

/**
 * Monta um GLB em memória.
 * - triangulos: quantos triângulos a malha tem (padrão 1);
 * - modo: 4 (triângulos, padrão), 5 (tira) ou 6 (leque);
 * - indexado: usa índices (UNSIGNED_SHORT) em vez de vértices soltos;
 * - instancias: quantos nós usam a malha (padrão 1);
 * - normais: inclui o atributo NORMAL;
 * - cor: baseColorFactor do material, em linear ([r, g, b, a]); null tira o fator;
 * - coresVertice: lista de cores lineares [r, g, b] por vértice (COLOR_0), repetida até cobrir os vértices;
 * - tipoCorVertice: "float" (padrão, VEC3), "byte" ou "short" (VEC4 normalizado);
 * - passoCorVertice: byteStride do COLOR_0, maior que o elemento (intercalado com lixo);
 * - textura: embute uma imagem e liga o baseColorTexture;
 * - nomeMaterial: nome do material (padrão: o nome da cor na paleta, ou "material");
 * - pegada: [largura, fundo] em metros da malha no chão, centrada na origem
 *   (com `centro: [x, z]` para deslocar); sem ela, a malha fica entre 0 e 0,2 m;
 * - ancoras: nomes de nós vazios;
 * - bytesExtras: bytes a mais no buffer, para chegar a um tamanho;
 * - ajustarJson: função que muda o JSON antes de gravar (para os casos raros).
 * Devolve um Uint8Array.
 */
export function criarGlb({
  triangulos = 1,
  modo = 4,
  indexado = false,
  instancias = 1,
  normais = false,
  cor = [1, 1, 1, 1],
  coresVertice = null,
  tipoCorVertice = "float",
  passoCorVertice = null,
  textura = false,
  nomeMaterial = undefined,
  pegada = null,
  centro = [0, 0],
  ancoras = [],
  bytesExtras = 0,
  ajustarJson = null,
} = {}) {
  const vertices = verticesPara(triangulos, modo);
  const partes = [];
  const bufferViews = [];
  const accessors = [];
  let deslocamento = 0;

  const acrescentar = (bytes, acessor, vista = {}) => {
    bufferViews.push({ buffer: 0, byteOffset: deslocamento, byteLength: bytes.byteLength, ...vista });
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
      max: [0.2, Math.floor((vertices - 1) / 3) * 0.01, 0.1],
    }),
  };
  const primitiva = { attributes: atributos, mode: modo };

  if (normais) {
    const dados = new Float32Array(vertices * 3);
    for (let i = 0; i < vertices; i++) dados[i * 3 + 1] = 1;
    atributos.NORMAL = acrescentar(new Uint8Array(dados.buffer), { componentType: FLOAT, count: vertices, type: "VEC3" });
  }

  if (coresVertice) {
    const tipo = TIPOS_DE_COR[tipoCorVertice];
    const componentes = tipo.type === "VEC3" ? 3 : 4;
    const passo = passoCorVertice ?? tipo.bytes * componentes;
    const dados = new Uint8Array(alinhar(passo * vertices));
    const vista = new DataView(dados.buffer);
    dados.fill(0xff); // lixo entre os elementos, que o passo precisa pular
    for (let i = 0; i < vertices; i++) {
      const c = [...coresVertice[i % coresVertice.length], 1];
      for (let k = 0; k < componentes; k++) {
        const valor = tipo.max === 1 ? c[k] : Math.round(c[k] * tipo.max);
        tipo.escrever(vista, i * passo + k * tipo.bytes, valor);
      }
    }
    atributos.COLOR_0 = acrescentar(
      dados,
      { componentType: tipo.componentType, normalized: tipo.max !== 1 || undefined, count: vertices, type: tipo.type },
      passoCorVertice ? { byteStride: passoCorVertice } : {},
    );
  }

  if (indexado) {
    const indices = new Uint16Array(alinhar(vertices * 2) / 2);
    for (let i = 0; i < vertices; i++) indices[i] = i;
    primitiva.indices = acrescentar(new Uint8Array(indices.buffer), { componentType: UNSIGNED_SHORT, count: vertices, type: "SCALAR" });
  }

  const material = { name: nomeMaterial ?? (cor ? corDaPaleta(cor)?.nome : null) ?? "material", pbrMetallicRoughness: {} };
  if (cor) material.pbrMetallicRoughness.baseColorFactor = cor;
  const nosDaMalha = Array.from({ length: instancias }, (_, i) => ({ name: `corpo-${i + 1}`, mesh: 0, translation: [i, 0, 0] }));
  if (pegada) {
    // A malha vai de 0 a 0,2 m em x e de 0 a 0,1 m em z: a escala e o deslocamento a levam à pegada.
    const [largura, fundo] = pegada;
    nosDaMalha[0].scale = [largura / 0.2, 1, fundo / 0.1];
    nosDaMalha[0].translation = [centro[0] - largura / 2, 0, centro[1] - fundo / 2];
  }
  const nos = [...nosDaMalha, ...ancoras.map((name) => ({ name }))];
  const json = {
    asset: { version: "2.0", generator: "glb_minimo (teste)" },
    scene: 0,
    scenes: [{ nodes: nos.map((_, i) => i) }],
    nodes: nos,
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
    atributos.TEXCOORD_0 = acrescentar(new Uint8Array(new Float32Array(vertices * 2).buffer), {
      componentType: FLOAT,
      count: vertices,
      type: "VEC2",
    });
    json.meshes[0].primitives[0].attributes = atributos;
  }

  if (bytesExtras > 0) acrescentar(new Uint8Array(bytesExtras));

  const bin = new Uint8Array(alinhar(deslocamento));
  for (const { bytes, deslocamento: inicio } of partes) bin.set(bytes, inicio);
  json.buffers.push({ byteLength: bin.byteLength });
  if (ajustarJson) ajustarJson(json);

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
