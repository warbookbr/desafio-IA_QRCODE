// Tom dos textos educativos: calmo, sem sermão e sem culpa (docs/JOGO.md:
// "sem tom de sermão"). Lista de palavras e expressões que deixam o texto com
// cara de bronca, procuradas por palavra inteira, sem acento e sem diferença de
// maiúscula ("devedor" passa, "deve" não). Usada pelo gate de conteúdo.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { normalizar } from "./normalizar.js";

/** Palavras e expressões de sermão, já normalizadas (sem acento, minúsculas). */
export const PALAVRAS_DE_SERMAO = Object.freeze([
  // Ordem e obrigação
  "voce deveria",
  "voce precisa",
  "voce tem que",
  "deveria",
  "deveriam",
  "deve",
  "devem",
  "devia",
  "tem que",
  "tem de",
  "obrigatorio",
  "obrigatoria",
  "proibido",
  "proibida",
  "proibidos",
  "proibidas",
  "evite",
  "evitem",
  "nao coma",
  "nao compre",
  "pare de",
  "nunca",
  "jamais",
  // Culpa e julgamento
  "culpa",
  "vergonha",
  "errado",
  "errada",
  "errados",
  "erradas",
  "irresponsavel",
  "irresponsaveis",
  "fracasso",
  "pecado",
  "vilao",
  // Comida demonizada (docs/JOGO.md: sem demonizar comida nem quem come)
  "veneno",
  "lixo",
  "porcaria",
  "besteira",
  "engorda",
]);

/**
 * Palavras de sermão encontradas no texto, na ordem da lista; o ponto de
 * exclamação também conta (tom de bronca), e aparece como "!".
 */
export function procurarSermao(texto) {
  const normalizado = normalizar(texto);
  const achadas = PALAVRAS_DE_SERMAO.filter((palavra) => normalizado.includes(` ${palavra} `));
  return texto.includes("!") ? [...achadas, "!"] : achadas;
}
