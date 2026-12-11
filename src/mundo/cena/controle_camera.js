// Gestos da câmera no canvas: arrastar com um dedo ou o mouse, pinça com dois
// dedos, roda do mouse e setas/+/- no teclado. Um toque curto, sem arrastar,
// vira toque no objeto. As contas ficam em regras/camera.js.
import { arrastar, pontoNoChao, soltar, zoom } from "../regras/camera.js";

const LIMIAR_ARRASTE_PX = 7;
const PASSO_TECLADO_PX = 80;

/**
 * Liga os gestos em `elemento` (o canvas). `focoNoMundo(alvo)` diz se a tecla
 * veio do mundo (as setas só agem aí). Devolve `desligar()`, que tira todos os
 * ouvintes.
 */
export function ligarControles(elemento, mundo, { reduzido, aoTocar, pausado, focoNoMundo = () => true, aoAlternarVista = () => mundo.alternarVista() }) {
  const ouvintes = [];
  const ouvir = (alvo, tipo, fazer, opcoes) => {
    alvo.addEventListener(tipo, fazer, opcoes);
    ouvintes.push(() => alvo.removeEventListener(tipo, fazer, opcoes));
  };
  const ponteiros = new Map();
  let arrastando = false;
  let inicio = null;
  let pinca = null;
  let velocidade = [0, 0];
  let ultimoMovimento = 0;

  const local = (evento) => {
    const caixa = elemento.getBoundingClientRect();
    return { x: evento.clientX - caixa.left, y: evento.clientY - caixa.top };
  };

  ouvir(elemento, "pointerdown", (evento) => {
    if (pausado()) return;
    try {
      elemento.setPointerCapture?.(evento.pointerId);
    } catch {
      // Ponteiro que o navegador já não acompanha: segue sem captura.
    }
    ponteiros.set(evento.pointerId, local(evento));
    if (ponteiros.size === 1) {
      inicio = local(evento);
      arrastando = false;
      velocidade = [0, 0];
      mundo.definirCamera(soltar(mundo.obterCamera(), [0, 0], { reduzido: true }));
    } else if (ponteiros.size === 2) {
      const [a, b] = [...ponteiros.values()];
      pinca = { distancia: Math.hypot(a.x - b.x, a.y - b.y), camera: mundo.obterCamera() };
      arrastando = true;
    }
  });

  ouvir(elemento, "pointermove", (evento) => {
    if (!ponteiros.has(evento.pointerId)) return;
    const atual = local(evento);
    const anterior = ponteiros.get(evento.pointerId);
    ponteiros.set(evento.pointerId, atual);
    if (pinca && ponteiros.size === 2) {
      const [a, b] = [...ponteiros.values()];
      const distancia = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      mundo.definirCamera(zoom(pinca.camera, pinca.distancia / distancia));
      return;
    }
    if (!arrastando && Math.hypot(atual.x - inicio.x, atual.y - inicio.y) < LIMIAR_ARRASTE_PX) return;
    arrastando = true;
    const tela = mundo.tela();
    const antes = mundo.obterCamera();
    const depois = arrastar(antes, atual.x - anterior.x, atual.y - anterior.y, tela, anterior);
    mundo.definirCamera(depois);
    const agora = performance.now();
    const dt = Math.max(1, agora - ultimoMovimento);
    ultimoMovimento = agora;
    const instantanea = [(depois.alvo[0] - antes.alvo[0]) / dt, (depois.alvo[1] - antes.alvo[1]) / dt];
    velocidade = velocidade.map((v, i) => v * 0.6 + instantanea[i] * 0.4);
  });

  function terminar(evento) {
    if (!ponteiros.has(evento.pointerId)) return;
    const ponto = local(evento);
    ponteiros.delete(evento.pointerId);
    if (ponteiros.size > 0) return;
    if (pinca) {
      pinca = null;
      return;
    }
    if (!arrastando && evento.type === "pointerup") {
      aoTocar(mundo.tocar(ponto.x, ponto.y), evento);
      return;
    }
    const parado = performance.now() - ultimoMovimento > 90;
    mundo.definirCamera(soltar(mundo.obterCamera(), parado ? [0, 0] : velocidade, { reduzido: reduzido() }));
  }
  ouvir(elemento, "pointerup", terminar);
  ouvir(elemento, "pointercancel", terminar);

  ouvir(
    elemento,
    "wheel",
    (evento) => {
      evento.preventDefault();
      if (pausado()) return;
      mundo.definirCamera(zoom(mundo.obterCamera(), Math.exp(Math.max(-60, Math.min(60, evento.deltaY)) * 0.004)));
    },
    { passive: false },
  );

  // Cursor de mão sobre objetos: um raio por quadro, no máximo, e não a cada movimento do mouse.
  let sobre = null;
  let quadroPedido = 0;
  ouvir(elemento, "pointermove", (evento) => {
    if (ponteiros.size > 0 || evento.pointerType === "touch") return;
    sobre = local(evento);
    if (quadroPedido) return;
    quadroPedido = requestAnimationFrame(() => {
      quadroPedido = 0;
      elemento.style.cursor = !pausado() && mundo.tocar(sobre.x, sobre.y)?.objeto ? "pointer" : "grab";
    });
  });

  // Teclado: setas movem, +/- aproximam e V troca entre a rua e a casa, só com o foco no mundo.
  ouvir(window, "keydown", (evento) => {
    if (pausado() || evento.altKey || evento.ctrlKey || evento.metaKey) return;
    if (!focoNoMundo(evento.target)) return;
    const tela = mundo.tela();
    const direcoes = { ArrowLeft: [PASSO_TECLADO_PX, 0], ArrowRight: [-PASSO_TECLADO_PX, 0], ArrowUp: [0, PASSO_TECLADO_PX], ArrowDown: [0, -PASSO_TECLADO_PX] };
    if (direcoes[evento.key]) {
      evento.preventDefault();
      mundo.definirCamera(arrastar(mundo.obterCamera(), ...direcoes[evento.key], tela));
    } else if (evento.key === "+" || evento.key === "=") {
      mundo.definirCamera(zoom(mundo.obterCamera(), 0.85));
    } else if (evento.key === "-") {
      mundo.definirCamera(zoom(mundo.obterCamera(), 1.18));
    } else if (evento.key === "v" || evento.key === "V") {
      // Tecla segurada não fica trocando de vista (revisão do PR #43, achado 10).
      if (!evento.repeat) aoAlternarVista();
    }
  });

  return {
    pontoNoChao: (ponto) => pontoNoChao(mundo.obterCamera(), ponto, mundo.tela()),
    desligar() {
      cancelAnimationFrame(quadroPedido);
      for (const tirar of ouvintes.splice(0)) tirar();
    },
  };
}
