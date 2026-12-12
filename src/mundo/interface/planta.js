// Planta 2D, vista de cima, para navegador sem WebGL: as mesmas peças do lote
// (a partir dos mesmos encaixes) e os mesmos objetos tocáveis. Sem canvas.
// A lista de objetos (botões, na ordem do Tab) fica ao lado da planta no
// computador e embaixo dela no celular; tocar na peça da planta abre o mesmo
// balão. Ocupa o espaço entre a barra do topo e o botão de avançar.
import { ENCAIXES, encaixePorId, nomeBase, daCasaParaMundo } from "../regras/encaixes.js";
import { OBJETOS, objetoDoAlvo, objetoPorId } from "../regras/objetos.js";
import { cor } from "../regras/paleta.js";
import { ofertaDeMelhoria, rotuloDoObjeto } from "../regras/tela.js";
import { el } from "./dom.js";

// O lote do jogador e a calçada da frente, em metros.
const REGIAO = { x: [-10.6, 2.6], z: [-6.6, 9.9] };
const CORES = {
  patio: "grama", "casa-jogador": "branco-quente", "casa-jogador-tampa-baixa": "creme", "casa-jogador-tampa-alta": "creme", cerca: "madeira", "cerca-canto": "madeira", portao: "azul",
  caminho: "pedra-clara", "patio-placa": "grama", "patio-placa-lisa": "grama", "portao-carro": "azul", "grama-alta-a": "grama-clara", "grama-alta-b": "grama-clara", "grama-alta-c": "grama-clara", calcada: "pedra-clara", "canteiro-vazio": "terra", "canteiro-horta": "folha",
  carro: "amarelo", "carro-velho": "amarelo", arvore: "folha-escura", arbusto: "folha-escura", geladeira: "eletro-velho", fogao: "eletro-velho-sombra",
  mesa: "madeira-clara", cama: "lilas", sofa: "bege", porta: "madeira", janela: "agua", "janela-pequena": "agua",
};
const LISTA_AO_LADO = 320;

function pegada(encaixe) {
  const giro = Math.abs(Math.round(encaixe.rotY / 90)) % 2 === 1;
  const [lx, , lz] = encaixe.tamanho;
  let [w, d] = giro ? [lz, lx] : [lx, lz];
  // A cerca vira uma linha fina na planta.
  if (nomeBase(encaixe.peca).startsWith("cerca")) [w, d] = w < d ? [Math.min(w, 0.25), d] : [w, Math.min(d, 0.25)];
  return { x0: encaixe.pos[0] - w / 2, x1: encaixe.pos[0] + w / 2, z0: encaixe.pos[2] - d / 2, z1: encaixe.pos[2] + d / 2 };
}

// A folha é desenhada em centímetros (1 px = 1 cm) e reduzida por escala: medidas
// abaixo de 1 px seriam arredondadas pelo navegador antes da escala.
const cm = (metros) => Math.round(metros * 100);
const area = (p) => (p.x1 - p.x0) * (p.z1 - p.z0);
const dentro = (p) => p.x1 > REGIAO.x[0] && p.x0 < REGIAO.x[1] && p.z1 > REGIAO.z[0] && p.z0 < REGIAO.z[1];

/** Retângulo do objeto na planta, em metros: a peça de foco ou um quadrado em volta do ponto. */
function pegadaDoObjeto(objeto) {
  if (objeto.ponto) {
    const [x, , z] = daCasaParaMundo(objeto.ponto);
    return { x0: x - 0.5, x1: x + 0.5, z0: z - 0.5, z1: z + 0.5 };
  }
  return pegada(encaixePorId(objeto.foco));
}

export function montarPlanta(raiz, { aoAbrir }) {
  const folha = el("div", { class: "planta-folha", "aria-hidden": "true" });
  const pecas = ENCAIXES.filter((e) => CORES[nomeBase(e.peca)] && dentro(pegada(e))).sort((a, b) => area(pegada(b)) - area(pegada(a)));
  for (const encaixe of pecas) {
    const p = pegada(encaixe);
    folha.append(
      el("div", {
        class: `planta-peca planta-${nomeBase(encaixe.peca)}`,
        "data-encaixe": encaixe.id,
        style: `left:${cm(p.x0 - REGIAO.x[0])}px;top:${cm(p.z0 - REGIAO.z[0])}px;width:${cm(p.x1 - p.x0)}px;height:${cm(p.z1 - p.z0)}px;background:${cor(CORES[nomeBase(encaixe.peca)])}`,
      }),
    );
  }
  const botoes = new Map();
  const areas = new Map();
  for (const objeto of OBJETOS) {
    // Área tocável na planta (o mouse e o dedo); o teclado usa a lista.
    const alvo = el("div", { class: "planta-alvo", "data-alvo": objeto.id, title: objeto.nome, onclick: () => aoAbrir(objeto.id, botoes.get(objeto.id)) });
    areas.set(objeto.id, alvo);
  }
  const camadaAlvos = el("div", { class: "planta-alvos", "aria-hidden": "true" }, [...areas.values()]);
  const lista = el(
    "ul",
    { class: "planta-lista" },
    OBJETOS.map((objeto) => {
      const botao = el(
        "button",
        { type: "button", class: "planta-botao", "data-objeto": objeto.id, "aria-haspopup": "dialog", onclick: () => aoAbrir(objeto.id, botao) },
        el("span", { texto: objeto.nome }),
        el("span", { class: "planta-nivel", "aria-hidden": "true" }),
      );
      botoes.set(objeto.id, botao);
      return el("li", {}, botao);
    }),
  );
  const nav = el("nav", { class: "planta-nav", "aria-label": "Objetos da casa" }, lista);
  const planta = el("div", { class: "planta", role: "region", "aria-label": "Planta da casa, vista de cima" }, folha, camadaAlvos, nav);
  raiz.append(planta);

  let escala = 1;
  let origem = { x: 0, y: 0 };
  const paraTela = (x, z) => ({ x: origem.x + (x - REGIAO.x[0]) * escala, y: origem.y + (z - REGIAO.z[0]) * escala });

  function posicionar(limites) {
    const largura = window.innerWidth;
    const altura = window.innerHeight;
    const util = { x: 12, y: limites.topo, w: largura - 24, h: Math.max(80, altura - limites.topo - limites.base) };
    const aoLado = largura >= 700 && largura > altura;
    nav.classList.toggle("ao-lado", aoLado);
    let caixaPlanta;
    if (aoLado) {
      nav.style.cssText = `left:${util.x + util.w - LISTA_AO_LADO}px;top:${util.y}px;width:${LISTA_AO_LADO}px;max-height:${util.h}px`;
      caixaPlanta = { x: util.x, y: util.y, w: util.w - LISTA_AO_LADO - 16, h: util.h };
    } else {
      // No celular baixo, a lista rola e fica com no máximo 45% da altura livre: a planta não some atrás dela.
      nav.style.cssText = `left:${util.x}px;width:${util.w}px;top:0;max-height:${Math.max(56, Math.round(util.h * 0.45))}px`;
      const alturaLista = nav.offsetHeight;
      nav.style.top = `${util.y + util.h - alturaLista}px`;
      caixaPlanta = { x: util.x, y: util.y, w: util.w, h: Math.max(60, util.h - alturaLista - 10) };
    }
    const mundoW = REGIAO.x[1] - REGIAO.x[0];
    const mundoH = REGIAO.z[1] - REGIAO.z[0];
    escala = Math.min(caixaPlanta.w / mundoW, caixaPlanta.h / mundoH);
    origem = { x: caixaPlanta.x + (caixaPlanta.w - mundoW * escala) / 2, y: caixaPlanta.y + (caixaPlanta.h - mundoH * escala) / 2 };
    folha.style.transform = `translate(${origem.x}px, ${origem.y}px) scale(${escala / 100})`;
    for (const [id, alvo] of areas) {
      const p = pegadaDoObjeto(objetoPorId(id));
      const a = paraTela(p.x0, p.z0);
      const b = paraTela(p.x1, p.z1);
      alvo.style.transform = `translate(${Math.round(a.x)}px, ${Math.round(a.y)}px)`;
      alvo.style.width = `${Math.max(8, Math.round(b.x - a.x))}px`;
      alvo.style.height = `${Math.max(8, Math.round(b.y - a.y))}px`;
    }
  }

  return {
    elemento: planta,
    posicionar,
    /** Ponto do balão: o meio da borda de cima da peça na planta. */
    ancora(objetoId, alvo) {
      const encaixe = alvo && encaixePorId(alvo) && objetoDoAlvo(alvo) === objetoId ? encaixePorId(alvo) : null;
      const p = encaixe ? pegada(encaixe) : pegadaDoObjeto(objetoPorId(objetoId));
      return paraTela((p.x0 + p.x1) / 2, p.z0);
    },
    atualizar(estado) {
      planta.inert = estado.partida === null || estado.urgente !== null || estado.cartao || estado.rancho || estado.resumo;
      // O nível, como no 3D: no nome para o leitor de tela e escrito no botão.
      for (const [id, botao] of botoes) {
        botao.setAttribute("aria-label", rotuloDoObjeto(estado, id));
        const oferta = ofertaDeMelhoria(estado, id);
        botao.querySelector(".planta-nivel").textContent = oferta ? `nível ${oferta.nivel}` : "";
      }
      for (const [id, botao] of botoes) botao.classList.toggle("em-foco", estado.foco === id);
      for (const [id, alvo] of areas) alvo.classList.toggle("em-foco", estado.foco === id || estado.balao?.objeto === id);
    },
    botoes,
  };
}
