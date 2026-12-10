// Valores do mês: renda e contas fixas da família do jogo, em centavos, com a
// origem de cada número (tabela e justificativa no plano da etapa 2 do núcleo).
// São estimativas para dezembro de 2026, não estatística oficial.

/** Saúde e energia no começo da partida. */
export const SAUDE_INICIAL = 60;
export const ENERGIA_INICIAL = 100;

function congelar(valor) {
  return Object.freeze({ ...valor });
}

export const VALORES_DO_MES = Object.freeze({
  renda: congelar({
    nome: "Renda da família",
    valorCentavos: 300000,
    origem: "Dois salários mínimos de 2026 (R$ 1.621,00 cada) menos o INSS de 7,5%: R$ 2.998,84, arredondado.",
  }),
  contas: Object.freeze(
    [
      {
        nome: "Aluguel",
        valorCentavos: 90000,
        origem: "Casa de dois quartos na periferia de uma capital; estimativa.",
      },
      {
        nome: "Energia elétrica",
        valorCentavos: 16000,
        origem:
          "Cerca de 170 kWh por mês (consumo residencial médio, EPE) a uns R$ 0,95 por kWh com tributos: estimativa a partir da tarifa média residencial de R$ 0,76 por kWh sem tributos (Informativo Tarifário do MME, maio de 2026).",
      },
      {
        nome: "Água e esgoto",
        valorCentavos: 9000,
        origem: "Cerca de 10 m³ por mês na tarifa residencial de uma companhia estadual.",
      },
      {
        nome: "Gás de cozinha",
        valorCentavos: 11500,
        origem: "Um botijão de 13 kg por mês, perto do preço médio de revenda da ANP.",
      },
      {
        nome: "Internet e celular",
        valorCentavos: 11000,
        origem: "Banda larga popular (cerca de R$ 80) e um celular pré-pago (cerca de R$ 30).",
      },
      {
        nome: "Transporte",
        valorCentavos: 22000,
        origem: "44 passagens de ônibus de R$ 5,00: um adulto sem vale-transporte.",
      },
    ].map(congelar),
  ),
});

/** Soma das contas fixas, em centavos. */
export function totalContasCentavos(valores = VALORES_DO_MES) {
  return valores.contas.reduce((soma, conta) => soma + conta.valorCentavos, 0);
}

/**
 * Compras de comida planejadas da família no mês: 1,5 cesta básica do DIEESE.
 * Não é conta fixa: é o que a família pretende gastar com comida (os robôs e o
 * conteúdo usam como referência de preço da cesta).
 */
export const COMPRAS_PLANEJADAS = Object.freeze({
  nome: "Compras de comida planejadas",
  valorCentavos: 127500,
  origem:
    "1,5 cesta básica do DIEESE: média simples das 27 capitais em novembro de 2026, R$ 849,43 (DIEESE/Conab, 2026/11); a cesta é para um adulto, e 1,5 cesta é apertado, como numa família de renda modesta.",
});

/** Valor das compras planejadas, em centavos (R$ 1.275,00). */
export const COMPRAS_PLANEJADAS_CENTAVOS = COMPRAS_PLANEJADAS.valorCentavos;
