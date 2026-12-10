// Gerador de números pseudoaleatórios com semente (algoritmo mulberry32).
// Tudo que é sorteado no jogo passa por aqui: a mesma semente gera a mesma
// partida, o que deixa robôs jogadores e erros reproduzíveis.

/**
 * Cria um gerador a partir de uma semente inteira.
 * @param {number} semente inteiro (é reduzido a 32 bits)
 */
export function criarAleatorio(semente) {
  if (!Number.isInteger(semente)) {
    throw new TypeError(`A semente precisa ser um número inteiro; recebi ${String(semente)}.`);
  }
  let estado = semente | 0;

  /** Próximo número no intervalo [0, 1). */
  function proximo() {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Inteiro sorteado entre `minimo` e `maximo`, inclusive. */
  function inteiro(minimo, maximo) {
    return minimo + Math.floor(proximo() * (maximo - minimo + 1));
  }

  return { proximo, inteiro };
}
