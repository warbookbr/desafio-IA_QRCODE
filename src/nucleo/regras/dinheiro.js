// Dinheiro escrito para o jogador. Fica num arquivo próprio para o balanço e a
// casa usarem sem um importar o outro.

/** Centavos em reais para o jogador: 123456 é "R$ 1.234,56". */
export function emReais(centavos) {
  const sinal = centavos < 0 ? "-" : "";
  const absoluto = Math.abs(centavos);
  const reais = String(Math.trunc(absoluto / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sinal}R$ ${reais},${String(absoluto % 100).padStart(2, "0")}`;
}
