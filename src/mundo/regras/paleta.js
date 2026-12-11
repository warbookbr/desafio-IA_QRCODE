// Paleta v2 do Modelar (src/compartilhado/visual/paleta.json, a mesma do gate
// dos modelos): cor e aspereza por nome, e o
// contraste entre duas cores (WCAG 2.1), usado no guia de interface. Puro.
import paleta from "../../compartilhado/visual/paleta.json" with { type: "json" };

export const PALETA_V2 = Object.freeze(paleta.map((entrada) => Object.freeze({ ...entrada, cor: entrada.cor.toUpperCase() })));
const POR_NOME = new Map(PALETA_V2.map((entrada) => [entrada.nome, entrada]));

function entrada(nome) {
  const achada = POR_NOME.get(nome);
  if (!achada) throw new RangeError(`A cor "${nome}" não está na paleta v2.`);
  return achada;
}

/** "#RRGGBB" de uma cor da paleta. */
export const cor = (nome) => entrada(nome).cor;
/** Aspereza (roughness) de uma cor da paleta. */
export const aspereza = (nome) => entrada(nome).aspereza;
/** Se o nome é de uma cor da paleta. */
export const ehDaPaleta = (nome) => POR_NOME.has(nome);

function luminancia(hex) {
  const valor = Number.parseInt(hex.replace("#", ""), 16);
  const [r, g, b] = [16, 8, 0].map((desloca) => {
    const c = ((valor >> desloca) & 255) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste entre duas cores "#RRGGBB", de 1 a 21. */
export function contraste(a, b) {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}
