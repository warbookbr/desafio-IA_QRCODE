// Equilíbrio da saúde (etapa 5 do núcleo, decisão do orquestrador sobre a
// pendência da etapa 4): as partidas de recuperação só devolvem o que o mês
// tirou, e a cesta comprada abaixo de 70% da cesta de referência tira saúde,
// proporcional ao que faltou. Regras puras, em inteiros; quem aplica é mes.js,
// sempre dentro do teto de ±20 do mês. Valores em valores_do_equilibrio.js.
import { VALORES_DO_EQUILIBRIO } from "./valores_do_equilibrio.js";
import { COMPRAS_PLANEJADAS_CENTAVOS } from "./valores_do_mes.js";

const PONTOS_BASE_POR_INTEIRO = 10000;

/** A cesta inteira, em pontos-base: a cobertura da lista e a parte da referência vão de 0 a 10000. */
export const CESTA_INTEIRA_PONTOS_BASE = PONTOS_BASE_POR_INTEIRO;

/** Cobertura da lista (de 0 a 1, do contrato) em pontos-base inteiros. */
export const coberturaEmPontosBase = (cobertura) => Math.round(cobertura * PONTOS_BASE_POR_INTEIRO);

/** Parte da cesta de referência que o dinheiro pagou, em pontos-base, para baixo e até a cesta inteira. */
export function parteDaCestaPeloDinheiro(compradaCentavos, referenciaCentavos = CESTA_DE_REFERENCIA_CENTAVOS) {
  return Math.min(CESTA_INTEIRA_PONTOS_BASE, Math.floor((Math.max(0, compradaCentavos) * PONTOS_BASE_POR_INTEIRO) / referenciaCentavos));
}

/** Cesta de referência do mês: as compras planejadas (1,5 cesta básica do DIEESE), em centavos. */
export const CESTA_DE_REFERENCIA_CENTAVOS = COMPRAS_PLANEJADAS_CENTAVOS;

/** Parte mínima da cesta, em centavos: abaixo dela a saúde cai (70% da referência, para baixo ao centavo). */
export function cestaMinimaCentavos(referenciaCentavos = CESTA_DE_REFERENCIA_CENTAVOS) {
  return Math.floor((referenciaCentavos * VALORES_DO_EQUILIBRIO.cestaMinima.pontosBase) / PONTOS_BASE_POR_INTEIRO);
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
  const maximo = VALORES_DO_EQUILIBRIO.saudeSemCesta.valor;
  return -Math.ceil((maximo * falta) / minima);
}

/**
 * Saúde que a cesta tira quando o minijogo de compras informa a cobertura da
 * lista (revisão do PR #20, achado 1): a mesma regra, em pontos-base da cesta
 * inteira. Nada a partir de 70% da lista; abaixo, proporcional ao que faltou.
 */
export function saudePelaCobertura(pontosBase) {
  const minima = VALORES_DO_EQUILIBRIO.cestaMinima.pontosBase;
  const falta = Math.max(0, minima - Math.min(CESTA_INTEIRA_PONTOS_BASE, Math.max(0, pontosBase)));
  if (falta === 0) return 0;
  return -Math.ceil((VALORES_DO_EQUILIBRIO.saudeSemCesta.valor * falta) / minima);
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
