// Painel do dinheiro do mês (núcleo 5): guardar na reserva, retirar dela e
// comprar as melhorias da casa, à vista ou parceladas. Aparece na casa e no
// balanço (o mês seguinte já começou). Os textos e o que pode ou não vêm de
// regras/tela_do_mes.js; as ações chamam as regras pelo controle (jogo.js).
import { emReais } from "../regras/balanco.js";
import { opcoesDaCasa } from "../regras/tela_do_mes.js";
import { el, secao } from "./elementos.js";

function formularioDaReserva(mes, acoes) {
  const campo = el("input", {
    id: "valor-reserva",
    name: "valor",
    type: "text",
    inputmode: "decimal",
    autocomplete: "off",
    "aria-describedby": "ajuda-reserva",
    dados: { foco: "valor-reserva" },
  });
  const valor = () => campo.value;
  return el(
    "form",
    { classe: "formulario-reserva", aoSubmit: (evento) => (evento.preventDefault(), acoes.guardar(valor())) },
    el("label", { for: "valor-reserva", texto: "Valor em reais" }),
    campo,
    el("p", {
      id: "ajuda-reserva",
      classe: "ajuda",
      texto: `Saldo ${emReais(mes.saldoCentavos)}; reserva ${emReais(mes.reservaCentavos)}. Escreva, por exemplo, 100 ou 50,00.`,
    }),
    el(
      "div",
      { classe: "botoes" },
      el("button", { type: "submit", texto: "Guardar na reserva", dados: { foco: "guardar" } }),
      el("button", { type: "button", texto: "Retirar da reserva", dados: { foco: "retirar" }, aoClick: () => acoes.retirar(valor()) }),
    ),
  );
}

function cartaoDaMelhoria(opcao, acoes) {
  const estado = opcao.comprada ? el("p", { classe: "selo", texto: "Já está na casa." }) : null;
  return el(
    "li",
    { classe: `melhoria${opcao.comprada ? " melhoria-comprada" : ""}` },
    el("h4", { texto: `${opcao.nome}: ${emReais(opcao.precoCentavos)}` }),
    el("p", { texto: `Vantagem, do mês seguinte em diante: ${opcao.vantagem}.` }),
    estado,
    opcao.comprada
      ? null
      : [
          el("p", { classe: "ajuda", texto: `À vista: ${opcao.aVista.texto}` }),
          el("p", { classe: "ajuda", texto: `Parcelado no cartão: ${opcao.parcelado.texto}` }),
          el(
            "div",
            { classe: "botoes" },
            el("button", {
              type: "button",
              texto: "Comprar à vista",
              "aria-label": `Comprar ${opcao.nome} à vista`,
              disabled: !opcao.aVista.possivel,
              dados: { foco: `vista-${opcao.id}` },
              aoClick: () => acoes.comprar(opcao.id, "a_vista"),
            }),
            el("button", {
              type: "button",
              texto: "Parcelar no cartão",
              "aria-label": `Parcelar ${opcao.nome} no cartão`,
              dados: { foco: `parcelar-${opcao.id}` },
              aoClick: () => acoes.comprar(opcao.id, "parcelado"),
            }),
          ),
        ],
  );
}

/** O painel inteiro, para o mês em andamento. */
export function painelDoDinheiro(mes, acoes) {
  return secao(
    "dinheiro",
    `O dinheiro do mês ${mes.mes}`,
    2,
    el("p", {
      texto: "A reserva de emergência rende 0,7% ao mês e cobre o vermelho antes do cartão. As melhorias valem do mês seguinte em diante.",
    }),
    secao("reserva", "Reserva de emergência", 3, formularioDaReserva(mes, acoes)),
    secao("melhorias", "Melhorias da casa", 3, el("ul", { classe: "melhorias" }, opcoesDaCasa(mes).map((o) => cartaoDaMelhoria(o, acoes)))),
  );
}
