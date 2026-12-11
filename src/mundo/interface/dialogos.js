// Os dois cartões que pausam o jogo, no centro e por cima do mundo escurecido:
// o evento urgente (só fecha com uma escolha) e o balanço do mês (fecha com o
// botão ou Esc e começa o mês seguinte). O foco fica preso dentro deles. O
// urgente é um alertdialog e abre com o foco no título (decisão 003 J); o
// cartão abre com o foco no botão de seguir.
import { BALANCO, URGENTE } from "../regras/exemplos.js";
import { dinheiro } from "../regras/formato.js";
import { el, prenderFoco } from "./dom.js";
import { icone } from "./icones.js";

function variacao(valor, comoDinheiro) {
  if (valor === 0) return "=";
  const texto = comoDinheiro ? dinheiro(Math.abs(valor)) : String(Math.abs(valor));
  return `${valor > 0 ? "+" : "−"}${texto}`;
}

export function montarDialogos(raiz, { aoEscolherUrgente, aoFecharCartao }) {
  const fundo = el("div", { class: "fundo-modal", hidden: true });

  const urgente = el(
    "section",
    { class: "dialogo dialogo-urgente", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "urgente-titulo", "aria-describedby": "urgente-texto", hidden: true },
    el("p", { class: "etiqueta etiqueta-urgente" }, icone("alerta"), el("span", { texto: "Urgente · o jogo está pausado" })),
    el("h2", { id: "urgente-titulo", tabindex: "-1", texto: URGENTE.titulo }),
    el("p", { id: "urgente-texto", class: "dialogo-texto", texto: URGENTE.texto }),
    el(
      "div",
      { class: "escolhas" },
      URGENTE.escolhas.map((escolha, i) =>
        el("button", { type: "button", class: "escolha", onclick: () => aoEscolherUrgente(i) }, el("span", { class: "escolha-texto", texto: escolha.texto }), el("span", { class: "escolha-detalhe", texto: escolha.detalhe }), el("span", { class: "escolha-trabalho", texto: escolha.trabalho })),
      ),
    ),
  );

  const linhas = BALANCO.linhas.map((l) => el("div", { class: "balanco-linha" }, el("dt", { texto: l.rotulo }), el("dd", { class: l.valor < 0 ? "negativo" : "positivo", texto: `${l.valor < 0 ? "−" : "+"}${dinheiro(Math.abs(l.valor))}` })));
  const tituloCartao = el("h2", { id: "cartao-titulo" });
  const cartao = el(
    "section",
    { class: "dialogo dialogo-balanco", role: "dialog", "aria-modal": "true", "aria-labelledby": "cartao-titulo", hidden: true },
    el("p", { class: "etiqueta" }, icone("calendario"), el("span", { texto: "Fim do mês" })),
    tituloCartao,
    el("dl", { class: "balanco-linhas" }, linhas, el("div", { class: "balanco-linha balanco-total" }, el("dt", { texto: "Sobrou" }), el("dd", { texto: dinheiro(BALANCO.sobra) }))),
    el(
      "ul",
      { class: "balanco-medidores" },
      BALANCO.medidores.map((m) =>
        el("li", { class: `medidor-${m.id}` }, icone(m.id), el("span", { class: "balanco-rotulo", texto: m.rotulo }), el("strong", { texto: m.dinheiro ? dinheiro(m.valor) : String(m.valor) }), el("span", { class: `balanco-variacao ${m.variacao < 0 ? "negativo" : m.variacao > 0 ? "positivo" : ""}`, texto: variacao(m.variacao, m.dinheiro) })),
      ),
    ),
    el("p", { class: "dialogo-texto", texto: BALANCO.frase }),
    el("p", { class: "nota", texto: "Números de exemplo: o balanço de verdade entra na próxima etapa." }),
    el("button", { type: "button", class: "botao botao-primario botao-largo", onclick: aoFecharCartao }, el("span", { class: "rotulo-proximo-mes" }), icone("avancar")),
  );
  raiz.append(fundo, urgente, cartao);

  let soltar = null;
  let estadoAnterior = { urgente: null, cartao: false };

  function abrir(dialogo, alvo = dialogo.querySelector("button")) {
    soltar?.();
    soltar = prenderFoco(dialogo);
    alvo?.focus({ preventScroll: true });
  }

  return {
    atualizar(estado) {
      const mudouUrgente = Boolean(estado.urgente) !== Boolean(estadoAnterior.urgente);
      const mudouCartao = estado.cartao !== estadoAnterior.cartao;
      if (!mudouUrgente && !mudouCartao) return;
      urgente.hidden = !estado.urgente;
      cartao.hidden = !estado.cartao;
      fundo.hidden = !estado.urgente && !estado.cartao;
      if (estado.cartao) {
        tituloCartao.textContent = `Balanço do mês ${estado.mes}`;
        cartao.querySelector(".rotulo-proximo-mes").textContent = `Começar o mês ${estado.mes + 1}`;
      }
      if (estado.urgente && mudouUrgente) abrir(urgente, urgente.querySelector("#urgente-titulo"));
      else if (estado.cartao && mudouCartao) abrir(cartao);
      else if (fundo.hidden) {
        soltar?.();
        soltar = null;
      }
      estadoAnterior = estado;
    },
  };
}
