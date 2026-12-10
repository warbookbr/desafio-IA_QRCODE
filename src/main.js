// Entrada do jogo: confere o WebGL e abre o mundo (src/mundo/) em 3D ou, sem
// WebGL, na planta 2D com os mesmos objetos tocáveis e um aviso. A tela de
// carregamento some quando o mundo está de pé. O botão de som fica na barra.
import "./compartilhado/interface/estilos.css";
import { temWebgl } from "./compartilhado/cena/suporte_webgl.js";
import { AVISO_ERRO, mostrarAviso } from "./compartilhado/interface/aviso.js";
import { esconderCarregamento } from "./compartilhado/interface/carregando.js";
import { marcarEstado } from "./compartilhado/interface/estado.js";
import { montarBotaoSom } from "./compartilhado/som/interface/botao_som.js";
import { criarMotorDeSom } from "./compartilhado/som/motor.js";
import { ligarControles } from "./mundo/cena/controle_camera.js";
import { criarMundo3d } from "./mundo/cena/mundo3d.js";
import { iniciarMundo } from "./mundo/iniciar.js";

const AVISO_PLANTA = {
  titulo: "Sem gráficos 3D (WebGL)",
  texto: "Este navegador não mostra o mundo em 3D. Você vê a planta da casa e pode jogar igual.",
};

function iniciar() {
  const comWebgl = temWebgl();
  const motor = criarMotorDeSom();
  try {
    iniciarMundo({
      container: document.getElementById("jogo"),
      criarMundo: comWebgl ? criarMundo3d : null,
      ligarControles,
      motor,
      montarSom: (slot) => montarBotaoSom(slot, motor),
      aoPronto: () => {
        esconderCarregamento();
        if (!comWebgl) {
          mostrarAviso(AVISO_PLANTA);
          document.getElementById("aviso")?.classList.add("aviso-faixa");
        }
        marcarEstado(comWebgl ? "pronta" : "sem-webgl");
      },
    });
  } catch (erro) {
    console.warn("Jogo: falha ao montar o mundo.", erro);
    esconderCarregamento();
    mostrarAviso(AVISO_ERRO);
    marcarEstado("erro");
  }
}

iniciar();
