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
  // Textos em verde e azul pequenos (preço do prato, "cofrinho R$ X") usam o tom escuro, que passa de 4,5:1.
  textoDinheiro: cor("folha-escura"),
  textoReserva: cor("azul-escuro"),
  // Contorno do raio cheio: 3:1 sobre o creme.
  contornoDeIcone: cor("madeira"),
  // Coração e raio vazios: só contorno fino e claro. São decorativos (o número
  // está no texto acessível do prato), por isso ficam fora dos pares de 3:1.
  iconeVazio: cor("bege"),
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
  // Mundo 2a.1: preço do prato e do cartão da oferta, "cofrinho R$ X" na barra, variação positiva do resumo.
  ["textoDinheiro", "superficieSuave"],
  ["textoDinheiro", "superficie"],
  ["textoReserva", "superficie"],
  ["textoReserva", "superficieSuave"],
]);

/** Ícones e partes de gráfico (WCAG 1.4.11): 3:1 contra o fundo ao lado. */
export const PARES_DE_CONTRASTE_GRAFICO = Object.freeze([
  ["saude", "superficieSuave"], // coração cheio
  ["contornoDeIcone", "superficieSuave"], // contorno do raio cheio
  ["textoDinheiro", "borda"], // régua da meta preenchida contra o trilho
  ["dinheiro", "superficie"], // ícone da meta
]);

/** O ícone vazio e o fundo dele: decorativo, de propósito com pouco contraste. */
export const ICONES_VAZIOS = Object.freeze(["iconeVazio", "superficieSuave"]);
