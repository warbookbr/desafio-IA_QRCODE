// Entrada do jogo: confere o WebGL 2 e abre o mundo (src/mundo/) em 3D ou, sem
// ele, na planta 2D com os mesmos objetos tocáveis e um aviso. O Three.js só
// é baixado quando há WebGL 2; se o import ou o renderizador falhar, ou se o
// contexto se perder no meio do jogo, também vale a planta. A tela de
// carregamento some quando o mundo está de pé. O botão de som fica na barra.
import "./compartilhado/interface/estilos.css";
import { temWebgl } from "./compartilhado/cena/suporte_webgl.js";
import { AVISO_ERRO, mostrarAviso } from "./compartilhado/interface/aviso.js";
import { esconderCarregamento } from "./compartilhado/interface/carregando.js";
import { marcarEstado } from "./compartilhado/interface/estado.js";
import { montarBotaoSom } from "./compartilhado/som/interface/botao_som.js";
import { criarMotorDeSom } from "./compartilhado/som/motor.js";
import { iniciarMundo } from "./mundo/iniciar.js";

const AVISO_PLANTA = {
  titulo: "Sem gráficos 3D (WebGL)",
  texto: "Este navegador não mostra o mundo em 3D. Você vê a planta da casa e pode jogar igual.",
};

function mostrarPlanta() {
  mostrarAviso(AVISO_PLANTA);
  document.getElementById("aviso")?.classList.add("aviso-faixa");
  marcarEstado("sem-webgl");
}

/** O mundo 3D e os gestos, baixados só com WebGL 2; null se não der. */
async function carregar3d() {
  if (!temWebgl()) return null;
  try {
    const [{ criarMundo3d }, { ligarControles }] = await Promise.all([import("./mundo/cena/mundo3d.js"), import("./mundo/cena/controle_camera.js")]);
    return { criarMundo: criarMundo3d, ligarControles };
  } catch (erro) {
    console.warn("Jogo: o 3D não carregou; fica a planta.", erro);
    return null;
  }
}

async function iniciar() {
  const motor = criarMotorDeSom();
  const tresD = await carregar3d();
  try {
    iniciarMundo({
      container: document.getElementById("jogo"),
      criarMundo: tresD?.criarMundo ?? null,
      ligarControles: tresD?.ligarControles ?? null,
      motor,
      montarSom: (slot) => montarBotaoSom(slot, motor),
      aoPronto: ({ em3d }) => {
        esconderCarregamento();
        if (em3d) marcarEstado("pronta");
        else mostrarPlanta();
      },
      aoPerder3d: mostrarPlanta,
    });
  } catch (erro) {
    console.warn("Jogo: falha ao montar o mundo.", erro);
    esconderCarregamento();
    mostrarAviso(AVISO_ERRO);
    marcarEstado("erro");
  }
}

iniciar();
