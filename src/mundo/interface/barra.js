// Barra fina do topo: medidores (ícone e número), o mês e a semana, o botão de
// som e o de menu; e o botão de lembretes logo abaixo. Os números não ficam em
// aria-live (decisão 003 J): o leitor de tela lê a barra quando passa por ela,
// e a única região viva do mundo (o aviso rápido, em iniciar.js) anuncia o resumo.
import { dinheiro } from "../regras/formato.js";
import { SEMANAS_POR_MES } from "../regras/exemplos.js";
import { el } from "./dom.js";
import { icone } from "./icones.js";

const MEDIDORES = [
  { id: "dinheiro", rotulo: "Dinheiro", texto: (v) => dinheiro(v) },
  { id: "saude", rotulo: "Saúde", texto: (v) => String(v), escala: true },
  { id: "energia", rotulo: "Energia", texto: (v) => String(v), escala: true },
  { id: "bemEstar", rotulo: "Bem-estar", texto: (v) => String(v), escala: true },
  { id: "reserva", rotulo: "Reserva", texto: (v) => dinheiro(v) },
];

function medidor({ id, rotulo, escala }) {
  const valor = el("span", { class: "medidor-valor" });
  const nome = el("span", { class: "so-leitor" });
  const barra = escala ? el("span", { class: "medidor-escala", "aria-hidden": "true" }, el("span")) : null;
  const caixa = el("div", { class: `medidor medidor-${id}`, "data-medidor": id, title: rotulo }, icone(id), el("span", { class: "medidor-textos" }, nome, valor, barra));
  return { caixa, valor, nome, barra, rotulo };
}

export function montarBarra(raiz, { aoMenu, aoLembretes }) {
  const medidores = MEDIDORES.map((m) => ({ ...m, ...medidor(m) }));
  const listaMedidores = el("div", { class: "barra-medidores", role: "group", "aria-label": "Medidores" }, medidores.map((m) => m.caixa));
  const textoTempo = el("span", { class: "tempo-texto" });
  const pontos = el("span", { class: "tempo-semanas", "aria-hidden": "true" }, Array.from({ length: SEMANAS_POR_MES }, () => el("span")));
  const tempo = el("div", { class: "barra-tempo" }, icone("calendario"), textoTempo, pontos);
  const slotSom = el("div", { class: "barra-som" });
  const botaoMenu = el("button", { type: "button", class: "botao-icone botao-menu", "aria-label": "Menu", "aria-expanded": "false", "aria-controls": "menu-painel", onclick: aoMenu }, icone("menu"));
  // O som vem primeiro no DOM (primeiro Tab da página); o CSS arruma a ordem na tela.
  const acoes = el("div", { class: "barra-acoes" }, slotSom, botaoMenu);
  const barra = el("header", { class: "barra" }, acoes, tempo, listaMedidores);

  const contador = el("span", { class: "lembretes-contador", "aria-hidden": "true" });
  const botaoLembretes = el(
    "button",
    { type: "button", class: "botao-icone botao-lembretes", "aria-expanded": "false", "aria-controls": "lembretes-lista", onclick: aoLembretes },
    icone("sino"),
    contador,
  );
  raiz.append(barra, botaoLembretes);

  let anterior = null;
  function atualizar(estado) {
    for (const m of medidores) {
      const v = estado.medidores[m.id];
      if (anterior && anterior.medidores[m.id] === v) continue;
      m.valor.textContent = m.texto(v);
      m.nome.textContent = `${m.rotulo}: `;
      if (m.barra) m.barra.firstChild.style.width = `${Math.max(0, Math.min(100, v))}%`;
      if (m.barra) m.nome.textContent = `${m.rotulo}, de 0 a 100: `;
      if (anterior) {
        m.caixa.classList.remove("mudou");
        void m.caixa.offsetWidth;
        m.caixa.classList.add("mudou");
      }
    }
    textoTempo.textContent = `Mês ${estado.mes} · Semana ${estado.semana}`;
    [...pontos.children].forEach((p, i) => p.classList.toggle("feita", i < estado.semana));
    const quantos = estado.lembretes.length;
    contador.textContent = String(quantos);
    contador.hidden = quantos === 0;
    botaoLembretes.setAttribute("aria-label", quantos === 1 ? "Lembretes: 1 pendente" : `Lembretes: ${quantos} pendentes`);
    botaoLembretes.setAttribute("aria-expanded", String(estado.listaLembretes));
    botaoMenu.setAttribute("aria-expanded", String(estado.menu));
    anterior = estado;
  }

  return { atualizar, slotSom, botaoMenu, botaoLembretes, elemento: barra };
}
