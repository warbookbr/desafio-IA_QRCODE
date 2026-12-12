// Entrada do mundo: monta a interface por cima do mundo (ou da planta 2D, sem
// WebGL), guarda o estado da tela (regras/tela.js, com a partida do núcleo) e
// liga tudo: toque, teclado, câmera, balões, menu, lembretes, cofrinho, tela
// inicial, rancho, resumo da semana e balanço. A partida é salva no
// localStorage a cada ação (save v2, só o registro de ações). Os GLB da lista dos
// modelos (dados/modelos.json, no código: o manifesto não é baixado) entram
// depois, sem segurar a tela.
import "./interface/estilos/base.css";
import "./interface/estilos/barra.css";
import "./interface/estilos/balao.css";
import "./interface/estilos/dialogos.css";
import "./interface/estilos/planta.css";
import "./interface/estilos/partida.css";
import { CHAVE_DA_PARTIDA, gravarPartida, lerPartida } from "../nucleo/regras/progresso_da_partida.js";
import { arrastar } from "./regras/camera.js";
import { encaixePorId, MODELOS_DO_JOGO } from "./regras/encaixes.js";
import { objetoPorId, pontoDoBalao } from "./regras/objetos.js";
import * as tela from "./regras/tela.js";
import { TEMA } from "./regras/tema.js";
import { montarBalao } from "./interface/balao.js";
import { montarBarra } from "./interface/barra.js";
import { montarDialogos } from "./interface/dialogos.js";
import { el } from "./interface/dom.js";
import { carregarFontes } from "./interface/fontes.js";
import { icone } from "./interface/icones.js";
import { montarCofrinho, montarLembretes, montarMenu } from "./interface/menu.js";
import { montarObjetos } from "./interface/objetos.js";
import { montarPlanta } from "./interface/planta.js";
import { montarRancho } from "./interface/rancho.js";

// Distância mínima da borda (px) para um objeto focado pelo teclado contar como visível.
const MARGEM_DO_FOCO = 24;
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

/** O save do navegador: lê e grava (um save que não serve só sai quando a pessoa começa outra partida); sem localStorage, o jogo segue sem salvar. */
function armazenamento() {
  const local = (() => {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  })();
  return {
    ler() {
      if (!local) return { partida: null, aviso: null };
      return lerPartida({ texto: local.getItem(CHAVE_DA_PARTIDA) }, tela.ROTEIRO);
    },
    gravar(partida) {
      try {
        if (partida) local?.setItem(CHAVE_DA_PARTIDA, gravarPartida(partida));
        else local?.removeItem(CHAVE_DA_PARTIDA);
      } catch (erro) {
        console.warn("Mundo: não deu para salvar a partida neste navegador.", erro);
      }
    },
  };
}

/**
 * Monta o jogo em `container`. `criarMundo` (sem WebGL 2, null) cria o mundo
 * 3D; se ele falhar, vale a planta. `montarSom(slot)` põe o botão de som na
 * barra; `aoPronto({ em3d })` é chamado quando a tela está de pé (depois do
 * primeiro quadro, com 3D); `aoPerder3d()` quando o contexto do WebGL se perde
 * e o jogo segue na planta.
 */
export function iniciarMundo({ container, criarMundo, ligarControles, motor, montarSom, aoPronto, aoPerder3d = () => {} }) {
  const fontes = carregarFontes();
  aplicarTema();
  document.documentElement.classList.add("tela-mundo");
  const camada = el("div", { class: "interface" });
  document.body.append(camada);

  const save = armazenamento();
  const salvo = save.ler();
  let estado = tela.criarEstadoInicial(salvo.partida, { avisoDoSave: salvo.aviso });
  let voltarFoco = null;
  // O enquadramento do começo da partida espera um quadro (para os testes saberem quando a câmera assentou).
  let reenquadrarPendente = false;
  /** Aplica uma ação; devolve true se o estado mudou. */
  const despachar = (acao, ...args) => {
    const novo = acao(estado, ...args);
    if (novo === estado) return false;
    const anterior = estado;
    estado = novo;
    // O urgente prende o foco; quem pediu antes (menu, balão) não recebe o foco de volta.
    if (estado.urgente && !anterior.urgente) voltarFoco = null;
    if (estado.partida !== anterior.partida) save.gravar(estado.partida);
    // A partida começou: a barra ganhou a régua da meta e o enquadramento mede de novo.
    if (anterior.partida === null && estado.partida) {
      reenquadrarPendente = true;
      requestAnimationFrame(() => {
        reenquadrarPendente = false;
        mundo?.reenquadrar();
      });
    }
    atualizar(anterior);
    return true;
  };

  const barra = montarBarra(camada, {
    aoMenu: () => abrirComFoco(tela.alternarMenu, barra.botaoMenu),
    aoLembretes: () => abrirComFoco(tela.alternarLembretes, barra.botaoLembretes),
    aoCofrinho: () => abrirComFoco(tela.alternarCofrinho, barra.chipDinheiro),
  });
  montarSom(barra.slotSom);

  function abrirComFoco(acao, origem, ...args) {
    voltarFoco = origem ?? document.activeElement;
    despachar(acao, ...args);
  }

  // O botão de avançar nasce aqui (o mundo mede onde ele começa), mas entra no DOM depois dos objetos.
  const avancarDetalhe = el("span", { class: "botao-detalhe" });
  const avancar = el("button", { type: "button", class: "botao botao-primario botao-avancar", onclick: () => despachar(tela.avancarSemana) }, el("span", { class: "botao-textos" }, el("span", { texto: "Avançar semana" }), avancarDetalhe), icone("avancar"));
  const reserva = () => {
    const botao = avancar.isConnected ? avancar.getBoundingClientRect() : null;
    // O canto do botão de avançar fica livre para a placa À VENDA no enquadramento.
    return { topo: barra.elemento.getBoundingClientRect().bottom, base: botao ? innerHeight - botao.top : undefined, canto: botao ? { x: botao.left, y: botao.top } : undefined };
  };

  // O mundo 3D, os botões sobre os objetos e os gestos; ou, sem 3D, a planta.
  // Os dois entram no mesmo lugar do DOM (antes do botão de avançar, pela ordem do Tab).
  const lugarDoMundo = el("div", { class: "camada-do-mundo" });
  camada.append(lugarDoMundo);
  let mundo = null;
  let objetos = null;
  let controles = null;
  let planta = null;
  const abrirObjeto = (objetoId, origem, alvo = null) => abrirComFoco(tela.abrirBalao, origem, objetoId, alvo);

  function montar3d() {
    try {
      mundo = criarMundo(container, { reduzido, reserva, aoMudarVista: () => posicionarTudo(), aoPerderContexto: () => cairParaPlanta() });
    } catch (erro) {
      console.warn("Mundo: o 3D não abriu; fica a planta.", erro);
      container.replaceChildren();
      mundo = null;
      return false;
    }
    objetos = montarObjetos(lugarDoMundo, {
      retangulo: (id) => {
        const objeto = objetoPorId(id);
        if (objeto.ponto) {
          const p = mundo.projetar(pontoDoBalao(id));
          return { x: p.x - 32, y: p.y - 24, largura: 64, altura: 64 };
        }
        return retanguloDoEncaixe(mundo, encaixePorId(objeto.foco));
      },
      ancora: (id) => mundo.projetar(pontoDoBalao(id)),
      // Área livre para o toque no botão: abaixo da barra (o botão de avançar fica por cima no DOM).
      livre: (caixa) => caixa.y >= barra.elemento.getBoundingClientRect().bottom,
      aoAbrir: abrirObjeto,
      aoFocar: (id, sim) => {
        if (sim) {
          // Pelo teclado, objeto fora da área livre: a câmera vai até ele (o botão fica preso na borda, o objeto não).
          const p = mundo.projetar(pontoDoBalao(id));
          const { topo, base } = limites();
          if (p.atras || p.x < MARGEM_DO_FOCO || p.x > innerWidth - MARGEM_DO_FOCO || p.y < topo || p.y > innerHeight - base) {
            const [x, , z] = pontoDoBalao(id);
            mundo.irPara([x, z]);
          }
          despachar(tela.focar, id);
        } else if (estado.foco === id && !estado.balao) despachar(tela.focar, null);
      },
    });
    controles = ligarControles(mundo.elemento, mundo, {
      reduzido,
      aoAlternarVista: alternarVista,
      pausado: () => tela.pausado(estado),
      // As setas só movem a câmera com o foco no mundo: nada focado, o canvas, um objeto ou o botão da vista.
      // O botão da vista também conta (ele anuncia o atalho V; revisão do PR #43, achado 4).
      focoNoMundo: (alvo) => !alvo || alvo === document.body || alvo === mundo.elemento || alvo === botaoVista || Boolean(alvo.closest?.(".objetos")),
      aoTocar: (achado) => {
        if (tela.pausado(estado)) return;
        if (achado?.objeto) abrirObjeto(achado.objeto, objetos.botoes.get(achado.objeto), achado.alvo);
        else if (achado?.casa) mundo.reenquadrar();
        else if (estado.balao || estado.menu || estado.listaLembretes) despachar(tela.fecharTudo);
      },
    });
    return true;
  }

  // Sem WebGL, a faixa de aviso (#aviso, de main.js) fica embaixo; a planta não passa por ela.
  const aviso = document.getElementById("aviso");
  let observadorDoAviso = null;
  function montarPlantaNoLugar() {
    planta = montarPlanta(lugarDoMundo, { aoAbrir: abrirObjeto });
    if (aviso && typeof ResizeObserver === "function" && !observadorDoAviso) {
      observadorDoAviso = new ResizeObserver(() => posicionarTudo());
      observadorDoAviso.observe(aviso);
    }
  }
  const limitesDaPlanta = () => {
    const l = limites();
    const caixa = aviso && !aviso.hidden ? aviso.getBoundingClientRect() : null;
    return caixa && caixa.height > 0 ? { ...l, base: Math.max(l.base, innerHeight - caixa.top + 10) } : l;
  };

  /** O contexto do WebGL se perdeu: desmonta o 3D e segue na planta, com o mesmo estado. */
  function cairParaPlanta() {
    if (!mundo) return;
    const focoNoMundo = lugarDoMundo.contains(document.activeElement);
    controles?.desligar();
    objetos?.destruir();
    mundo.destruir();
    mundo = objetos = controles = null;
    botaoVista.remove();
    montarPlantaNoLugar();
    atualizar(null);
    if (focoNoMundo) avancar.focus({ preventScroll: true });
    aoPerder3d();
  }

  // "Ver a rua" e "Ver a casa" (decisão 003, G): o botão diz a vista para onde vai; o atalho é V, com o foco no mundo.
  const botaoVista = el("button", { type: "button", class: "botao botao-secundario botao-vista", "aria-keyshortcuts": "V", onclick: () => alternarVista() });
  function alternarVista() {
    if (!mundo || tela.pausado(estado)) return;
    mundo.alternarVista();
    atualizarBotaoVista();
  }
  function atualizarBotaoVista() {
    if (!mundo) return;
    const texto = mundo.vista() === "rua" ? "Ver a casa" : "Ver a rua";
    if (botaoVista.textContent !== texto) botaoVista.textContent = texto;
  }

  const em3d = criarMundo ? montar3d() : false;
  if (!em3d) montarPlantaNoLugar();

  if (em3d) camada.append(botaoVista);
  camada.append(avancar);

  const limites = () => ({ topo: barra.elemento.getBoundingClientRect().bottom + 10, base: Math.max(12, innerHeight - avancar.getBoundingClientRect().top + 10) });
  const balao = montarBalao(camada, {
    ancora: (objetoId, alvo) => (mundo ? mundo.projetar(pontoDoBalao(objetoId, alvo)) : planta.ancora(objetoId, alvo)),
    limites,
    acoes: {
      fechar: () => fecharComFoco(tela.fecharBalao),
      descerMundo: (px) => mundo?.definirCamera(arrastar(mundo.obterCamera(), 0, px, mundo.tela())),
      melhorarEste: (id, alvo) => despachar(tela.melhorarEste, id, alvo),
      melhorarConjunto: (id) => despachar(tela.melhorarConjunto, id),
      melhorarTrecho: (id) => despachar(tela.melhorarTrecho, id),
      comprarMicroOndas: () => despachar(tela.comprarMicroOndas),
      escolher: (id, i) => fecharComFoco(tela.escolherNoBalao, id, i),
    },
  });
  const menu = montarMenu(camada, { motor, aoFechar: () => fecharComFoco(tela.alternarMenu), aoRecomecar: () => despachar(tela.pedirRecomeco) });
  const lembretes = montarLembretes(camada, {
    aoVer: (l) => despachar(tela.abrirBalao, l.objeto),
    aoFechar: () => fecharComFoco(tela.alternarLembretes),
  });
  const cofrinho = montarCofrinho(camada, {
    aoGuardar: (valorCentavos) => despachar(tela.jogarAcao, { tipo: "guardar", valorCentavos }),
    aoTirar: (valorCentavos) => despachar(tela.jogarAcao, { tipo: "tirar", valorCentavos }),
    aoFechar: () => fecharComFoco(tela.alternarCofrinho),
  });
  const dialogos = montarDialogos(camada, {
    aoComecar: (dificuldade) => fecharComFoco(tela.comecarPartida, { semente: Math.floor(Math.random() * 2 ** 31), dificuldade }),
    aoEscolherUrgente: (i) => fecharComFoco(tela.escolherUrgente, i),
    aoFecharResumo: () => fecharComFoco(tela.fecharResumo),
    aoFecharCartao: () => fecharComFoco(tela.fecharCartao),
    aoConfirmarRecomeco: () => despachar(tela.recomecar),
    aoCancelarRecomeco: () => fecharComFoco(tela.cancelarRecomeco),
  });
  const rancho = montarRancho(camada, { aoJogar: (acao) => despachar(tela.jogarAcao, acao), aoFechar: () => fecharComFoco(tela.fecharTudo) });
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
    atualizarBotaoVista();
    objetos?.posicionar();
    planta?.posicionar(limitesDaPlanta());
    balao.posicionar();
  }

  const rotulo = tela.rotuloDoObjeto;

  let temporizadorAviso = null;
  function atualizar(anterior) {
    barra.atualizar(estado);
    objetos?.atualizar(estado, rotulo);
    planta?.atualizar(estado);
    menu.atualizar(estado);
    lembretes.atualizar(estado);
    cofrinho.atualizar(estado);
    dialogos.atualizar(estado);
    rancho.atualizar(estado);
    balao.atualizar(estado);
    avancar.disabled = tela.pausado(estado);
    botaoVista.disabled = tela.pausado(estado);
    avancarDetalhe.textContent = estado.etapa === "rancho" ? "Antes, as compras do mês" : estado.semana >= 4 ? "Fechar o mês" : `Para a semana ${estado.semana + 1}`;
    // O rancho terminou (ou fechou) com o foco dentro dele: o foco vai para o botão de avançar.
    if (anterior?.rancho && !estado.rancho && !tela.pausado(estado)) avancar.focus({ preventScroll: true });
    // Cada recusa é um objeto novo: a mesma recusa duas vezes aparece duas vezes.
    if (estado.erro && estado.erro !== anterior?.erro) estado = Object.freeze({ ...estado, aviso: estado.erro.texto });
    document.documentElement.dataset.pausado = String(tela.pausado(estado));
    document.documentElement.dataset.telaInicial = String(tela.naTelaInicial(estado));
    if (estado.aviso !== anterior?.aviso) {
      avisoRapido.textContent = estado.aviso ?? "";
      clearTimeout(temporizadorAviso);
      // Texto mais longo fica mais tempo (o retorno da oferta tem uma frase inteira).
      if (estado.aviso) temporizadorAviso = setTimeout(() => despachar(tela.limparAviso), Math.max(3200, estado.aviso.length * 70));
    }
    if (mundo) {
      const objetoFoco = objetoPorId(estado.balao?.objeto ?? estado.foco);
      mundo.mostrarInterior(Boolean(objetoFoco?.interior));
      if (!anterior || anterior.foco !== estado.foco || anterior.balao?.alvo !== estado.balao?.alvo) mundo.destacar(estado.foco, estado.balao?.alvo);
      if (!anterior || anterior.niveis !== estado.niveis) mundo.definirNiveis(estado.niveis);
    }
    posicionarTudo();
  }

  const aoTeclar = (evento) => {
    if (evento.key === "Escape") fecharComFoco(tela.fecharTudo);
  };
  document.addEventListener("keydown", aoTeclar);
  addEventListener("resize", posicionarTudo);

  atualizar(null);
  // Os GLB terminam de entrar (ou ficam as formas simples) depois de a página ficar pronta.
  let modelosProntos = !mundo;
  // Gancho de leitura para os testes de navegador (não muda nada): só fora do
  // build de produção (npm run dev, ou o build em modo "teste" dos testes).
  if (import.meta.env.MODE !== "production") window.__mundo = {
    estado: () => estado,
    /** Joga uma ação na partida, como a interface: devolve { ok, erro }. */
    jogar: (acao) => {
      const antes = estado.partida;
      despachar(tela.jogarAcao, acao);
      return { ok: estado.partida !== antes, erro: estado.partida !== antes ? null : (estado.erro?.texto ?? null) };
    },
    /** Começa a partida na normal com a semente dada (sai da tela inicial). */
    comecar: (semente = 1) => despachar(tela.comecarPartida, { semente }),
    camera: () => mundo?.obterCamera() ?? null,
    vista: () => mundo?.vista() ?? null,
    /** A câmera ainda vai ser reenquadrada pelo começo da partida. */
    enquadrando: () => reenquadrarPendente,
    // Põe a câmera num ponto dado (capturas lado a lado com as pranchas do Modelar).
    definirCamera: (alvo, distancia) => mundo?.definirCamera({ ...mundo.obterCamera(), alvo, distancia, velocidade: [0, 0] }),
    projetar: (ponto) => mundo?.projetar(ponto) ?? null,
    pontoDoBalao,
    telhado: () => mundo?.opacidadeDoTelhado() ?? null,
    fonte: (id) => mundo?.fonteDe(id) ?? null,
    anel: () => mundo?.anel() ?? null,
    quadros: () => mundo?.quadros() ?? null,
    modelosProntos: () => modelosProntos,
  };

  if (mundo) {
    // Enquadra com a barra e o botão já medidos, com a fonte certa (ou depois de 1,5 s sem ela).
    Promise.race([fontes, new Promise((pronto) => setTimeout(pronto, 1500))]).then(() => {
      if (!mundo) return; // o contexto se perdeu antes: a planta já avisou
      mundo.reenquadrar();
      mundo.iniciar(() => {
        posicionarTudo();
        aoPronto({ em3d: true });
      });
    });
    Promise.resolve(MODELOS_DO_JOGO)
      .then(async (disponiveis) => {
      if (disponiveis.size === 0) return;
      const { criarMontador } = await import("./cena/modelos.js");
      const buscar = async (arquivo) => {
        const resposta = await fetch(`${import.meta.env.BASE_URL}modelos/${arquivo}`);
        if (!resposta.ok) throw new Error(`${arquivo}: HTTP ${resposta.status}`);
        return resposta.arrayBuffer();
      };
      await mundo?.usarModelos(criarMontador({ disponiveis, buscar }));
      })
      .catch((erro) => console.warn("Mundo: os modelos GLB não entraram; ficam as formas simples.", erro))
      .finally(() => {
        modelosProntos = true;
      });
  } else {
    requestAnimationFrame(() => {
      posicionarTudo();
      aoPronto({ em3d: false });
    });
  }

  return {
    /** Desmonta tudo: o mundo 3D (laço, ouvintes e GPU), os gestos, a interface e os ouvintes da página. */
    destruir() {
      controles?.desligar();
      objetos?.destruir();
      mundo?.destruir();
      observadorDoAviso?.disconnect();
      mundo = objetos = controles = planta = null;
      document.removeEventListener("keydown", aoTeclar);
      removeEventListener("resize", posicionarTudo);
      clearTimeout(temporizadorAviso);
      camada.remove();
      document.documentElement.classList.remove("tela-mundo");
    },
  };
}
