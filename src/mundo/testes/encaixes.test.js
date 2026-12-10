// Mundo 1, critérios 1 e 2 (dados): um encaixe por peça da cena de referência,
// o interior dentro da casa, e a escolha do GLB por nível.
import { describe, expect, it } from "vitest";
import referencia from "../dados/cena-referencia.json" with { type: "json" };
import interior from "../dados/casa-interior.json" with { type: "json" };
import { arquivosDoManifesto, candidatosGlb, ENCAIXE_DA_CASA, ENCAIXES, encaixePorId, escolherGlb } from "../regras/encaixes.js";
import { ALVOS_COM_NIVEL, OBJETOS, objetoDoAlvo } from "../regras/objetos.js";

describe("encaixes da cena de referência", () => {
  it("há um encaixe por item do arquivo, com o mesmo id, posição, giro e tamanho", () => {
    for (const item of referencia.itens) {
      const encaixe = encaixePorId(item.id);
      expect(encaixe, item.id).toBeDefined();
      expect(encaixe.pos).toEqual(item.pos);
      expect(encaixe.rotY).toBe(item.rotY);
      expect(encaixe.tamanho).toEqual(item.tamanho);
      expect(encaixe.peca).toBe(item.peca);
    }
    expect(ENCAIXES).toHaveLength(referencia.itens.length + interior.itens.length);
    expect(new Set(ENCAIXES.map((e) => e.id)).size).toBe(ENCAIXES.length);
  });

  it("o interior provisório fica dentro da pegada da casa", () => {
    const [cx, , cz] = ENCAIXE_DA_CASA.pos;
    const [lx, , lz] = ENCAIXE_DA_CASA.tamanho;
    for (const item of interior.itens) {
      const encaixe = encaixePorId(item.id);
      const giro = (encaixe.rotY * Math.PI) / 180;
      const meiaX = (Math.abs(Math.cos(giro)) * item.tamanho[0] + Math.abs(Math.sin(giro)) * item.tamanho[2]) / 2;
      const meiaZ = (Math.abs(Math.sin(giro)) * item.tamanho[0] + Math.abs(Math.cos(giro)) * item.tamanho[2]) / 2;
      expect(encaixe.pos[0] - meiaX, item.id).toBeGreaterThanOrEqual(cx - lx / 2 - 1e-6);
      expect(encaixe.pos[0] + meiaX, item.id).toBeLessThanOrEqual(cx + lx / 2 + 1e-6);
      expect(encaixe.pos[2] - meiaZ, item.id).toBeGreaterThanOrEqual(cz - lz / 2 - 1e-6);
      expect(encaixe.pos[2] + meiaZ, item.id).toBeLessThanOrEqual(cz + lz / 2 + 1e-6);
    }
  });

  it("todo alvo de objeto existe e aponta de volta para o objeto", () => {
    for (const objeto of OBJETOS) {
      for (const alvo of objeto.alvos) {
        expect(encaixePorId(alvo) ?? ["parede-interna", "piso"].includes(alvo), alvo).toBeTruthy();
        expect(objetoDoAlvo(alvo)).toBe(objeto.id);
      }
    }
    const cercas = referencia.itens.filter((i) => i.id.startsWith("cerca-")).length;
    expect(OBJETOS.find((o) => o.id === "cerca").alvos).toHaveLength(cercas);
    expect(ALVOS_COM_NIVEL).toContain("parede-interna");
    expect(ALVOS_COM_NIVEL).not.toContain("portao");
  });
});

describe("GLB por nível", () => {
  it("procura <peça>-n<nível>.glb e depois <peça>.glb", () => {
    expect(candidatosGlb("cerca.glb", 2)).toEqual(["cerca-n2.glb", "cerca.glb"]);
    expect(candidatosGlb("portao-n1.glb", 3)).toEqual(["portao-n3.glb", "portao.glb"]);
  });

  it("lê os nomes do manifesto de entrega", () => {
    const disponiveis = arquivosDoManifesto({ pecas: [{ peca: "jogo-cerca-n2" }, { peca: "jogo-x/carro" }, { peca: "outra", arquivo: "rua.glb" }] });
    expect([...disponiveis].sort()).toEqual(["carro.glb", "cerca-n2.glb", "rua.glb"]);
    expect(arquivosDoManifesto(null).size).toBe(0);
  });

  it("escolhe o do nível, senão o genérico, senão nenhum", () => {
    const disponiveis = new Set(["cerca-n2.glb", "carro.glb"]);
    expect(escolherGlb("cerca.glb", 2, disponiveis)).toBe("cerca-n2.glb");
    expect(escolherGlb("cerca.glb", 1, disponiveis)).toBeNull();
    expect(escolherGlb("carro-velho.glb", 1, new Set(["carro-velho.glb"]))).toBe("carro-velho.glb");
    expect(escolherGlb("rua.glb", 3, disponiveis)).toBeNull();
  });
});
