// Resumo em camadas: quatro seções com o título, a linha do escopo e, fechadas, uma prévia
// dos dados. No computador vêm abertas; no celular (mesmo ponto de corte do CSS), recolhidas.
// O botão da seção (com aria-expanded e aria-controls) abre e fecha; depois que a pessoa
// mexe, o localStorage guarda quais ficam abertas. "Abrir tudo" e "Recolher tudo" valem
// para as seções visíveis.
import { el, porId } from "./util.js";

const CHAVE = "nfce-camadas-abertas";
// Mesmo ponto de corte de camadas.css e base.css (celular: até 720px).
const CELULAR = "(max-width: 720px)";
let aoAbrir = () => {};

// Seções abertas guardadas; sem escolha guardada, todas no computador e nenhuma no celular.
function lerAbertas() {
  try {
    const guardadas = JSON.parse(localStorage.getItem(CHAVE));
    if (Array.isArray(guardadas)) return new Set(guardadas);
  } catch {
    // Valor estragado: vale o padrão.
  }
  const todas = secoes().map((s) => s.dataset.camada);
  return new Set(window.matchMedia(CELULAR).matches ? [] : todas);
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

// Completa o cabeçalho: a prévia embaixo do escopo e, à direita, a seta. O
// botão (só o título) cobre o cabeçalho inteiro pelo CSS; o "?" da NOVA fica por cima dele,
// fora do botão (botão dentro de botão não vale).
function prepararCabeca(secao) {
  const chave = secao.dataset.camada;
  const cabeca = secao.querySelector(".camada-cabeca");
  const botao = cabeca.querySelector(".camada-botao");
  const previa = el("p", { classe: "camada-previa" });
  previa.id = `previa-${chave}`;
  cabeca.append(previa, seta());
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
