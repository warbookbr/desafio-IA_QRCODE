// Entrada do jogo: confere o WebGL, monta a cena e troca a tela
// de carregamento pela cena (ou por um aviso claro, se não der).
// Com a cena no ar, entra o botão de som (o som começa desligado).
import "./compartilhado/interface/estilos.css";
import { criarCenaMinima } from "./compartilhado/cena/cena_minima.js";
import { temWebgl } from "./compartilhado/cena/suporte_webgl.js";
import { AVISO_ERRO, AVISO_SEM_WEBGL, mostrarAviso } from "./compartilhado/interface/aviso.js";
import { esconderCarregamento } from "./compartilhado/interface/carregando.js";
import { marcarEstado } from "./compartilhado/interface/estado.js";
import { montarBotaoSom } from "./compartilhado/som/interface/botao_som.js";
import { criarMotorDeSom } from "./compartilhado/som/motor.js";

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
      montarBotaoSom(document.body, criarMotorDeSom());
      marcarEstado("pronta");
    });
  } catch (erro) {
    console.warn("Corrida do Carrinho: falha ao montar a cena.", erro);
    encerrarComAviso(temWebgl() ? AVISO_ERRO : AVISO_SEM_WEBGL, "erro");
  }
}

iniciar();
