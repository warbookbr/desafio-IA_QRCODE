// Valores das consequências do mês: juros do cartão, rendimento da reserva e
// energia pela saúde, com a origem de cada número (tabela e justificativa no
// plano da etapa 3 do núcleo). Taxas em pontos-base: 1500 é 15%.

export const VALORES_DAS_CONSEQUENCIAS = Object.freeze({
  jurosCartao: Object.freeze({
    nome: "Juros do rotativo do cartão, ao mês",
    pontosBase: 1500,
    origem:
      "Banco Central, série SGS 25477 (taxa média mensal de juros, pessoas físicas, cartão de crédito rotativo): 15,19% a.m. em outubro de 2026, conferida em 10/12/2026; arredondada a 15%.",
  }),
  jurosParcelado: Object.freeze({
    nome: "Juros do parcelamento da fatura do cartão, ao mês",
    pontosBase: 950,
    origem:
      "Banco Central, série SGS 25478 (taxa média mensal de juros, pessoas físicas, cartão de crédito parcelado): 9,42% a.m. em outubro de 2026, conferida em 10/12/2026; arredondada a 9,5%. Pela Resolução CMN 4.549/2017, o rotativo só vale até a fatura seguinte; o resto vai para o parcelamento.",
  }),
  parcelasDoParcelamento: Object.freeze({
    nome: "Número de parcelas fixas do parcelamento da fatura",
    valor: 12,
    origem: "Decisão de jogo: um ano em parcelas fixas (tabela Price), prazo comum nas ofertas de parcelamento de fatura.",
  }),
  tetoDeEncargos: Object.freeze({
    nome: "Teto dos juros e encargos do cartão, em relação ao valor original da dívida",
    pontosBase: 10000,
    origem:
      "Lei 14.690/2023 (Desenrola), art. 28, e Resolução CMN 5.112/2023: juros e encargos do rotativo e do parcelamento da fatura não passam de 100% do valor original da dívida.",
  }),
  rendimentoReserva: Object.freeze({
    nome: "Rendimento da reserva de emergência, ao mês",
    pontosBase: 70,
    origem:
      "Banco Central, série SGS 195 (rentabilidade da poupança a partir de 04/05/2012): 0,6698% no período de 08/12/2026 a 08/01/2027, conferida em 10/12/2026; arredondada a 0,7%.",
  }),
  energiaPorFaixa: Object.freeze({
    nome: "Energia do mês pela faixa de saúde do mês anterior",
    valores: Object.freeze({ ruim: 60, regular: 80, boa: 100 }),
    origem: "Decisão de jogo (docs/JOGO.md: saúde ruim dá menos energia): cada faixa abaixo de boa tira uma partida de 20.",
  }),
  custoEnergiaPartida: Object.freeze({
    nome: "Energia gasta por uma partida de minijogo de recuperação",
    valor: 20,
    origem: "Decisão de jogo: um quinto da escala, para caberem 5, 4 e 3 partidas nas faixas boa, regular e ruim.",
  }),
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
