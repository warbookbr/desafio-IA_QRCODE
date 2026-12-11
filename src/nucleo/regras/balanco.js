// Balanço do fim do mês: o que entrou, o que saiu, a saúde e o que mais pesou.
// Recebe o mês de regras/mes.js e o fechamento (consequencias.js, fecharNegativo)
// e devolve um objeto novo (quem congela é o mês).
import { faixaDoBemEstar } from "./bem_estar.js";
import { valorDasMelhorias } from "./casa.js";
import { energiaPelaSaude } from "./consequencias.js";
import { dividaNoLimiteCentavos } from "./dificuldade.js";
import { emReais } from "./dinheiro.js";
import { faixaDaSaude } from "./saude.js";
import { SEMANAS_DO_MES } from "./semanas.js";

// emReais mora em dinheiro.js (núcleo 5, a casa também usa); continua exportado daqui.
export { emReais };

/** Soma dos saldos dos planos de parcelamento das melhorias. */
const parceladoDaCasa = (planos) => planos.reduce((soma, p) => soma + p.saldoCentavos, 0);

/** Quantos resultados aparecem em "o que mais pesou". */
export const MAXIMO_O_QUE_PESOU = 3;

/**
 * "positivo", "zerado", "negativo" ou "coberto_pela_reserva": o mês fechou no
 * vermelho, mas a reserva cobriu tudo e nada foi para o cartão.
 */
function situacaoDoSaldo(saldo, fechamento) {
  if (saldo > 0) return "positivo";
  if (saldo === 0) return "zerado";
  return fechamento.foiParaOCartaoCentavos === 0 ? "coberto_pela_reserva" : "negativo";
}


/** Uma frase que explica a situação do mês, inclusive quando a reserva foi usada. */
function mensagemDaSituacao(situacao, saldo, fechamento) {
  if (situacao === "positivo") return `O mês fechou com ${emReais(saldo)} de sobra.`;
  if (situacao === "zerado") return "O mês fechou zerado: tudo o que entrou saiu.";
  const vermelho = `O mês fechou ${emReais(-saldo)} no vermelho`;
  const cartao = `${emReais(fechamento.foiParaOCartaoCentavos)} foram para o cartão, que cobra juros no mês que vem.`;
  if (situacao === "coberto_pela_reserva") {
    return `${vermelho} e a reserva de emergência cobriu tudo: nada foi para o cartão. Sobram ${emReais(fechamento.reservaFinalCentavos)} na reserva.`;
  }
  if (fechamento.reservaCobriuCentavos > 0) {
    return `${vermelho}. A reserva de emergência cobriu ${emReais(fechamento.reservaCobriuCentavos)} e ${cartao}`;
  }
  return `${vermelho} e ${cartao}`;
}

/** Até três resultados com maior efeito absoluto; empate fica na ordem jogada. */
function maioresEfeitos(resultados, campo, nomeDoValor) {
  return resultados
    .filter((r) => r[campo] !== 0)
    .map((r, ordem) => ({ r, ordem }))
    .sort((a, b) => Math.abs(b.r[campo]) - Math.abs(a.r[campo]) || a.ordem - b.ordem)
    .slice(0, MAXIMO_O_QUE_PESOU)
    .map(({ r }) => ({ minijogo: r.minijogo, resumo: r.resumo, [nomeDoValor]: r[campo] }));
}

export function montarBalanco(mes, fechamento, cesta) {
  const situacao = situacaoDoSaldo(mes.saldoCentavos, fechamento);
  const variacoes = mes.resultados.map((r) => r.variacaoDinheiroCentavos);
  const somaDoTipo = (tipo) => mes.lancamentos.filter((l) => l.tipo === tipo).reduce((soma, l) => soma + l.valorCentavos, 0);
  return {
    mes: mes.mes,
    semente: mes.semente,
    dificuldade: mes.dificuldade,
    limiteCartaoCentavos: mes.limiteCartaoCentavos,
    // Depois do fechamento: o negativo que foi para o cartão também ocupa o limite.
    limiteDisponivelCentavos: Math.max(0, mes.limiteCartaoCentavos - dividaNoLimiteCentavos({ ...mes, dividaCartaoCentavos: fechamento.foiParaOCartaoCentavos })),
    // A semana em que o mês fechou: as que faltavam passaram sem partidas.
    semana: mes.semana,
    resultadosPorSemana: Array.from({ length: SEMANAS_DO_MES }, (_, i) => mes.resultados.filter((r) => r.semana === i + 1).length),
    saldoInicialCentavos: mes.saldoInicialCentavos,
    rendaCentavos: mes.renda.valorCentavos,
    contas: mes.contas.map(({ nome, valorCentavos }) => ({ nome, valorCentavos })),
    contasCentavos: mes.contas.reduce((soma, c) => soma + c.valorCentavos, 0),
    jurosCartaoCentavos: mes.jurosCartaoCentavos,
    faturaCartaoCentavos: mes.faturaCartaoCentavos,
    jurosParceladoCentavos: mes.jurosParceladoCentavos,
    parcelaPagaCentavos: mes.parcelaPagaCentavos,
    pagoAoCartaoCentavos: mes.pagoAoCartaoCentavos,
    parceladoNoMesCentavos: mes.parceladoNoMesCentavos,
    parceladoCentavos: mes.parceladoCentavos,
    parcelaCentavos: mes.parcelaCentavos,
    dividaOriginalCentavos: mes.dividaOriginalCentavos,
    encargosCartaoCentavos: mes.encargosCartaoCentavos,
    gastosCentavos: variacoes.filter((v) => v < 0).reduce((soma, v) => soma + v, 0),
    ganhosCentavos: variacoes.filter((v) => v > 0).reduce((soma, v) => soma + v, 0),
    saldoFinalCentavos: mes.saldoCentavos,
    situacao,
    mensagemSituacao: mensagemDaSituacao(situacao, mes.saldoCentavos, fechamento),
    reservaInicialCentavos: mes.reservaInicialCentavos,
    rendimentoReservaCentavos: mes.rendimentoReservaCentavos,
    guardadoNaReservaCentavos: mes.guardadoNaReservaCentavos,
    imprevistosCentavos: somaDoTipo("imprevisto"),
    reservaCobriuCentavos: fechamento.reservaCobriuCentavos,
    foiParaOCartaoCentavos: fechamento.foiParaOCartaoCentavos,
    reservaFinalCentavos: fechamento.reservaFinalCentavos,
    saldoSeguinteCentavos: fechamento.saldoSeguinteCentavos,
    patrimonioCentavos:
      fechamento.saldoSeguinteCentavos +
      fechamento.reservaFinalCentavos -
      fechamento.foiParaOCartaoCentavos -
      mes.parceladoCentavos -
      parceladoDaCasa(mes.parcelamentosDaCasa),
    saudeInicial: mes.saudeInicial,
    saudeFinal: mes.saude,
    faixaSaude: faixaDaSaude(mes.saude),
    variacaoSaudeDoMes: mes.variacaoSaudeDoMes,
    // O pedido inclui o bônus de saúde da casa e a saúde pela cesta, que entram
    // no teto do mês; o que a recuperação não devolveu (acima da saúde do começo
    // do mês) fica em saudeCortadaPelaRecuperacao.
    saudeCortadaPeloTeto:
      mes.resultados.reduce((soma, r) => soma + r.variacaoSaude, mes.vantagensDaCasa.saude + cesta.saudePedida) -
      mes.saudeCortadaPelaRecuperacao -
      mes.variacaoSaudeDoMes,
    saudeCortadaPelaRecuperacao: mes.saudeCortadaPelaRecuperacao,
    saudeMaximaDaRecuperacao: mes.saudeMaximaDaRecuperacao,
    cestaDoMes: { ...cesta },
    bemEstarInicial: mes.bemEstarInicial,
    bemEstarFinal: mes.bemEstar,
    faixaBemEstar: faixaDoBemEstar(mes.bemEstar),
    variacaoBemEstarDoMes: mes.variacaoBemEstarDoMes,
    bemEstarNoComecoDoMes: { ...mes.bemEstarNoComecoDoMes },
    // O pedido inclui o que o começo do mês aplicou, que entra no teto do mês.
    bemEstarCortadoPeloTeto:
      mes.resultados.reduce((soma, r) => soma + r.variacaoBemEstar, mes.bemEstarNoComecoAplicado) +
      (mes.tarefas ?? []).reduce((soma, t) => soma + t.bemEstarPedido, 0) -
      mes.variacaoBemEstarDoMes,
    quebradosSemConserto: mes.quebradosSemConserto,
    energiaDoMes: mes.energiaDoMes,
    energiaGasta: mes.energiaGasta,
    // A energia do mês que não foi gasta (inclusive a das semanas que não chegaram): se perde.
    energia: mes.energiaDoMes - mes.energiaGasta,
    energiaDoProximoMes: energiaPelaSaude(mes.saude),
    oQuePesou: {
      dinheiro: maioresEfeitos(mes.resultados, "variacaoDinheiroCentavos", "valorCentavos"),
      saude: maioresEfeitos(mes.resultados, "variacaoSaude", "variacao"),
      bemEstar: maioresEfeitos(mes.resultados, "variacaoBemEstar", "variacao"),
    },
    melhorias: [...mes.melhorias],
    melhoriasCompradas: mes.melhoriasCompradas.map((c) => ({ ...c })),
    vantagensDaCasa: { ...mes.vantagensDaCasa },
    retiradoDaReservaCentavos: mes.retiradoDaReservaCentavos,
    valorDasMelhoriasCentavos: valorDasMelhorias(mes.melhorias),
    parcelamentosDaCasa: mes.parcelamentosDaCasa.map((p) => ({ ...p })),
    parceladoDaCasaCentavos: parceladoDaCasa(mes.parcelamentosDaCasa),
    jurosDaCasaCentavos: mes.jurosDaCasaCentavos,
    parcelasDaCasaPagasCentavos: mes.parcelasDaCasaPagasCentavos,
    parcelasDaCasaNaoPagasCentavos: mes.parcelasDaCasaNaoPagasCentavos,
    resumos: mes.resultados.map((r) => r.resumo),
    lancamentos: mes.lancamentos.map((l) => ({ ...l })),
  };
}
