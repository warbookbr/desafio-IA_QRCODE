// Descarte de recursos da GPU: geometrias e materiais próprios de um objeto.
// Os materiais da paleta (compartilhados, cena/materiais.js) e as geometrias
// de um GLB guardado no carregador (marcadas com userData.geometriaDoCache)
// ficam: outros encaixes ainda usam.
import { ehCompartilhado } from "./materiais.js";

const listaDe = (material) => (Array.isArray(material) ? material : material ? [material] : []);

/** Descarta um material, se não for da paleta. */
export function descartarMaterial(material) {
  for (const m of listaDe(material)) if (!ehCompartilhado(m)) m.dispose();
}

/** Descarta as geometrias e os materiais próprios de tudo dentro de `objeto`. */
export function descartar(objeto) {
  objeto.traverse((filho) => {
    if (!filho.isMesh) return;
    if (!filho.userData.geometriaDoCache) filho.geometry.dispose();
    descartarMaterial(filho.material);
  });
}
