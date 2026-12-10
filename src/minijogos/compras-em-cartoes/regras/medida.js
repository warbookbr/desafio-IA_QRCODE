// Medida da embalagem lida do texto do conteúdo ("350 g", "1 litro", "barra de
// 90 g"), para comparar cartões por kg ou por litro. Sem medida no texto
// ("dúzia", "6 tabletes"), não há comparação. JavaScript puro.

const UNIDADES = Object.freeze({ g: ["kg", 1], kg: ["kg", 1000], ml: ["litro", 1], l: ["litro", 1000], litro: ["litro", 1000], litros: ["litro", 1000] });
const PADRAO = /(\d+(?:,\d+)?)\s*(kg|g|ml|litros|litro|l)(?![\p{L}])/iu;

/** { quantidade (em g ou ml), unidade ("kg" ou "litro") } da embalagem, ou null. */
export function medidaDaEmbalagem(embalagem) {
  const achado = PADRAO.exec(embalagem ?? "");
  if (!achado) return null;
  const [unidade, fator] = UNIDADES[achado[2].toLowerCase()];
  return Object.freeze({ quantidade: Number(achado[1].replace(",", ".")) * fator, unidade });
}

/** Preço por kg ou por litro do que o cartão leva, em centavos arredondados, ou null. */
export function precoPorMedida(cartao) {
  const medida = medidaDaEmbalagem(cartao.embalagem);
  if (!medida) return null;
  return Object.freeze({ centavos: Math.round((cartao.custoCentavos * 1000) / (cartao.quantidadeLevada * medida.quantidade)), unidade: medida.unidade });
}
