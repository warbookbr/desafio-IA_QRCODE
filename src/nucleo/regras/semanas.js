// As semanas do mês (núcleo 5): o mês tem 4 semanas e a energia do mês (a da
// faixa de saúde, mais a cama, até 100) chega em 4 parcelas, uma por semana. A
// energia que sobra numa semana passa para a seguinte, dentro do mês; a que
// sobra no fim do mês se perde. Assim quem joga toda partida que cabe faz o
// mesmo número de partidas que no mês de antes das semanas (3, 4 ou 5), e a
// energia nunca passa de 100. Números e justificativa no plano da etapa 5.
import { ESCALA, SEMANAS_DO_MES } from "../contrato/index.js";

/** Semanas de um mês (o número mora no contrato, que entrega a semana ao minijogo). */
export { SEMANAS_DO_MES };

/**
 * A energia do mês dividida nas semanas, em inteiros que somam o total: a
 * semana s recebe floor(E·s/4) − floor(E·(s−1)/4). Para 60, 80 e 100, parcelas
 * iguais (15, 20 e 25). Lança RangeError fora da escala de 0 a 100.
 */
export function energiaDasSemanas(energiaDoMes) {
  if (!Number.isSafeInteger(energiaDoMes) || energiaDoMes < ESCALA.minimo || energiaDoMes > ESCALA.maximo) {
    throw new RangeError(`A energia do mês precisa ser um inteiro de ${ESCALA.minimo} a ${ESCALA.maximo}; recebi ${String(energiaDoMes)}.`);
  }
  const ate = (semana) => Math.floor((energiaDoMes * semana) / SEMANAS_DO_MES);
  return Array.from({ length: SEMANAS_DO_MES }, (_, i) => ate(i + 1) - ate(i));
}
