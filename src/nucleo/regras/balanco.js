// Balanço do fim do mês: o que entrou, o que saiu, a saúde e o que mais pesou.
// Recebe o mês de regras/mes.js e devolve um objeto novo (quem congela é o mês).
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

export function montarBalanco(mes) {
  const variacoes = mes.resultados.map((r) => r.variacaoDinheiroCentavos);
  return {
    mes: mes.mes,
    semente: mes.semente,
    saldoInicialCentavos: mes.saldoInicialCentavos,
    rendaCentavos: mes.renda.valorCentavos,
    contas: mes.contas.map(({ nome, valorCentavos }) => ({ nome, valorCentavos })),
    contasCentavos: mes.contas.reduce((soma, c) => soma + c.valorCentavos, 0),
    gastosCentavos: variacoes.filter((v) => v < 0).reduce((soma, v) => soma + v, 0),
    ganhosCentavos: variacoes.filter((v) => v > 0).reduce((soma, v) => soma + v, 0),
    saldoFinalCentavos: mes.saldoCentavos,
    situacao: situacaoDoSaldo(mes.saldoCentavos),
    saudeInicial: mes.saudeInicial,
    saudeFinal: mes.saude,
    faixaSaude: faixaDaSaude(mes.saude),
    variacaoSaudeDoMes: mes.variacaoSaudeDoMes,
    saudeCortadaPeloTeto: mes.resultados.reduce((soma, r) => soma + r.variacaoSaude, 0) - mes.variacaoSaudeDoMes,
    energia: mes.energia,
    oQuePesou: {
      dinheiro: maioresEfeitos(mes.resultados, "variacaoDinheiroCentavos", "valorCentavos"),
      saude: maioresEfeitos(mes.resultados, "variacaoSaude", "variacao"),
    },
    resumos: mes.resultados.map((r) => r.resumo),
    lancamentos: mes.lancamentos.map((l) => ({ ...l })),
  };
}
