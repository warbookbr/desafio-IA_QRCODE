// Os cartões que pausam o jogo, no centro e por cima do mundo escurecido: a
// tela inicial (a dificuldade), o evento urgente (só fecha com uma escolha; os
// eventos voltam na etapa 2b), o resumo "O que mudou nesta semana" e o balanço
// do mês (fecha com "Começar o mês N"). O foco fica preso dentro deles. O
// urgente é um alertdialog e abre com o foco no título (decisão 003 J).
import { URGENTE } from "../regras/exemplos.js";
import { dinheiro } from "../regras/formato.js";
import { el, prenderFoco } from "./dom.js";
import { icone } from "./icones.js";

const ICONE_DO_INDICADOR = { dinheiro: "dinheiro", cofrinho: "reserva", saude: "saude", energia: "energia", bemEstar: "bemEstar" };
const NOME_DO_INDICADOR = { saude: "Saúde", energia: "Energia", bemEstar: "Bem-estar" };

/** Variação de uma linha: dinheiro como "−R$ 12" e os outros como "Energia −10". */
export function textoDaVariacao({ indicador, variacao }) {
  const sinal = variacao > 0 ? "+" : "−";
  if (indicador === "dinheiro" || indicador === "cofrinho") return `${sinal}${dinheiro(Math.abs(variacao))}`;
  return `${NOME_DO_INDICADOR[indicador]} ${sinal}${Math.abs(variacao)}`;
}

const classeDoSinal = (v) => (v < 0 ? "negativo" : v > 0 ? "positivo" : "");
const somaDe = (lancamentos, filtro) => lancamentos.filter(filtro).reduce((s, l) => s + l.valorCentavos, 0);

/** As linhas do balanço do núcleo para o cartão: salário, contas, cartão, comida e casa. */
function linhasDoBalanco(b) {
  const linhas = [
    { rotulo: "Salário", valor: b.rendaCentavos },
    { rotulo: "Contas fixas", valor: -b.contasCentavos },
    { rotulo: "Cartão", valor: somaDe(b.lancamentos, (l) => l.tipo === "cartao") },
    { rotulo: "Comida", valor: somaDe(b.lancamentos, (l) => l.tipo === "minijogo") },
    { rotulo: "Melhorias da casa", valor: somaDe(b.lancamentos, (l) => l.tipo === "imprevisto") },
    { rotulo: "Guardado no cofrinho", valor: -(b.guardadoNaReservaCentavos - b.retiradoDaReservaCentavos) },
  ];
  return linhas.filter((l, i) => i === 0 || l.valor !== 0);
}

export function montarDialogos(raiz, { aoComecar, aoEscolherUrgente, aoFecharResumo, aoFecharCartao }) {
  const fundo = el("div", { class: "fundo-modal", hidden: true });

  const dificuldade = (nome, detalhe, ligado) =>
    el("button", { type: "button", class: `escolha ${ligado ? "escolha-principal" : ""}`, disabled: !ligado, "data-dificuldade": nome.toLowerCase(), onclick: ligado ? () => aoComecar("normal") : null }, el("span", { class: "escolha-texto", texto: nome }), el("span", { class: "escolha-detalhe", texto: detalhe }));
  const inicial = el(
    "section",
    { class: "dialogo dialogo-inicial", role: "dialog", "aria-modal": "true", "aria-labelledby": "inicial-titulo", hidden: true },
    el("h2", { id: "inicial-titulo", texto: "Casa em Dia" }),
    el("p", { class: "dialogo-texto", texto: "Um adulto, uma criança e uma casa simples. Escolha a dificuldade para começar." }),
    el("div", { class: "escolhas" }, dificuldade("Normal", "Salário de R$ 3.000 e a casa vazia", true), dificuldade("Tranquila", "Em desenvolvimento", false), dificuldade("Apertada", "Em desenvolvimento", false)),
  );

  const urgente = el(
    "section",
    { class: "dialogo dialogo-urgente", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "urgente-titulo", "aria-describedby": "urgente-texto", hidden: true },
    el("p", { class: "etiqueta etiqueta-urgente" }, icone("alerta"), el("span", { texto: "Urgente · o jogo está pausado" })),
    el("h2", { id: "urgente-titulo", tabindex: "-1", texto: URGENTE.titulo }),
    el("p", { id: "urgente-texto", class: "dialogo-texto", texto: URGENTE.texto }),
    el(
      "div",
      { class: "escolhas" },
      URGENTE.escolhas.map((escolha, i) =>
        el("button", { type: "button", class: "escolha", onclick: () => aoEscolherUrgente(i) }, el("span", { class: "escolha-texto", texto: escolha.texto }), el("span", { class: "escolha-detalhe", texto: escolha.detalhe }), el("span", { class: "escolha-trabalho", texto: escolha.trabalho })),
      ),
    ),
  );

  const linhasDoResumo = el("ul", { class: "resumo-linhas" });
  const resumo = el(
    "section",
    { class: "dialogo dialogo-resumo", role: "dialog", "aria-modal": "true", "aria-labelledby": "resumo-titulo", hidden: true },
    el("h2", { id: "resumo-titulo", texto: "O que mudou nesta semana" }),
    linhasDoResumo,
    el("button", { type: "button", class: "botao botao-primario botao-largo", onclick: aoFecharResumo }, el("span", { texto: "Continuar" }), icone("avancar")),
  );

  const tituloCartao = el("h2", { id: "cartao-titulo" });
  const linhasDoCartao = el("dl", { class: "balanco-linhas" });
  const medidoresDoCartao = el("ul", { class: "balanco-medidores" });
  const fraseDoCartao = el("p", { class: "dialogo-texto" });
  const cartao = el(
    "section",
    { class: "dialogo dialogo-balanco", role: "dialog", "aria-modal": "true", "aria-labelledby": "cartao-titulo", hidden: true },
    el("p", { class: "etiqueta" }, icone("calendario"), el("span", { texto: "Fim do mês" })),
    tituloCartao,
    linhasDoCartao,
    medidoresDoCartao,
    fraseDoCartao,
    el("button", { type: "button", class: "botao botao-primario botao-largo", onclick: aoFecharCartao }, el("span", { class: "rotulo-proximo-mes" }), icone("avancar")),
  );
  raiz.append(fundo, inicial, urgente, resumo, cartao);

  function preencherCartao(estado) {
    const b = estado.partida.balanco;
    tituloCartao.textContent = `Balanço do mês ${b.mes}`;
    linhasDoCartao.replaceChildren(
      ...linhasDoBalanco(b).map((l) => el("div", { class: "balanco-linha" }, el("dt", { texto: l.rotulo }), el("dd", { class: classeDoSinal(l.valor), texto: `${l.valor < 0 ? "−" : "+"}${dinheiro(Math.abs(l.valor))}` }))),
      el("div", { class: "balanco-linha balanco-total" }, el("dt", { texto: "Sobrou" }), el("dd", { texto: dinheiro(b.saldoFinalCentavos) })),
    );
    const medidores = [
      { id: "saude", rotulo: "Saúde", valor: String(b.saudeFinal), variacao: b.saudeFinal - b.saudeInicial },
      { id: "bemEstar", rotulo: "Bem-estar", valor: String(b.bemEstarFinal), variacao: b.bemEstarFinal - b.bemEstarInicial },
      { id: "reserva", rotulo: "Cofrinho", valor: dinheiro(b.reservaFinalCentavos), variacao: b.reservaFinalCentavos - b.reservaInicialCentavos, dinheiro: true },
    ];
    medidoresDoCartao.replaceChildren(
      ...medidores.map((m) =>
        el("li", { class: `medidor-${m.id}` }, icone(m.id), el("span", { class: "balanco-rotulo", texto: m.rotulo }), el("strong", { texto: m.valor }), el("span", { class: `balanco-variacao ${classeDoSinal(m.variacao)}`, texto: m.variacao === 0 ? "=" : `${m.variacao > 0 ? "+" : "−"}${m.dinheiro ? dinheiro(Math.abs(m.variacao)) : Math.abs(m.variacao)}` })),
      ),
    );
    fraseDoCartao.textContent = b.mensagemSituacao;
    cartao.querySelector(".rotulo-proximo-mes").textContent = `Começar o mês ${b.mes + 1}`;
  }

  function preencherResumo(estado) {
    const { linhas } = estado.partida.resumo;
    linhasDoResumo.replaceChildren(
      ...linhas.map((l) => el("li", { class: "resumo-linha" }, icone(ICONE_DO_INDICADOR[l.indicador]), el("span", { class: "resumo-causa", texto: l.causa }), el("strong", { class: classeDoSinal(l.variacao), texto: textoDaVariacao(l) }))),
    );
  }

  let soltar = null;
  let aberto = null;

  function abrir(dialogo, alvo = dialogo.querySelector("button:not([disabled])")) {
    soltar?.();
    soltar = prenderFoco(dialogo);
    alvo?.focus({ preventScroll: true });
  }

  return {
    atualizar(estado) {
      const qual = estado.partida === null ? inicial : estado.urgente ? urgente : estado.cartao ? cartao : estado.resumo ? resumo : null;
      if (qual === cartao) preencherCartao(estado);
      if (qual === resumo) preencherResumo(estado);
      // O fundo escurecido também fica por trás do rancho (interface/rancho.js).
      fundo.hidden = !qual && !estado.rancho;
      if (qual === aberto) return;
      for (const d of [inicial, urgente, resumo, cartao]) d.hidden = d !== qual;
      aberto = qual;
      if (qual === urgente) abrir(urgente, urgente.querySelector("#urgente-titulo"));
      else if (qual) abrir(qual);
      else {
        soltar?.();
        soltar = null;
      }
    },
  };
}
