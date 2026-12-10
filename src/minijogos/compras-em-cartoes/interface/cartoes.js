// Desenho de um item: o título, os três cartões (botões com foco itinerante) e
// o botão de pular. Os textos vêm de regras/rotulos.js; o estado, de regras/tela.js.
import { rotulosDoCartao } from "../regras/rotulos.js";
import { elemento } from "./dom.js";

function desenharCartao(documento, cartao, indice, foco) {
  const r = rotulosDoCartao(cartao);
  const etiquetas = elemento(
    documento,
    "span",
    { class: "compras-etiquetas", "aria-hidden": "true" },
    r.destaque && elemento(documento, "span", { class: "compras-etiqueta compras-etiqueta-destaque" }, r.destaque),
    r.promocao && elemento(documento, "span", { class: "compras-etiqueta compras-etiqueta-promocao" }, r.promocao),
  );
  return elemento(
    documento,
    "button",
    {
      type: "button",
      class: `compras-cartao${cartao.destaque ? " compras-cartao-destaque" : ""}${cartao.promocao ? " compras-cartao-promocao" : ""}`,
      "aria-label": r.nomeAcessivel,
      tabindex: indice === foco ? "0" : "-1",
      "data-indice": indice,
    },
    etiquetas,
    elemento(documento, "span", { class: "compras-cartao-nome" }, r.nome),
    elemento(documento, "span", { class: "compras-cartao-leva" }, r.leva),
    elemento(documento, "span", { class: "compras-cartao-preco" }, r.preco),
    elemento(documento, "span", { class: "compras-cartao-unidade" }, r.porUnidade),
    elemento(documento, "span", { class: "compras-cartao-lista" }, r.pelaLista),
  );
}

/** Seção do item atual: título "Item n de N: nome", cartões e "Pular este item". */
export function desenharItem(documento, item, painel, foco) {
  const idTitulo = "compras-item-titulo";
  const cartoes = item.cartoes.map((cartao, indice) => desenharCartao(documento, cartao, indice, foco));
  return elemento(
    documento,
    "section",
    { class: "compras-item" },
    elemento(documento, "h2", { class: "compras-item-titulo", id: idTitulo }, `${painel.textoItem}: ${item.nome}`),
    elemento(documento, "p", { class: "compras-dica" }, "Escolha um cartão. As setas passam de um para outro."),
    elemento(documento, "div", { class: "compras-cartoes", role: "group", "aria-labelledby": idTitulo }, ...cartoes),
    elemento(documento, "button", { type: "button", class: "compras-pular" }, "Pular este item"),
  );
}
