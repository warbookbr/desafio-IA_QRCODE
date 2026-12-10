// Valores do bem-estar (núcleo 5): o medidor novo, de 0 a 100, e os efeitos do
// começo do mês, com a origem de cada número (tabela e justificativa no plano
// da etapa 5). Os limites por partida e por mês ficam no contrato
// (LIMITE_VARIACAO_BEM_ESTAR e LIMITE_VARIACAO_BEM_ESTAR_MES).

/** Bem-estar no começo da partida: o mesmo da saúde inicial. */
export const BEM_ESTAR_INICIAL = 60;

export const VALORES_DO_BEM_ESTAR = Object.freeze({
  mesa: Object.freeze({
    nome: "Refeições em família, à mesa, por mês",
    id: "ancora-mesa",
    valor: 2,
    origem:
      "Guia Alimentar para a População Brasileira (Ministério da Saúde, 2014), capítulo 4: comer em companhia. Pequeno, como o bônus de saúde da casa (+1 por melhoria); vale do mês seguinte à compra em diante.",
  }),
  rotativo: Object.freeze({
    nome: "Dívida no rotativo do cartão no começo do mês",
    valor: -4,
    origem:
      "Decisão de jogo: o mês anterior fechou no vermelho e foi para o rotativo (15% ao mês), a dívida de emergência; pesa o dobro das parcelas.",
  }),
  parcelas: Object.freeze({
    nome: "Parcelas do cartão em aberto no começo do mês (parcelamento da fatura ou planos da casa)",
    valor: -2,
    origem:
      "Decisão de jogo: dívida pesa no bem-estar. Num ano de parcelas, -24, a mesma ordem da saúde que a cesta abaixo de 70% tira de quem parcela tudo.",
  }),
  quebrado: Object.freeze({
    nome: "Coisa quebrada sem conserto, por coisa, no começo do mês",
    valor: -2,
    maximo: 3,
    origem:
      "Decisão de jogo: gancho dos eventos da etapa 6, que decide o que quebra e quando é consertado; até 3 coisas (-6), para caber no teto de ±20 do mês com a dívida.",
  }),
});
