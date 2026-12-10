// Entrada do mundo: monta a interface por cima do mundo (ou da planta 2D, sem
// WebGL), guarda o estado da tela (regras/tela.js) e liga tudo: toque, teclado,
// câmera, balões, menu, lembretes, urgente e balanço. Os GLB do manifesto
// entram depois, sem segurar a tela.
import "./interface/estilos/base.css";
import "./interface/estilos/barra.css";
import "./interface/estilos/balao.css";
import "./interface/estilos/dialogos.css";
import "./interface/estilos/planta.css";
import { arrastar, centralizar } from "./regras/camera.js";
import { arquivosDoManifesto, encaixePorId } from "./regras/encaixes.js";
import { objetoPorId, pontoDoBalao } from "./regras/objetos.js";
import * as tela from "./regras/tela.js";
import { TEMA } from "./regras/tema.js";
import { montarBalao } from "./interface/balao.js";
import { montarBarra } from "./interface/barra.js";
import { montarDialogos } from "./interface/dialogos.js";
import { el } from "./interface/dom.js";
import { carregarFontes } from "./interface/fontes.js";
import { icone } from "./interface/icones.js";
import { montarLembretes, montarMenu } from "./interface/menu.js";
import { montarObjetos } from "./interface/objetos.js";
import { montarPlanta } from "./interface/planta.js";

const movimentoReduzido = window.matchMedia?.("(prefers-reduced-motion: reduce)");
const reduzido = () => Boolean(movimentoReduzido?.matches);

function aplicarTema() {
  const nomeCss = (nome) => nome.replace(/[A-Z]/g, (letra) => `-${letra.toLowerCase()}`);
  for (const [nome, valor] of Object.entries(TEMA)) document.documentElement.style.setProperty(`--cor-${nomeCss(nome)}`, valor);
}

function retanguloDoEncaixe(mundo, encaixe) {
  const giro = (encaixe.rotY * Math.PI) / 180;
  const [lx, ly, lz] = encaixe.tamanho;
  const mx = (Math.abs(Math.cos(giro)) * lx + Math.abs(Math.sin(giro)) * lz) / 2;
  const mz = (Math.abs(Math.sin(giro)) * lx + Math.abs(Math.cos(giro)) * lz) / 2;
  const pontos = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, ly]) pontos.push(mundo.projetar([encaixe.pos[0] + sx * mx, encaixe.pos[1] + y, encaixe.pos[2] + sz * mz]));
  const xs = pontos.map((p) => p.x);
  const ys = pontos.map((p) => p.y);
  return { x: Math.min(...xs), y: Math.min(...ys), largura: Math.max(...xs) - Math.min(...xs), altura: Math.max(...ys) - Math.min(...ys) };
}

async function lerManifesto() {
  try {
    const resposta = await fetch(`${import.meta.env.BASE_URL}modelos/manifesto.json`);
    return resposta.ok ? await resposta.json() : null;
  } catch {
    return null;
  }
}

/**
 * Monta o jogo em `container`. `criarMundo` (sem WebGL, null) cria o mundo 3D;
 * `montarSom(slot)` põe o botão de som na barra; `aoPronto` é chamado quando a
 * tela está de pé (depois do primeiro quadro, com WebGL).
 */
export function iniciarMundo({ container, criarMundo, ligarControles, motor, montarSom, aoPronto }) {
  const fontes = carregarFontes();
  aplicarTema();
  document.documentElement.classList.add("tela-mundo");
  const camada = el("div", { class: "interface" });
  document.body.append(camada);

  let estado = tela.criarEstadoInicial();
  let voltarFoco = null;
  /** Aplica uma ação; devolve true se o estado mudou. */
  const despachar = (acao, ...args) => {
    const novo = acao(estado, ...args);
    if (novo === estado) return false;
    const anterior = estado;
    estado = novo;
    // O urgente prende o foco; quem pediu antes (menu, balão) não recebe o foco de volta.
    if (estado.urgente && !anterior.urgente) voltarFoco = null;
    atualizar(anterior);
    return true;
  };

  const barra = montarBarra(camada, { aoMenu: () => abrirComFoco(tela.alternarMenu, barra.botaoMenu), aoLembretes: () => abrirComFoco(tela.alternarLembretes, barra.botaoLembretes) });
  montarSom(barra.slotSom);

  function abrirComFoco(acao, origem, ...args) {
    voltarFoco = origem ?? document.activeElement;
    despachar(acao, ...args);
  }

  // O botão de avançar nasce aqui (o mundo mede onde ele começa), mas entra no DOM depois dos objetos.
  const avancarDetalhe = el("span", { class: "botao-detalhe" });
  const avancar = el("button", { type: "button", class: "botao botao-primario botao-avancar", onclick: () => despachar(tela.avancarSemana) }, el("span", { class: "botao-textos" }, el("span", { texto: "Avançar semana" }), avancarDetalhe), icone("avancar"));
  const reserva = () => ({ topo: barra.elemento.getBoundingClientRect().bottom, base: avancar.isConnected ? innerHeight - avancar.getBoundingClientRect().top : undefined });

  const mundo = criarMundo ? criarMundo(container, { reduzido, reserva, aoMudarVista: () => posicionarTudo() }) : null;
  const abrirObjeto = (objetoId, origem, alvo = null) => abrirComFoco(tela.abrirBalao, origem, objetoId, alvo);

  const objetos = mundo
    ? montarObjetos(camada, {
        retangulo: (id) => {
          const objeto = objetoPorId(id);
          if (objeto.ponto) {
            const p = mundo.projetar(pontoDoBalao(id));
            return { x: p.x - 32, y: p.y - 24, largura: 64, altura: 64 };
          }
          return retanguloDoEncaixe(mundo, encaixePorId(objeto.foco));
        },
        ancora: (id) => mundo.projetar(pontoDoBalao(id)),
        aoAbrir: abrirObjeto,
        aoFocar: (id, sim) => {
          if (sim) {
            const caixa = objetos.botoes.get(id).getBoundingClientRect();
            if (caixa.right < 0 || caixa.left > innerWidth || caixa.bottom < 0 || caixa.top > innerHeight) {
              const [x, , z] = pontoDoBalao(id);
              mundo.definirCamera(centralizar(mundo.obterCamera(), [x, z]));
            }
            despachar(tela.focar, id);
          } else if (estado.foco === id && !estado.balao) despachar(tela.focar, null);
        },
      })
    : null;
  const planta = mundo ? null : montarPlanta(camada, { aoAbrir: abrirObjeto });
  // Sem WebGL, a faixa de aviso (#aviso, de main.js) fica embaixo; a planta não passa por ela.
  const aviso = document.getElementById("aviso");
  if (planta && aviso && typeof ResizeObserver === "function") new ResizeObserver(() => posicionarTudo()).observe(aviso);
  const limitesDaPlanta = () => {
    const l = limites();
    const caixa = aviso && !aviso.hidden ? aviso.getBoundingClientRect() : null;
    return caixa && caixa.height > 0 ? { ...l, base: Math.max(l.base, innerHeight - caixa.top + 10) } : l;
  };

  camada.append(avancar);

  const limites = () => ({ topo: barra.elemento.getBoundingClientRect().bottom + 10, base: Math.max(12, innerHeight - avancar.getBoundingClientRect().top + 10) });
  const balao = montarBalao(camada, {
    ancora: (objetoId, alvo) => (mundo ? mundo.projetar(pontoDoBalao(objetoId, alvo)) : planta.ancora(objetoId, alvo)),
    limites,
    acoes: {
      fechar: () => fecharComFoco(tela.fecharBalao),
      descerMundo: mundo ? (px) => mundo.definirCamera(arrastar(mundo.obterCamera(), 0, px, mundo.tela())) : null,
      melhorarEste: (id, alvo) => despachar(tela.melhorarEste, id, alvo),
      melhorarTodos: (id) => despachar(tela.melhorarTodos, id),
      escolher: (id, i) => fecharComFoco(tela.escolherNoBalao, id, i),
    },
  });
  const menu = montarMenu(camada, { motor, aoFechar: () => fecharComFoco(tela.alternarMenu), aoRecomecar: () => fecharComFoco(tela.recomecar) });
  const lembretes = montarLembretes(camada, {
    aoVer: (l) => despachar(tela.abrirBalao, l.objeto),
    aoFechar: () => fecharComFoco(tela.alternarLembretes),
  });
  const dialogos = montarDialogos(camada, {
    aoEscolherUrgente: (i) => fecharComFoco(tela.escolherUrgente, i),
    aoFecharCartao: () => fecharComFoco(tela.fecharCartao),
  });
  const avisoRapido = el("p", { class: "aviso-rapido", role: "status", "aria-live": "polite" });
  camada.append(avisoRapido);

  // Só devolve o foco se algo fechou: Esc sem nada aberto, ou com o urgente, não mexe nele.
  function fecharComFoco(acao, ...args) {
    if (!despachar(acao, ...args)) return;
    if (tela.pausado(estado)) return; // o urgente e o cartão cuidam do próprio foco
    const destino = voltarFoco?.isConnected && voltarFoco.getClientRects().length > 0 ? voltarFoco : avancar;
    voltarFoco = null;
    destino.focus({ preventScroll: true });
  }

  function posicionarTudo() {
    objetos?.posicionar();
    planta?.posicionar(limitesDaPlanta());
    balao.posicionar();
  }

  const rotulo = (e, id) => {
    const objeto = objetoPorId(id);
    const oferta = tela.ofertaDeMelhoria(e, id);
    return oferta ? `${objeto.nome}, nível ${oferta.nivel} de 3` : objeto.nome;
  };

  let temporizadorAviso = null;
  function atualizar(anterior) {
    barra.atualizar(estado);
    objetos?.atualizar(estado, rotulo);
    planta?.atualizar(estado);
    menu.atualizar(estado);
    lembretes.atualizar(estado);
    dialogos.atualizar(estado);
    balao.atualizar(estado);
    avancar.disabled = tela.pausado(estado);
    avancarDetalhe.textContent = estado.semana >= 4 ? "Fechar o mês" : `Para a semana ${estado.semana + 1}`;
    document.documentElement.dataset.pausado = String(tela.pausado(estado));
    if (estado.aviso !== anterior?.aviso) {
      avisoRapido.textContent = estado.aviso ?? "";
      clearTimeout(temporizadorAviso);
      if (estado.aviso) temporizadorAviso = setTimeout(() => despachar(tela.limparAviso), 3200);
    }
    if (mundo) {
      const objetoFoco = objetoPorId(estado.balao?.objeto ?? estado.foco);
      mundo.mostrarInterior(Boolean(objetoFoco?.interior));
      if (!anterior || anterior.foco !== estado.foco || anterior.balao?.alvo !== estado.balao?.alvo) mundo.destacar(estado.foco, estado.balao?.alvo);
      if (!anterior || anterior.niveis !== estado.niveis) mundo.definirNiveis(estado.niveis);
    }
    posicionarTudo();
  }

  document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") fecharComFoco(tela.fecharTudo);
  });
  addEventListener("resize", posicionarTudo);

  if (mundo) {
    ligarControles(mundo.elemento, mundo, {
      reduzido,
      pausado: () => tela.pausado(estado),
      aoTocar: (achado) => {
        if (tela.pausado(estado)) return;
        if (achado?.objeto) abrirObjeto(achado.objeto, objetos.botoes.get(achado.objeto), achado.alvo);
        else if (achado?.casa) mundo.reenquadrar();
        else if (estado.balao || estado.menu || estado.listaLembretes) despachar(tela.fecharTudo);
      },
    });
  }

  atualizar(null);
  // Gancho de leitura para os testes de navegador (não muda nada).
  window.__mundo = {
    estado: () => estado,
    camera: () => mundo?.obterCamera() ?? null,
    projetar: (ponto) => mundo?.projetar(ponto) ?? null,
    pontoDoBalao,
    telhado: () => mundo?.opacidadeDoTelhado() ?? null,
    fonte: (id) => mundo?.fonteDe(id) ?? null,
  };

  if (mundo) {
    // Enquadra com a barra e o botão já medidos, com a fonte certa (ou depois de 1,5 s sem ela).
    Promise.race([fontes, new Promise((pronto) => setTimeout(pronto, 1500))]).then(() => {
      mundo.reenquadrar();
      mundo.iniciar(() => {
        posicionarTudo();
        aoPronto();
      });
    });
    lerManifesto().then(async (manifesto) => {
      const disponiveis = arquivosDoManifesto(manifesto);
      if (disponiveis.size === 0) return;
      const { criarCarregador, montarConteudo } = await import("./cena/modelos.js");
      const carregar = criarCarregador(async (arquivo) => (await fetch(`${import.meta.env.BASE_URL}modelos/${arquivo}`)).arrayBuffer());
      await mundo.usarModelos((grupo, encaixe, nivel, niveis) => montarConteudo(grupo, encaixe, nivel, { disponiveis, carregar, niveis }));
    });
  } else {
    requestAnimationFrame(() => {
      posicionarTudo();
      aoPronto();
    });
  }
}
