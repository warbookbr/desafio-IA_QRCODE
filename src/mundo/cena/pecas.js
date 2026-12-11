// Peças de montar as formas simples: caixas arredondadas, cilindros com
// chanfro, esferas e tubos, todos posicionados pela base. `juntar` funde as
// partes de mesmo material numa malha só (menos chamadas de desenho) e
// `ajustarAoTamanho` faz a forma caber exatamente no tamanho do encaixe.
import { Box3, CapsuleGeometry, Group, LatheGeometry, Mesh, SphereGeometry, Vector2, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { material } from "./materiais.js";

const comMaterial = (m) => (typeof m === "string" ? material(m) : m);

/** Caixa arredondada de tamanho [l, a, p], com a base no ponto [x, y, z]. */
export function bloco(cor, [l, a, p], [x, y, z] = [0, 0, 0], raio = 0.04) {
  const r = Math.max(0.001, Math.min(raio, l / 2 - 0.001, a / 2 - 0.001, p / 2 - 0.001));
  const malha = new Mesh(new RoundedBoxGeometry(l, a, p, 2, r), comMaterial(cor));
  malha.position.set(x, y + a / 2, z);
  return malha;
}

/** Cilindro de pé, com as bordas de cima e de baixo chanfradas, base em [x, y, z]. */
export function cilindro(cor, raio, altura, [x, y, z] = [0, 0, 0], { lados = 16, chanfro = 0.03 } = {}) {
  const c = Math.min(chanfro, raio / 2, altura / 2);
  const perfil = [
    new Vector2(0, 0),
    new Vector2(raio - c, 0),
    new Vector2(raio, c),
    new Vector2(raio, altura - c),
    new Vector2(raio - c, altura),
    new Vector2(0, altura),
  ];
  const malha = new Mesh(new LatheGeometry(perfil, lados), comMaterial(cor));
  malha.position.set(x, y, z);
  return malha;
}

/** Esfera (ou elipsoide, com `escala`) com o centro em [x, y, z]. */
export function esfera(cor, raio, [x, y, z] = [0, 0, 0], escala = [1, 1, 1], detalhe = 12) {
  const malha = new Mesh(new SphereGeometry(raio, detalhe + 4, detalhe), comMaterial(cor));
  malha.position.set(x, y, z);
  malha.scale.set(...escala);
  return malha;
}

/** Tubo de seção redonda (cápsula) de um ponto a outro. */
export function tubo(cor, de, para, raio) {
  const a = new Vector3(...de);
  const b = new Vector3(...para);
  const direcao = b.clone().sub(a);
  const malha = new Mesh(new CapsuleGeometry(raio, Math.max(0.001, direcao.length()), 3, 8), comMaterial(cor));
  malha.position.copy(a.clone().add(b).multiplyScalar(0.5));
  malha.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direcao.normalize());
  return malha;
}

/** Grupo com as partes, girado em y (graus) e posto em [x, y, z]. */
export function grupo(partes, { pos = [0, 0, 0], rotY = 0, nome = "" } = {}) {
  const g = new Group();
  g.name = nome;
  g.add(...partes.filter(Boolean));
  g.position.set(...pos);
  g.rotation.y = (rotY * Math.PI) / 180;
  return g;
}

/** Funde as malhas de mesmo material de um objeto: um Group com uma malha por material. */
export function juntar(objeto) {
  objeto.updateMatrixWorld(true);
  const raiz = objeto.matrixWorld.clone().invert();
  const porMaterial = new Map();
  objeto.traverse((filho) => {
    if (!filho.isMesh) return;
    let geometria = filho.geometry.index ? filho.geometry.toNonIndexed() : filho.geometry.clone();
    for (const nome of Object.keys(geometria.attributes)) if (nome !== "position" && nome !== "normal") geometria.deleteAttribute(nome);
    geometria = geometria.applyMatrix4(raiz.clone().multiply(filho.matrixWorld));
    if (!porMaterial.has(filho.material)) porMaterial.set(filho.material, []);
    porMaterial.get(filho.material).push(geometria);
  });
  const fundido = new Group();
  for (const [m, geometrias] of porMaterial) {
    const malha = new Mesh(mergeGeometries(geometrias), m);
    malha.name = m.name;
    fundido.add(malha);
    for (const g of geometrias) g.dispose();
  }
  return fundido;
}

/**
 * Escala e move o objeto para a caixa envolvente dele ser exatamente
 * [l, a, p], com o centro da pegada na origem e a base em y = 0.
 */
export function ajustarAoTamanho(objeto, [l, a, p]) {
  objeto.position.set(0, 0, 0);
  objeto.scale.set(1, 1, 1);
  objeto.updateMatrixWorld(true);
  const caixa = new Box3().setFromObject(objeto);
  const tamanho = caixa.getSize(new Vector3());
  const escala = [l / tamanho.x, a / tamanho.y, p / tamanho.z].map((e) => (Number.isFinite(e) && e > 0 ? e : 1));
  objeto.scale.set(...escala);
  const centro = caixa.getCenter(new Vector3());
  objeto.position.set(-centro.x * escala[0], -caixa.min.y * escala[1], -centro.z * escala[2]);
  return objeto;
}
