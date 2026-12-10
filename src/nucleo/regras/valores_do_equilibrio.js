// Valores do equilíbrio da saúde (núcleo 5): a parte mínima da cesta e a saúde
// que o mês perde sem comida, com a origem de cada número (plano da etapa 5).
// Ficam fora de valores_das_consequencias.js, em que cada taxa em pontos-base
// tem um assunto educativo de finanças no conteúdo: a cesta mínima não é juros.

export const VALORES_DO_EQUILIBRIO = Object.freeze({
  cestaMinima: Object.freeze({
    nome: "Parte mínima da cesta de referência comprada no mês para a saúde não cair",
    pontosBase: 7000,
    origem:
      "Decisão do orquestrador na etapa 5 do núcleo (revisão do PR #14): abaixo de 70% da cesta de referência (as compras planejadas, 1,5 cesta básica do DIEESE), a parcela que come a comida tem consequência na saúde.",
  }),
  saudeSemCesta: Object.freeze({
    nome: "Saúde que o mês perde quando nada da cesta é comprado",
    valor: 10,
    origem:
      "Decisão de jogo na etapa 5 do núcleo: o mesmo que a pior partida de um minijogo (LIMITE_VARIACAO_SAUDE); abaixo da parte mínima, a perda é proporcional ao que faltou, arredondada para cima, e conta no teto de ±20 do mês.",
  }),
});
