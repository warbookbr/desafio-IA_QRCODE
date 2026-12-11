// Materiais do mundo, como no guia de estilo v2: MeshStandardMaterial com a cor
// e a aspereza da paleta v2, metal zero, sem textura. Um material por cor,
// compartilhado; os materiais de nível da casa (parede-interna e piso) são
// próprios de cada casa, para a cor mudar com o nível.
import { Color, MeshStandardMaterial } from "three";
import { MATERIAIS_POR_NIVEL } from "../regras/encaixes.js";
import { aspereza, cor } from "../regras/paleta.js";

const cache = new Map();

/** Material compartilhado de uma cor da paleta v2. */
export function material(nome) {
  if (!cache.has(nome)) {
    cache.set(nome, new MeshStandardMaterial({ name: nome, color: new Color(cor(nome)), roughness: aspereza(nome), metalness: 0 }));
  }
  return cache.get(nome);
}

/** O material é um dos compartilhados da paleta (não se descarta nem se recolore). */
export const ehCompartilhado = (m) => cache.get(m?.name) === m;

/** A cor da paleta de um material de nível ("parede-interna" ou "piso") num nível. */
export const corDoNivel = (alvo, nivel) => MATERIAIS_POR_NIVEL[alvo][nivel - 1];

/** Material próprio de um alvo de nível, já na cor do nível. Fosco, mesmo quando a cor é de água. */
export function materialDeNivel(alvo, nivel) {
  const nome = corDoNivel(alvo, nivel);
  return new MeshStandardMaterial({ name: alvo, color: new Color(cor(nome)), roughness: Math.max(0.6, aspereza(nome)), metalness: 0 });
}

/** Troca a cor dos materiais de nível ("parede-interna", "piso") de um objeto, pelo nome do material. */
export function aplicarNiveisDeMaterial(objeto, niveis) {
  objeto.traverse((filho) => {
    const lista = Array.isArray(filho.material) ? filho.material : filho.material ? [filho.material] : [];
    for (const m of lista) {
      if (MATERIAIS_POR_NIVEL[m.name] && niveis[m.name]) {
        const nome = corDoNivel(m.name, niveis[m.name]);
        m.color.set(cor(nome));
        m.roughness = Math.max(0.6, aspereza(nome));
      }
    }
  });
}
