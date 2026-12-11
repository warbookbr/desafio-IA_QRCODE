// Painel do menu (som, dificuldade só visual e recomeçar) e a lista de
// lembretes. Os dois abrem como cartões ancorados aos botões da barra; Esc fecha.
import { el } from "./dom.js";
import { icone } from "./icones.js";

const DIFICULDADES = ["Tranquila", "Normal", "Apertada"];

export function montarMenu(raiz, { motor, aoFechar, aoRecomecar }) {
  const somEstado = el("span", { class: "chave-estado" });
  const botaoSom = el("button", { type: "button", class: "linha-menu chave", "aria-pressed": "false", onclick: () => motor?.alternar() }, icone("som"), el("span", { class: "linha-texto", texto: "Som do jogo" }), somEstado);
  const atualizarSom = (ligado) => {
    botaoSom.setAttribute("aria-pressed", String(ligado));
    somEstado.textContent = ligado ? "Ligado" : "Desligado";
  };
  atualizarSom(Boolean(motor?.ligado));
  motor?.aoMudar(atualizarSom);

  // Radiogroup no padrão: só a escolhida entra no Tab; as setas trocam a escolha e levam o foco.
  let escolhida = 1;
  const opcoes = DIFICULDADES.map((nome, i) =>
    el("button", { type: "button", role: "radio", class: "segmento", "aria-checked": String(i === escolhida), tabindex: i === escolhida ? "0" : "-1", texto: nome, onclick: () => escolher(i) }),
  );
  function escolher(i, focar = false) {
    escolhida = i;
    opcoes.forEach((o, j) => {
      o.setAttribute("aria-checked", String(j === i));
      o.tabIndex = j === i ? 0 : -1;
    });
    if (focar) opcoes[i].focus();
  }
  const PASSOS = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
  const grupoDificuldade = el("div", { class: "segmentos", role: "radiogroup", "aria-labelledby": "rotulo-dificuldade" }, opcoes);
  grupoDificuldade.addEventListener("keydown", (evento) => {
    const passo = PASSOS[evento.key];
    if (!passo) return;
    evento.preventDefault();
    escolher((escolhida + passo + opcoes.length) % opcoes.length, true);
  });

  const painel = el(
    "section",
    { id: "menu-painel", class: "cartao-flutuante menu-painel", role: "dialog", "aria-labelledby": "menu-titulo", hidden: true },
    el("div", { class: "cartao-cabeca" }, el("h2", { id: "menu-titulo", texto: "Menu" }), el("button", { type: "button", class: "botao-icone botao-fechar", "aria-label": "Fechar o menu", onclick: aoFechar }, icone("fechar"))),
    botaoSom,
    el("div", { class: "linha-menu-bloco" }, el("p", { id: "rotulo-dificuldade", class: "rotulo", texto: "Dificuldade" }), grupoDificuldade, el("p", { class: "nota", texto: "Escolhida ao começar um jogo novo. Por enquanto, só de exemplo." })),
    el("button", { type: "button", class: "botao botao-secundario botao-largo", onclick: aoRecomecar }, icone("recomecar"), el("span", { texto: "Recomeçar" })),
  );
  raiz.append(painel);

  let aberto = false;
  return {
    elemento: painel,
    atualizar(estado) {
      if (estado.menu === aberto) return;
      aberto = estado.menu;
      painel.hidden = !aberto;
      if (aberto) botaoSom.focus();
    },
  };
}

export function montarLembretes(raiz, { aoVer, aoFechar }) {
  const lista = el("ul", { class: "lembretes-itens" });
  const painel = el(
    "section",
    { id: "lembretes-lista", class: "cartao-flutuante lembretes-painel", role: "dialog", "aria-labelledby": "lembretes-titulo", hidden: true },
    el("div", { class: "cartao-cabeca" }, el("h2", { id: "lembretes-titulo", texto: "Lembretes" }), el("button", { type: "button", class: "botao-icone botao-fechar", "aria-label": "Fechar os lembretes", onclick: aoFechar }, icone("fechar"))),
    el("p", { class: "nota", texto: "Podem esperar, mas pioram se ficarem esquecidos." }),
    lista,
  );
  raiz.append(painel);
  let aberto = false;
  return {
    elemento: painel,
    atualizar(estado) {
      if (estado.listaLembretes === aberto) return;
      aberto = estado.listaLembretes;
      painel.hidden = !aberto;
      lista.replaceChildren(
        ...estado.lembretes.map((l) =>
          el("li", { class: "lembrete" }, icone("alerta"), el("div", {}, el("strong", { texto: l.texto }), el("p", { texto: l.detalhe })), el("button", { type: "button", class: "botao botao-secundario botao-pequeno", texto: "Ver", "aria-label": `Ver: ${l.texto}`, onclick: () => aoVer(l) })),
        ),
      );
      if (aberto) painel.querySelector("button.botao-pequeno, .botao-fechar")?.focus();
    },
  };
}
