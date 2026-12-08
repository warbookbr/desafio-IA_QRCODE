// Ajuda "?" ao lado dos termos que geram dúvida. Cada "?" é um botão real com
// aria-expanded e aria-controls. Só uma ajuda fica aberta por vez; ela fecha ao clicar
// fora, ao clicar de novo no "?" ou com a tecla Esc (o foco volta para o botão).

let aberta = null;

// O texto aberto cabe sempre na janela: alinhado à direita do "?" quando o "?" está na metade
// direita da tela (à esquerda, no outro caso) e, se ainda passar da borda, deslocado para
// dentro, com a margem de --esp-4. A largura máxima também respeita a janela (componentes.css).
function posicionar(botao) {
  const texto = document.getElementById(botao.getAttribute("aria-controls"));
  const janela = document.documentElement.clientWidth;
  const margem = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--esp-4")) || 0;
  const caixa = botao.getBoundingClientRect();
  texto.classList.toggle("ajuda-direita", caixa.left + caixa.width / 2 > janela / 2);
  texto.style.translate = "";
  const area = texto.getBoundingClientRect();
  let ajuste = 0;
  if (area.right > janela - margem) ajuste = janela - margem - area.right;
  if (area.left + ajuste < margem) ajuste = margem - area.left;
  if (ajuste) texto.style.translate = `${ajuste}px 0`;
}

function fechar(devolverFoco = false) {
  if (!aberta) return;
  const botao = aberta;
  aberta = null;
  botao.setAttribute("aria-expanded", "false");
  document.getElementById(botao.getAttribute("aria-controls")).hidden = true;
  if (devolverFoco) botao.focus();
}

function abrir(botao) {
  fechar();
  aberta = botao;
  botao.setAttribute("aria-expanded", "true");
  document.getElementById(botao.getAttribute("aria-controls")).hidden = false;
  posicionar(botao);
}

export function ligarAjuda() {
  document.addEventListener("click", (evento) => {
    const botao = evento.target.closest(".ajuda-botao");
    if (botao) {
      if (botao === aberta) fechar();
      else abrir(botao);
      return;
    }
    // Clique dentro do texto da ajuda não fecha (dá para selecionar o texto).
    if (!evento.target.closest("[data-ajuda]")) fechar();
  });
  document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") fechar(true);
  });
  // Janela redimensionada (ou celular girado): o texto aberto é reposicionado.
  window.addEventListener("resize", () => {
    if (aberta) posicionar(aberta);
  });
  // Trocar de área fecha a ajuda que estiver aberta.
  window.addEventListener("hashchange", () => fechar());
}
