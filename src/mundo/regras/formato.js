// Formato do dinheiro na tela, sem depender do Intl do sistema: centavos
// inteiros viram "R$ 3.240" (reais redondos) ou "R$ 12,50". Puro.

function milhares(inteiro) {
  return String(inteiro).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Centavos inteiros em texto, com sinal de menos quando negativo. */
export function dinheiro(centavos, { sempreCentavos = false } = {}) {
  const sinal = centavos < 0 ? "−" : "";
  const absoluto = Math.abs(centavos);
  const reais = Math.floor(absoluto / 100);
  const resto = absoluto % 100;
  const fracao = resto === 0 && !sempreCentavos ? "" : `,${String(resto).padStart(2, "0")}`;
  return `${sinal}R$ ${milhares(reais)}${fracao}`;
}
