// Paleta do jogo (src/compartilhado/visual/paleta.json) como variáveis CSS
// (--cor-verde-folha, --cor-branco-quente...), para o CSS da tela usar só a paleta.
import paleta from "../../../compartilhado/visual/paleta.json";

/** "verde folha" vira "--cor-verde-folha"; acentos caem ("azul céu" vira "--cor-azul-ceu"). */
export function nomeDaVariavel(nome) {
  return `--cor-${nome.normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, "-")}`;
}

/** Põe as cores da paleta como variáveis CSS no elemento. */
export function aplicarPaleta(raiz) {
  for (const { nome, cor } of paleta) raiz.style.setProperty(nomeDaVariavel(nome), cor);
}
