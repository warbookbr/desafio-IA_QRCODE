// Terrenos n1 a n3 do jogador e a ala de expansão, montados da cena de
// referência inteira do Modelar (dados/cena-referencia.json, com os lotes).
// O jogo só usa o n1 (ENCAIXES, em encaixes.js, pela cópia enxuta
// dados/cena-do-jogo.json); este arquivo fica fora do pacote do jogo e serve
// aos testes, ao gate dos modelos (o pior caso da cena) e à etapa do
// patrimônio. JavaScript puro.
import referencia from "../dados/cena-referencia.json" with { type: "json" };
import { doArquivo, escolherGlb, NIVEIS, semGramaNasConstrucoes } from "./encaixes.js";

export const LOTES = Object.freeze({ ...referencia.lotes });

/** A cópia enxuta que o jogo leva (dados/cena-do-jogo.json): a câmera e os itens da cena n1. */
export function cenaDoJogo(cena = referencia) {
  return { camera: cena.camera, itens: cena.itens };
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

/**
 * Encaixes da ala de expansão num nível (a ala, a porta de ligação e as três
 * janelas). O arquivo traz o n1 e o n2; o n3 usa o lugar do n2 com as peças n3.
 */
export function encaixesDaExpansao(nivel) {
  const { expansao } = referencia.lotes.jogador;
  const itens = expansao[`n${nivel}`] ?? expansao.n2.map((item) => ({ ...item, peca: item.peca.replace(/-n\d+\.glb$/i, `-n${nivel}.glb`) }));
  return Object.freeze(itens.map(doArquivo));
}

// A ala entra no vão da parede da direita, no lugar da tampa (parte baixa e alta).
const TAMPA_DO_VAO = new Set(["casa-tampa-baixa", "casa-tampa-alta"]);

/**
 * Encaixes do terreno do jogador no nível 1, 2 ou 3, com a vizinhança, sem
 * grama dentro de construção. Com `ala` (1 a 3; a ala é liberada no terreno 2),
 * a ala de expansão desse nível entra no lugar da tampa do vão, e a grama da
 * pegada dela sai pelo mesmo filtro.
 */
export function encaixesDoTerreno(nivel, { ala = 0 } = {}) {
  let lista = itensDoTerreno(nivel).map(doArquivo);
  if (ala > 0) lista = [...lista.filter((e) => !TAMPA_DO_VAO.has(e.id)), ...encaixesDaExpansao(ala)];
  return Object.freeze(semGramaNasConstrucoes(lista));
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
  return [...new Set(encaixesDoTerreno(3, { ala: 3 }).map((e) => e.peca))];
}
