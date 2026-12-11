// Encaixes do mundo: um por peça da cena de referência do Modelar
// (dados/cena-referencia.json, a única fonte das medidas; a cena é o terreno
// n1). Os móveis, as portas e as janelas já vêm nela, postos pelas âncoras da
// casa. Cada encaixe tem id, peça (nome do GLB), nível (pelo sufixo -n<nível>
// da peça), posição no mundo, giro e tamanho. A grama (placas e tufos) que
// cairia dentro da pegada de uma construção (casa, ala, garagem) sai. Os
// terrenos n2 e n3 e a ala de expansão saem dos lotes do arquivo, para os
// testes e a etapa do patrimônio. JavaScript puro.
import referencia from "../dados/cena-referencia.json" with { type: "json" };
import interior from "../dados/casa-interior.json" with { type: "json" };
import listaDeModelos from "../dados/modelos.json" with { type: "json" };

export const NIVEIS = Object.freeze([1, 2, 3]);
export const CAMERA_REFERENCIA = Object.freeze({ ...referencia.camera });
export const LOTES = Object.freeze({ ...referencia.lotes });
export const MATERIAIS_POR_NIVEL = Object.freeze({ ...interior.materiais_por_nivel });
const SOMEM_COM_A_FACHADA = new Set(interior.somem_com_a_fachada ?? []);

const congelar = (lista) => Object.freeze([...lista]);

/** Nível de uma peça pelo nome do arquivo ("cerca-n2.glb" -> 2); sem sufixo, 1. */
export function nivelDaPeca(peca) {
  const achado = String(peca).match(/-n(\d+)\.glb$/i);
  return achado ? Number(achado[1]) : 1;
}

function doArquivo(item) {
  return Object.freeze({
    id: item.id,
    peca: item.peca,
    nivel: nivelDaPeca(item.peca),
    pos: congelar(item.pos),
    rotY: item.rotY ?? 0,
    tamanho: congelar(item.tamanho),
    grupo: item.grupo,
    origem: "referencia",
    someCom: SOMEM_COM_A_FACHADA.has(item.id) ? "fachada" : null,
  });
}

/** Placas de grama e tufos de grama alta. */
export const ehGrama = (encaixe) => /^(grama-alta|patio-placa)/.test(encaixe.peca);
/** Construções onde a grama não pode entrar: a casa (corpo), a ala e a garagem. */
export const ehConstrucao = (encaixe) => /^(casa-jogador-n\d|ala-n\d|garagem-n\d)/.test(encaixe.peca);

/**
 * Pegada no chão { x: [min, max], z: [min, max] } pela posição, o tamanho e o
 * giro (múltiplos de 90°); a horta tem a origem no centro da borda da frente.
 */
export function pegada(encaixe) {
  const giro = (((encaixe.rotY ?? 0) % 360) + 360) % 360;
  const deitado = giro === 90 || giro === 270;
  const [largura, , fundo] = encaixe.tamanho;
  const [lx, lz] = deitado ? [fundo, largura] : [largura, fundo];
  const [x, , z] = encaixe.pos;
  if (/^horta/.test(encaixe.peca) && !deitado) {
    const frente = giro === 0 ? z : z + fundo;
    return { x: [x - lx / 2, x + lx / 2], z: [frente - fundo, frente] };
  }
  return { x: [x - lx / 2, x + lx / 2], z: [z - lz / 2, z + lz / 2] };
}

/** Se duas pegadas se sobrepõem por mais que `folga` metros nos dois eixos (encostar não conta). */
export function sobrepoe(a, b, folga = 0.01) {
  const eixo = (p, q) => Math.min(p[1], q[1]) - Math.max(p[0], q[0]) > folga;
  return eixo(a.x, b.x) && eixo(a.z, b.z);
}

/** Tira a grama que cairia dentro da pegada de uma construção da lista. */
export function semGramaNasConstrucoes(lista) {
  const construcoes = lista.filter(ehConstrucao).map(pegada);
  return lista.filter((e) => !ehGrama(e) || !construcoes.some((c) => sobrepoe(pegada(e), c)));
}

/** Itens do terreno do jogador num nível: o n1 é a cena; n2 e n3 somam os extras e tiram os removidos, em sequência. */
function itensDoTerreno(nivel) {
  // Um nível com o lote completo ("itens") vale como está, com a vizinhança (o que fica fora do lote);
  // os outros somam e tiram módulos do anterior.
  const lote = referencia.lotes.jogador[`n${nivel}`];
  if (lote?.itens) {
    const fora = ({ pos: [x, , z] }) => x < lote.x[0] || x > lote.x[1] || z < lote.z[0] || z > lote.z[1];
    return [...lote.itens, ...referencia.itens.filter(fora)];
  }
  let itens = referencia.itens;
  for (const n of NIVEIS.filter((x) => x > 1 && x <= nivel)) {
    const { modulos_extras: extras = [], modulos_removidos: removidos = [] } = referencia.lotes.jogador[`n${n}`];
    const fora = new Set(removidos);
    itens = [...itens.filter((item) => !fora.has(item.id)), ...extras];
  }
  return itens;
}

/** Encaixes do terreno do jogador no nível 1, 2 ou 3, com a vizinhança, sem grama dentro de construção. */
export function encaixesDoTerreno(nivel) {
  return Object.freeze(semGramaNasConstrucoes(itensDoTerreno(nivel).map(doArquivo)));
}

/**
 * Encaixes da ala de expansão num nível (a ala, a porta de ligação e as três
 * janelas). O arquivo traz o n1 e o n2; o n3 usa o lugar do n2 com as peças n3.
 */
export function encaixesDaExpansao(nivel) {
  const { expansao } = referencia.lotes.jogador;
  const itens = expansao[`n${nivel}`] ?? expansao.n2.map((item) => ({ ...item, peca: item.peca.replace(/-n\d+\.glb$/i, `-n${nivel}.glb`) }));
  return Object.freeze(itens.map(doArquivo));
}

export const ENCAIXES = encaixesDoTerreno(1);
const POR_ID = new Map(ENCAIXES.map((encaixe) => [encaixe.id, encaixe]));

export const ENCAIXE_DA_CASA = POR_ID.get(interior.casa);

/** Posição no mundo de um ponto em coordenadas locais da casa (a casa não gira). */
export function daCasaParaMundo([x, y, z]) {
  const giro = (ENCAIXE_DA_CASA.rotY * Math.PI) / 180;
  const cos = Math.cos(giro);
  const sen = Math.sin(giro);
  return [ENCAIXE_DA_CASA.pos[0] + x * cos + z * sen, ENCAIXE_DA_CASA.pos[1] + y, ENCAIXE_DA_CASA.pos[2] - x * sen + z * cos];
}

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

/**
 * Os GLB de public/modelos/ que o jogo pode pedir: a lista vem no código
 * (dados/modelos.json, conferida contra a pasta por verificar:modelos), para o
 * jogo não baixar o manifesto inteiro só para saber os nomes.
 */
export const MODELOS_DO_JOGO = Object.freeze(new Set(listaDeModelos.arquivos));

/** O GLB que substitui a forma simples (o primeiro candidato disponível), ou null. */
export function escolherGlb(peca, nivel, disponiveis) {
  return candidatosGlb(peca, nivel).find((arquivo) => disponiveis.has(arquivo)) ?? null;
}

/** Ponto de cima, no centro da caixa da peça, onde o balão se ancora. */
export function topoDoEncaixe(encaixe) {
  return [encaixe.pos[0], encaixe.pos[1] + encaixe.tamanho[1], encaixe.pos[2]];
}

/** Os GLB que a cena de um terreno baixa, com cada peça no nível dela (só os disponíveis). */
export function arquivosDaCena(nivel, disponiveis) {
  return new Set(
    encaixesDoTerreno(nivel)
      .map((e) => escolherGlb(e.peca, e.nivel, disponiveis))
      .filter(Boolean),
  );
}

/** Peças da maior cena (terreno n3 com a ala), cada uma uma vez: o gate pesa cada uma no nível mais pesado. */
export function pecasDoPiorCaso() {
  return [...new Set([...encaixesDoTerreno(3), ...encaixesDaExpansao(3)].map((e) => e.peca))];
}
