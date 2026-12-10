// Desenho do fim da compra: estrelas, o motivo de cada uma com os números, a
// saúde, o resumo e a frase de cada escolha, com "Concluir" e "Voltar ao item
// anterior". O título recebe o foco e descreve as estrelas e o resumo para o
// leitor de tela. Textos das regras, sem sermão.
import { MAXIMO_DE_ESTRELAS } from "../regras/rotulos.js";
import { botaoVoltar } from "./cartoes.js";
import { elemento } from "./dom.js";

/** Seção do fim. `textos` vem de rotulosDoFim; `id` e `nivel` como em desenharItem. */
export function desenharFim(documento, { avaliacao, resultado, textos, id, nivel, podeVoltar }) {
  const desenho = "★".repeat(avaliacao.estrelas) + "☆".repeat(MAXIMO_DE_ESTRELAS - avaliacao.estrelas);
  const criterios = textos.criterios.map(({ texto, ganhou }) =>
    elemento(
      documento,
      "li",
      { class: ganhou ? "compras-criterio-ganhou" : "compras-criterio-faltou" },
      elemento(documento, "span", { "aria-hidden": "true", class: "compras-criterio-icone" }, ganhou ? "★" : "☆"),
      elemento(documento, "span", {}, texto),
    ),
  );
  const explicacoes = avaliacao.explicacoes.map(({ necessidade, texto }) => elemento(documento, "li", { "data-necessidade": necessidade }, texto));
  return elemento(
    documento,
    "section",
    { class: "compras-fim" },
    elemento(documento, `h${nivel + 1}`, { class: "compras-fim-titulo", id: `${id}-fim`, tabindex: "-1", "aria-describedby": `${id}-estrelas ${id}-resumo` }, "Compra feita"),
    elemento(
      documento,
      "p",
      { class: "compras-estrelas" },
      elemento(documento, "span", { class: "compras-estrelas-desenho", "aria-hidden": "true" }, desenho),
      elemento(documento, "span", { class: "compras-estrelas-texto", id: `${id}-estrelas` }, textos.estrelas),
    ),
    elemento(documento, "ul", { class: "compras-criterios" }, ...criterios),
    elemento(documento, "p", { class: "compras-saude" }, textos.saude),
    elemento(documento, "p", { class: "compras-resumo", id: `${id}-resumo` }, resultado.resumo),
    elemento(documento, `h${Math.min(nivel + 2, 6)}`, { class: "compras-explicacoes-titulo" }, "Suas escolhas"),
    elemento(documento, "ol", { class: "compras-explicacoes" }, ...explicacoes),
    elemento(
      documento,
      "div",
      { class: "compras-acoes" },
      elemento(documento, "button", { type: "button", class: "compras-concluir" }, "Concluir"),
      botaoVoltar(documento, podeVoltar),
    ),
  );
}
