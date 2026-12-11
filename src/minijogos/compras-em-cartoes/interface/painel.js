// Cabeça do cartão grande das compras: o título da tela e a região viva
// (role=status) com o gasto e o saldo, trocada só quando o texto muda. Fica
// presa no alto do cartão enquanto ocupa até 30% da altura da janela; com texto
// grande ou tela muito baixa, ela passa a rolar junto com o resto
// (.compras-painel-solto), para o item continuar à vista.
import { icone } from "../../../mundo/interface/icones.js";
import { comDinheiro, elemento } from "./dom.js";

/** Fração da altura da janela acima da qual a cabeça deixa de ficar presa. */
export const PAINEL_MAXIMO_DA_JANELA = 0.3;

export function criarPainel(documento, raiz, { nivel, idTitulo }) {
  const janela = documento.defaultView;
  const gasto = elemento(documento, "span", { class: "compras-gasto-valor" });
  const saldo = elemento(documento, "span", { class: "compras-gasto-saldo" });
  const anuncio = elemento(documento, "p", { class: "compras-gasto", role: "status", "aria-live": "polite", "aria-atomic": "true" }, gasto, " ", saldo);
  const painel = elemento(
    documento,
    "header",
    { class: "compras-painel" },
    elemento(documento, `h${nivel}`, { class: "compras-titulo", id: idTitulo, tabindex: "-1" }, "Compras do mês"),
    elemento(documento, "div", { class: "compras-carteira" }, icone("dinheiro", documento), anuncio),
  );
  let observador = null;

  const trocar = (alvo, texto) => {
    if (alvo.textContent !== texto) alvo.replaceChildren(...comDinheiro(documento, texto));
  };

  function ajustar() {
    if (!janela || !painel.isConnected) return;
    raiz.classList.remove("compras-painel-solto");
    const solto = painel.getBoundingClientRect().height > janela.innerHeight * PAINEL_MAXIMO_DA_JANELA;
    raiz.classList.toggle("compras-painel-solto", solto);
  }

  return {
    elemento: painel,
    atualizar(dados) {
      trocar(gasto, `${dados.textoGasto}.`);
      trocar(saldo, `${dados.textoSaldo}.`);
      raiz.classList.toggle("compras-estourou", dados.estouroCentavos > 0);
    },
    ligar() {
      janela?.addEventListener("resize", ajustar);
      if (janela?.ResizeObserver) {
        observador = new janela.ResizeObserver(ajustar);
        observador.observe(painel);
      }
      ajustar();
    },
    desligar() {
      janela?.removeEventListener("resize", ajustar);
      observador?.disconnect();
    },
  };
}
