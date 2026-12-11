// Tela da compra em cartões (DOM e CSS, sem Three.js). Abre por cima do mundo
// como um cartão grande (diálogo modal), no visual do guia de interface
// (docs/frentes/mundo-e-interface-guia.md): reaproveita os estilos, a fonte, os
// ícones e as cores de src/mundo/. Recebe um contêiner e uma partida das regras
// (criarPartida) e devolve { terminou, desmontar }: a promessa `terminou`
// resolve com o resultado do contrato quando o jogador conclui no fim (e
// `aoTerminar(resultado)` é chamado depois), ou com null se a tela for
// desmontada antes. O estado vive em regras/tela.js; aqui só se desenha e se
// ligam teclado, toque e som. Não se registra no núcleo (etapa 3).
import "../../../mundo/interface/estilos/base.css";
import "../../../mundo/interface/estilos/dialogos.css";
import "./compras.css";
import { carregarFontes } from "../../../mundo/interface/fontes.js";
import { RECEITA_EXEMPLO } from "../../../compartilhado/som/receitas.js";
import { icone } from "../../../mundo/interface/icones.js";
import { avaliarPartida, resultadoDaPartida } from "../regras/partida.js";
import { rotulosDoFim } from "../regras/rotulos.js";
import * as T from "../regras/tela.js";
import { desenharItem } from "./cartoes.js";
import { aplicarTema } from "./cores.js";
import { elemento } from "./dom.js";
import { desenharFim } from "./fim.js";
import { isolarDialogo } from "./foco.js";
import { criarPainel } from "./painel.js";

/** Receitas de som da tela. Ainda não há receitas próprias: as três usam a bolha. */
export const RECEITAS_PADRAO = Object.freeze({ escolha: RECEITA_EXEMPLO, pular: RECEITA_EXEMPLO, fim: RECEITA_EXEMPLO });

// Teclas que andam o foco entre os cartões.
const PASSOS = Object.freeze({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 });
const ATIVAR = new Set(["Enter", " ", "Spacebar"]);

let montagens = 0;
let fontes = null;

// A lista como uma fila de passos: cada um com o número (ou a marca de
// escolhido, pelo CSS, e o ícone de fechar no pulado) e o nome; o detalhe (": pulado", ": agora") fica para o
// leitor de tela. No celular, só os números ficam à vista.
function desenharLista(documento, tela) {
  const detalhes = { escolhido: (e) => `: ${e}`, pulado: () => ": pulado", atual: () => ": agora", "a fazer": () => "" };
  const linhas = T.estadoDaLista(tela).map(({ nome, situacao, escolha }) =>
    elemento(
      documento,
      "li",
      { class: `compras-lista-item compras-lista-${situacao.replace(" ", "-")}`, "aria-current": situacao === "atual" ? "step" : null },
      situacao === "pulado" && elemento(documento, "span", { class: "compras-lista-marca" }, icone("fechar", documento)),
      elemento(documento, "span", { class: "compras-lista-nome" }, nome),
      situacao !== "a fazer" && elemento(documento, "span", { class: "compras-lista-detalhe" }, detalhes[situacao](escolha)),
    ),
  );
  return elemento(documento, "ol", { class: "compras-lista", "aria-label": "Lista de compras" }, ...linhas);
}

/**
 * Monta a tela. Opções: `motor` (motor de som; sem ele, nada toca), `receitas`
 * ({ escolha, pular, fim }), `aoTerminar(resultado)`, `nivelDoTitulo` (1 a 4,
 * padrão 2: o título da tela é h2, o do item h3) e `documento` (padrão: document).
 */
export function montarCompras(conteiner, partida, opcoes = {}) {
  const { motor = null, receitas = RECEITAS_PADRAO, aoTerminar = () => {}, nivelDoTitulo = 2, documento = document } = opcoes;
  montagens += 1;
  const id = `compras-${montagens}`;
  const nivel = Math.min(4, Math.max(1, Math.trunc(nivelDoTitulo) || 2));
  const janela = documento.defaultView;
  const agora = () => janela?.performance?.now() ?? Date.now();
  let tela = T.criarTela(partida);
  let resultado = null;
  let encerrada = false;
  let teclado = false;
  let prontaEm = 0;
  let relogio = null;
  let resolver;
  const terminou = new Promise((resolve) => (resolver = resolve));

  // O som nunca para a tela: toca depois de desenhar e um erro dele é ignorado.
  const tocar = (receita) => {
    try {
      motor?.tocar(receita);
    } catch {
      // Sem som desta vez.
    }
  };

  fontes ??= carregarFontes();
  const idTitulo = `${id}-titulo`;
  const raiz = elemento(documento, "div", { class: "compras", "data-tela": "item", id, role: "dialog", "aria-modal": "true", "aria-labelledby": idTitulo });
  aplicarTema(raiz);
  const painel = criarPainel(documento, raiz, { nivel, idTitulo });
  const corpo = elemento(documento, "div", { class: "compras-corpo" });
  const rodape = elemento(documento, "div", { class: "compras-rodape compras-acoes" });
  // A janela recebe o foco de um toque no texto (tabindex -1), para ele não cair no corpo da página.
  raiz.append(elemento(documento, "div", { class: "compras-janela", tabindex: "-1" }, painel.elemento, corpo, rodape));

  function marcarPronta() {
    if (relogio !== null) janela?.clearTimeout(relogio);
    raiz.removeAttribute("data-pronta");
    prontaEm = agora() + T.TRAVA_DO_TOQUE_MS;
    relogio = janela ? janela.setTimeout(() => ((relogio = null), raiz.setAttribute("data-pronta", "")), T.TRAVA_DO_TOQUE_MS) : null;
  }

  function desenhar({ focar = false } = {}) {
    painel.atualizar(T.painelDaTela(tela));
    const podeVoltar = tela.itemAtual > 0;
    if (tela.fim) {
      raiz.dataset.tela = "fim";
      const avaliacao = avaliarPartida(tela.partida);
      resultado = resultadoDaPartida(tela.partida);
      const textos = rotulosDoFim(avaliacao, tela.partida.lista.itens.length);
      const { secao, acoes } = desenharFim(documento, { avaliacao, resultado, textos, id, nivel, podeVoltar });
      corpo.replaceChildren(secao);
      rodape.replaceChildren(...acoes.filter(Boolean));
      marcarPronta();
      if (focar) {
        rolarAoTopo();
        corpo.querySelector(".compras-fim-titulo").focus({ preventScroll: true });
      }
      return;
    }
    raiz.dataset.tela = "item";
    resultado = null;
    const { secao, acoes } = desenharItem(documento, { item: T.itemDaTela(tela), painel: T.painelDaTela(tela), foco: tela.foco, id, nivel, podeVoltar, teclado });
    corpo.replaceChildren(desenharLista(documento, tela), secao);
    rodape.replaceChildren(...acoes.filter(Boolean));
    marcarPronta();
    if (focar) {
      rolarAoTopo();
      focarCartaoAtual();
    }
  }

  // Item novo começa do alto: o título fica à vista (com a cabeça solta, ela rola junto).
  function rolarAoTopo() {
    corpo.scrollTop = 0;
    raiz.querySelector(".compras-janela").scrollTop = 0;
  }

  function atualizarTabindex() {
    corpo.querySelectorAll(".compras-cartao").forEach((botao, i) => botao.setAttribute("tabindex", i === tela.foco ? "0" : "-1"));
  }

  function focarCartaoAtual() {
    atualizarTabindex();
    const cartao = corpo.querySelector(`.compras-cartao[data-indice="${tela.foco}"]`);
    cartao?.focus({ preventScroll: true });
    cartao?.scrollIntoView?.({ block: "nearest" });
  }

  function decidir(indiceCartao) {
    if (encerrada || tela.fim) return;
    tela = T.escolherNaTela(tela, indiceCartao);
    desenhar({ focar: true });
    if (tela.fim) tocar(receitas.fim);
    else tocar(indiceCartao === null ? receitas.pular : receitas.escolha);
  }

  function voltar() {
    if (encerrada || tela.itemAtual === 0) return;
    tela = T.voltarNaTela(tela);
    desenhar({ focar: true });
  }

  function concluir(botao) {
    if (!resultado || encerrada) return;
    encerrada = true;
    botao.disabled = true;
    raiz.querySelector(".compras-voltar")?.remove();
    raiz.setAttribute("data-concluida", "");
    raiz.querySelector(".compras-fim-titulo").focus({ preventScroll: true });
    resolver(resultado);
    try {
      aoTerminar(resultado);
    } catch (erro) {
      console.error("Compras em cartões: aoTerminar falhou.", erro);
    }
  }

  function aoClicar(evento) {
    const alvo = evento.target.closest("button");
    if (!alvo || alvo.disabled) return;
    if (!T.entradaAceita({ agora: agora(), prontaEm, detalhe: evento.detail })) return;
    if (alvo.classList.contains("compras-cartao")) decidir(Number(alvo.dataset.indice));
    else if (alvo.classList.contains("compras-pular")) decidir(null);
    else if (alvo.classList.contains("compras-voltar")) voltar();
    else if (alvo.classList.contains("compras-concluir")) concluir(alvo);
  }

  function aoTeclar(evento) {
    // Tecla segurada não escolhe os itens seguintes.
    if (evento.repeat && ATIVAR.has(evento.key)) {
      evento.preventDefault();
      return;
    }
    const cartao = evento.target.closest?.(".compras-cartao");
    if (!cartao || tela.fim) return;
    const total = T.itemDaTela(tela).cartoes.length;
    if (evento.key in PASSOS) tela = T.moverFoco(T.focarCartao(tela, Number(cartao.dataset.indice)), PASSOS[evento.key]);
    else if (evento.key === "Home") tela = T.focarCartao(tela, 0);
    else if (evento.key === "End") tela = T.focarCartao(tela, total - 1);
    else return;
    evento.preventDefault();
    focarCartaoAtual();
  }

  // O foco que chega por Tab ou toque num cartão passa a ser o foco da tela; o
  // primeiro foco pelo teclado mostra a dica das setas.
  function aoFocar(evento) {
    const cartao = evento.target.closest?.(".compras-cartao");
    if (!cartao || tela.fim) return;
    tela = T.focarCartao(tela, Number(cartao.dataset.indice));
    atualizarTabindex();
    if (!teclado && cartao.matches?.(":focus-visible")) {
      teclado = true;
      corpo.querySelector(".compras-dica")?.removeAttribute("hidden");
    }
  }

  raiz.addEventListener("click", aoClicar);
  raiz.addEventListener("keydown", aoTeclar);
  raiz.addEventListener("focusin", aoFocar);
  desenhar();
  conteiner.append(raiz);
  painel.ligar();
  // Diálogo modal: o mundo fica inerte, o Tab preso e o Esc segurado até desmontar.
  const soltar = isolarDialogo(documento, raiz, { semSaida: () => raiz.querySelector(".compras-fim-titulo") ?? raiz.querySelector(".compras-titulo") });
  // O diálogo abre com o foco no título: o primeiro Tab chega ao primeiro cartão.
  raiz.querySelector(".compras-titulo").focus({ preventScroll: true });

  return {
    terminou,
    /**
     * Tira a tela, solta o mundo e devolve o foco a quem abriu. Antes de
     * concluir, a partida fica abandonada e `terminou` resolve com null.
     */
    desmontar() {
      if (!encerrada) {
        encerrada = true;
        resolver(null);
      }
      if (relogio !== null) janela?.clearTimeout(relogio);
      raiz.removeEventListener("click", aoClicar);
      raiz.removeEventListener("keydown", aoTeclar);
      raiz.removeEventListener("focusin", aoFocar);
      painel.desligar();
      soltar();
      raiz.remove();
    },
  };
}
