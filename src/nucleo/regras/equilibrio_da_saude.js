// Equilíbrio da saúde (etapa 5 do núcleo, decisão do orquestrador sobre a
// pendência da etapa 4): as partidas de recuperação só devolvem o que o mês
// tirou, e a cesta comprada abaixo de 70% da cesta de referência tira saúde,
// proporcional ao que faltou. Regras puras, em inteiros; quem aplica é mes.js,
// sempre dentro do teto de ±20 do mês. Valores em valores_das_consequencias.js.
import { VALORES_DAS_CONSEQUENCIAS } from "./valores_das_consequencias.js";
import { COMPRAS_PLANEJADAS_CENTAVOS } from "./valores_do_mes.js";

const PONTOS_BASE_POR_INTEIRO = 10000;

/** Cesta de referência do mês: as compras planejadas (1,5 cesta básica do DIEESE), em centavos. */
export const CESTA_DE_REFERENCIA_CENTAVOS = COMPRAS_PLANEJADAS_CENTAVOS;

/** Parte mínima da cesta, em centavos: abaixo dela a saúde cai (70% da referência, para baixo ao centavo). */
export function cestaMinimaCentavos(referenciaCentavos = CESTA_DE_REFERENCIA_CENTAVOS) {
  return Math.floor((referenciaCentavos * VALORES_DAS_CONSEQUENCIAS.cestaMinima.pontosBase) / PONTOS_BASE_POR_INTEIRO);
}

/** Valor dos itens de um resultado (quantidade vezes preço), em centavos: a comida comprada na partida. */
export function valorDosItens(itens) {
  return itens.reduce((soma, item) => soma + item.quantidade * item.precoUnitarioCentavos, 0);
}

/**
 * Saúde que a cesta do mês tira (zero ou negativa): nada se a comida comprada
 * chega à parte mínima; abaixo dela, proporcional ao que faltou, até
 * -saudeSemCesta quando nada foi comprado, arredondada para cima (em módulo).
 */
export function saudePelaCesta(compradaCentavos, referenciaCentavos = CESTA_DE_REFERENCIA_CENTAVOS) {
  const minima = cestaMinimaCentavos(referenciaCentavos);
  const falta = Math.max(0, minima - Math.max(0, compradaCentavos));
  if (falta === 0) return 0;
  const maximo = VALORES_DAS_CONSEQUENCIAS.saudeSemCesta.valor;
  return -Math.ceil((maximo * falta) / minima);
}

/**
 * Quanto uma partida de recuperação pode dar de saúde: o pedido, sem passar
 * do teto da recuperação (a saúde do começo do mês com o bônus da casa).
 * Perdas passam inteiras.
 */
export function ganhoDaRecuperacao(saude, tetoDaRecuperacao, variacao) {
  if (variacao <= 0) return variacao;
  return Math.min(variacao, Math.max(0, tetoDaRecuperacao - saude));
}
