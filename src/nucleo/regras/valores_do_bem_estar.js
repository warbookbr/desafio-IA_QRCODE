// Valores do bem-estar (núcleo 5): o medidor novo, de 0 a 100, e os efeitos do
// começo do mês, com a origem de cada número (tabela e justificativa no plano
// da etapa 5). Os limites por partida e por mês ficam no contrato
// (LIMITE_VARIACAO_BEM_ESTAR e LIMITE_VARIACAO_BEM_ESTAR_MES).

/** Bem-estar no começo da partida: o mesmo da saúde inicial. */
export const BEM_ESTAR_INICIAL = 60;

export const VALORES_DO_BEM_ESTAR = Object.freeze({
  tendencia: Object.freeze({
    nome: "Volta do bem-estar para o meio, todo começo de mês",
    alvo: 60,
    pontosBase: 1000,
    origem:
      "Decisão de jogo (revisão do PR #20, achado 7): todo mês, antes dos outros efeitos, o bem-estar anda 10% do caminho até 60 (o inicial), arredondado em direção a 60. Assim o medidor não satura em 100: com a mesa e sem dívida, ele para perto de 80.",
  }),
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
    nome: "Parcelas do cartão em aberto no começo do mês (parcelamento da fatura ou planos da casa), a cada R$ 500,00 de parcela",
    valor: -1,
    aCadaCentavos: 50000,
    maximo: 4,
    origem:
      "Decisão de jogo (revisão do PR #20, achado 7): a dívida pesa pela parte da renda que a parcela do mês come. -1 a cada R$ 500,00 (ou fração) da soma das parcelas do mês, de 1 a 4: a horta parcelada (R$ 25,70 por mês) tira 1; a casa toda parcelada na normal (perto de R$ 725 por mês), 2; o rotativo continua tirando 4.",
  }),
  quebrado: Object.freeze({
    nome: "Coisa quebrada sem conserto, por coisa, no começo do mês",
    valor: -2,
    maximo: 3,
    origem:
      "Decisão de jogo: gancho dos eventos da etapa 6, que decide o que quebra e quando é consertado; até 3 coisas (-6), para caber no teto de ±20 do mês com a dívida.",
  }),
});
