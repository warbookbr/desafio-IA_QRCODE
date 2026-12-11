// Desenho de um item: o título ("Item n de N" e o nome da necessidade), os três
// cartões (botões com foco itinerante, nome acessível curto e os detalhes em
// aria-describedby), a dica das setas (só para quem usa teclado) e os botões do
// rodapé (pular e voltar). Os textos vêm de regras/rotulos.js; o estado, de
// regras/tela.js. Botões e etiquetas com as classes do mundo (.botao, .etiqueta).
import { rotulosDoCartao } from "../regras/rotulos.js";
import { icone } from "../../../mundo/interface/icones.js";
import { comDinheiro, elemento } from "./dom.js";

const DICA = "Use as setas para passar de um cartão a outro e Enter ou Espaço para escolher.";

function desenharCartao(documento, cartao, indice, foco, idDetalhes) {
  const r = rotulosDoCartao(cartao);
  const linha = (classe, texto) => texto && elemento(documento, "span", { class: classe }, ...comDinheiro(documento, texto));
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
    elemento(
      documento,
      "span",
      { class: "compras-cartao-produto" },
      etiquetas.childElementCount > 0 && etiquetas,
      linha("compras-cartao-nome", r.nome),
      linha("compras-cartao-leva", r.leva),
    ),
    elemento(
      documento,
      "span",
      { class: "compras-cartao-conta" },
      elemento(documento, "span", { class: "compras-cartao-preco" }, linha("compras-cartao-paga", "Você paga"), linha("compras-cartao-pago", r.pago), linha("compras-cartao-amais", r.aMais)),
      linha("compras-cartao-antes", r.antes),
      linha("compras-cartao-medida", r.porMedida),
    ),
    elemento(documento, "span", { id: idDetalhes, hidden: true }, r.descricao),
  );
}

/** Botão "Voltar ao item anterior" (no celular, só "Voltar" à vista), ou null no primeiro item. */
export function botaoVoltar(documento, podeVoltar) {
  return (
    podeVoltar &&
    elemento(
      documento,
      "button",
      { type: "button", class: "botao botao-secundario compras-voltar" },
      elemento(documento, "span", {}, "Voltar", elemento(documento, "span", { class: "compras-voltar-resto" }, " ao item anterior")),
    )
  );
}

/**
 * Item atual: `{ secao, acoes }`. A seção vai no corpo do cartão grande e as
 * ações no rodapé. `id` é o prefixo único da montagem; `nivel`, o do título da tela.
 */
export function desenharItem(documento, { item, painel, foco, id, nivel, podeVoltar, teclado }) {
  const idTitulo = `${id}-item`;
  const idDica = `${id}-dica`;
  const cartoes = item.cartoes.map((cartao, indice) => desenharCartao(documento, cartao, indice, foco, `${id}-cartao-${indice}`));
  const secao = elemento(
    documento,
    "section",
    { class: "compras-item", "aria-labelledby": idTitulo },
    elemento(
      documento,
      `h${nivel + 1}`,
      { class: "compras-item-titulo", id: idTitulo },
      elemento(documento, "span", { class: "compras-item-numero" }, painel.textoItem),
      elemento(documento, "span", { class: "so-leitor" }, ": "),
      elemento(documento, "span", { class: "compras-item-nome" }, item.nome),
    ),
    elemento(documento, "p", { class: "compras-dica", id: idDica, hidden: !teclado }, DICA),
    elemento(documento, "div", { class: "compras-cartoes", role: "group", "aria-labelledby": idTitulo, "aria-describedby": idDica }, ...cartoes),
  );
  const acoes = [
    botaoVoltar(documento, podeVoltar),
    elemento(documento, "button", { type: "button", class: "botao botao-secundario compras-pular" }, elemento(documento, "span", {}, "Pular este item"), icone("avancar", documento)),
  ];
  return { secao, acoes };
}
