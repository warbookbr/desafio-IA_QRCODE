// Preferência de som do jogador, guardada como texto no navegador.
// O som começa desligado: só o valor exato de "ligado" liga.

export const CHAVE_PREFERENCIA = "corrida-do-carrinho.som";
const LIGADO = "ligado";
const DESLIGADO = "desligado";

/** Valor salvo (ou null) -> som ligado? Qualquer coisa estranha é desligado. */
export function lerPreferencia(valor) {
  return valor === LIGADO;
}

/** Som ligado? -> texto a salvar. */
export function valorDaPreferencia(ligado) {
  return ligado ? LIGADO : DESLIGADO;
}
