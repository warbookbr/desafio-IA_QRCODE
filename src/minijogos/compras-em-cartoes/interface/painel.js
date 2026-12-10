// Painel de gasto e orçamento: título da tela e a região viva (role=status) com
// o gasto e o saldo, trocada só quando o texto muda. Fica fixo no topo (sticky)
// enquanto couber; se ocupar mais de 30% da altura da janela (tela baixa ou
// texto grande), deixa de ser fixo. Publica a própria altura em
// --compras-altura-painel, que o scroll-margin-top do título e dos cartões usa.
import { elemento } from "./dom.js";

/** Fração da altura da janela acima da qual o painel deixa de ser fixo. */
export const PAINEL_MAXIMO_DA_JANELA = 0.3;

export function criarPainel(documento, raiz, nivel) {
  const janela = documento.defaultView;
  const gasto = elemento(documento, "span", { class: "compras-gasto-valor" });
  const saldo = elemento(documento, "span", { class: "compras-gasto-saldo" });
  const anuncio = elemento(documento, "p", { class: "compras-gasto", role: "status", "aria-live": "polite", "aria-atomic": "true" }, gasto, " ", saldo);
  const painel = elemento(documento, "div", { class: "compras-painel" }, elemento(documento, `h${nivel}`, { class: "compras-titulo" }, "Compras do mês"), anuncio);
  let observador = null;

  const trocar = (alvo, texto) => {
    if (alvo.textContent !== texto) alvo.textContent = texto;
  };

  function ajustar() {
    if (!janela || !painel.isConnected) return;
    raiz.classList.remove("compras-painel-solto");
    const altura = painel.getBoundingClientRect().height;
    const solto = altura > janela.innerHeight * PAINEL_MAXIMO_DA_JANELA;
    raiz.classList.toggle("compras-painel-solto", solto);
    raiz.style.setProperty("--compras-altura-painel", `${solto ? 0 : Math.ceil(altura)}px`);
  }

  return {
    elemento: painel,
    atualizar(dados) {
      trocar(gasto, `${dados.textoGasto}.`);
      trocar(saldo, `${dados.textoSaldo}.`);
      raiz.classList.toggle("compras-estourou", dados.estouroCentavos > 0);
      ajustar();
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
