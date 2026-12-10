// Desenho de um item: o título "Item n de N", os três cartões (botões com foco
// itinerante, nome acessível curto e os detalhes em aria-describedby), a dica
// das setas (só para quem usa teclado) e os botões de pular e de voltar. Os
// textos vêm de regras/rotulos.js; o estado, de regras/tela.js.
import { rotulosDoCartao } from "../regras/rotulos.js";
import { elemento } from "./dom.js";

const DICA = "Use as setas para passar de um cartão a outro e Enter ou Espaço para escolher.";

function desenharCartao(documento, cartao, indice, foco, idDetalhes) {
  const r = rotulosDoCartao(cartao);
  const linha = (classe, texto) => texto && elemento(documento, "span", { class: classe }, texto);
  const etiquetas = elemento(
    documento,
    "span",
    { class: "compras-etiquetas", "aria-hidden": "true" },
    linha("compras-etiqueta compras-etiqueta-destaque", r.destaque),
    linha("compras-etiqueta compras-etiqueta-promocao", r.promocao),
  );
  return elemento(
    documento,
    "button",
    {
      type: "button",
      class: `compras-cartao${cartao.destaque ? " compras-cartao-destaque" : ""}${cartao.promocao ? " compras-cartao-promocao" : ""}`,
      "aria-label": r.nomeAcessivel,
      "aria-describedby": idDetalhes,
      tabindex: indice === foco ? "0" : "-1",
      "data-indice": indice,
    },
    etiquetas,
    linha("compras-cartao-nome", r.nome),
    linha("compras-cartao-leva", r.leva),
    linha("compras-cartao-preco", r.pelaLista),
    linha("compras-cartao-antes", r.antes),
    linha("compras-cartao-medida", r.porMedida),
    elemento(documento, "span", { id: idDetalhes, hidden: true }, r.descricao),
  );
}

/** Botão "Voltar ao item anterior", ou null no primeiro item. */
export function botaoVoltar(documento, podeVoltar) {
  return podeVoltar && elemento(documento, "button", { type: "button", class: "compras-voltar" }, "Voltar ao item anterior");
}

/** Seção do item atual. `id` é o prefixo único da montagem; `nivel`, o do título da tela. */
export function desenharItem(documento, { item, painel, foco, id, nivel, podeVoltar, teclado }) {
  const idTitulo = `${id}-item`;
  const idDica = `${id}-dica`;
  const cartoes = item.cartoes.map((cartao, indice) => desenharCartao(documento, cartao, indice, foco, `${id}-cartao-${indice}`));
  return elemento(
    documento,
    "section",
    { class: "compras-item" },
    elemento(documento, `h${nivel + 1}`, { class: "compras-item-titulo", id: idTitulo }, `${painel.textoItem}: ${item.nome}`),
    elemento(documento, "p", { class: "compras-dica", id: idDica, hidden: !teclado }, DICA),
    elemento(documento, "div", { class: "compras-cartoes", role: "group", "aria-labelledby": idTitulo, "aria-describedby": idDica }, ...cartoes),
    elemento(
      documento,
      "div",
      { class: "compras-acoes" },
      elemento(documento, "button", { type: "button", class: "compras-pular" }, "Pular este item"),
      botaoVoltar(documento, podeVoltar),
    ),
  );
}
