// Minijogos do jogo. Cada frente de minijogo entrega o seu objeto
// { id, nome, jogar } (ver src/nucleo/README.md); quem acrescenta a linha aqui
// é o orquestrador, no merge da frente (ponto quente, docs/ORQUESTRACAO.md).
import { criarRegistro } from "./regras/registro.js";

export const MINIJOGOS = [];

/** Registro com todos os minijogos do jogo. */
export function criarRegistroDoJogo() {
  const registro = criarRegistro();
  for (const minijogo of MINIJOGOS) registro.registrar(minijogo);
  return registro;
}
