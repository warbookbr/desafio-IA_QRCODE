// Valores da casa: o catálogo de melhorias e os tetos das vantagens, com a
// origem de cada número (tabela e justificativa no plano da etapa 4 do núcleo).
// O id de cada melhoria é o nome da âncora da peça 3D no nos-modelar. Os preços
// são estimativas de dezembro de 2026, não estatística oficial.

const GUIA = "Guia Alimentar para a População Brasileira (Ministério da Saúde, 2ª edição, 2014)";

function melhoria({ vantagem, ...resto }) {
  return Object.freeze({ ...resto, vantagem: Object.freeze({ ...vantagem }) });
}

/** Tetos das vantagens da casa por mês, aplicados por regra (casa.js), não só pelo catálogo. */
export const TETOS_DA_CASA = Object.freeze({
  economiaCentavos: 5000,
  saude: 2,
  energia: 20,
  origem:
    "Decisão de jogo: a economia da casa fica abaixo de 4% da sobra do mês (R$ 1.405,00); a saúde, +2 por mês, conta no teto de ±20 do mês e leva 15 meses para tirar a saúde de ruim para boa sozinha; a energia, +20, é uma partida a mais.",
});

/** Melhorias da casa, na ordem em que aparecem para o jogador. */
export const CATALOGO_DA_CASA = Object.freeze(
  [
    {
      id: "ancora-horta",
      nome: "Horta em vasos",
      precoCentavos: 18000,
      origemPreco: "Estimativa de dezembro de 2026: vasos, terra, adubo e mudas de cheiro-verde, alface e couve em loja de construção.",
      vantagem: {
        tipo: "economia",
        valor: 2000,
        descricao: "Verduras e temperos da horta",
        origem: `Estimativa: uns 4 maços de cheiro-verde e 2 pés de folhas por mês que a família deixa de comprar. ${GUIA}: fazer de alimentos in natura a base da alimentação.`,
      },
    },
    {
      id: "ancora-fogao",
      nome: "Fogão de 4 bocas com forno",
      precoCentavos: 89900,
      origemPreco: "Estimativa de dezembro de 2026: fogão de piso de 4 bocas com forno, modelo de entrada, em loja de departamento.",
      vantagem: {
        tipo: "saude",
        valor: 1,
        descricao: "Mais comida feita em casa",
        origem: `${GUIA}, capítulo 5 e "Dez passos": desenvolver as habilidades culinárias e preferir preparações culinárias a alimentos ultraprocessados.`,
      },
    },
    {
      id: "ancora-mesa",
      nome: "Mesa com 4 cadeiras",
      precoCentavos: 65000,
      origemPreco: "Estimativa de dezembro de 2026: conjunto de mesa com 4 cadeiras, modelo de entrada, em loja de departamento.",
      vantagem: {
        tipo: "saude",
        valor: 1,
        descricao: "Refeições em família, à mesa",
        origem: `${GUIA}, capítulo 4: comer com regularidade e atenção, em ambientes apropriados e, sempre que possível, com companhia.`,
      },
    },
    {
      id: "ancora-cama",
      nome: "Colchão de casal novo",
      precoCentavos: 85000,
      origemPreco: "Estimativa de dezembro de 2026: colchão de casal de espuma, modelo de entrada, em loja de departamento.",
      vantagem: {
        tipo: "energia",
        valor: 20,
        descricao: "Noites mais bem dormidas",
        origem: "Decisão de jogo: dormir melhor dá uma partida a mais (20 de energia) quando a saúde não está boa; com saúde boa, a energia já é 100.",
      },
    },
    {
      id: "ancora-geladeira",
      nome: "Geladeira frost-free nova",
      precoCentavos: 249900,
      origemPreco:
        "Estimativa de dezembro de 2026: geladeira frost-free duplex de 320 a 380 litros, classe A na etiqueta do Inmetro, modelo de entrada, em loja de departamento (anúncios de 2026 entre R$ 2.250 e R$ 2.500).",
      vantagem: {
        tipo: "economia",
        valor: 3000,
        descricao: "Menos comida estragada e menos energia (geladeira nova)",
        origem:
          "R$ 20,00 de energia: estimativa conservadora de uns 20 kWh a menos por mês que uma geladeira de 10 a 15 anos (comparações publicadas em 2026 dão de 35 a 37 kWh), a R$ 0,95 por kWh, a tarifa da etapa 2. R$ 10,00 de comida, estimativa: a família desperdiça 128,8 kg de comida por ano (Embrapa/FGV, 2018), 10,7 kg por mês; carne bovina (20%), frango (15%), hortaliças (4%) e frutas (4%), os itens que dependem da geladeira, são 43%, ou 4,6 kg por mês, a uns R$ 29 o kg pelos preços do conteúdo do jogo: R$ 133 por mês. A pesquisa liga o desperdício a sobras de preparo, não à geladeira; o jogo supõe que a geladeira nova evita uns 10% disso (R$ 13) e arredonda para baixo.",
      },
    },
  ].map(melhoria),
);

/** Formas de pagamento de uma melhoria. */
export const FORMAS_DE_PAGAMENTO = Object.freeze(["a_vista", "parcelado"]);
