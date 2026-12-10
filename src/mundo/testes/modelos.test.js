// Mundo 1, critério 2 (troca pelo GLB): com um GLB falso no manifesto, o
// encaixe troca a forma simples pelo modelo no mesmo lugar e giro, com os
// materiais do guia v2; sem arquivo, fica a forma simples.
import { MeshStandardMaterial } from "three";
import { describe, expect, it, vi } from "vitest";
import { criarGlb } from "../../compartilhado/visual/testes/glb_minimo.js";
import { criarEncaixe } from "../cena/formas.js";
import { criarCarregador, montarConteudo } from "../cena/modelos.js";
import { arquivosDoManifesto, encaixePorId } from "../regras/encaixes.js";
import { aspereza } from "../regras/paleta.js";

const glbFalso = (nomeDoMaterial) => {
  const bytes = criarGlb({ triangulos: 2, ajustarJson: (json) => (json.materials[0].name = nomeDoMaterial) });
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
};

const MANIFESTO = { versao: 1, pecas: [{ peca: "jogo-cerca-n2" }, { peca: "jogo-carro-velho" }, { peca: "jogo-casa-jogador" }] };

function preparar() {
  const buscar = vi.fn(async (arquivo) => glbFalso(arquivo.startsWith("casa") ? "parede-interna" : "madeira"));
  return { buscar, carregar: criarCarregador(buscar), disponiveis: arquivosDoManifesto(MANIFESTO) };
}

const malhas = (objeto) => {
  const lista = [];
  objeto.traverse((f) => f.isMesh && lista.push(f));
  return lista;
};

describe("troca pelo GLB", () => {
  it("a cerca de nível 2 e o carro trocam pelo GLB no mesmo lugar e giro", async () => {
    const { carregar, disponiveis } = preparar();
    for (const [id, nivel, arquivo] of [["cerca-direita-03", 2, "cerca-n2.glb"], ["carro", 1, "carro-velho.glb"]]) {
      const encaixe = encaixePorId(id);
      const grupo = criarEncaixe(encaixe, nivel);
      const fonte = await montarConteudo(grupo, encaixe, nivel, { disponiveis, carregar });
      expect(fonte).toBe(arquivo);
      expect(grupo.children).toHaveLength(1);
      expect(grupo.children[0].name).toBe("modelo");
      expect(grupo.getObjectByName("forma-simples")).toBeUndefined();
      expect(grupo.position.toArray()).toEqual(encaixe.pos);
      expect(grupo.rotation.y).toBeCloseTo((encaixe.rotY * Math.PI) / 180, 9);
      for (const malha of malhas(grupo)) {
        expect(malha.material).toBeInstanceOf(MeshStandardMaterial);
        expect(malha.material.metalness).toBe(0);
        expect(malha.material.roughness).toBe(aspereza("madeira"));
        expect(malha.geometry.attributes.normal).toBeDefined();
      }
    }
  });

  it("a cerca de nível 1 e as peças sem arquivo ficam com a forma simples", async () => {
    const { carregar, disponiveis, buscar } = preparar();
    for (const [id, nivel] of [["cerca-direita-03", 1], ["geladeira", 2], ["portao", 1]]) {
      const encaixe = encaixePorId(id);
      const grupo = criarEncaixe(encaixe, nivel);
      expect(await montarConteudo(grupo, encaixe, nivel, { disponiveis, carregar })).toBe("forma-simples");
      expect(grupo.children[0].name).toBe("forma-simples");
    }
    expect(buscar).not.toHaveBeenCalled();
  });

  it("cada arquivo é lido uma vez e cada encaixe ganha materiais próprios", async () => {
    const { carregar, disponiveis, buscar } = preparar();
    const grupos = [];
    for (const id of ["cerca-fundo-01", "cerca-fundo-02"]) {
      const encaixe = encaixePorId(id);
      const grupo = criarEncaixe(encaixe, 2);
      await montarConteudo(grupo, encaixe, 2, { disponiveis, carregar });
      grupos.push(grupo);
    }
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(malhas(grupos[0])[0].material).not.toBe(malhas(grupos[1])[0].material);
  });

  it("a parede interna do GLB da casa recebe a cor do nível", async () => {
    const { carregar, disponiveis } = preparar();
    const encaixe = encaixePorId("casa");
    const grupo = criarEncaixe(encaixe);
    await montarConteudo(grupo, encaixe, 1, { disponiveis, carregar, niveis: { "parede-interna": 2 } });
    expect(`#${malhas(grupo)[0].material.color.getHexString().toUpperCase()}`).toBe("#F5F2EB");
  });

  it("se o GLB falha, fica a forma simples", async () => {
    const encaixe = encaixePorId("carro");
    const grupo = criarEncaixe(encaixe);
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fonte = await montarConteudo(grupo, encaixe, 1, { disponiveis: new Set(["carro-velho.glb"]), carregar: async () => Promise.reject(new Error("falhou")) });
    expect(fonte).toBe("forma-simples");
    expect(grupo.children[0].name).toBe("forma-simples");
    aviso.mockRestore();
  });
});
