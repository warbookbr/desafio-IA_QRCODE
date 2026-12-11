// Cores da paleta v2 dos modelos (paleta.json, a mesma de
// tools/fixtures/jogo/paleta-v2.json do nos-modelar): nome, cor e aspereza.
// O glTF guarda a cor em linear (baseColorFactor e COLOR_0); a paleta está em
// sRGB. Estas funções convertem e dizem se uma cor linear é da paleta, com uma
// tolerância pequena para o arredondamento da conversão. JavaScript puro: usado
// pelo gate (tools/verificar_modelos.mjs) e pelo jogo.
import paleta from "../paleta.json" with { type: "json" };

export const PALETA = Object.freeze(paleta.map(({ nome, cor, aspereza }) => Object.freeze({ nome, cor: cor.toUpperCase(), aspereza })));
const POR_NOME = new Map(PALETA.map((entrada) => [entrada.nome, entrada]));

/** Se o nome é de uma cor da paleta. */
export const ehNomeDaPaleta = (nome) => POR_NOME.has(nome);

/** "#RRGGBB" de uma cor da paleta pelo nome (erro se não existir). */
export function corPorNome(nome) {
  const entrada = POR_NOME.get(nome);
  if (!entrada) throw new RangeError(`A cor "${nome}" não está na paleta v2.`);
  return entrada.cor;
}

const OPACIDADES = new Map(paleta.filter((c) => c.mistura === "transparente").map(({ nome, opacidade }) => [nome, opacidade]));

/** Opacidade (alfa) de uma entrada translúcida da paleta pelo nome, ou null se ela é opaca ou não existe. */
export const opacidadePorNome = (nome) => OPACIDADES.get(nome) ?? null;

/** Aspereza (roughness) de uma cor da paleta pelo nome, ou null se o nome não for da paleta. */
export const asperezaPorNome = (nome) => POR_NOME.get(nome)?.aspereza ?? null;

/** Tolerância por canal, em unidades sRGB de 0 a 255. */
export const TOLERANCIA_SRGB = 2;

const srgbParaLinearCanal = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const linearParaSrgbCanal = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** "#RRGGBB" em sRGB para [r, g, b] em linear, de 0 a 1. */
export function hexParaLinear(hex) {
  const valor = Number.parseInt(hex.slice(1), 16);
  return [16, 8, 0].map((desloca) => srgbParaLinearCanal(((valor >> desloca) & 255) / 255));
}

/** [r, g, b] em linear para [r, g, b] em sRGB de 0 a 255 (sem arredondar). */
export function linearParaSrgb255(linear) {
  return linear.slice(0, 3).map((c) => linearParaSrgbCanal(Math.min(1, Math.max(0, c))) * 255);
}

/** [r, g, b] em linear para "#RRGGBB" em sRGB. */
export function linearParaHex(linear) {
  return `#${linearParaSrgb255(linear)
    .map((c) => Math.round(c).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

/** Se a cor linear é a da entrada `nome` da paleta, dentro da tolerância. */
export function ehACorDoNome(linear, nome) {
  const entrada = POR_NOME.get(nome);
  if (!entrada) return false;
  const srgb = linearParaSrgb255(linear);
  const valor = Number.parseInt(entrada.cor.slice(1), 16);
  return [16, 8, 0].every((desloca, i) => Math.abs(((valor >> desloca) & 255) - srgb[i]) <= TOLERANCIA_SRGB);
}

/** A entrada da paleta ({ nome, cor, aspereza }) igual à cor linear, dentro da tolerância, ou null. */
export function corDaPaleta(linear) {
  const srgb = linearParaSrgb255(linear);
  return (
    PALETA.find(({ cor }) => {
      const valor = Number.parseInt(cor.slice(1), 16);
      return [16, 8, 0].every((desloca, i) => Math.abs(((valor >> desloca) & 255) - srgb[i]) <= TOLERANCIA_SRGB);
    }) ?? null
  );
}
