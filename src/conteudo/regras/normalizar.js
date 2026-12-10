// Normalização de texto para comparar nomes e procurar marcas: sem acento,
// minúsculo, só letras e números. Não conhece a lista de marcas.
// JavaScript puro: roda no navegador e nos testes, sem DOM.

/** Texto sem acento, minúsculo, só letras e números separados por um espaço, com espaço nas pontas. */
export function normalizar(texto) {
  const limpo = texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return ` ${limpo} `;
}
