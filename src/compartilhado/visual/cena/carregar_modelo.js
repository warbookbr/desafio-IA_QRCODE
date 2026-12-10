// Carregamento cartoon dos modelos 3D (GLB do nos-modelar, em public/modelos/).
// Cada material vira MeshToonMaterial com a mesma cor, flatShading (o GLB vem
// sem normais) e um degradê de 3 faixas, o mesmo para todos os modelos. O gate
// garante peças opacas, sem textura e sem extensões; por isso só o nome, a cor,
// as cores de vértice e o lado passam para o material novo.
import { DataTexture, Mesh, MeshToonMaterial, NearestFilter, RedFormat } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Luz das três faixas: sombra, meio-tom e luz cheia.
const FAIXAS = [90, 170, 255];
let degrade = null;

/** O degradê de 3 faixas compartilhado por todos os materiais cartoon. */
export function degradeCartoon() {
  if (!degrade) {
    degrade = new DataTexture(Uint8Array.from(FAIXAS), FAIXAS.length, 1, RedFormat);
    degrade.minFilter = NearestFilter;
    degrade.magFilter = NearestFilter;
    degrade.generateMipmaps = false;
    degrade.needsUpdate = true;
  }
  return degrade;
}

function paraCartoon(material, convertidos) {
  if (!convertidos.has(material)) {
    const cartoon = new MeshToonMaterial({
      name: material.name,
      color: material.color.clone(),
      gradientMap: degradeCartoon(),
      vertexColors: material.vertexColors,
      side: material.side,
    });
    // O MeshToonMaterial não declara flatShading (o construtor recusaria), mas o
    // renderizador do Three.js lê material.flatShading de qualquer material.
    cartoon.flatShading = true;
    convertidos.set(material, cartoon);
    material.dispose();
  }
  return convertidos.get(material);
}

/** Troca, no lugar, os materiais de todas as malhas do objeto pelos cartoon. Devolve o objeto. */
export function aplicarCartoon(objeto) {
  const convertidos = new Map();
  objeto.traverse((filho) => {
    if (!(filho instanceof Mesh)) return;
    filho.material = Array.isArray(filho.material)
      ? filho.material.map((m) => paraCartoon(m, convertidos))
      : paraCartoon(filho.material, convertidos);
  });
  return objeto;
}

/** Lê um GLB já em memória (ArrayBuffer) e devolve a cena com os materiais cartoon. */
export async function lerModeloCartoon(arrayBuffer) {
  const gltf = await new GLTFLoader().parseAsync(arrayBuffer, "");
  return aplicarCartoon(gltf.scene);
}

/** Baixa um GLB (por exemplo, `${import.meta.env.BASE_URL}modelos/carrinho.glb`) e devolve a cena cartoon. */
export async function carregarModeloCartoon(url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  return aplicarCartoon(gltf.scene);
}
