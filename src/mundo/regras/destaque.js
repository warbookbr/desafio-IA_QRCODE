// Pulso do destaque do objeto em foco, puro: brilho e anel sobem e descem por
// poucos ciclos e param num valor fixo. Parado, o mundo não redesenha à toa.

export const PERIODO_DO_PULSO_MS = 1600;
export const CICLOS_DO_PULSO = 3;
const DURACAO = PERIODO_DO_PULSO_MS * CICLOS_DO_PULSO;
const FIXO = Object.freeze({ intensidade: 0.22, opacidadeAnel: 0.85, acabou: true });

/** Brilho e opacidade do anel aos `tempoMs` de foco; `acabou` diz que dali em diante é o valor fixo. */
export function pulso(tempoMs, { reduzido = false } = {}) {
  if (reduzido || tempoMs >= DURACAO) return FIXO;
  const onda = 0.5 - 0.5 * Math.cos((2 * Math.PI * tempoMs) / PERIODO_DO_PULSO_MS);
  return { intensidade: 0.22 - 0.06 * onda, opacidadeAnel: 0.85 - 0.3 * onda, acabou: false };
}
