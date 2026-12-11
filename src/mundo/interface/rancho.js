// O rancho no Mercadão (decisão 004, seções B e D): a oferta do mês como
// cartão centralizado, com "Deixar" e "Levar", e depois uma pergunta por
// semana ("Semana N: o que a família vai comer?") com os três pratos, o preço
// da semana, os corações de saúde e os raios da energia para cozinhar. Uma
// semana já respondida volta pelo número dela. Cada toque é uma ação da partida.
import { dinheiro } from "../regras/formato.js";
import { el, prenderFoco } from "./dom.js";
import { icone } from "./icones.js";

const SEMANAS = 4;

function marcas(nome, quantos, classe) {
  return el("span", { class: `prato-marcas ${classe}`, "aria-hidden": "true" }, [1, 2, 3].map((n) => el("span", { class: n <= quantos ? "cheia" : "vazia" }, icone(nome))));
}

function cartaoDaOferta(oferta, { aoResponder }) {
  const porKg = (c) => `${dinheiro(c, { sempreCentavos: true })} o quilo`;
  return [
    el("p", { class: "selo selo-oferta", texto: "Oferta do mês" }),
    el("span", { class: "oferta-figura", "aria-hidden": "true" }, icone("caixa")),
    el("h2", { id: "rancho-titulo", class: "oferta-produto", texto: oferta.produto }),
    el("p", { class: "oferta-preco", texto: dinheiro(oferta.precoCentavos, { sempreCentavos: true }) }),
    el("dl", { class: "oferta-quilo" }, el("div", {}, el("dt", { texto: "Hoje" }), el("dd", { texto: porKg(oferta.hojePorKgCentavos) })), el("div", {}, el("dt", { texto: "Normal" }), el("dd", { texto: porKg(oferta.normalPorKgCentavos) }))),
    el("p", { class: "selo selo-desconto", texto: oferta.selo }),
    el("p", { class: "oferta-dura", texto: oferta.dura }),
    el(
      "div",
      { class: "oferta-botoes" },
      el("button", { type: "button", class: "botao botao-secundario", texto: "Deixar", onclick: () => aoResponder(false) }),
      el("button", { type: "button", class: "botao botao-primario", texto: "Levar", onclick: () => aoResponder(true) }),
    ),
  ];
}

function cartaoDaPergunta(partida, semana, { aoEscolher, aoVoltar }) {
  const { roteiro, rancho } = partida;
  const partes = [el("p", { class: "selo selo-rancho" }, icone("carrinho"), el("span", { texto: "Rancho no Mercadão" }))];
  partes.push(el("h2", { id: "rancho-titulo", texto: `Semana ${semana}: o que a família vai comer?` }));
  partes.push(
    el(
      "div",
      { class: "pratos" },
      roteiro.pratos.map((p) => {
        const escolhido = rancho.pratos[semana - 1] === p.id;
        const energia = p.energia > 0 ? `energia para cozinhar ${p.energia} de 3` : "sem energia para cozinhar";
        return el(
          "button",
          { type: "button", class: `prato ${escolhido ? "escolhido" : ""}`, "data-prato": p.id, "aria-label": `${p.nome}, ${dinheiro(p.precoSemanaCentavos)} na semana. ${p.conteudo} Saúde ${p.saude} de 3: ${p.motivoSaude}. ${energia}: ${p.motivoEnergia}.`, "aria-pressed": String(escolhido), onclick: () => aoEscolher(semana, p.id) },
          // Linha 1: nome e preço; linha 2: ingredientes; depois uma fileira por indicador com o motivo.
          el("span", { class: "prato-topo" }, el("span", { class: "prato-nome", texto: p.nome }), el("span", { class: "prato-preco", texto: dinheiro(p.precoSemanaCentavos) })),
          el("span", { class: "prato-conteudo", texto: p.conteudo }),
          el("span", { class: "prato-fileira prato-saude" }, marcas("saude", p.saude, "coracoes"), el("span", { class: "prato-motivo", texto: p.motivoSaude })),
          // As três posições de raios aparecem sempre, mesmo vazias.
          el("span", { class: "prato-fileira prato-energia" }, marcas("energia", p.energia, "raios"), el("span", { class: "prato-motivo", texto: p.motivoEnergia })),
        );
      }),
    ),
  );
  if (rancho.pratos.length > 0) {
    partes.push(
      el(
        "div",
        { class: "rancho-semanas", role: "group", "aria-label": "Semanas já respondidas" },
        Array.from({ length: Math.min(SEMANAS, rancho.pratos.length + 1) }, (_, i) =>
          el("button", { type: "button", class: `botao botao-pequeno ${i + 1 === semana ? "atual" : ""}`, "aria-current": i + 1 === semana ? "step" : null, texto: `Semana ${i + 1}`, onclick: () => aoVoltar(i + 1) }),
        ),
      ),
    );
  }
  return partes;
}

/** Monta o diálogo do rancho. `aoJogar(acao)` joga uma ação na partida. */
export function montarRancho(raiz, { aoJogar }) {
  const caixa = el("section", { class: "dialogo dialogo-rancho", role: "dialog", "aria-modal": "true", "aria-labelledby": "rancho-titulo", hidden: true });
  raiz.append(caixa);
  let soltar = null;
  let semanaVista = null;
  let chave = "";

  function desenhar(estado) {
    const p = estado.partida;
    const naOferta = p.roteiroDoMes.oferta && p.rancho.oferta === null;
    const proxima = Math.min(SEMANAS, p.rancho.pratos.length + 1);
    const semana = semanaVista && semanaVista <= proxima ? semanaVista : proxima;
    caixa.dataset.fase = naOferta ? "oferta" : "pergunta";
    caixa.replaceChildren(
      ...(naOferta
        ? cartaoDaOferta(p.roteiroDoMes.oferta, { aoResponder: (levar) => aoJogar({ tipo: "oferta", levar }) })
        : cartaoDaPergunta(p, semana, {
            aoEscolher: (s, prato) => {
              semanaVista = null;
              aoJogar({ tipo: "prato", semana: s, prato });
            },
            aoVoltar: (s) => {
              semanaVista = s;
              desenhar(estado);
              caixa.querySelector(".prato")?.focus({ preventScroll: true });
            },
          })),
    );
    soltar?.();
    soltar = prenderFoco(caixa);
    (caixa.querySelector(".prato, .oferta-botoes .botao-primario") ?? caixa.querySelector("button"))?.focus({ preventScroll: true });
  }

  return {
    elemento: caixa,
    atualizar(estado) {
      const aberto = Boolean(estado.rancho && estado.partida);
      const novaChave = aberto ? JSON.stringify(estado.partida.rancho) + estado.partida.mes.mes : "";
      caixa.hidden = !aberto;
      if (!aberto) {
        if (chave) {
          soltar?.();
          soltar = null;
          semanaVista = null;
        }
        chave = "";
        return;
      }
      if (novaChave === chave) return;
      chave = novaChave;
      desenhar(estado);
    },
  };
}
