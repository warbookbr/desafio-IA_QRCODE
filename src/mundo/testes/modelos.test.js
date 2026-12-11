// Mundo 1, critério 2 (troca pelo GLB): com um GLB falso no manifesto, o
// encaixe troca a forma simples pelo modelo no mesmo lugar e giro, com os
// materiais do guia v2; sem arquivo, fica a forma simples.
import { MeshStandardMaterial } from "three";
import { describe, expect, it, vi } from "vitest";
import { criarGlb } from "../../compartilhado/visual/testes/glb_minimo.js";
import { criarEncaixe } from "../cena/formas.js";
import { criarCarregador, montarConteudo } from "../cena/modelos.js";
import { arquivosDoManifesto, encaixePorId } from "../regras/encaixes.js";
import { aspereza, cor } from "../regras/paleta.js";

const glbFalso = (nomeDoMaterial) => {
  const bytes = criarGlb({ triangulos: 2, ajustarJson: (json) => (json.materials[0].name = nomeDoMaterial) });
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
};

const MANIFESTO = { versao: 1, pecas: [{ peca: "jogo-cerca-n2" }, { peca: "jogo-carro-n1" }, { peca: "jogo-casa-jogador" }] };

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
    for (const [id, nivel, arquivo] of [["cerca-direita-x2-m3p5", 2, "cerca-n2.glb"], ["carro", 1, "carro-n1.glb"]]) {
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
    for (const [id, nivel] of [["cerca-direita-x2-m3p5", 1], ["movel-geladeira", 2], ["portao", 1]]) {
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
    for (const id of ["cerca-fundo-m9p5-zm6", "cerca-fundo-m8p5-zm6"]) {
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
    expect(`#${malhas(grupo)[0].material.color.getHexString().toUpperCase()}`).toBe(cor("branco-quente"));
  });

  it("se o GLB falha, fica a forma simples", async () => {
    const encaixe = encaixePorId("carro");
    const grupo = criarEncaixe(encaixe);
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fonte = await montarConteudo(grupo, encaixe, 1, { disponiveis: new Set(["carro-n1.glb"]), carregar: async () => Promise.reject(new Error("falhou")) });
    expect(fonte).toBe("forma-simples");
    expect(grupo.children[0].name).toBe("forma-simples");
    aviso.mockRestore();
  });
});

describe("troca pelo GLB: pedidos, descarte e conferências", () => {
  it("dois pedidos no mesmo encaixe: vale o último, mesmo se o primeiro chegar depois", async () => {
    let soltarN2;
    const buscar = (arquivo) => (arquivo === "geladeira-n2.glb" ? new Promise((r) => (soltarN2 = () => r(glbFalso("branco")))) : Promise.resolve(glbFalso("branco")));
    const carregar = criarCarregador(buscar);
    const disponiveis = new Set(["geladeira-n2.glb", "geladeira-n3.glb"]);
    const encaixe = encaixePorId("movel-geladeira");
    const grupo = criarEncaixe(encaixe, 1);
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const primeiro = montarConteudo(grupo, encaixe, 2, { disponiveis, carregar });
    const segundo = montarConteudo(grupo, encaixe, 3, { disponiveis, carregar });
    expect(await segundo).toBe("geladeira-n3.glb");
    soltarN2();
    expect(await primeiro).toBe(null);
    expect(grupo.userData.nivel).toBe(3);
    expect(grupo.userData.fonte).toBe("geladeira-n3.glb");
    expect(grupo.children).toHaveLength(1);
    aviso.mockRestore();
  });

  it("trocar um encaixe não descarta a geometria guardada que outro encaixe ainda usa", async () => {
    const { carregar, disponiveis } = preparar();
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const [a, b] = ["cerca-fundo-m9p5-zm6", "cerca-fundo-m8p5-zm6"].map((id) => [encaixePorId(id), criarEncaixe(encaixePorId(id), 2)]);
    await montarConteudo(a[1], a[0], 2, { disponiveis, carregar });
    await montarConteudo(b[1], b[0], 2, { disponiveis, carregar });
    const geometriaDeB = malhas(b[1])[0].geometry;
    const descartada = vi.fn();
    geometriaDeB.addEventListener("dispose", descartada);
    const materialDeA = malhas(a[1])[0].material;
    const materialDescartado = vi.fn();
    materialDeA.addEventListener("dispose", materialDescartado);
    await montarConteudo(a[1], a[0], 1, { disponiveis, carregar });
    expect(descartada).not.toHaveBeenCalled();
    expect(materialDescartado).toHaveBeenCalled();
    aviso.mockRestore();
  });

  it("um GLB com outro tamanho que o encaixe gera um aviso (uma vez por arquivo)", async () => {
    const { carregar, disponiveis } = preparar();
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const id of ["cerca-fundo-m9p5-zm6", "cerca-fundo-m8p5-zm6"]) await montarConteudo(criarEncaixe(encaixePorId(id), 2), encaixePorId(id), 2, { disponiveis, carregar });
    const doTamanho = aviso.mock.calls.filter(([texto]) => /tamanho/.test(texto));
    expect(doTamanho).toHaveLength(1);
    expect(doTamanho[0][0]).toMatch(/cerca-n2\.glb/);
    aviso.mockRestore();
  });

  // Revisão do PR #24, achado 8: um pedido por arquivo enquanto a falha é lembrada.
  it("se a busca falha, a falha fica lembrada (sem novo pedido) até esquecerFalhas, e aí o arquivo é pedido de novo", async () => {
    let vezes = 0;
    const carregar = criarCarregador(async () => {
      vezes += 1;
      if (vezes === 1) throw new Error("rede");
      return glbFalso("madeira");
    });
    await expect(carregar("carro-n1.glb")).rejects.toThrow("rede");
    await expect(carregar("carro-n1.glb")).rejects.toThrow("rede");
    expect(vezes).toBe(1);
    carregar.esquecerFalhas();
    await expect(carregar("carro-n1.glb")).resolves.toBeDefined();
    expect(vezes).toBe(2);
  });

  // Revisão do PR #24, achado 7: o cache solta o arquivo quando o último encaixe larga dele.
  it("o arquivo sai do cache, com a geometria descartada, quando o último encaixe que o usa troca de arquivo", async () => {
    const { carregar, disponiveis } = preparar();
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const [a, b] = ["cerca-fundo-m9p5-zm6", "cerca-fundo-m8p5-zm6"].map((id) => [encaixePorId(id), criarEncaixe(encaixePorId(id), 2)]);
    await montarConteudo(a[1], a[0], 2, { disponiveis, carregar });
    await montarConteudo(b[1], b[0], 2, { disponiveis, carregar });
    const geometria = malhas(a[1])[0].geometry;
    const descartada = vi.fn();
    geometria.addEventListener("dispose", descartada);
    await montarConteudo(a[1], a[0], 1, { disponiveis, carregar });
    expect(carregar.emCache()).toEqual(["cerca-n2.glb"]);
    expect(descartada).not.toHaveBeenCalled();
    await montarConteudo(b[1], b[0], 1, { disponiveis, carregar });
    expect(carregar.emCache()).toEqual([]);
    expect(descartada).toHaveBeenCalled();
    aviso.mockRestore();
  });

  it("descartarTudo esvazia o cache, descarta as geometrias e recusa pedidos novos", async () => {
    const { carregar, buscar } = preparar();
    const modelo = await carregar("carro-n1.glb");
    const descartada = vi.fn();
    malhas(modelo)[0].geometry.addEventListener("dispose", descartada);
    carregar.descartarTudo();
    await Promise.resolve();
    expect(descartada).toHaveBeenCalled();
    expect(carregar.emCache()).toEqual([]);
    await expect(carregar("carro-n1.glb")).rejects.toThrow(/descartado/);
    expect(buscar).toHaveBeenCalledTimes(1);
  });
});
