// Modelos 3D 2, critério 6 (carregamento no guia v2): cada material vira
// MeshStandardMaterial com a cor original, metal zero e a aspereza da paleta
// pelo nome, sem flatShading; as normais são calculadas na carga quando o GLB
// não as traz; os transparentes (tela de sombreamento, plástico de estufa e
// parede translúcida do banheiro, BLEND)
// ficam dos dois lados, sem escrever profundidade, depois dos opacos e sem
// projetar sombra. Roda no Node.
import { describe, expect, it, vi } from "vitest";
import { BufferGeometry, DoubleSide, FrontSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Texture } from "three";
import { lerModelo, paraEstiloV2, prepararModelo } from "../cena/carregar_modelo.js";
import { asperezaPorNome, corPorNome, hexParaLinear } from "../regras/cores.js";
import { criarGlb } from "./glb_minimo.js";

const buffer = (glb) => glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength);
const linear = (nome, alfa = 1) => [...hexParaLinear(corPorNome(nome)), alfa];
const malhas = (cena) => {
  const lista = [];
  cena.traverse((objeto) => objeto instanceof Mesh && lista.push(objeto));
  return lista;
};
const hex = (material) => `#${material.color.getHexString().toUpperCase()}`;

describe("carregamento no guia v2", () => {
  it("MeshStandardMaterial com a cor, metal zero e a aspereza da paleta, sem flatShading", async () => {
    const cena = await lerModelo(buffer(criarGlb({ triangulos: 3, cor: linear("telha"), ancoras: ["ancora-base"] })));
    const [malha] = malhas(cena);
    expect(malha.material).toBeInstanceOf(MeshStandardMaterial);
    expect(malha.material.name).toBe("telha");
    expect(hex(malha.material)).toBe(corPorNome("telha"));
    expect(malha.material.metalness).toBe(0);
    expect(malha.material.roughness).toBe(asperezaPorNome("telha"));
    expect(malha.material.flatShading).toBe(false);
    expect(malha.castShadow).toBe(true);
    expect(malha.receiveShadow).toBe(true);
    expect(cena.getObjectByName("ancora-base")).toBeDefined();
  });

  it("calcula as normais quando o GLB vem sem elas, e mantém as que vêm", async () => {
    const [sem] = malhas(await lerModelo(buffer(criarGlb({ triangulos: 2, cor: linear("folha") }))));
    expect(sem.geometry.attributes.normal).toBeDefined();
    expect(sem.geometry.attributes.normal.count).toBe(sem.geometry.attributes.position.count);
    const [com] = malhas(await lerModelo(buffer(criarGlb({ triangulos: 2, cor: linear("folha"), normais: true }))));
    expect(com.geometry.attributes.normal.getY(0)).toBe(1);
  });

  it.each([
    ["tela-sombreamento", 0.55],
    ["plastico-estufa", 0.6],
    ["parede-translucida", 0.3],
  ])("%s em BLEND: transparente, dos dois lados, sem escrever profundidade, depois dos opacos e sem projetar sombra", async (nome, alfa) => {
    const glb = criarGlb({
      cor: linear("branco-quente", alfa),
      nomeMaterial: nome,
      ajustarJson: (json) => Object.assign(json.materials[0], { alphaMode: "BLEND", doubleSided: true }),
    });
    const [malha] = malhas(await lerModelo(buffer(glb)));
    expect(malha.material).toMatchObject({ transparent: true, depthWrite: false, side: DoubleSide });
    expect(malha.material.opacity).toBeCloseTo(alfa, 5);
    expect(malha.renderOrder).toBeGreaterThan(0);
    expect(malha.castShadow).toBe(false);
    expect(malha.receiveShadow).toBe(true);
  });

  it("um material opaco não fica transparente nem muda de lado", async () => {
    const [malha] = malhas(await lerModelo(buffer(criarGlb({ cor: linear("madeira") }))));
    expect(malha.material).toMatchObject({ transparent: false, depthWrite: true, side: FrontSide });
    expect(malha.renderOrder).toBe(0);
  });

  it("material que não é MeshStandardMaterial vira um, com a textura e as cores por vértice", () => {
    const mapa = new Texture();
    const antigo = new MeshBasicMaterial({ name: "madeira", map: mapa, vertexColors: true });
    const descartado = vi.fn();
    antigo.addEventListener("dispose", descartado);
    const novo = paraEstiloV2(antigo);
    expect(novo).toBeInstanceOf(MeshStandardMaterial);
    expect(novo.map).toBe(mapa);
    expect(novo.vertexColors).toBe(true);
    expect(novo.metalness).toBe(0);
    expect(novo.roughness).toBe(asperezaPorNome("madeira"));
    expect(descartado).toHaveBeenCalled();
  });

  it("prepara uma cena já montada (lista de materiais na mesma ordem)", () => {
    const malha = new Mesh(new BufferGeometry(), [new MeshStandardMaterial({ name: "folha" }), new MeshStandardMaterial({ name: "carvao" })]);
    prepararModelo(new Group().add(malha));
    expect(malha.material.map((m) => m.roughness)).toEqual([asperezaPorNome("folha"), asperezaPorNome("carvao")]);
  });
});
