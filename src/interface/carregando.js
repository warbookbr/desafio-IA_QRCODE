// Tela de carregamento: já vem no index.html e some no primeiro quadro da cena.

export function esconderCarregamento() {
  document.getElementById("carregando")?.setAttribute("hidden", "");
}
