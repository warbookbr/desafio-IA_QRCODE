// Página de demonstração da tela, fora do fluxo do jogo: abre pelo `npm run dev`
// em /desafio-IA_QRCODE/src/minijogos/compras-em-cartoes/interface/demo.html?semente=7
// e é a página dos testes de navegador. Por baixo, o mundo de src/mundo/ (na
// planta 2D, sem Three.js; com ?mundo=3d, em 3D), e por cima a tela das compras,
// como ela vai abrir no jogo. O estado do mês imita a sobra do núcleo; só a
// semente muda a partida. O resultado fica em window.__resultado; a montagem,
// em window.__compras (e window.__montar monta de novo).
import "../../../compartilhado/interface/estilos.css";
import { VERSAO_CONTRATO } from "../../../nucleo/contrato/index.js";
import { montarBotaoSom } from "../../../compartilhado/som/interface/botao_som.js";
import { criarMotorDeSom } from "../../../compartilhado/som/motor.js";
import { iniciarMundo } from "../../../mundo/iniciar.js";
import { criarPartida } from "../regras/partida.js";
import { montarCompras } from "./compras.js";

const parametros = new URLSearchParams(window.location.search);
const semente = Number.parseInt(parametros.get("semente") ?? "1", 10);
const criada = criarPartida({ versaoContrato: VERSAO_CONTRATO, mes: 1, semente, saldoCentavos: 140500, saude: 60, energia: 100 });
const motor = criarMotorDeSom();

async function carregar3d() {
  if (parametros.get("mundo") !== "3d") return null;
  try {
    const [{ criarMundo3d }, { ligarControles }] = await Promise.all([import("../../../mundo/cena/mundo3d.js"), import("../../../mundo/cena/controle_camera.js")]);
    return { criarMundo: criarMundo3d, ligarControles };
  } catch {
    return null;
  }
}

const tresD = await carregar3d();
iniciarMundo({
  container: document.getElementById("jogo"),
  criarMundo: tresD?.criarMundo ?? null,
  ligarControles: tresD?.ligarControles ?? null,
  motor,
  montarSom: (slot) => montarBotaoSom(slot, motor),
  aoPronto: () => {},
});

/** Monta a tela por cima do mundo; a demonstração guarda a montagem em window.__compras (os testes desmontam e montam de novo). */
function montar() {
  window.__compras = montarCompras(document.getElementById("compras"), criada.partida, {
    motor,
    aoTerminar: (resultado) => {
      window.__resultadoDoCallback = resultado;
      window.__chamadasDoCallback = (window.__chamadasDoCallback ?? 0) + 1;
    },
  });
  window.__compras.terminou.then((resultado) => (window.__resultado = resultado));
}

if (!criada.ok) {
  document.getElementById("compras").textContent = criada.erros.join("\n");
} else {
  window.__montar = montar;
  montar();
}
