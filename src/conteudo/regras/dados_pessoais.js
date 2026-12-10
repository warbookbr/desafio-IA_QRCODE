// Busca de dado pessoal num texto do conteúdo (gate de conteúdo): CPF, CNPJ,
// e-mail, telefone, chave de acesso da nota (em grupos de 4 dígitos) e número
// longo (código de barras, chave de nota colada, documento sem pontuação). Nome de consumidor não tem formato: o nome de produto só
// aceita letras, espaço e hífen, e a revisão dos nomes é feita à mão.
// JavaScript puro: roda no navegador e nos testes, sem DOM.

// Entre os blocos de CPF e CNPJ: nada, ou até dois de espaço, ponto, barra,
// hífen ou travessão ("123.456.789-09", "123 456 789 09", "12345678909").
const SEP = String.raw`[\s./\-–]{0,2}`;
// Entre os blocos do telefone: nada, ou um espaço, ponto ou hífen.
const SEP_TEL = String.raw`[\s.\-]?`;

const PADROES = [
  ["CPF", new RegExp(String.raw`(?<!\d)\d{3}${SEP}\d{3}${SEP}\d{3}${SEP}\d{2}(?!\d)`)],
  ["CNPJ", new RegExp(String.raw`(?<!\d)\d{2}${SEP}\d{3}${SEP}\d{3}${SEP}\d{4}${SEP}\d{2}(?!\d)`)],
  ["e-mail", /[^\s@]+@[^\s@]+\.[^\s@]+/],
  // Telefone com DDD entre parênteses: "(51) 3333-4444", "(51) 99876 5432".
  ["telefone", new RegExp(String.raw`\(\s*0?\d{2}\s*\)\s*(?:9${SEP_TEL})?\d{4}${SEP_TEL}\d{4}(?!\d)`)],
  // Celular, com o 9 inicial, com ou sem DDD: "51 99876 5432", "99876-5432".
  // Sem DDD nem 9, "2017-2018" e "1000-2000" não são telefone.
  ["telefone", new RegExp(String.raw`(?<!\d)(?:\+?55\s*)?(?:0?\d{2}${SEP_TEL})?9${SEP_TEL}\d{4}${SEP_TEL}\d{4}(?!\d)`)],
  // Chave de acesso da nota como a SEFAZ imprime: 3 ou mais grupos de 4
  // dígitos separados por espaço (revisão do PR #10, achado 7). Dois anos
  // seguidos ("2024 2025") não bastam.
  ["chave de acesso", /(?<!\d)\d{4}(?: \d{4}){2,}(?!\d)/],
  // 8 dígitos seguidos ou mais que não sejam exatamente um CPF ou um CNPJ.
  ["número longo", /(?<!\d)(?!\d{11}(?!\d))(?!\d{14}(?!\d))\d{8,}(?!\d)/],
];

/** Tipos de dado pessoal encontrados no texto, sem repetição. */
export function procurarDadosPessoais(texto) {
  const tipos = PADROES.filter(([, padrao]) => padrao.test(texto)).map(([tipo]) => tipo);
  return [...new Set(tipos)];
}
