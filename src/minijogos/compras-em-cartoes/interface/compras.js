// Tela da compra em cartões (DOM e CSS, sem Three.js). Recebe um contêiner e uma
// partida das regras (criarPartida) e devolve { terminou, desmontar }: a
// promessa `terminou` resolve com o resultado do contrato quando o jogador
// conclui no fim, e `aoTerminar(resultado)` é chamado junto. O estado vive em
// regras/tela.js; aqui só se desenha e se ligam teclado, toque e som.
// Não se registra no núcleo: a ligação é a etapa 3.
import "./compras.css";
import { RECEITA_EXEMPLO } from "../../../compartilhado/som/receitas.js";
import { avaliarPartida, resultadoDaPartida } from "../regras/partida.js";
import { criarTela, escolherNaTela, estadoDaLista, focarCartao, itemDaTela, moverFoco, painelDaTela } from "../regras/tela.js";
import { desenharItem } from "./cartoes.js";
import { aplicarPaleta } from "./cores.js";
import { elemento } from "./dom.js";
import { desenharFim } from "./fim.js";

/** Receitas de som da tela. Ainda não há receitas próprias: as três usam a bolha. */
export const RECEITAS_PADRAO = Object.freeze({ escolha: RECEITA_EXEMPLO, pular: RECEITA_EXEMPLO, fim: RECEITA_EXEMPLO });

// Teclas que andam o foco entre os cartões: passo relativo ou posição.
const PASSOS = Object.freeze({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 });

function desenharLista(documento, tela) {
  const linhas = estadoDaLista(tela).map(({ nome, situacao, escolha }) => {
    const detalhe = { escolhido: `: ${escolha}`, pulado: ": pulado", atual: ": agora", "a fazer": "" }[situacao];
    return elemento(documento, "li", { class: `compras-lista-item compras-lista-${situacao.replace(" ", "-")}`, "aria-current": situacao === "atual" ? "step" : null }, nome, detalhe && elemento(documento, "span", { class: "compras-lista-detalhe" }, detalhe));
  });
  return elemento(documento, "ol", { class: "compras-lista", "aria-label": "Lista de compras" }, ...linhas);
}

/**
 * Monta a tela. Opções: `motor` (motor de som; sem ele, nada toca), `receitas`
 * ({ escolha, pular, fim }), `aoTerminar(resultado)` e `documento` (padrão: document).
 */
export function montarCompras(conteiner, partida, { motor = null, receitas = RECEITAS_PADRAO, aoTerminar = () => {}, documento = document } = {}) {
  let tela = criarTela(partida);
  let resultado = null;
  let resolver;
  const terminou = new Promise((resolve) => (resolver = resolve));
  const tocar = (receita) => motor?.tocar(receita);

  const raiz = elemento(documento, "div", { class: "compras", "data-tela": "item" });
  aplicarPaleta(raiz);
  const anuncio = elemento(documento, "p", { class: "compras-gasto", role: "status", "aria-live": "polite", "aria-atomic": "true" });
  const painel = elemento(documento, "div", { class: "compras-painel" }, elemento(documento, "h1", { class: "compras-titulo" }, "Compras do mês"), anuncio);
  const corpo = elemento(documento, "div", { class: "compras-corpo" });
  raiz.append(painel, corpo);

  function desenhar({ focar = false } = {}) {
    const dados = painelDaTela(tela);
    anuncio.replaceChildren(elemento(documento, "span", {}, `${dados.textoGasto}.`), " ", elemento(documento, "span", {}, `${dados.textoSaldo}.`));
    raiz.classList.toggle("compras-estourou", dados.estouroCentavos > 0);
    if (tela.fim) {
      raiz.dataset.tela = "fim";
      const avaliacao = avaliarPartida(tela.partida);
      resultado = resultadoDaPartida(tela.partida);
      corpo.replaceChildren(desenharFim(documento, avaliacao, resultado));
      if (focar) corpo.querySelector(".compras-fim-titulo").focus();
      return;
    }
    corpo.replaceChildren(desenharLista(documento, tela), desenharItem(documento, itemDaTela(tela), dados, tela.foco));
    if (focar) focarCartaoAtual();
  }

  function focarCartaoAtual() {
    corpo.querySelectorAll(".compras-cartao").forEach((botao, i) => botao.setAttribute("tabindex", i === tela.foco ? "0" : "-1"));
    corpo.querySelector(`.compras-cartao[data-indice="${tela.foco}"]`)?.focus();
  }

  function decidir(indiceCartao) {
    if (tela.fim) return;
    tela = escolherNaTela(tela, indiceCartao);
    if (tela.fim) tocar(receitas.fim);
    else tocar(indiceCartao === null ? receitas.pular : receitas.escolha);
    desenhar({ focar: true });
  }

  function concluir(botao) {
    if (!resultado || botao.disabled) return;
    botao.disabled = true;
    raiz.dataset.concluida = "";
    aoTerminar(resultado);
    resolver(resultado);
  }

  function aoClicar(evento) {
    const alvo = evento.target.closest("button");
    if (!alvo || !raiz.contains(alvo)) return;
    if (alvo.classList.contains("compras-cartao")) decidir(Number(alvo.dataset.indice));
    else if (alvo.classList.contains("compras-pular")) decidir(null);
    else if (alvo.classList.contains("compras-concluir")) concluir(alvo);
  }

  function aoTeclar(evento) {
    const cartao = evento.target.closest?.(".compras-cartao");
    if (!cartao || tela.fim) return;
    const total = itemDaTela(tela).cartoes.length;
    if (evento.key in PASSOS) tela = moverFoco(focarCartao(tela, Number(cartao.dataset.indice)), PASSOS[evento.key]);
    else if (evento.key === "Home") tela = focarCartao(tela, 0);
    else if (evento.key === "End") tela = focarCartao(tela, total - 1);
    else return;
    evento.preventDefault();
    focarCartaoAtual();
  }

  // O foco que chega por Tab ou toque num cartão passa a ser o foco da tela.
  function aoFocar(evento) {
    const cartao = evento.target.closest?.(".compras-cartao");
    if (cartao && !tela.fim) {
      tela = focarCartao(tela, Number(cartao.dataset.indice));
      corpo.querySelectorAll(".compras-cartao").forEach((botao, i) => botao.setAttribute("tabindex", i === tela.foco ? "0" : "-1"));
    }
  }

  raiz.addEventListener("click", aoClicar);
  raiz.addEventListener("keydown", aoTeclar);
  raiz.addEventListener("focusin", aoFocar);
  desenhar();
  conteiner.append(raiz);

  return {
    terminou,
    desmontar() {
      raiz.removeEventListener("click", aoClicar);
      raiz.removeEventListener("keydown", aoTeclar);
      raiz.removeEventListener("focusin", aoFocar);
      raiz.remove();
    },
  };
}
