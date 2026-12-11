// Lista acessível dos objetos do mundo: um botão por objeto tocável, na ordem
// de regras/objetos.js, posto sobre o objeto na tela. O clique e o toque do
// mouse passam direto para o mundo (pointer-events: none); o teclado usa os
// botões: Tab percorre, Enter abre o balão e o anel de foco aparece em volta do
// objeto. Também mostra o marcador "!" sobre o objeto de um lembrete.
import { OBJETOS } from "../regras/objetos.js";
import { el } from "./dom.js";

const MINIMO = 44;
const MAXIMO = 160;

export function montarObjetos(raiz, { retangulo, aoAbrir, aoFocar, ancora }) {
  const botoes = new Map();
  const lista = el(
    "ul",
    { class: "objetos-lista" },
    OBJETOS.map((objeto) => {
      const botao = el("button", {
        type: "button",
        class: "alvo-objeto",
        "data-objeto": objeto.id,
        "data-nome": objeto.nome,
        "aria-haspopup": "dialog",
        onclick: () => aoAbrir(objeto.id, botao),
        onfocus: () => aoFocar(objeto.id, true),
        onblur: () => aoFocar(objeto.id, false),
      });
      botoes.set(objeto.id, botao);
      return el("li", {}, botao);
    }),
  );
  const nav = el("nav", { class: "objetos", "aria-label": "Objetos da casa e do pátio" }, lista);
  const marcadores = el("div", { class: "marcadores", "aria-hidden": "true" });
  raiz.append(nav, marcadores);

  let lembretes = [];

  function posicionar() {
    const largura = window.innerWidth;
    const altura = window.innerHeight;
    for (const [id, botao] of botoes) {
      const r = retangulo(id);
      if (!r) continue;
      const w = Math.min(MAXIMO, Math.max(MINIMO, r.largura));
      const h = Math.min(MAXIMO, Math.max(MINIMO, r.altura));
      const x = Math.min(largura - w, Math.max(0, r.x + r.largura / 2 - w / 2));
      const y = Math.min(altura - h, Math.max(0, r.y + r.altura / 2 - h / 2));
      botao.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      botao.style.width = `${Math.round(w)}px`;
      botao.style.height = `${Math.round(h)}px`;
    }
    for (const marcador of marcadores.children) {
      const p = ancora(marcador.dataset.objeto);
      marcador.style.transform = `translate(${Math.round(p.x - 22)}px, ${Math.round(p.y - 60)}px)`;
    }
  }

  return {
    botoes,
    posicionar,
    destruir() {
      nav.remove();
      marcadores.remove();
    },
    atualizar(estado, rotulo) {
      for (const [id, botao] of botoes) botao.setAttribute("aria-label", rotulo(estado, id));
      if (estado.lembretes !== lembretes) {
        lembretes = estado.lembretes;
        marcadores.replaceChildren(
          ...lembretes.map((l) => el("button", { type: "button", class: "marcador", tabindex: "-1", "data-objeto": l.objeto, texto: "!", title: l.texto, onclick: () => aoAbrir(l.objeto, null) })),
        );
      }
      nav.inert = estado.urgente !== null || estado.cartao;
      marcadores.hidden = estado.urgente !== null || estado.cartao;
      posicionar();
    },
  };
}
