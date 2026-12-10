// Apoio dos testes do minijogo: um estado do mês válido pelo contrato.
import { VERSAO_CONTRATO } from "../../../nucleo/contrato/index.js";

/** Estado do mês de exemplo (sobra do mês do núcleo, saúde e energia iniciais). */
export function estadoDeTeste(semente = 1, mudancas = {}) {
  return { versaoContrato: VERSAO_CONTRATO, mes: 1, semente, saldoCentavos: 140500, saude: 60, energia: 100, ...mudancas };
}

/** Sementes usadas nos testes que varrem várias partidas. */
export const SEMENTES = Array.from({ length: 200 }, (_, i) => i + 1);
