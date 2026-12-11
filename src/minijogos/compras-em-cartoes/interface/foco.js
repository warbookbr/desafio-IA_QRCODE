// O diálogo das compras isolado do mundo por baixo, enquanto está montado:
// - o Tab fica preso dentro dele (prenderFoco do mundo, mais os casos que ele
//   não cobre: foco no título, foco itinerante e o fim sem botões);
// - Esc não fecha a tela (a compra é a única do mês, como o urgente do guia) e
//   não chega ao mundo;
// - tecla com o foco fora da tela (véu, corpo da página) não chega ao mundo
//   (nada de câmera andando por trás);
// - o mundo fica inerte (`inert` nos irmãos da raiz e dos seus ancestrais);
// - ao soltar, o inerte sai e o foco volta a quem abriu.
import { focaveis, prenderFoco } from "../../../mundo/interface/dom.js";

/**
 * Isola `raiz` (já no documento). `semSaida()` devolve o elemento que recebe o
 * foco quando o diálogo não tem botão nenhum (o título do fim, depois de
 * Concluir). Devolve a função que solta tudo.
 */
export function isolarDialogo(documento, raiz, { semSaida }) {
  const quemAbriu = documento.activeElement;
  const soltarTab = prenderFoco(raiz);

  const inertes = [];
  for (let no = raiz; no.parentElement && no !== documento.body; no = no.parentElement) {
    for (const irmao of no.parentElement.children) {
      if (irmao === no || irmao.inert || ["SCRIPT", "STYLE", "LINK"].includes(irmao.tagName)) continue;
      irmao.inert = true;
      inertes.push(irmao);
    }
  }

  // Ordem do Tab dentro do diálogo (o foco itinerante deixa só um cartão nela).
  const ordemDoTab = () => focaveis(raiz).filter((e) => e.tabIndex >= 0);

  function aoTeclar(evento) {
    const ativo = documento.activeElement;
    if (evento.key === "Escape") {
      evento.preventDefault();
      evento.stopPropagation();
      return;
    }
    if (evento.key === "Tab") {
      if (evento.defaultPrevented) return; // o prenderFoco já levou o foco
      const ordem = ordemDoTab();
      if (ordem.length === 0) {
        evento.preventDefault();
        semSaida()?.focus({ preventScroll: true });
      } else if (evento.shiftKey && (ativo === ordem[0] || !ordem.includes(ativo))) {
        evento.preventDefault();
        ordem.at(-1).focus();
      } else if (!evento.shiftKey && (ativo === ordem.at(-1) || !raiz.contains(ativo))) {
        evento.preventDefault();
        ordem[0].focus();
      }
      return;
    }
    if (!raiz.contains(evento.target)) evento.stopPropagation();
  }

  // Tocar no véu, fora do cartão grande, não tira o foco de onde ele está.
  const aoApertar = (evento) => {
    if (evento.target === raiz) evento.preventDefault();
  };

  documento.addEventListener("keydown", aoTeclar, true);
  raiz.addEventListener("mousedown", aoApertar);

  return function soltar() {
    soltarTab();
    documento.removeEventListener("keydown", aoTeclar, true);
    raiz.removeEventListener("mousedown", aoApertar);
    for (const irmao of inertes) irmao.inert = false;
    const devolver = quemAbriu && quemAbriu !== documento.body && quemAbriu.isConnected && !raiz.contains(quemAbriu);
    if (devolver) quemAbriu.focus({ preventScroll: true });
  };
}
