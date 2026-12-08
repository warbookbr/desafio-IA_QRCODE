// Aplica o tema guardado antes de a página ser desenhada, para não piscar. Script clássico
// (não é módulo), carregado no <head>. A troca pelo botão do cabeçalho fica em tema.js.
(function () {
  let tema = null;
  try {
    tema = window.localStorage.getItem("nfce-tema");
  } catch {
    tema = null;
  }
  document.documentElement.dataset.tema = tema === "contraste" ? "contraste" : "papel";
})();
