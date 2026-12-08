// Resumo em camadas: as quatro seções do mês vêm recolhidas, cada uma com o título, a linha
// do escopo, uma prévia dos dados e uma silhueta apagada do gráfico. O botão da seção (com
// aria-expanded e aria-controls) abre e fecha; o localStorage guarda quais ficam abertas.
// "Abrir tudo" e "Recolher tudo" valem para as seções visíveis.
import { el, porId } from "./util.js";

const CHAVE = "nfce-camadas-abertas";
let aoAbrir = () => {};

function lerAbertas() {
  try {
    const abertas = JSON.parse(localStorage.getItem(CHAVE) || "[]");
    return new Set(Array.isArray(abertas) ? abertas : []);
  } catch {
    return new Set();
  }
}

function guardarAbertas() {
  const abertas = [...document.querySelectorAll(".camada.aberta")].map((s) => s.dataset.camada);
  localStorage.setItem(CHAVE, JSON.stringify(abertas));
}

// Seta que gira ao abrir (desenhada com a cor do texto).
function seta() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "camada-seta");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const caminho = document.createElementNS("http://www.w3.org/2000/svg", "path");
  caminho.setAttribute("d", "M6 9l6 6 6-6");
  svg.appendChild(caminho);
  return svg;
}

// Completa o cabeçalho: a prévia embaixo do escopo e, à direita, a silhueta e a seta. O
// botão (só o título) cobre o cabeçalho inteiro pelo CSS; o "?" da NOVA fica por cima dele,
// fora do botão (botão dentro de botão não vale).
function prepararCabeca(secao) {
  const chave = secao.dataset.camada;
  const cabeca = secao.querySelector(".camada-cabeca");
  const botao = cabeca.querySelector(".camada-botao");
  const previa = el("p", { classe: "camada-previa" });
  previa.id = `previa-${chave}`;
  const silhueta = el("span", { classe: "silhueta" });
  silhueta.id = `silhueta-${chave}`;
  silhueta.setAttribute("aria-hidden", "true");
  cabeca.append(previa, silhueta, seta());
  botao.setAttribute("aria-describedby", previa.id);
  return botao;
}

const secoes = () => [...document.querySelectorAll(".camada")];
const visiveis = () => secoes().filter((s) => !s.classList.contains("hidden"));

function definir(secao, aberta) {
  secao.classList.toggle("aberta", aberta);
  secao.querySelector(".camada-botao").setAttribute("aria-expanded", String(aberta));
  porId(`camada-${secao.dataset.camada}`).hidden = !aberta;
  if (aberta) aoAbrir(secao.dataset.camada);
}

// Rótulo do botão geral conforme as seções visíveis.
export function atualizarBotaoTudo() {
  const todas = visiveis();
  const tudoAberto = todas.length > 0 && todas.every((s) => s.classList.contains("aberta"));
  porId("btn-camadas").textContent = tudoAberto ? "Recolher tudo" : "Abrir tudo";
}

// `depoisDeAbrir(chave)`: chamada quando uma seção abre (o gráfico precisa ser redesenhado,
// porque o canvas oculto tem tamanho zero).
export function ligarCamadas(depoisDeAbrir) {
  const abertas = lerAbertas();
  for (const secao of secoes()) {
    const botao = prepararCabeca(secao);
    definir(secao, abertas.has(secao.dataset.camada));
    botao.addEventListener("click", () => {
      definir(secao, !secao.classList.contains("aberta"));
      guardarAbertas();
      atualizarBotaoTudo();
    });
  }
  aoAbrir = depoisDeAbrir;
  porId("btn-camadas").addEventListener("click", () => {
    const todas = visiveis();
    const abrir = !todas.every((s) => s.classList.contains("aberta"));
    for (const secao of todas) {
      if (secao.classList.contains("aberta") !== abrir) definir(secao, abrir);
    }
    guardarAbertas();
    atualizarBotaoTudo();
  });
  atualizarBotaoTudo();
}
