// Modelos 3D 1, critério 8 (Carregamento cartoon): ao carregar um GLB válido,
// cada material vira MeshToonMaterial com a cor original, flatShading e o
// mesmo degradê de 3 faixas, compartilhado entre os modelos. Roda no Node.
import { describe, expect, it } from "vitest";
import { Mesh, MeshStandardMaterial, MeshToonMaterial, NearestFilter } from "three";
import { degradeCartoon, lerModeloCartoon } from "../cena/carregar_modelo.js";
import { hexParaLinear, PALETA } from "../regras/cores.js";
import { criarGlb } from "./glb_minimo.js";

const buffer = (glb) => glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength);
const malhas = (cena) => {
  const lista = [];
  cena.traverse((objeto) => objeto instanceof Mesh && lista.push(objeto));
  return lista;
};

describe("carregamento cartoon", () => {
  it("troca o material por MeshToonMaterial com a cor original e flatShading", async () => {
    const cor = PALETA[9];
    const cena = await lerModeloCartoon(buffer(criarGlb({ triangulos: 3, cor: [...hexParaLinear(cor.cor), 1], ancoras: ["ancora-base"] })));
    const [malha] = malhas(cena);
    expect(malha.material).toBeInstanceOf(MeshToonMaterial);
    expect(malha.material).not.toBeInstanceOf(MeshStandardMaterial);
    expect(`#${malha.material.color.getHexString().toUpperCase()}`).toBe(cor.cor);
    expect(malha.material.flatShading).toBe(true);
    expect(cena.getObjectByName("ancora-base")).toBeDefined();
  });

  it("o degradê tem 3 faixas, sem interpolar, e é o mesmo entre modelos", async () => {
    const cor = [...hexParaLinear(PALETA[3].cor), 1];
    const [a] = malhas(await lerModeloCartoon(buffer(criarGlb({ cor }))));
    const [b] = malhas(await lerModeloCartoon(buffer(criarGlb({ cor, triangulos: 2 }))));
    const degrade = degradeCartoon();
    expect(a.material.gradientMap).toBe(degrade);
    expect(b.material.gradientMap).toBe(degrade);
    expect(degrade.image.width).toBe(3);
    expect(new Set(degrade.image.data).size).toBe(3);
    expect(degrade.magFilter).toBe(NearestFilter);
    expect(degrade.minFilter).toBe(NearestFilter);
  });

  it("mantém as cores de vértice ligadas quando o GLB as traz", async () => {
    const cena = await lerModeloCartoon(buffer(criarGlb({ cor: [1, 1, 1, 1], coresVertice: [hexParaLinear(PALETA[1].cor)] })));
    expect(malhas(cena)[0].material.vertexColors).toBe(true);
  });
});
