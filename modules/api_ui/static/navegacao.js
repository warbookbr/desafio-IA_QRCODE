// Navegação entre as três áreas (Resumo, Notas, Perfil da casa) numa página só, pelo hash
// do endereço (#resumo, #notas, #perfil). Não recarrega a página, e o voltar do navegador
// funciona porque cada troca de área é uma entrada nova no histórico.

const AREAS = ["resumo", "notas", "perfil"];
const PADRAO = "resumo";

function areaDoEndereco() {
  const area = window.location.hash.replace("#", "");
  return AREAS.includes(area) ? area : PADRAO;
}

function mostrarArea(area, rolar) {
  for (const secao of document.querySelectorAll("main [data-area]")) {
    secao.classList.toggle("hidden", secao.dataset.area !== area);
  }
  for (const link of document.querySelectorAll(".navegacao a")) {
    if (link.dataset.area === area) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.body.dataset.area = area;
  if (rolar) window.scrollTo({ top: 0 });
}

export function areaAtual() {
  return areaDoEndereco();
}

// Troca de área pelo código (por exemplo, depois de entrar nos dados de exemplo).
export function irPara(area) {
  if (areaDoEndereco() === area && window.location.hash) mostrarArea(area, true);
  else window.location.hash = area;
}

export function ligarNavegacao() {
  window.addEventListener("hashchange", () => mostrarArea(areaDoEndereco(), true));
  mostrarArea(areaDoEndereco(), false);
}
