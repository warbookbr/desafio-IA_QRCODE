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

/** Juros de um mês do parcelamento da fatura sobre o saldo parcelado, arredondados para cima ao centavo. */
export function jurosDoParcelado(parceladoCentavos) {
  return aplicarTaxa(parceladoCentavos, VALORES_DAS_CONSEQUENCIAS.jurosParcelado.pontosBase, true);
}

/** Teto de juros e encargos de uma dívida: 100% do valor original (Lei 14.690/2023). */
export function tetoDeEncargos(dividaOriginalCentavos) {
  return aplicarTaxa(dividaOriginalCentavos, VALORES_DAS_CONSEQUENCIAS.tetoDeEncargos.pontosBase, false);
}

/**
 * Parcela fixa (tabela Price) para pagar `parceladoCentavos` nas parcelas do
 * parcelamento, à taxa do parcelado, arredondada para cima ao centavo. A conta
 * é feita em BigInt, exata: P · i · (1 + i)^n / ((1 + i)^n - 1), com i em pontos-base.
 */
export function parcelaDoParcelamento(parceladoCentavos) {
  if (!Number.isSafeInteger(parceladoCentavos) || parceladoCentavos < 0) {
    throw new RangeError(`O parcelado precisa ser um inteiro de centavos, zero ou positivo; recebi ${String(parceladoCentavos)}.`);
  }
  const taxa = BigInt(VALORES_DAS_CONSEQUENCIAS.jurosParcelado.pontosBase);
  const parcelas = BigInt(VALORES_DAS_CONSEQUENCIAS.parcelasDoParcelamento.valor);
  const base = BigInt(PONTOS_BASE_POR_INTEIRO);
  const fator = (base + taxa) ** parcelas;
  const numerador = BigInt(parceladoCentavos) * taxa * fator;
  const denominador = base * (fator - base ** parcelas);
  return Number((numerador + denominador - 1n) / denominador);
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

/**
 * O cartão no começo do mês (Resolução CMN 4.549/2017 e Lei 14.690/2023):
 * 1. a dívida do rotativo (o negativo do mês anterior) paga os juros do
 *    rotativo e o parcelado paga os juros do parcelamento, os dois limitados
 *    pelo que resta do teto (encargos até 100% da dívida original);
 * 2. a fatura do rotativo (juros primeiro, depois o principal) e a parcela
 *    fixa são pagas com o que há de saldo, nessa ordem (a mais cara primeiro);
 * 3. o que da fatura não coube vira parcelamento: o rotativo dura um mês. O
 *    parcelado todo é refeito em parcelas fixas (Price). Parcela que o saldo
 *    não cobre fica no parcelado, sem multa;
 * 4. quando a dívida acaba, a dívida original e os encargos voltam a zero.
 * Nada daqui deixa o saldo negativo. Tudo em centavos inteiros.
 */
export function cobrarCartao({ disponivelCentavos, dividaCartaoCentavos, parceladoCentavos, parcelaCentavos, dividaOriginalCentavos, encargosCartaoCentavos }) {
  let tetoRestante = tetoDeEncargos(dividaOriginalCentavos) - encargosCartaoCentavos;
  const jurosCartaoCentavos = Math.min(jurosDoCartao(dividaCartaoCentavos), tetoRestante);
  tetoRestante -= jurosCartaoCentavos;
  const jurosParceladoCentavos = Math.min(jurosDoParcelado(parceladoCentavos), tetoRestante);

  let disponivel = Math.max(0, disponivelCentavos);
  const pagoJurosCartaoCentavos = Math.min(jurosCartaoCentavos, disponivel);
  disponivel -= pagoJurosCartaoCentavos;
  const pagoDividaCartaoCentavos = Math.min(dividaCartaoCentavos, disponivel);
  disponivel -= pagoDividaCartaoCentavos;
  const parceladoNoMesCentavos = dividaCartaoCentavos + jurosCartaoCentavos - pagoJurosCartaoCentavos - pagoDividaCartaoCentavos;
  const devidoParcelado = parceladoCentavos + jurosParceladoCentavos;
  const parcelaPagaCentavos = Math.min(parcelaCentavos, devidoParcelado, disponivel);

  const parceladoDepois = devidoParcelado - parcelaPagaCentavos + parceladoNoMesCentavos;
  const quitou = parceladoDepois === 0;
  let parcelaDepois = parcelaCentavos;
  if (quitou) parcelaDepois = 0;
  else if (parceladoNoMesCentavos > 0) parcelaDepois = parcelaDoParcelamento(parceladoDepois);
  return {
    jurosCartaoCentavos,
    jurosParceladoCentavos,
    pagoJurosCartaoCentavos,
    pagoDividaCartaoCentavos,
    parcelaPagaCentavos,
    parceladoNoMesCentavos,
    parceladoCentavos: parceladoDepois,
    parcelaCentavos: parcelaDepois,
    dividaOriginalCentavos: quitou ? 0 : dividaOriginalCentavos,
    encargosCartaoCentavos: quitou ? 0 : encargosCartaoCentavos + jurosCartaoCentavos + jurosParceladoCentavos,
  };
}
