// Divisórias do banheiro (parede-translucida, decisão 005): tocar nelas abre
// "Paredes de dentro", como as muretas de antes, e elas ficam translúcidas
// em todos os níveis da parede interna, sem virar creme opaco.
import { describe, expect, it } from "vitest";
import { lerModelo } from "../../compartilhado/visual/cena/carregar_modelo.js";
import { criarGlb } from "../../compartilhado/visual/testes/glb_minimo.js";
import { corPorNome, hexParaLinear } from "../../compartilhado/visual/regras/cores.js";
import { aplicarNiveisDeMaterial } from "../cena/materiais.js";
import { alvoDoMaterial, objetoDoAlvo, objetoPorId } from "../regras/objetos.js";

describe("toque na divisória do banheiro", () => {
  it("a parede translúcida abre as Paredes de dentro; parede-interna e piso seguem como alvos; outro material não", () => {
    expect(alvoDoMaterial("parede-translucida")).toBe("parede-interna");
    expect(objetoPorId(objetoDoAlvo(alvoDoMaterial("parede-translucida"))).nome).toBe("Paredes de dentro");
    expect(alvoDoMaterial("parede-interna")).toBe("parede-interna");
    expect(alvoDoMaterial("piso")).toBe("piso");
    expect(alvoDoMaterial("creme")).toBeNull();
  });
});

describe("cor da divisória por nível", () => {
  it.each([1, 2, 3])("no nível %i da parede interna ela continua translúcida (0,3) e na cor dela", async (nivel) => {
    const glb = criarGlb({
      cor: [...hexParaLinear(corPorNome("parede-translucida")), 0.3],
      nomeMaterial: "parede-translucida",
      ajustarJson: (json) => Object.assign(json.materials[0], { alphaMode: "BLEND", doubleSided: true }),
    });
    const modelo = await lerModelo(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength));
    let malha;
    modelo.traverse((o) => (malha ??= o.isMesh ? o : undefined));
    const antes = malha.material.color.getHex();
    aplicarNiveisDeMaterial(modelo, { "parede-interna": nivel, piso: nivel });
    expect(malha.material).toMatchObject({ transparent: true, opacity: 0.3 });
    expect(malha.material.color.getHex()).toBe(antes);
  });
});
