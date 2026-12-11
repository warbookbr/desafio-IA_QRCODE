// Cores do jogo na tela das compras: as mesmas do mundo (paleta v2, em
// src/mundo/regras/tema.js), postas como variáveis CSS --cor-* na raiz da tela,
// com os mesmos nomes que o mundo usa. Assim a tela funciona sozinha (página de
// demonstração) e por cima do mundo, sem cor fora da paleta.
import { TEMA } from "../../../mundo/regras/tema.js";

/** "primarioEscuro" vira "--cor-primario-escuro". */
export function nomeDaVariavel(nome) {
  return `--cor-${nome.replace(/[A-Z]/g, (letra) => `-${letra.toLowerCase()}`)}`;
}

/** Põe as cores do tema como variáveis CSS no elemento. */
export function aplicarTema(raiz) {
  for (const [nome, valor] of Object.entries(TEMA)) raiz.style.setProperty(nomeDaVariavel(nome), valor);
}
