// Luz e cor do mundo, as mesmas das pranchas do Modelar (rascunho-jogo/pranchas,
// montadas pelo nos-modelar): assim a cor de uma peça no jogo é a da prancha.
// O PCFSoftShadowMap saiu do Three.js 0.185; as pranchas usam PCF com raio, e o
// mundo também. O modo sem placa de vídeo (regras/qualidade.js) só muda pixels,
// antisserrilhado e o lado do mapa de sombra.

export const LUZ = Object.freeze({
  saida: "srgb",
  tom: "aces-filmic",
  exposicao: 1,
  tipoDeSombra: "pcf",
  ambiente: Object.freeze({ desfoque: 0.04, intensidade: 0.6 }),
  hemisferio: Object.freeze({ ceu: "#ffffff", chao: "#cfc6b4", intensidade: 0.5 }),
  sol: Object.freeze({
    cor: "#fff6ea",
    intensidade: 2.2,
    sombra: Object.freeze({ raio: 6, bias: -0.0005, normalBias: 0.02 }),
  }),
});

// Direção do sol nas pranchas: de cima e da esquerda de quem olha (-x, +z).
const DIRECAO = [-0.8, 2, 0.6];

/** Posição do sol relativa ao alvo, na direção das pranchas, a `distancia` dele. */
export function direcaoDoSol(distancia) {
  const comprimento = Math.hypot(...DIRECAO);
  return DIRECAO.map((v) => (v / comprimento) * distancia);
}
