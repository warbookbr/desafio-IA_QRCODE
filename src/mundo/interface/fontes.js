// Fonte da interface: Nunito (OFL, cópia em fontes/nunito/ com terceiros.json),
// pesos 700 e 800, carregada sem segurar a tela: até chegar, vale a fonte do
// sistema (a pilha em --fonte).
import url700 from "./fontes/nunito/nunito-latin-700-normal.woff2?url";
import url800 from "./fontes/nunito/nunito-latin-800-normal.woff2?url";

/** Começa a carregar; a promessa resolve quando as duas chegam (ou falham). */
export function carregarFontes() {
  if (typeof FontFace === "undefined" || !document.fonts) return Promise.resolve();
  const cargas = [[url700, "700"], [url800, "800"]].map(([url, peso]) => {
    const face = new FontFace("Nunito", `url(${url}) format("woff2")`, { weight: peso, style: "normal", display: "swap" });
    document.fonts.add(face);
    return face.load().catch(() => {});
  });
  return Promise.all(cargas);
}
