// Entrada do jogo (núcleo 5): a tela do mês. Confere o WebGL, monta o jogo
// com a cena 3D da casa (ou a casa em 2D, com um aviso que cita o WebGL), põe
// o botão de som no cabeçalho e marca o estado da página para a inspeção:
// "pronta" no primeiro quadro da cena, "sem-webgl" sem WebGL e "erro" se a
// cena falhar (o jogo segue em 2D nos dois últimos).
import "../../compartilhado/interface/estilos.css";
import "./mes.css";
import { temWebgl } from "../../compartilhado/cena/suporte_webgl.js";
import { esconderCarregamento } from "../../compartilhado/interface/carregando.js";
import { marcarEstado } from "../../compartilhado/interface/estado.js";
import { montarBotaoSom } from "../../compartilhado/som/interface/botao_som.js";
import { criarMotorDeSom } from "../../compartilhado/som/motor.js";
import { PALETA } from "../../compartilhado/visual/regras/cores.js";
import { criarCenaDaCasa } from "../cena/casa.js";
import { el } from "./elementos.js";
import { iniciarJogo } from "./jogo.js";

export const AVISO_CASA_EM_2D = {
  titulo: "A casa aparece em 2D",
  texto: "Este navegador não mostra gráficos 3D (o WebGL está desligado ou não existe). O jogo funciona igual, com a casa desenhada em 2D.",
};
export const AVISO_CENA_FALHOU = {
  titulo: "A casa aparece em 2D",
  texto: "Não deu para montar a cena 3D (WebGL) neste navegador. O jogo funciona igual, com a casa desenhada em 2D.",
};

/** Faixa de aviso no topo da página (#aviso), sem cobrir o jogo. */
function mostrarFaixa({ titulo, texto }) {
  const aviso = document.getElementById("aviso");
  if (!aviso) return;
  aviso.classList.add("aviso-faixa");
  aviso.replaceChildren(el("h2", { texto: titulo }), el("p", { texto }));
  aviso.hidden = false;
}

function armazenamentoDoNavegador() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Põe as cores da paleta como variáveis CSS (--paleta-creme, --paleta-azul-ceu...), lidas por mes.css. */
function aplicarPaleta() {
  for (const { nome, cor } of PALETA) {
    const variavel = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "-");
    document.documentElement.style.setProperty(`--paleta-${variavel}`, cor);
  }
}

const sementeAleatoria = () => Math.floor(Math.random() * 2 ** 31);

/** Liga o jogo na página. `registro` traz os minijogos (criarRegistroDoJogo no jogo; falsos nos testes). */
export function iniciarEntrada({ registro, novaSemente = sementeAleatoria, armazenamento = armazenamentoDoNavegador() }) {
  aplicarPaleta();
  const webgl = temWebgl();
  const pronta = () => {
    esconderCarregamento();
    marcarEstado("pronta");
  };
  const { lugarDoSom } = iniciarJogo({
    raiz: document.getElementById("jogo"),
    registro,
    armazenamento,
    novaSemente,
    montarVista: webgl ? (vista) => criarCenaDaCasa(vista, { aoPrimeiroQuadro: pronta }) : null,
    aoFalharVista: (erro) => {
      console.warn("Corrida do Carrinho: a cena 3D da casa falhou; a casa fica em 2D.", erro);
      mostrarFaixa(AVISO_CENA_FALHOU);
      esconderCarregamento();
      marcarEstado("erro");
    },
  });
  montarBotaoSom(lugarDoSom, criarMotorDeSom());
  if (!webgl) {
    mostrarFaixa(AVISO_CASA_EM_2D);
    esconderCarregamento();
    marcarEstado("sem-webgl");
  }
}
