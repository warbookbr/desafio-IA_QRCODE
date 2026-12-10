// Balanço do fim do mês: o que entrou, o que saiu, a saúde e o que mais pesou.
// Recebe o mês de regras/mes.js e o fechamento (consequencias.js, fecharNegativo)
// e devolve um objeto novo (quem congela é o mês).
import { energiaPelaSaude } from "./consequencias.js";
import { faixaDaSaude } from "./saude.js";

/** Quantos resultados aparecem em "o que mais pesou". */
export const MAXIMO_O_QUE_PESOU = 3;

function situacaoDoSaldo(saldo) {
  if (saldo > 0) return "positivo";
  if (saldo < 0) return "negativo";
  return "zerado";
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

export function montarBalanco(mes, fechamento) {
  const variacoes = mes.resultados.map((r) => r.variacaoDinheiroCentavos);
  const somaDoTipo = (tipo) => mes.lancamentos.filter((l) => l.tipo === tipo).reduce((soma, l) => soma + l.valorCentavos, 0);
  return {
    mes: mes.mes,
    semente: mes.semente,
    saldoInicialCentavos: mes.saldoInicialCentavos,
    rendaCentavos: mes.renda.valorCentavos,
    contas: mes.contas.map(({ nome, valorCentavos }) => ({ nome, valorCentavos })),
    contasCentavos: mes.contas.reduce((soma, c) => soma + c.valorCentavos, 0),
    jurosCartaoCentavos: mes.jurosCartaoCentavos,
    faturaCartaoCentavos: mes.faturaCartaoCentavos,
    gastosCentavos: variacoes.filter((v) => v < 0).reduce((soma, v) => soma + v, 0),
    ganhosCentavos: variacoes.filter((v) => v > 0).reduce((soma, v) => soma + v, 0),
    saldoFinalCentavos: mes.saldoCentavos,
    situacao: situacaoDoSaldo(mes.saldoCentavos),
    reservaInicialCentavos: mes.reservaInicialCentavos,
    rendimentoReservaCentavos: mes.rendimentoReservaCentavos,
    guardadoNaReservaCentavos: mes.guardadoNaReservaCentavos,
    imprevistosCentavos: somaDoTipo("imprevisto"),
    reservaCobriuCentavos: fechamento.reservaCobriuCentavos,
    foiParaOCartaoCentavos: fechamento.foiParaOCartaoCentavos,
    reservaFinalCentavos: fechamento.reservaFinalCentavos,
    saldoSeguinteCentavos: fechamento.saldoSeguinteCentavos,
    patrimonioCentavos: fechamento.saldoSeguinteCentavos + fechamento.reservaFinalCentavos - fechamento.foiParaOCartaoCentavos,
    saudeInicial: mes.saudeInicial,
    saudeFinal: mes.saude,
    faixaSaude: faixaDaSaude(mes.saude),
    variacaoSaudeDoMes: mes.variacaoSaudeDoMes,
    saudeCortadaPeloTeto: mes.resultados.reduce((soma, r) => soma + r.variacaoSaude, 0) - mes.variacaoSaudeDoMes,
    energia: mes.energia,
    energiaDoProximoMes: energiaPelaSaude(mes.saude),
    oQuePesou: {
      dinheiro: maioresEfeitos(mes.resultados, "variacaoDinheiroCentavos", "valorCentavos"),
      saude: maioresEfeitos(mes.resultados, "variacaoSaude", "variacao"),
    },
    resumos: mes.resultados.map((r) => r.resumo),
    lancamentos: mes.lancamentos.map((l) => ({ ...l })),
  };
}
