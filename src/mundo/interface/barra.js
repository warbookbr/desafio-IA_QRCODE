// Barra do topo (decisão 004, seção F): o mês e a semana, quatro indicadores
// (Dinheiro, com o cofrinho embaixo do saldo num chip de largura fixa, Saúde,
// Energia e Bem-estar), o som e o menu; embaixo, afastada, a meta como régua
// (barra fina de 13 px, "Meta ·" com o ícone e o item, e "R$ X de R$ preço").
// O chip do dinheiro abre o cofrinho. Os números não ficam em aria-live
// (decisão 003 J): a única região viva do mundo é o aviso rápido.
import { dinheiro } from "../regras/formato.js";
import { SEMANAS_POR_MES } from "../regras/tela.js";
import { el } from "./dom.js";
import { icone } from "./icones.js";

const ESCALAS = [
  { id: "saude", rotulo: "Saúde" },
  { id: "energia", rotulo: "Energia" },
  { id: "bemEstar", rotulo: "Bem-estar" },
];

function escala({ id, rotulo }) {
  const nome = el("span", { class: "so-leitor" });
  const preenchida = el("span");
  const caixa = el("div", { class: `medidor medidor-${id}`, "data-medidor": id, title: rotulo }, icone(id), el("span", { class: "medidor-escala", "aria-hidden": "true" }, preenchida), nome);
  return { id, caixa, atualizar: (v) => {
    nome.textContent = `${rotulo}, de 0 a 100: ${v}`;
    preenchida.style.width = `${Math.max(0, Math.min(100, v))}%`;
  } };
}

export function montarBarra(raiz, { aoMenu, aoLembretes, aoCofrinho }) {
  const saldo = el("span", { class: "medidor-valor" });
  const guardado = el("span", { class: "medidor-cofrinho" });
  const chipDinheiro = el(
    "button",
    { type: "button", class: "medidor medidor-dinheiro", "data-medidor": "dinheiro", "aria-controls": "cofrinho-painel", "aria-expanded": "false", onclick: aoCofrinho },
    icone("dinheiro"),
    el("span", { class: "medidor-textos" }, saldo, el("span", { class: "linha-cofrinho" }, icone("reserva"), guardado)),
  );
  const escalas = ESCALAS.map(escala);
  const listaMedidores = el("div", { class: "barra-medidores", role: "group", "aria-label": "Indicadores" }, chipDinheiro, escalas.map((m) => m.caixa));

  const preenchimento = el("span", { class: "meta-preenchida" });
  const nomeDaMeta = el("span", { class: "meta-nome" });
  const iconeDaMeta = el("span", { class: "meta-icone" });
  const valorDaMeta = el("span", { class: "meta-valor" });
  const meta = el(
    "div",
    { class: "barra-meta", "data-meta": "" },
    el("span", { class: "meta-regua", "aria-hidden": "true" }, preenchimento),
    el("p", { class: "meta-linha" }, el("span", { class: "meta-rotulo" }, el("span", { texto: "Meta ·" }), iconeDaMeta, nomeDaMeta), valorDaMeta),
  );

  const textoTempo = el("span", { class: "tempo-texto" });
  const pontos = el("span", { class: "tempo-semanas", "aria-hidden": "true" }, Array.from({ length: SEMANAS_POR_MES }, () => el("span")));
  const tempo = el("div", { class: "barra-tempo" }, textoTempo, pontos);
  const slotSom = el("div", { class: "barra-som" });
  const botaoMenu = el("button", { type: "button", class: "botao-icone botao-menu", "aria-label": "Menu", "aria-expanded": "false", "aria-controls": "menu-painel", onclick: aoMenu }, icone("menu"));
  // O som vem primeiro no DOM (primeiro Tab da página); o CSS arruma a ordem na tela.
  const acoes = el("div", { class: "barra-acoes" }, slotSom, botaoMenu);
  const barra = el("header", { class: "barra" }, acoes, tempo, listaMedidores, meta);

  const contador = el("span", { class: "lembretes-contador", "aria-hidden": "true" });
  const botaoLembretes = el("button", { type: "button", class: "botao-icone botao-lembretes", "aria-expanded": "false", "aria-controls": "lembretes-lista", onclick: aoLembretes }, icone("sino"), contador);
  raiz.append(barra, botaoLembretes);

  let anterior = null;
  function brilhar(caixa) {
    caixa.classList.remove("mudou");
    void caixa.offsetWidth;
    caixa.classList.add("mudou");
  }
  function atualizar(estado) {
    const m = estado.medidores;
    saldo.textContent = dinheiro(m.dinheiro);
    guardado.textContent = `cofrinho ${dinheiro(m.reserva)}`;
    chipDinheiro.setAttribute("aria-label", `Dinheiro: ${dinheiro(m.dinheiro)}; no cofrinho, ${dinheiro(m.reserva)}. Abrir o cofrinho`);
    chipDinheiro.setAttribute("aria-expanded", String(estado.cofrinho));
    chipDinheiro.classList.toggle("negativo", m.dinheiro < 0);
    if (anterior && (anterior.medidores.dinheiro !== m.dinheiro || anterior.medidores.reserva !== m.reserva)) brilhar(chipDinheiro);
    for (const e of escalas) {
      e.atualizar(m[e.id]);
      if (anterior && anterior.medidores[e.id] !== m[e.id]) brilhar(e.caixa);
    }
    meta.hidden = !estado.meta;
    if (estado.meta) {
      // Meta cumprida por compra (a cerca da frente): a régua cheia e "Cumprida".
      const parte = estado.metaCumprida ? 1 : Math.max(0, Math.min(1, m.reserva / estado.meta.precoCentavos));
      preenchimento.style.width = `${Math.round(parte * 1000) / 10}%`;
      nomeDaMeta.textContent = estado.meta.nome;
      iconeDaMeta.replaceChildren(icone(estado.meta.icone));
      valorDaMeta.textContent = estado.metaCumprida ? "Cumprida" : `${dinheiro(Math.min(m.reserva, estado.meta.precoCentavos))} de ${dinheiro(estado.meta.precoCentavos)}`;
      meta.classList.toggle("meta-cumprida", Boolean(estado.metaCumprida));
    }
    textoTempo.textContent = `Mês ${estado.mes} · Semana ${estado.semana}`;
    [...pontos.children].forEach((p, i) => p.classList.toggle("feita", i < estado.semana));
    const quantos = estado.lembretes.length;
    contador.textContent = String(quantos);
    contador.hidden = quantos === 0;
    botaoLembretes.hidden = quantos === 0;
    botaoLembretes.setAttribute("aria-label", quantos === 1 ? "Lembretes: 1 pendente" : `Lembretes: ${quantos} pendentes`);
    botaoLembretes.setAttribute("aria-expanded", String(estado.listaLembretes));
    botaoMenu.setAttribute("aria-expanded", String(estado.menu));
    anterior = estado;
  }

  return { atualizar, slotSom, botaoMenu, botaoLembretes, chipDinheiro, elemento: barra };
}
