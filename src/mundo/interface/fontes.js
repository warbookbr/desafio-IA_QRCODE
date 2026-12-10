// Fonte da interface: Nunito (OFL, cópia em fontes/nunito/ com terceiros.json),
// pesos 700 e 800, carregada sem segurar a tela: até chegar, vale a fonte do
// sistema (a pilha em --fonte).
import url700 from "./fontes/nunito/nunito-latin-700-normal.woff2?url";
import url800 from "./fontes/nunito/nunito-latin-800-normal.woff2?url";

export function carregarFontes() {
  if (typeof FontFace === "undefined" || !document.fonts) return;
  for (const [url, peso] of [[url700, "700"], [url800, "800"]]) {
    const face = new FontFace("Nunito", `url(${url}) format("woff2")`, { weight: peso, style: "normal", display: "swap" });
    document.fonts.add(face);
    face.load().catch(() => {});
  }
}
