// Valores das dificuldades (núcleo 5): salário, dinheiro e reserva iniciais,
// casa inicial, limite do cartão e o parâmetro dos eventos (que a etapa 6
// usa), com a origem de cada número (tabela e calibração com os robôs no plano
// da etapa 5). Juros, contas, preços e a cesta são os mesmos nas três: a
// dificuldade muda o aperto, não a regra (docs/JOGO.md). A normal é o jogo das
// etapas 2 a 4.

const SALARIO_MINIMO = "salário mínimo de 2026 (R$ 1.621,00) menos o INSS";

function dificuldade({ melhoriasIniciais, eventos, origem, ...resto }) {
  return Object.freeze({
    ...resto,
    melhoriasIniciais: Object.freeze([...melhoriasIniciais]),
    eventos: Object.freeze({ ...eventos }),
    origem: Object.freeze({ ...origem }),
  });
}

/** As dificuldades, da mais leve à mais pesada. */
export const DIFICULDADES = Object.freeze({
  tranquila: dificuldade({
    nome: "Tranquila",
    rendaCentavos: 380000,
    saldoInicialCentavos: 50000,
    reservaInicialCentavos: 100000,
    melhoriasIniciais: ["ancora-fogao", "ancora-geladeira"],
    limiteCartaoCentavos: 800000,
    eventos: { chancePorSemanaPontosBase: 500, intensidadePontosBase: 7500 },
    origem: {
      renda: `Uns 2,5 vezes o ${SALARIO_MINIMO}, arredondado: a sobra do mês (R$ 2.205,00) cobre a cesta mais cara do sorteio com os lanches e o passeio do gastador; há folga.`,
      dinheiroInicial: "Decisão de jogo: algum dinheiro (R$ 500,00 no saldo) e uma reserva de R$ 1.000,00, perto de dois imprevistos de R$ 600,00 dos robôs, menos de um mês de contas.",
      casaInicial: "docs/JOGO.md: a casa da tranquila começa com geladeira e fogão (a geladeira nova e o fogão do catálogo, já pagos).",
      limiteCartao: "Decisão de jogo: uns dois salários da família, acima da normal; cabe a casa toda parcelada.",
      eventos: "Parâmetro para a etapa 6 (proposta inicial): eventos raros e leves, 5% de chance por semana e 75% do custo de referência.",
    },
  }),
  normal: dificuldade({
    nome: "Normal",
    rendaCentavos: 300000,
    saldoInicialCentavos: 0,
    reservaInicialCentavos: 0,
    melhoriasIniciais: [],
    limiteCartaoCentavos: 600000,
    eventos: { chancePorSemanaPontosBase: 1000, intensidadePontosBase: 10000 },
    origem: {
      renda: `O jogo das etapas 2 a 4: dois salários mínimos de 2026 menos o INSS de 7,5% (R$ 2.998,84), arredondado (valores_do_mes.js).`,
      dinheiroInicial: "O jogo das etapas 2 a 4: sem saldo nem reserva antes da primeira renda.",
      casaInicial: "O jogo das etapas 2 a 4: nenhuma melhoria do catálogo; a geladeira velha (docs/JOGO.md) não é melhoria.",
      limiteCartao: "Decisão de jogo: duas rendas da família (R$ 6.000,00), perto do que um banco dá a quem ganha uns dois salários mínimos; cabe a casa toda parcelada no mês 1 (R$ 5.078,00), e os robôs da etapa 4 jogam igual.",
      eventos: "Parâmetro para a etapa 6 (proposta inicial): eventos médios, 10% de chance por semana e 100% do custo de referência.",
    },
  }),
  apertada: dificuldade({
    nome: "Apertada",
    rendaCentavos: 260000,
    saldoInicialCentavos: 0,
    reservaInicialCentavos: 0,
    melhoriasIniciais: [],
    limiteCartaoCentavos: 200000,
    eventos: { chancePorSemanaPontosBase: 1500, intensidadePontosBase: 12500 },
    origem: {
      renda: `Uns 1,7 vez o ${SALARIO_MINIMO}, arredondado: a sobra do mês (R$ 1.005,00) cobre uns 73% da cesta média do sorteio; quem guarda 10% compra uns 54% (esforço). A lição de planejar aparece no dinheiro e no bem-estar; a saúde, na apertada, só é acompanhada (plano da etapa 5: ela depende da margem sobre a cesta mínima). O aperto maior vem dos eventos da etapa 6.`,
      dinheiroInicial: "docs/JOGO.md: nada guardado e nada no saldo.",
      casaInicial: "docs/JOGO.md: a casa quase vazia; nenhuma melhoria do catálogo.",
      limiteCartao: "Decisão de jogo: R$ 2.000,00, menos de uma renda da família, um terço da normal; não cabe a casa toda parcelada no mês 1, só parte dela.",
      eventos: "Parâmetro para a etapa 6 (proposta inicial): eventos frequentes e mais pesados, 15% de chance por semana e 125% do custo de referência.",
    },
  }),
});

/** A dificuldade de quem não escolhe: a normal, o jogo das etapas 2 a 4. */
export const DIFICULDADE_PADRAO = "normal";
