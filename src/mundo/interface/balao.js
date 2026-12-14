// Balão ancorado ao objeto: título, nível (nos melhoráveis), uma ou duas linhas,
// até três botões e fechar; nos melhoráveis, "Melhorar este" e "Melhorar o conjunto". Segue o objeto na tela a cada mudança de vista
// (posição em regras/balao.js). Esc fecha (tratado em iniciar.js).
import { espacoQueFalta, posicionarBalao } from "../regras/balao.js";
import { TERRENO_ATUAL } from "../regras/encaixes.js";
import { BALOES, textoDoBalao } from "../regras/exemplos.js";
import { dinheiro } from "../regras/formato.js";
import { objetoPorId } from "../regras/objetos.js";
import { ofertaDeMelhoria, ofertaDoMicroOndas, textoDaPlaca } from "../regras/tela.js";
import { el } from "./dom.js";
import { icone } from "./icones.js";

const SETA = 14;

function botao(texto, { primario = false, desligado = false, iconeNome = null, detalhe = null, aoClicar }) {
  return el(
    "button",
    { type: "button", class: `botao ${primario ? "botao-primario" : "botao-secundario"}`, disabled: desligado, onclick: aoClicar },
    iconeNome ? icone(iconeNome) : null,
    el("span", { class: "botao-textos" }, el("span", { texto }), detalhe ? el("span", { class: "botao-detalhe", texto: detalhe }) : null),
  );
}

function pips(nivel) {
  return el("span", { class: "nivel-pips", "aria-hidden": "true" }, [1, 2, 3].map((n) => el("span", { class: n <= nivel ? "cheio" : "" })));
}

function conteudoMelhoria(estado, objeto, alvo, acoes) {
  const oferta = ofertaDeMelhoria(estado, objeto.id, alvo);
  const partes = [
    el("p", { class: "balao-nivel" }, pips(oferta.nivel), el("span", { texto: `Nível ${oferta.nivel} de 3 · ${oferta.nomeNivel}` })),
    el("p", { class: "balao-texto", texto: oferta.texto }),
  ];
  const botoes = [];
  // Antes do rancho do mês, a melhoria espera: o dinheiro do mês ainda vai pagar as compras.
  const noRancho = estado.etapa === "rancho";
  const detalhe = (o) => (noRancho ? "Antes, as compras do mês" : o.falta > 0 ? `Faltam ${dinheiro(o.falta)}` : `Nível ${o.nivel}: ${oferta.nomes[o.nivel - 1]}`);
  const opcao = (o, rotulo, iconeNome, primario, aoClicar) => botao(`${rotulo} (${dinheiro(o.preco)})`, { primario, iconeNome, desligado: noRancho || o.falta > 0, detalhe: detalhe(o), aoClicar });
  // No máximo dois botões de compra (decisão 004, seção H).
  if (oferta.este) botoes.push(opcao(oferta.este, "Melhorar este", "melhorar", true, () => acoes.melhorarEste(objeto.id, alvo)));
  // A cerca: "a frente" no lugar de "este", e o conjunto é a cerca toda (decisão 004, seção H).
  if (oferta.trecho) botoes.push(opcao(oferta.trecho, `Melhorar ${oferta.trecho.nome}`, "melhorar", true, () => acoes.melhorarTrecho(objeto.id)));
  const rotuloConjunto = objeto.trecho ? `Melhorar a ${objeto.nome.toLowerCase()} toda` : "Melhorar o conjunto";
  if (oferta.conjunto) botoes.push(opcao(oferta.conjunto, rotuloConjunto, "todos", !oferta.este && !oferta.trecho, () => acoes.melhorarConjunto(objeto.id)));
  // No fogão, a compra do micro-ondas, enquanto a casa não tem (mundo 2a.3).
  const micro = objeto.id === "fogao" ? ofertaDoMicroOndas(estado) : null;
  if (micro) {
    const detalheMicro = noRancho ? "Antes, as compras do mês" : micro.falta > 0 ? `Faltam ${dinheiro(micro.falta)}` : "Fica na bancada da cozinha";
    botoes.push(botao(`Comprar micro-ondas (${dinheiro(micro.preco)})`, { iconeNome: "melhorar", desligado: noRancho || micro.falta > 0, detalhe: detalheMicro, aoClicar: acoes.comprarMicroOndas }));
  }
  if (!oferta.este && !oferta.trecho && !oferta.conjunto) partes.push(el("p", { class: "balao-maximo" }, icone("estrela"), el("span", { texto: "Nível máximo" })));
  botoes.push(botao("Fechar", { aoClicar: acoes.fechar }));
  return { titulo: objeto.nome, partes, botoes };
}

function conteudoSimples(estado, objeto, acoes) {
  const balao = BALOES[objeto.id];
  const botoes = balao.escolhas.map((escolha, i) => botao(escolha, { primario: i === 0 && escolha !== "Fechar", aoClicar: () => (escolha === "Fechar" ? acoes.fechar() : acoes.escolher(objeto.id, i)) }));
  // A placa À venda diz a entrada do terreno e o que falta (mundo 2a.3); sem partida, o texto fixo.
  const texto = objeto.id === "placa-a-venda" && estado.partida ? textoDaPlaca(estado, TERRENO_ATUAL) : textoDoBalao(objeto.id, TERRENO_ATUAL);
  return { titulo: balao.titulo, partes: [el("p", { class: "balao-texto", texto })], botoes };
}

/**
 * Monta o balão. `ancora(objeto, alvo)` devolve o ponto do objeto na tela
 * ({ x, y }); `limites()` devolve { topo, base } livres da barra e dos botões.
 */
export function montarBalao(raiz, { ancora, limites, acoes }) {
  const titulo = el("h2", { id: "balao-titulo", class: "balao-titulo" });
  const corpo = el("div", { class: "balao-corpo" });
  const botoes = el("div", { class: "balao-botoes" });
  const fechar = el("button", { type: "button", class: "botao-icone botao-fechar", "aria-label": "Fechar o balão", onclick: acoes.fechar }, icone("fechar"));
  const seta = el("span", { class: "balao-seta", "aria-hidden": "true" });
  const caixa = el("section", { class: "balao", role: "dialog", "aria-labelledby": "balao-titulo", hidden: true }, el("div", { class: "balao-cabeca" }, titulo, fechar), corpo, botoes, seta);
  raiz.append(caixa);

  let aberto = null;
  let chave = "";

  function posicionar() {
    if (!aberto) return;
    const ponto = ancora(aberto.objeto, aberto.alvo);
    const tela = { largura: window.innerWidth, altura: window.innerHeight };
    const medida = { largura: caixa.offsetWidth, altura: caixa.offsetHeight };
    const { topo, base } = limites();
    const p = posicionarBalao(ponto, medida, tela, { topo, base, margem: 10, seta: SETA });
    caixa.style.transform = `translate(${Math.round(p.esquerda)}px, ${Math.round(p.topo)}px)`;
    caixa.dataset.lado = p.lado;
    seta.style.left = `${Math.round(p.setaX)}px`;
    seta.hidden = p.fora;
  }

  // Ao abrir, o mundo desce o necessário para o balão caber acima do objeto, sem cobri-lo.
  function abrirEspaco() {
    if (!acoes.descerMundo) return;
    // A âncora fica acima do chão, então o arrasto não é exato: até 3 voltas.
    for (let volta = 0; volta < 3; volta++) {
      const ponto = ancora(aberto.objeto, aberto.alvo);
      const { topo, base } = limites();
      const falta = espacoQueFalta(ponto, { altura: caixa.offsetHeight }, { topo, seta: SETA, limiteY: window.innerHeight - base - 24 });
      if (falta < 1) return;
      acoes.descerMundo(falta);
    }
  }

  function atualizar(estado) {
    const balao = estado.balao;
    const novaChave = balao ? `${balao.objeto}|${balao.alvo}|${JSON.stringify(estado.niveis)}|${estado.medidores.dinheiro}|${estado.medidores.reserva}` : "";
    if (novaChave === chave) return;
    const abriuAgora = balao && (!aberto || aberto.objeto !== balao.objeto || aberto.alvo !== balao.alvo);
    chave = novaChave;
    aberto = balao;
    caixa.hidden = !balao;
    if (!balao) return;
    const tinhaFoco = caixa.contains(document.activeElement);
    const objeto = objetoPorId(balao.objeto);
    const conteudo = objeto.melhoravel ? conteudoMelhoria(estado, objeto, balao.alvo, acoes) : conteudoSimples(estado, objeto, acoes);
    titulo.textContent = conteudo.titulo;
    caixa.dataset.objeto = objeto.id;
    corpo.replaceChildren(...conteudo.partes);
    botoes.replaceChildren(...conteudo.botoes);
    if (abriuAgora) abrirEspaco();
    posicionar();
    if (abriuAgora || tinhaFoco) (botoes.querySelector("button:not([disabled])") ?? fechar).focus({ preventScroll: true });
  }

  return { elemento: caixa, atualizar, posicionar, aberto: () => aberto };
}
