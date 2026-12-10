// Desenho do fim da compra: estrelas, o que valeu cada uma, o resumo e a frase
// de cada escolha, com o botão de concluir. Textos das regras, sem sermão.
import { MAXIMO_DE_ESTRELAS, rotuloDasEstrelas, rotulosDosCriterios } from "../regras/rotulos.js";
import { elemento } from "./dom.js";

/** Seção do fim, a partir da avaliação e do resultado das regras. */
export function desenharFim(documento, avaliacao, resultado) {
  const desenho = "★".repeat(avaliacao.estrelas) + "☆".repeat(MAXIMO_DE_ESTRELAS - avaliacao.estrelas);
  const criterios = rotulosDosCriterios(avaliacao.criterios).map(({ texto, ganhou }) =>
    elemento(
      documento,
      "li",
      { class: ganhou ? "compras-criterio-ganhou" : "compras-criterio-faltou" },
      elemento(documento, "span", { "aria-hidden": "true", class: "compras-criterio-icone" }, ganhou ? "★" : "☆"),
      `${texto}: ${ganhou ? "ganhou a estrela" : "fica para a próxima"}`,
    ),
  );
  const explicacoes = avaliacao.explicacoes.map(({ necessidade, texto }) => elemento(documento, "li", { "data-necessidade": necessidade }, texto));
  return elemento(
    documento,
    "section",
    { class: "compras-fim" },
    elemento(documento, "h2", { class: "compras-fim-titulo", tabindex: "-1" }, "Compra feita"),
    elemento(
      documento,
      "p",
      { class: "compras-estrelas" },
      elemento(documento, "span", { class: "compras-estrelas-desenho", "aria-hidden": "true" }, desenho),
      elemento(documento, "span", { class: "compras-estrelas-texto" }, rotuloDasEstrelas(avaliacao.estrelas)),
    ),
    elemento(documento, "ul", { class: "compras-criterios" }, ...criterios),
    elemento(documento, "p", { class: "compras-resumo" }, resultado.resumo),
    elemento(documento, "h3", { class: "compras-explicacoes-titulo" }, "Suas escolhas"),
    elemento(documento, "ol", { class: "compras-explicacoes" }, ...explicacoes),
    elemento(documento, "button", { type: "button", class: "compras-concluir" }, "Concluir"),
  );
}
