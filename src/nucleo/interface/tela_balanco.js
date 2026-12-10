// Tela do balanço (núcleo 5): a situação do mês que fechou, as consequências
// (cartão, reserva, saúde e energia do mês que vem) e o que fazer com a sobra,
// já no mês seguinte, que começou com a renda e as contas. Só desenha.
import { DICAS_PROVISORIAS, linhasDoBalanco } from "../regras/tela_do_mes.js";
import { definicoes, dica, el, secao } from "./elementos.js";
import { painelDoDinheiro } from "./painel_dinheiro.js";

export function telaDoBalanco({ balanco, mes }, acoes) {
  const { titulo, situacao, grupos } = linhasDoBalanco(balanco);
  return [
    el("h2", { id: "titulo-tela", tabindex: "-1", texto: titulo }),
    el("p", { classe: `situacao situacao-${balanco.situacao}`, texto: situacao }),
    el(
      "div",
      { classe: "grupos-do-balanco" },
      grupos.map((g, i) => secao(`balanco-${i}`, g.titulo, 3, definicoes(g.linhas.map((l) => [l.rotulo, l.valor])))),
    ),
    dica(DICAS_PROVISORIAS.balanco),
    el("p", {
      classe: "ajuda",
      texto: `O mês ${mes.mes} já começou: entrou a renda e saíram as contas e o cartão. Antes de ir para a casa, decida o que fazer com o dinheiro.`,
    }),
    painelDoDinheiro(mes, acoes),
    el("button", { type: "button", classe: "principal", texto: `Ir para a casa no mês ${mes.mes}`, dados: { foco: "ir-para-casa" }, aoClick: acoes.irParaCasa }),
  ];
}
