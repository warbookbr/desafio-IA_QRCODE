// O rancho no Mercadão (decisão 004, seções B e D): a oferta do mês como
// cartão centralizado, com "Deixar" e "Levar", e depois uma pergunta por
// semana ("Semana N: o que a família vai comer?") com os três pratos, o preço
// da semana, os corações de saúde e os raios da energia para cozinhar. Uma
// semana já respondida volta pelo número dela. Cada toque é uma ação da partida.
import { totalDoRancho } from "../../nucleo/regras/partida.js";
import { dinheiro } from "../regras/formato.js";
import { linhaDoTotalDoRancho } from "../regras/tela.js";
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

function cartaoDoPrato(p, semana, escolhido, aoEscolher) {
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
}

/** O total do rancho até aqui e, se o dinheiro do mês não cobre, o aviso. */
function linhaDoTotal(partida) {
  const { cabe } = totalDoRancho(partida);
  const linha = linhaDoTotalDoRancho(partida);
  return el(
    "div",
    { class: "rancho-total" },
    el("p", { class: "rancho-total-linha" }, el("span", { texto: linha.rotulo }), el("strong", { texto: dinheiro(linha.valorCentavos) })),
    el("p", { class: "rancho-total-nota", texto: linha.nota }),
    cabe ? null : el("p", { class: "rancho-nao-cobre", texto: `O dinheiro do mês (${dinheiro(Math.max(0, partida.mes.saldoCentavos))}) não cobre: o que faltar sai do cofrinho ou vai para o cartão no fim do mês.` }),
  );
}

/** As semanas já respondidas, para trocar uma (a que está por responder não entra). */
function semanasRespondidas(rancho, semana, aoVoltar) {
  if (rancho.pratos.length === 0) return null;
  return el(
    "div",
    { class: "rancho-semanas", role: "group", "aria-label": "Trocar uma semana já respondida" },
    rancho.pratos.map((_, i) => el("button", { type: "button", class: `botao botao-pequeno ${i + 1 === semana ? "atual" : ""}`, "aria-current": i + 1 === semana ? "step" : null, texto: `Semana ${i + 1}`, onclick: () => aoVoltar(i + 1) })),
  );
}

function cartaoDaPergunta(partida, semana, { aoEscolher, aoVoltar }) {
  const { roteiro, rancho } = partida;
  return [
    el("h2", { id: "rancho-titulo", tabindex: "-1", texto: `Semana ${semana}: o que a família vai comer?` }),
    el(
      "div",
      { class: "pratos" },
      roteiro.pratos.map((p) => cartaoDoPrato(p, semana, rancho.pratos[semana - 1] === p.id, aoEscolher)),
    ),
    linhaDoTotal(partida),
    semanasRespondidas(rancho, semana, aoVoltar),
  ];
}

/** Com as quatro semanas respondidas: o que vai em cada uma, o total e "Pagar". */
function cartaoDoFechamento(partida, { aoVoltar, aoPagar }) {
  const { roteiro, rancho } = partida;
  const nome = (id) => roteiro.pratos.find((p) => p.id === id).nome;
  return [
    el("h2", { id: "rancho-titulo", tabindex: "-1", texto: "As compras do mês" }),
    el("ul", { class: "rancho-lista" }, rancho.pratos.map((id, i) => el("li", {}, el("span", { texto: `Semana ${i + 1}` }), el("strong", { texto: nome(id) })))),
    linhaDoTotal(partida),
    semanasRespondidas(rancho, null, aoVoltar),
    el("button", { type: "button", class: "botao botao-primario botao-largo botao-pagar", onclick: aoPagar }, el("span", { texto: `Pagar ${dinheiro(totalDoRancho(partida).totalCentavos)}` }), icone("avancar")),
  ];
}

/**
 * Monta o diálogo do rancho. `aoJogar(acao)` joga uma ação na partida;
 * `aoFechar()` fecha o diálogo sem pagar (o rancho continua por fazer).
 */
export function montarRancho(raiz, { aoJogar, aoFechar }) {
  const caixa = el("section", { class: "dialogo dialogo-rancho", role: "dialog", "aria-modal": "true", "aria-labelledby": "rancho-titulo", hidden: true });
  // A troca de semana é anunciada: o diálogo é redesenhado e o foco vai para o primeiro prato.
  const anuncio = el("p", { class: "so-leitor", role: "status", "aria-live": "polite" });
  raiz.append(caixa);
  let soltar = null;
  let semanaVista = null;
  let chave = "";

  function desenhar(estado) {
    const p = estado.partida;
    const naOferta = p.roteiroDoMes.oferta && p.rancho.oferta === null;
    const respondidas = p.rancho.pratos.length;
    const noFechamento = !naOferta && respondidas === SEMANAS && semanaVista === null;
    const proxima = Math.min(SEMANAS, respondidas + 1);
    const semana = semanaVista && semanaVista <= proxima ? semanaVista : proxima;
    caixa.dataset.fase = naOferta ? "oferta" : noFechamento ? "fechamento" : "pergunta";
    const aoVoltar = (s) => {
      semanaVista = s;
      desenhar(estado);
    };
    const conteudo = naOferta
      ? cartaoDaOferta(p.roteiroDoMes.oferta, { aoResponder: (levar) => aoJogar({ tipo: "oferta", levar }) })
      : noFechamento
        ? cartaoDoFechamento(p, { aoVoltar, aoPagar: () => aoJogar({ tipo: "pagar" }) })
        : cartaoDaPergunta(p, semana, {
            aoEscolher: (s, prato) => {
              semanaVista = null;
              aoJogar({ tipo: "prato", semana: s, prato });
            },
            aoVoltar,
          });
    const cabeca = el(
      "div",
      { class: "cartao-cabeca" },
      el("p", { class: "selo selo-rancho" }, icone("carrinho"), el("span", { texto: "Rancho no Mercadão" })),
      el("button", { type: "button", class: "botao-icone botao-fechar", "aria-label": "Fechar o rancho (as compras ficam para depois)", onclick: aoFechar }, icone("fechar")),
    );
    caixa.replaceChildren(cabeca, ...conteudo.filter(Boolean), anuncio);
    anuncio.textContent = caixa.querySelector("#rancho-titulo")?.textContent ?? "";
    soltar?.();
    soltar = prenderFoco(caixa);
    (caixa.querySelector(".prato, .oferta-botoes .botao-primario, .botao-pagar") ?? caixa.querySelector("button"))?.focus({ preventScroll: true });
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
