// Ajuda "?" ao lado dos termos que geram dúvida. Cada "?" é um botão real com
// aria-expanded e aria-controls. Só uma ajuda fica aberta por vez; ela fecha ao clicar
// fora, ao clicar de novo no "?" ou com a tecla Esc (o foco volta para o botão).

let aberta = null;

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
  // Trocar de área fecha a ajuda que estiver aberta.
  window.addEventListener("hashchange", () => fechar());
}
