// Encaixes do mundo: um por peça da cena de referência do Modelar
// (dados/cena-referencia.json, a única fonte das medidas) e um por peça do
// interior provisório da casa (dados/casa-interior.json, em coordenadas locais
// da casa). Cada encaixe tem id, peça (nome do GLB), posição no mundo, giro,
// tamanho e o nome do GLB que o substitui por nível. JavaScript puro.
import referencia from "../dados/cena-referencia.json" with { type: "json" };
import interior from "../dados/casa-interior.json" with { type: "json" };

export const NIVEIS = Object.freeze([1, 2, 3]);
export const CAMERA_REFERENCIA = Object.freeze({ ...referencia.camera });
export const LOTES = Object.freeze({ ...referencia.lotes });
export const MATERIAIS_POR_NIVEL = Object.freeze({ ...interior.materiais_por_nivel });

const congelar = (lista) => Object.freeze([...lista]);

function daReferencia(item) {
  return Object.freeze({
    id: item.id,
    peca: item.peca,
    pos: congelar(item.pos),
    rotY: item.rotY,
    tamanho: congelar(item.tamanho),
    grupo: item.grupo,
    origem: "referencia",
  });
}

const CASA = referencia.itens.find((item) => item.id === interior.casa);

/** Posição no mundo de um ponto em coordenadas locais da casa (a casa não gira). */
export function daCasaParaMundo([x, y, z]) {
  const giro = (CASA.rotY * Math.PI) / 180;
  const cos = Math.cos(giro);
  const sen = Math.sin(giro);
  return [CASA.pos[0] + x * cos + z * sen, CASA.pos[1] + y, CASA.pos[2] - x * sen + z * cos];
}

function doInterior(item) {
  return Object.freeze({
    id: item.id,
    peca: item.peca,
    pos: congelar(daCasaParaMundo(item.pos)),
    rotY: item.rotY + CASA.rotY,
    tamanho: congelar(item.tamanho),
    grupo: "interior",
    origem: "interior",
    ancora: item.ancora,
    someCom: item.some_com ?? null,
  });
}

export const ENCAIXES = Object.freeze([...referencia.itens.map(daReferencia), ...interior.itens.map(doInterior)]);
const POR_ID = new Map(ENCAIXES.map((encaixe) => [encaixe.id, encaixe]));

export const ENCAIXE_DA_CASA = POR_ID.get(interior.casa);

/** O encaixe de um id, ou undefined. */
export const encaixePorId = (id) => POR_ID.get(id);

/** "cerca.glb" -> "cerca"; "portao-n1.glb" -> "portao" (o nível vem do encaixe). */
export const nomeBase = (peca) => peca.replace(/\.glb$/i, "").replace(/-n\d+$/, "");

/** Arquivos a procurar, em ordem, para uma peça num nível: "<peça>-n<nível>.glb" e depois "<peça>.glb". */
export function candidatosGlb(peca, nivel) {
  return [`${nomeBase(peca)}-n${nivel}.glb`, `${nomeBase(peca)}.glb`];
}

/**
 * Nomes dos arquivos GLB de um manifesto de entrega ({ pecas: [{ peca, arquivo? }] }):
 * o campo "arquivo" ou o último pedaço do nome da peça sem o prefixo "jogo-".
 */
export function arquivosDoManifesto(manifesto) {
  const pecas = Array.isArray(manifesto?.pecas) ? manifesto.pecas : [];
  return new Set(
    pecas
      .filter((entrada) => typeof entrada?.peca === "string" || typeof entrada?.arquivo === "string")
      .map((entrada) => entrada.arquivo ?? `${entrada.peca.split("/").at(-1).replace(/^jogo-/, "")}.glb`),
  );
}

/** O GLB que substitui a forma simples (o primeiro candidato disponível), ou null. */
export function escolherGlb(peca, nivel, disponiveis) {
  return candidatosGlb(peca, nivel).find((arquivo) => disponiveis.has(arquivo)) ?? null;
}

/** Ponto de cima, no centro da caixa da peça, onde o balão se ancora. */
export function topoDoEncaixe(encaixe) {
  return [encaixe.pos[0], encaixe.pos[1] + encaixe.tamanho[1], encaixe.pos[2]];
}
