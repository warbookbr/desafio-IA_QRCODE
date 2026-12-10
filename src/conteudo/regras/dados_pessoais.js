// Busca de dado pessoal num texto do conteúdo (gate de conteúdo): CPF, CNPJ,
// e-mail, telefone e número longo (código de barras, chave de nota, documento
// sem pontuação). Nome de consumidor não tem formato: o nome de produto só
// aceita letras, espaço e hífen, e a revisão dos nomes é feita à mão.
// JavaScript puro: roda no navegador e nos testes, sem DOM.

const PADROES = [
  ["CPF", /(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/],
  ["CPF", /(?<![\d.])\d{11}(?![\d.])/],
  ["CNPJ", /(?<!\d)\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}(?!\d)/],
  ["CNPJ", /(?<![\d.])\d{14}(?![\d.])/],
  ["e-mail", /[^\s@]+@[^\s@]+\.[^\s@]+/],
  ["telefone", /(?<!\d)(?:\(?\d{2}\)?\s*)?9?\d{4}-\d{4}(?!\d)/],
  // 8 dígitos seguidos ou mais que não sejam exatamente um CPF ou um CNPJ.
  ["número longo", /(?<!\d)(?!\d{11}(?!\d))(?!\d{14}(?!\d))\d{8,}(?!\d)/],
];

/** Tipos de dado pessoal encontrados no texto, sem repetição. */
export function procurarDadosPessoais(texto) {
  const tipos = PADROES.filter(([, padrao]) => padrao.test(texto)).map(([tipo]) => tipo);
  return [...new Set(tipos)];
}
