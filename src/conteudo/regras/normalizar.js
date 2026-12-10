// Normalização de texto para comparar nomes e procurar marcas: sem acento,
// minúsculo, só letras e números. Não conhece a lista de marcas.
// JavaScript puro: roda no navegador e nos testes, sem DOM.

/**
 * Texto sem acento, minúsculo, só letras e números separados por um espaço, com
 * espaço nas pontas; letra e número colados viram palavras separadas ("omo5kg"
 * vira " omo 5 kg ").
 */
export function normalizar(texto) {
  const limpo = texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/([a-z])(?=[0-9])|([0-9])(?=[a-z])/g, "$1$2 ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return ` ${limpo} `;
}

// Fim de frase: vírgula, ponto e vírgula, dois pontos, interrogação, exclamação,
// reticências, parênteses e aspas sempre; ponto só quando vem seguido de espaço
// (ou do fim) e a palavra antes dele tem mais de duas letras, para "Dr. Oetker"
// e "S. Clara" continuarem juntos e "água. Pedra" ficar separado.
const FIM_DE_FRASE = /[,;:!?…()[\]{}"“”«»\n]+|(?<!(?:^|[\s.])\p{L}{1,2})\.(?=\s|$)/u;

/** Trechos do texto entre as pontuações de fim de frase. */
export function frases(texto) {
  return texto.split(new RegExp(FIM_DE_FRASE, "gu")).filter((trecho) => trecho.trim() !== "");
}
