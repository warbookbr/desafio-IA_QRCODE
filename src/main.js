// Entrada do jogo: confere o WebGL, monta a cena e troca a tela
// de carregamento pela cena (ou por um aviso claro, se não der).
import "./interface/estilos.css";
import { criarCenaMinima } from "./cena/cena_minima.js";
import { temWebgl } from "./cena/suporte_webgl.js";
import { AVISO_ERRO, AVISO_SEM_WEBGL, mostrarAviso } from "./interface/aviso.js";
import { esconderCarregamento } from "./interface/carregando.js";
import { marcarEstado } from "./interface/estado.js";

function encerrarComAviso(aviso, estado) {
  esconderCarregamento();
  mostrarAviso(aviso);
  marcarEstado(estado);
}

function iniciar() {
  if (!temWebgl()) {
    encerrarComAviso(AVISO_SEM_WEBGL, "sem-webgl");
    return;
  }
  try {
    criarCenaMinima(document.getElementById("jogo"), () => {
      esconderCarregamento();
      marcarEstado("pronta");
    });
  } catch (erro) {
    console.warn("Corrida do Carrinho: falha ao montar a cena.", erro);
    encerrarComAviso(temWebgl() ? AVISO_ERRO : AVISO_SEM_WEBGL, "erro");
  }
}

iniciar();
