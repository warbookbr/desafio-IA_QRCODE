// Saúde da casa: escala de 0 a 100 (a do contrato) e faixas para o balanço.
import { ESCALA } from "../contrato/index.js";

export const FAIXAS_SAUDE = Object.freeze([
  Object.freeze({ nome: "ruim", minimo: 0, maximo: 39 }),
  Object.freeze({ nome: "regular", minimo: 40, maximo: 69 }),
  Object.freeze({ nome: "boa", minimo: 70, maximo: 100 }),
]);

function conferirSaude(saude) {
  if (!Number.isInteger(saude) || saude < ESCALA.minimo || saude > ESCALA.maximo) {
    throw new RangeError(`A saúde precisa ser um inteiro de ${ESCALA.minimo} a ${ESCALA.maximo}; recebi ${String(saude)}.`);
  }
}

/** "ruim", "regular" ou "boa". */
export function faixaDaSaude(saude) {
  conferirSaude(saude);
  return FAIXAS_SAUDE.find((faixa) => saude >= faixa.minimo && saude <= faixa.maximo).nome;
}

/** Soma uma variação à saúde sem sair da escala (o excesso se perde). */
export function somarSaude(saude, variacao) {
  conferirSaude(saude);
  if (!Number.isInteger(variacao)) throw new RangeError(`A variação de saúde precisa ser inteira; recebi ${String(variacao)}.`);
  return Math.min(ESCALA.maximo, Math.max(ESCALA.minimo, saude + variacao));
}
