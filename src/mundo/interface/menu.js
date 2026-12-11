// Painel do menu (som, a dificuldade da partida e recomeçar), a lista de
// lembretes e o cofrinho (guardar e tirar). Os três abrem como cartões
// ancorados aos botões da barra; Esc fecha.
import { dinheiro } from "../regras/formato.js";
import { el } from "./dom.js";
import { icone } from "./icones.js";

const PASSO_DO_COFRINHO = [5000, 10000];

export function montarMenu(raiz, { motor, aoFechar, aoRecomecar }) {
  const somEstado = el("span", { class: "chave-estado" });
  const botaoSom = el("button", { type: "button", class: "linha-menu chave", "aria-pressed": "false", onclick: () => motor?.alternar() }, icone("som"), el("span", { class: "linha-texto", texto: "Som do jogo" }), somEstado);
  const atualizarSom = (ligado) => {
    botaoSom.setAttribute("aria-pressed", String(ligado));
    somEstado.textContent = ligado ? "Ligado" : "Desligado";
  };
  atualizarSom(Boolean(motor?.ligado));
  motor?.aoMudar(atualizarSom);

  const painel = el(
    "section",
    { id: "menu-painel", class: "cartao-flutuante menu-painel", role: "dialog", "aria-labelledby": "menu-titulo", hidden: true },
    el("div", { class: "cartao-cabeca" }, el("h2", { id: "menu-titulo", texto: "Menu" }), el("button", { type: "button", class: "botao-icone botao-fechar", "aria-label": "Fechar o menu", onclick: aoFechar }, icone("fechar"))),
    botaoSom,
    el("p", { class: "linha-menu-bloco" }, el("span", { class: "rotulo", texto: "Dificuldade: Normal" }), el("span", { class: "nota", texto: "Tranquila e apertada estão em desenvolvimento." })),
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

/** O cofrinho, aberto pelo chip do dinheiro: guardar e tirar, pela partida. */
export function montarCofrinho(raiz, { aoGuardar, aoTirar, aoFechar }) {
  const noCofrinho = el("dd");
  const doMes = el("dd");
  const resumo = el("dl", { class: "cofrinho-resumo" }, el("div", {}, el("dt", { texto: "No cofrinho" }), noCofrinho), el("div", {}, el("dt", { texto: "Dinheiro do mês" }), doMes));
  const antes = el("p", { class: "nota", texto: "Antes, as compras do mês.", hidden: true });
  const guardar = PASSO_DO_COFRINHO.map((valor) => ({ valor, botao: el("button", { type: "button", class: "botao botao-primario", texto: `Guardar ${dinheiro(valor)}`, onclick: () => aoGuardar(valor) }) }));
  const tirar = { valor: PASSO_DO_COFRINHO[0], botao: el("button", { type: "button", class: "botao botao-secundario", texto: `Tirar ${dinheiro(PASSO_DO_COFRINHO[0])}`, onclick: () => aoTirar(PASSO_DO_COFRINHO[0]) }) };
  const painel = el(
    "section",
    { id: "cofrinho-painel", class: "cartao-flutuante cofrinho-painel", role: "dialog", "aria-labelledby": "cofrinho-titulo", hidden: true },
    el("div", { class: "cartao-cabeca" }, el("h2", { id: "cofrinho-titulo" }, icone("reserva"), el("span", { texto: "Cofrinho" })), el("button", { type: "button", class: "botao-icone botao-fechar", "aria-label": "Fechar o cofrinho", onclick: aoFechar }, icone("fechar"))),
    resumo,
    antes,
    el("p", { class: "nota", texto: "O que fica no cofrinho rende um pouco e cobre o mês se faltar dinheiro." }),
    el("div", { class: "cofrinho-botoes" }, guardar.map((g) => g.botao), tirar.botao),
  );
  raiz.append(painel);
  let aberto = false;
  return {
    elemento: painel,
    atualizar(estado) {
      const m = estado.medidores;
      noCofrinho.textContent = dinheiro(m.reserva);
      doMes.textContent = dinheiro(m.dinheiro);
      // Guardar e tirar só valem depois do rancho do mês.
      const noRancho = estado.etapa === "rancho";
      antes.hidden = !noRancho;
      const focado = painel.contains(document.activeElement) ? document.activeElement : null;
      for (const g of guardar) g.botao.disabled = noRancho || g.valor > m.dinheiro;
      tirar.botao.disabled = noRancho || tirar.valor > m.reserva;
      // O botão que desligou com o foco nele passa o foco para o próximo que vale (ou o fechar).
      if (focado?.disabled) (painel.querySelector(".cofrinho-botoes button:not([disabled])") ?? painel.querySelector(".botao-fechar")).focus();
      if (estado.cofrinho === aberto) return;
      aberto = estado.cofrinho;
      painel.hidden = !aberto;
      if (aberto) (painel.querySelector(".cofrinho-botoes button:not([disabled])") ?? painel.querySelector(".botao-fechar")).focus();
    },
  };
}
