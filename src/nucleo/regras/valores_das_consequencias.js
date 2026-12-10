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
});
