// Cores da interface, tiradas da paleta v2 (guia em
// docs/frentes/mundo-e-interface-guia.md). A interface as aplica como
// variáveis CSS (--cor-...). Puro, para o contraste ser testado.
import { cor } from "./paleta.js";

export const TEMA = Object.freeze({
  superficie: cor("branco-quente"),
  superficieSuave: cor("creme"),
  borda: cor("bege"),
  texto: cor("carvao"),
  textoSuave: cor("madeira-escura"),
  primario: cor("azul"),
  primarioEscuro: cor("azul-escuro"),
  sobrePrimario: "#FFFFFF",
  urgente: cor("telha-escura"),
  destaque: cor("amarelo"),
  positivo: cor("folha-escura"),
  negativo: cor("vermelho"),
  foco: cor("carvao"),
  focoHalo: "#FFFFFF",
  dinheiro: cor("folha"),
  saude: cor("vermelho"),
  energia: cor("amarelo"),
  bemEstar: cor("lilas"),
  reserva: cor("azul"),
});

/** Pares de texto e fundo (e do anel de foco) que precisam de contraste de 4,5:1. */
export const PARES_DE_CONTRASTE = Object.freeze([
  ["texto", "superficie"],
  ["texto", "superficieSuave"], // também o botão desligado ("Faltam R$ ...")
  ["textoSuave", "superficie"],
  ["sobrePrimario", "primario"],
  ["sobrePrimario", "primarioEscuro"],
  ["sobrePrimario", "urgente"],
  ["positivo", "superficie"],
  ["foco", "superficie"],
  ["foco", "focoHalo"],
  ["texto", "destaque"],
  // Variações no balanço (.negativo e .positivo) e no detalhe das escolhas, sobre o creme e o bege do hover.
  ["urgente", "superficieSuave"],
  ["positivo", "superficieSuave"],
  ["textoSuave", "superficieSuave"],
  ["textoSuave", "borda"],
]);
