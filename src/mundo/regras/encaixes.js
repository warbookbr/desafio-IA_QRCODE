// Encaixes do mundo: um por peça da cena n1 do Modelar (dados/cena-do-jogo.json,
// cópia enxuta de dados/cena-referencia.json, a única fonte das medidas, só
// com a câmera e os itens da cena; os terrenos n2 e n3 e a ala ficam em
// terrenos.js, fora do pacote do jogo). Os móveis, as portas e as janelas já vêm nela, postos pelas âncoras da
// casa. Cada encaixe tem id, peça (nome do GLB), nível (pelo sufixo -n<nível>
// da peça), posição no mundo, giro e tamanho. O id é do encaixe e do bem, o
// mesmo em todo terreno: a cena do Modelar põe o terreno no id ("carro-n2",
// "casa-n3", "placa-a-venda-expansao-n3"), e a leitura tira ("carro", "casa",
// "placa-a-venda"), sem mexer no arquivo; o id da cena fica em `idDaCena`.
// A grama (placas e tufos) que cairia dentro da pegada de uma construção
// (casa, ala, garagem) sai. Os terrenos n2 e n3 e a ala de expansão saem dos
// lotes do arquivo (terrenos.js), para os testes e a etapa do patrimônio. JavaScript puro.
import cena from "../dados/cena-do-jogo.json" with { type: "json" };
import interior from "../dados/casa-interior.json" with { type: "json" };
import listaDeModelos from "../dados/modelos.json" with { type: "json" };

export const NIVEIS = Object.freeze([1, 2, 3]);
export const CAMERA_REFERENCIA = Object.freeze({ ...cena.camera });
export const MATERIAIS_POR_NIVEL = Object.freeze({ ...interior.materiais_por_nivel });
const SOMEM_COM_A_FACHADA = new Set(interior.somem_com_a_fachada ?? []);
const SO_QUANDO_COMPRADO = new Set(interior.so_quando_comprado ?? []);

const congelar = (lista) => Object.freeze([...lista]);

/** Nível de uma peça pelo nome do arquivo ("cerca-n2.glb" -> 2); sem sufixo, 1. */
export function nivelDaPeca(peca) {
  const achado = String(peca).match(/-n(\d+)\.glb$/i);
  return achado ? Number(achado[1]) : 1;
}

/** Terreno em que o jogo está. Só há o n1 hoje; os objetos e a câmera seguem este. */
export const TERRENO_ATUAL = 1;

/**
 * Id do jogo para um id da cena do Modelar: sem o terreno no fim ("carro-n2" ->
 * "carro", "movel-sofa-n3" -> "movel-sofa"); a placa À VENDA é uma por
 * terreno, "placa-a-venda".
 */
export function idEstavel(id) {
  if (/^placa-a-venda(-|$)/.test(id)) return "placa-a-venda";
  return id.replace(/-n\d+$/, "");
}

// Peças da cena trocadas no jogo: a placa de grama com a mancha clara vira
// estampa repetida a cada 2 m, então o gramado todo usa a placa lisa
// (pedido da pessoa usuária em 2026-12-12). A placa lisa do Modelar também tem
// a mancha, então nenhuma das duas está em public/modelos/: o gramado fica na
// forma simples, de uma cor só.
const PECAS_TROCADAS = Object.freeze({ "patio-placa.glb": "patio-placa-lisa.glb" });

export function doArquivo(item) {
  const id = idEstavel(item.id);
  return Object.freeze({
    id,
    idDaCena: item.id,
    peca: PECAS_TROCADAS[item.peca] ?? item.peca,
    nivel: nivelDaPeca(item.peca),
    pos: congelar(item.pos),
    rotY: item.rotY ?? 0,
    tamanho: congelar(item.tamanho),
    grupo: item.grupo,
    origem: "referencia",
    someCom: SOMEM_COM_A_FACHADA.has(id) ? "fachada" : null,
    soComprado: SO_QUANDO_COMPRADO.has(id),
  });
}

/**
 * Se o encaixe aparece com estes níveis ({ alvo: nível }): o que só aparece
 * depois de comprado (o micro-ondas) precisa de nível 1 ou mais; o resto, sempre.
 */
export const estaPresente = (encaixe, niveis = {}) => !encaixe.soComprado || (niveis[encaixe.id] ?? 0) >= 1;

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

/** Encaixes da cena n1 (o terreno do jogo), sem grama dentro de construção. */
export const ENCAIXES = Object.freeze(semGramaNasConstrucoes(cena.itens.map(doArquivo)));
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
