// Dificuldade (núcleo 5): lê as dificuldades de valores_da_dificuldade.js,
// monta a renda e as contas do mês de cada uma (as contas são as mesmas) e
// mede o limite do cartão que sobra para compras novas. O limite vale para
// as melhorias parceladas; o negativo do fim do mês vai para o cartão mesmo
// acima dele (é a fatura) e deixa o disponível em zero até a dívida baixar.
import { DIFICULDADES, DIFICULDADE_PADRAO } from "./valores_da_dificuldade.js";
import { VALORES_DO_MES } from "./valores_do_mes.js";

const NOMES = Object.keys(DIFICULDADES).map((id) => `"${id}"`).join(", ");

/** A dificuldade pelo id; lança RangeError, em português, para um id desconhecido. */
export function dificuldadePeloId(id = DIFICULDADE_PADRAO) {
  if (typeof id !== "string" || !Object.hasOwn(DIFICULDADES, id)) {
    throw new RangeError(`A dificuldade ${JSON.stringify(id)} não existe; use ${NOMES}.`);
  }
  return DIFICULDADES[id];
}

const valoresPorDificuldade = new Map();

/**
 * Renda e contas do mês numa dificuldade, no formato de VALORES_DO_MES: as
 * contas são as mesmas e só a renda muda. A normal devolve o próprio VALORES_DO_MES.
 */
export function valoresDoMesDaDificuldade(id = DIFICULDADE_PADRAO) {
  const d = dificuldadePeloId(id);
  if (d.rendaCentavos === VALORES_DO_MES.renda.valorCentavos) return VALORES_DO_MES;
  if (!valoresPorDificuldade.has(id)) {
    const renda = Object.freeze({ nome: VALORES_DO_MES.renda.nome, valorCentavos: d.rendaCentavos, origem: d.origem.renda });
    valoresPorDificuldade.set(id, Object.freeze({ renda, contas: VALORES_DO_MES.contas }));
  }
  return valoresPorDificuldade.get(id);
}

/** Dívida que ocupa o limite do cartão: o parcelamento da fatura, os planos da casa e o rotativo. */
export function dividaNoLimiteCentavos({ parceladoCentavos, parcelamentosDaCasa, dividaCartaoCentavos = 0 }) {
  return parceladoCentavos + dividaCartaoCentavos + parcelamentosDaCasa.reduce((soma, p) => soma + p.saldoCentavos, 0);
}

/** O limite do cartão que sobra para compras novas, nunca negativo. */
export function limiteDisponivelCentavos(mes) {
  return Math.max(0, mes.limiteCartaoCentavos - dividaNoLimiteCentavos(mes));
}
