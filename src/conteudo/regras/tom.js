// Tom dos textos educativos: calmo, sem sermão e sem culpa (docs/JOGO.md:
// "sem tom de sermão"). Padrões de cobrança e de julgamento dirigidos ao
// jogador, não palavras soltas (revisão do PR #16, achado 4): "Quem deve no
// rotativo", "Consumir não é errado", "nem mocinho nem vilão", "sem culpa",
// "menos comida no lixo" e "tem de ser mais vantajoso" passam. A lista é uma
// rede: o tom continua sendo revisado na leitura. Usada pelo gate de conteúdo.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { normalizar } from "./normalizar.js";

/**
 * Padrões de sermão: [nome para a mensagem, expressão sobre o texto
 * normalizado (sem acento, minúsculo, palavras separadas por um espaço)]. Cada
 * padrão casa com palavras inteiras.
 */
export const PADROES_DE_SERMAO = Object.freeze([
  // Ordem e cobrança dirigidas ao jogador
  ["você deve", "voce (?:nao )?dev(?:e|em|eria|eriam|ia|era)"],
  ["você precisa", "voce (?:nao )?precisa"],
  ["você tem que", "voce (?:nao )?tem (?:que|de)"],
  ["você não pode", "voce nao pode"],
  ["é preciso", "e preciso"],
  ["devemos", "dev(?:emos|eriamos|iamos)"],
  ["não gaste", "nao gast(?:e|em)"],
  ["fuja", "fuj(?:a|am)"],
  ["evite", "evit(?:e|em)"],
  ["não compre", "(?:nao|nunca|jamais) compr(?:e|em)"],
  ["não coma", "(?:nao|nunca|jamais) com(?:a|am)"],
  ["pare de", "parem? de"],
  // Julgamento e culpa
  ["é errado", "(?<!nao )(?:e|esta|sao|estao) errad(?:o|a|os|as)"],
  ["culpa sua", "(?:culpa (?:sua|de voce)|sua culpa)"],
  ["vergonha", "(?:que|e uma|da|de) vergonha"],
  ["irresponsável", "(?:irresponsave(?:l|is)|irresponsabilidade)"],
  ["burrice", "burrices?"],
  ["proibido", "(?:e|sao|esta|estao) proibid(?:o|a|os|as)"],
  // Comida demonizada (docs/JOGO.md: sem demonizar comida nem quem come)
  ["porcaria", "porcarias?"],
  ["vilão", "(?<!nem )(?<!nem o )vil(?:ao|oes)"],
  ["é lixo", "(?:e|sao) (?:um |uma )?lixo"],
  ["veneno", "venenos?"],
  ["engorda", "engordam?"],
]);

const EXPRESSOES = PADROES_DE_SERMAO.map(([nome, padrao]) => [nome, new RegExp(`(?<= )(?:${padrao})(?= )`)]);

/**
 * Nomes dos padrões de sermão encontrados no texto, na ordem da lista; o ponto
 * de exclamação também conta (tom de bronca), e aparece como "!".
 */
export function procurarSermao(texto) {
  const normalizado = normalizar(texto);
  const achados = EXPRESSOES.filter(([, expressao]) => expressao.test(normalizado)).map(([nome]) => nome);
  return texto.includes("!") ? [...achados, "!"] : achados;
}
