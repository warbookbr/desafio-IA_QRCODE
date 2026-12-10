// Bem-estar (núcleo 5): o medidor de 0 a 100, as faixas e o que ele recebe no
// começo do mês (a volta para 60, a mesa, a dívida do cartão e as coisas
// quebradas sem conserto). Os resultados dos minijogos mexem nele por `variacaoBemEstar`;
// quem aplica, dentro do teto de ±20 do mês, é mes.js. Valores em
// valores_do_bem_estar.js.
import { ESCALA } from "../contrato/index.js";
import { VALORES_DO_BEM_ESTAR } from "./valores_do_bem_estar.js";

export const FAIXAS_BEM_ESTAR = Object.freeze([
  Object.freeze({ nome: "baixo", minimo: 0, maximo: 39 }),
  Object.freeze({ nome: "medio", minimo: 40, maximo: 69 }),
  Object.freeze({ nome: "alto", minimo: 70, maximo: 100 }),
]);

/** "baixo", "medio" ou "alto". Lança RangeError fora da escala. */
export function faixaDoBemEstar(bemEstar) {
  if (!Number.isInteger(bemEstar) || bemEstar < ESCALA.minimo || bemEstar > ESCALA.maximo) {
    throw new RangeError(`O bem-estar precisa ser um inteiro de ${ESCALA.minimo} a ${ESCALA.maximo}; recebi ${String(bemEstar)}.`);
  }
  return FAIXAS_BEM_ESTAR.find((faixa) => bemEstar >= faixa.minimo && bemEstar <= faixa.maximo).nome;
}

/** Soma uma variação ao bem-estar sem sair da escala (o excesso se perde). */
export function somarBemEstar(bemEstar, variacao) {
  return Math.min(ESCALA.maximo, Math.max(ESCALA.minimo, bemEstar + variacao));
}

/** A volta do bem-estar para o meio: 10% do caminho até 60, arredondado em direção a 60. */
export function tendenciaDoBemEstar(bemEstar) {
  const { alvo, pontosBase } = VALORES_DO_BEM_ESTAR.tendencia;
  const passo = Math.trunc(((alvo - bemEstar) * pontosBase) / 10000);
  return passo === 0 ? 0 : passo;
}

/** O peso das parcelas do mês (a da fatura mais as dos planos da casa): -1 a cada R$ 500,00 ou fração, de 1 a 4. */
export function pesoDasParcelas(parcelaDoMesCentavos) {
  const { valor, aCadaCentavos, maximo } = VALORES_DO_BEM_ESTAR.parcelas;
  return valor * Math.min(maximo, Math.max(1, Math.ceil(parcelaDoMesCentavos / aCadaCentavos)));
}

/**
 * O que o começo do mês faz no bem-estar, pelo estado que chega do mês
 * anterior: `{ tendencia, casa, divida, quebrados, total }`. Primeiro a volta
 * para 60 (tendenciaDoBemEstar); depois a mesa, a dívida e as coisas
 * quebradas. A dívida conta uma vez: o rotativo (o vermelho do mês anterior)
 * ou, sem ele, as parcelas em aberto, pelo tamanho da parcela do mês.
 */
export function bemEstarNoComecoDoMes({
  bemEstar,
  melhorias,
  dividaCartaoCentavos,
  parceladoCentavos,
  parcelaCentavos,
  parcelamentosDaCasa,
  quebradosSemConserto,
}) {
  const { mesa, rotativo, quebrado } = VALORES_DO_BEM_ESTAR;
  const tendencia = tendenciaDoBemEstar(bemEstar);
  const casa = melhorias.includes(mesa.id) ? mesa.valor : 0;
  let divida = 0;
  if (dividaCartaoCentavos > 0) divida = rotativo.valor;
  else if (parceladoCentavos > 0 || parcelamentosDaCasa.length > 0) {
    const parcelaDoMes = (parceladoCentavos > 0 ? parcelaCentavos : 0) + parcelamentosDaCasa.reduce((soma, p) => soma + p.parcelaCentavos, 0);
    divida = pesoDasParcelas(parcelaDoMes);
  }
  const quantos = Math.min(quebradosSemConserto, quebrado.maximo);
  const quebrados = quantos === 0 ? 0 : quantos * quebrado.valor;
  return { tendencia, casa, divida, quebrados, total: tendencia + casa + divida + quebrados };
}
