// Carregamento dos modelos 3D no guia de estilo v2 (GLB do nos-modelar, em
// public/modelos/): cada material vira MeshStandardMaterial com a cor do GLB,
// metal zero e a aspereza da paleta pelo nome do material (o nome é a cor), com
// sombreamento suave (sem flatShading). O GLB vem sem normais: elas são
// calculadas aqui, com computeVertexNormals, e as faces que a receita quer
// quebradas já vêm com vértices próprios. Os materiais transparentes do guia
// (tela de sombreamento, plástico de estufa e parede translúcida do banheiro,
// BLEND) ficam dos dois lados, sem
// escrever profundidade, desenhados depois dos opacos e sem projetar sombra.
import { DoubleSide, MeshStandardMaterial } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import orcamento from "../orcamento.json" with { type: "json" };
import { asperezaPorNome } from "../regras/cores.js";

const TRANSPARENTES = new Set(orcamento.transparentes?.materiais ?? []);
// Ordem de desenho dos transparentes: depois dos opacos (0).
export const ORDEM_DOS_TRANSPARENTES = 1;

/** Se o material é um dos transparentes do guia (pelo nome) ou veio transparente do GLB (BLEND). */
export const ehTransparente = (material) => TRANSPARENTES.has(material.name) || material.transparent === true;

/** Material no estilo v2. Se não for MeshStandardMaterial, vira um, com a cor, a textura e as cores por vértice. */
export function paraEstiloV2(material) {
  let padrao = material;
  if (!(material instanceof MeshStandardMaterial)) {
    padrao = new MeshStandardMaterial({
      name: material.name,
      color: material.color,
      map: material.map ?? null,
      vertexColors: material.vertexColors,
      transparent: material.transparent,
      opacity: material.opacity,
      side: material.side,
    });
    material.dispose();
  }
  padrao.metalness = 0;
  padrao.flatShading = false;
  const aspereza = asperezaPorNome(padrao.name);
  if (aspereza !== null) padrao.roughness = aspereza;
  if (ehTransparente(padrao)) {
    padrao.transparent = true;
    padrao.depthWrite = false;
    padrao.side = DoubleSide;
  }
  return padrao;
}

/** Prepara, no lugar, uma cena carregada: normais, materiais do guia v2 e sombras. Devolve a cena. */
export function prepararModelo(cena) {
  cena.traverse((filho) => {
    if (!filho.isMesh) return;
    if (filho.geometry.attributes.position && !filho.geometry.attributes.normal) filho.geometry.computeVertexNormals();
    filho.material = Array.isArray(filho.material) ? filho.material.map(paraEstiloV2) : paraEstiloV2(filho.material);
    const transparente = [filho.material].flat().some(ehTransparente);
    filho.castShadow = !transparente;
    filho.receiveShadow = true;
    if (transparente) filho.renderOrder = ORDEM_DOS_TRANSPARENTES;
  });
  return cena;
}

/** Lê um GLB já em memória (ArrayBuffer) e devolve a cena pronta. */
export async function lerModelo(arrayBuffer) {
  const gltf = await new GLTFLoader().parseAsync(arrayBuffer, "");
  return prepararModelo(gltf.scene);
}
