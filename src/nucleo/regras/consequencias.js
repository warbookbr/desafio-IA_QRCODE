// Consequências do mês em regras puras: juros do cartão e rendimento da reserva
// em centavos inteiros, energia pela saúde e o fechamento de um mês negativo
// (a reserva cobre antes do cartão). Valores em valores_das_consequencias.js.
import { faixaDaSaude } from "./saude.js";
import { VALORES_DAS_CONSEQUENCIAS } from "./valores_das_consequencias.js";

const PONTOS_BASE_POR_INTEIRO = 10000;

/**
 * Aplica uma taxa em pontos-base a um valor em centavos, sem ponto flutuante:
 * divisão inteira pelo resto, arredondada para cima ou para baixo.
 */
function aplicarTaxa(valorCentavos, pontosBase, paraCima) {
  if (!Number.isSafeInteger(valorCentavos) || valorCentavos < 0) {
    throw new RangeError(`O valor precisa ser um inteiro de centavos, zero ou positivo; recebi ${String(valorCentavos)}.`);
  }
  const produto = valorCentavos * pontosBase;
  if (!Number.isSafeInteger(produto)) {
    throw new RangeError(`O valor ${valorCentavos} é grande demais para calcular a taxa em centavos exatos.`);
  }
  const resto = produto % PONTOS_BASE_POR_INTEIRO;
  return (produto - resto) / PONTOS_BASE_POR_INTEIRO + (paraCima && resto > 0 ? 1 : 0);
}

/** Taxa em pontos-base escrita para o jogador: 1500 é "15%", 950 é "9,5%". */
export function percentual(pontosBase) {
  const inteiro = Math.trunc(pontosBase / 100);
  const fracao = String(pontosBase % 100).padStart(2, "0").replace(/0+$/, "");
  return fracao === "" ? `${inteiro}%` : `${inteiro},${fracao}%`;
}

/** Juros de um mês do rotativo sobre a dívida, arredondados para cima ao centavo. */
export function jurosDoCartao(dividaCentavos) {
  return aplicarTaxa(dividaCentavos, VALORES_DAS_CONSEQUENCIAS.jurosCartao.pontosBase, true);
}

/** Rendimento de um mês da reserva, arredondado para baixo ao centavo. */
export function rendimentoDaReserva(reservaCentavos) {
  return aplicarTaxa(reservaCentavos, VALORES_DAS_CONSEQUENCIAS.rendimentoReserva.pontosBase, false);
}

/** Energia do mês pela saúde do fim do mês anterior: ruim 60, regular 80, boa 100. */
export function energiaPelaSaude(saude) {
  return VALORES_DAS_CONSEQUENCIAS.energiaPorFaixa.valores[faixaDaSaude(saude)];
}

/** Quantas partidas de um custo cabem numa energia. */
export function partidasQueCabem(energia, custo = VALORES_DAS_CONSEQUENCIAS.custoEnergiaPartida.valor) {
  return Math.floor(energia / custo);
}

/**
 * Fechamento do saldo do mês: se ele é negativo, a reserva cobre o que puder
 * e só o resto vai para o cartão. Devolve o que a reserva cobriu, o que foi
 * para o cartão, a reserva que sobra e o saldo que passa ao mês seguinte.
 */
export function fecharNegativo({ saldoCentavos, reservaCentavos }) {
  const negativo = Math.max(0, -saldoCentavos);
  const reservaCobriuCentavos = Math.min(reservaCentavos, negativo);
  return {
    reservaCobriuCentavos,
    foiParaOCartaoCentavos: negativo - reservaCobriuCentavos,
    reservaFinalCentavos: reservaCentavos - reservaCobriuCentavos,
    saldoSeguinteCentavos: Math.max(0, saldoCentavos),
  };
}
