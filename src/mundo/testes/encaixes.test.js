// Mundo 1, critérios 1 e 2 (dados), e Modelos 3D 2, critérios 8 e 9: um
// encaixe por peça da cena de referência do Modelar, os da casa nas âncoras
// dela, nenhuma grama dentro de construção, a escolha do GLB por nível e os
// terrenos n2 e n3 e a ala de expansão montados só aqui, em teste.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import referencia from "../dados/cena-referencia.json" with { type: "json" };
import manifesto from "../../../public/modelos/manifesto.json" with { type: "json" };
import { lerGlb } from "../../../tools/glb.mjs";
import {
  arquivosDaCena,
  arquivosDoManifesto,
  candidatosGlb,
  ehConstrucao,
  ehGrama,
  ENCAIXES,
  encaixePorId,
  encaixesDaExpansao,
  encaixesDoTerreno,
  escolherGlb,
  LOTES,
  MODELOS_DO_JOGO,
  nivelDaPeca,
  pecasDoPiorCaso,
  pegada,
  semGramaNasConstrucoes,
  sobrepoe,
} from "../regras/encaixes.js";
import { ALVOS_COM_NIVEL, OBJETOS, objetoDoAlvo } from "../regras/objetos.js";
import { temForma } from "../cena/formas.js";

const MODELOS = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "public", "modelos");
const DISPONIVEIS = arquivosDoManifesto(manifesto);

/** Âncoras de um GLB de public/modelos: nome -> { pos, rotY } (graus, giro em y). */
function ancoras(arquivo) {
  const { json } = lerGlb(readFileSync(join(MODELOS, arquivo)));
  return new Map(
    json.nodes
      .filter((no) => no.name?.startsWith("ancora-"))
      .map((no) => {
        const [, y, , w] = no.rotation ?? [0, 0, 0, 1];
        const rotY = Math.round(((2 * Math.atan2(y, w) * 180) / Math.PI + 360) % 360);
        return [no.name, { pos: no.translation ?? [0, 0, 0], rotY }];
      }),
  );
}

/** Grama dentro de construção numa lista de encaixes (vazia quando está tudo certo). */
function gramaDentro(lista) {
  const construcoes = lista.filter(ehConstrucao);
  return lista.filter(ehGrama).flatMap((g) => construcoes.filter((c) => sobrepoe(pegada(g), pegada(c))).map((c) => `${g.id} em ${c.id}`));
}

describe("encaixes da cena de referência", () => {
  it("há um encaixe por item da cena (menos a grama que cairia dentro de construção), com o mesmo id, posição, giro e tamanho", () => {
    const filtrados = new Set(referencia.itens.filter((item) => !encaixePorId(item.id)).map((item) => item.id));
    for (const id of filtrados) expect(id).toMatch(/^(grama-alta|placa)-/);
    for (const item of referencia.itens.filter((i) => !filtrados.has(i.id))) {
      const encaixe = encaixePorId(item.id);
      expect(encaixe.pos).toEqual(item.pos);
      expect(encaixe.rotY).toBe(item.rotY);
      expect(encaixe.tamanho).toEqual(item.tamanho);
      expect(encaixe.peca).toBe(item.peca);
      expect(encaixe.nivel).toBe(nivelDaPeca(item.peca));
    }
    expect(ENCAIXES).toHaveLength(referencia.itens.length - filtrados.size);
    expect(new Set(ENCAIXES.map((e) => e.id)).size).toBe(ENCAIXES.length);
  });

  it("todo alvo de objeto existe e aponta de volta para o objeto", () => {
    for (const objeto of OBJETOS) {
      for (const alvo of objeto.alvos) {
        expect(encaixePorId(alvo) ?? ["parede-interna", "piso"].includes(alvo), alvo).toBeTruthy();
        expect(objetoDoAlvo(alvo)).toBe(objeto.id);
      }
    }
    const cercas = ENCAIXES.filter((e) => e.id.startsWith("cerca-")).length;
    expect(OBJETOS.find((o) => o.id === "cerca").alvos).toHaveLength(cercas);
    expect(ALVOS_COM_NIVEL).toContain("parede-interna");
    expect(ALVOS_COM_NIVEL).not.toContain("portao");
  });
});

describe("cena n1 do Modelar (rascunho/jogo 18aa62c)", () => {
  it("usa o terreno n1 de lotes.jogador (12 por 14 m) e a casa n1, com tudo do lote dentro dele", () => {
    expect(LOTES.jogador.n1.x).toEqual([-10, 2]);
    expect(LOTES.jogador.n1.z).toEqual([-6, 8]);
    expect(encaixePorId("casa").peca).toBe("casa-jogador-n1.glb");
    expect(encaixePorId("fachada").peca).toBe("casa-jogador-fachada-n1.glb");
    expect(encaixePorId("telhado").peca).toBe("casa-jogador-telhado-n1.glb");
    expect(encaixePorId("casa-tampa-baixa").peca).toBe("casa-jogador-tampa-baixa-n1.glb");
    expect(encaixePorId("casa-tampa-alta").peca).toBe("casa-jogador-tampa-alta-n1.glb");
    expect(encaixePorId("casa-tampa")).toBeUndefined();
    for (const e of ENCAIXES.filter((x) => /^(cerca|placa(?!-a-venda)|grama-alta|portao|caminho|carro$|arbusto|movel)/.test(x.id))) {
      expect(e.pos[0], e.id).toBeGreaterThanOrEqual(-10);
      expect(e.pos[0], e.id).toBeLessThanOrEqual(2);
      expect(e.pos[2], e.id).toBeGreaterThanOrEqual(-6);
      expect(e.pos[2], e.id).toBeLessThanOrEqual(8);
    }
  });

  it("a placa À VENDA marca o terreno ao lado no n1, o de trás no n2 e sai no n3, nas posições da cena", () => {
    const placas = (nivel) => encaixesDoTerreno(nivel).filter((e) => e.peca === "placa-a-venda.glb").map((e) => [e.id, e.pos, e.rotY]);
    expect(placas(1)).toEqual([["placa-a-venda-expansao-n2", [3.4, 0.03, 6.8], 45]]);
    expect(placas(2)).toEqual([["placa-a-venda-expansao-n3", [7, 0.03, -7], 45]]);
    expect(placas(3)).toEqual([]);
  });

  it("a tampa do vão da ala tem parte baixa (até 0,6 m, fica) e alta (de 0,6 a 2,2 m, some com a fachada no corte)", () => {
    const [baixa, alta] = [encaixePorId("casa-tampa-baixa"), encaixePorId("casa-tampa-alta")];
    expect(baixa.pos[1] + baixa.tamanho[1]).toBeCloseTo(encaixePorId("fachada").pos[1]);
    expect(alta.pos[1]).toBeCloseTo(encaixePorId("fachada").pos[1]);
    expect(baixa.someCom).toBe(null);
    expect(alta.someCom).toBe("fachada");
    expect(encaixePorId("janela-3").someCom).toBe("fachada");
  });

  it("o sofá é o de verdade (sofa-n1.glb, dois lugares, 1,93 por 1,02 m) e há TV, cozinha e banheiro, sem porta no banheiro", () => {
    expect(encaixePorId("movel-sofa")).toMatchObject({ peca: "sofa-n1.glb", rotY: 270, tamanho: [1.928, 0.96, 1.02] });
    expect(encaixePorId("porta-banheiro")).toBeUndefined();
    for (const id of ["movel-tv", "movel-cozinha", "movel-banheiro"]) expect(encaixePorId(id), id).toBeDefined();
  });

  it.each([
    ["porta-entrada", "casa", "ancora-porta-entrada"],
    ["janela-1", "casa", "ancora-janela-1"],
    ["janela-2", "casa", "ancora-janela-2"],
    ["janela-3", "fachada", "ancora-janela-3"],
    ["movel-geladeira", "casa", "ancora-geladeira"],
    ["movel-fogao", "casa", "ancora-fogao"],
    ["movel-cozinha", "casa", "ancora-cozinha"],
    ["movel-mesa", "casa", "ancora-mesa"],
    ["movel-cama", "casa", "ancora-cama"],
    ["movel-sofa", "casa", "ancora-sofa"],
    ["movel-tv", "casa", "ancora-tv"],
    ["movel-banheiro", "casa", "ancora-banheiro"],
  ])("%s fica na âncora da %s (%s), na posição (2 cm) e no giro", (id, dono, ancora) => {
    const base = encaixePorId(dono);
    const achada = ancoras(base.peca).get(ancora);
    expect(achada, ancora).toBeDefined();
    const encaixe = encaixePorId(id);
    achada.pos.forEach((v, i) => expect(Math.abs(encaixe.pos[i] - (base.pos[i] + v)), `${id} eixo ${i}`).toBeLessThanOrEqual(0.02));
    expect(encaixe.rotY).toBe(achada.rotY);
  });

  it("nenhuma placa de grama nem tufo fica dentro da pegada da casa, da ala ou da garagem", () => {
    expect(gramaDentro(ENCAIXES)).toEqual([]);
    // Com a ala, a grama do lugar dela sai pelo mesmo filtro.
    expect(gramaDentro(semGramaNasConstrucoes([...ENCAIXES, ...encaixesDaExpansao(1)]))).toEqual([]);
  });

  it("o filtro por pegada tira a grama que a cena puser dentro de uma construção", () => {
    const casa = encaixePorId("casa");
    const tufo = { id: "grama-alta-x", peca: "grama-alta-a.glb", pos: [casa.pos[0], 0, casa.pos[2]], rotY: 0, tamanho: [0.4, 0.3, 0.4] };
    const placa = { id: "placa-x", peca: "patio-placa.glb", pos: [casa.pos[0] + 3, 0, casa.pos[2]], rotY: 0, tamanho: [2, 0.05, 2] };
    const longe = { ...tufo, id: "grama-alta-y", pos: [casa.pos[0] + 6, 0, casa.pos[2]] };
    expect(gramaDentro([casa, tufo, placa, longe])).toEqual(["grama-alta-x em casa", "placa-x em casa"]);
  });
});

describe("GLB por nível", () => {
  it("procura <peça>-n<nível>.glb e depois <peça>.glb", () => {
    expect(candidatosGlb("cerca.glb", 2)).toEqual(["cerca-n2.glb", "cerca.glb"]);
    expect(candidatosGlb("portao-n1.glb", 3)).toEqual(["portao-n3.glb", "portao.glb"]);
    expect(nivelDaPeca("cerca-n2.glb")).toBe(2);
    expect(nivelDaPeca("arbusto.glb")).toBe(1);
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

  // Revisão do PR #24, achado 6: o jogo não baixa o manifesto; leva só os nomes, no código.
  it("a lista dos modelos que o jogo leva no código é a dos arquivos do manifesto", () => {
    expect([...MODELOS_DO_JOGO].sort()).toEqual([...DISPONIVEIS].sort());
  });

  it("a cena n1 baixa só arquivos de nível 1 (ou sem nível), e todos estão no manifesto", () => {
    const arquivos = arquivosDaCena(1, DISPONIVEIS);
    expect(arquivos.size).toBeGreaterThan(20);
    for (const arquivo of arquivos) {
      expect(arquivo).not.toMatch(/-n[23]\.glb$/);
      expect(DISPONIVEIS.has(arquivo), arquivo).toBe(true);
    }
    expect(arquivos.has("casa-jogador-n1.glb")).toBe(true);
    expect(arquivos.has("sofa-n1.glb")).toBe(true);
  });
});

describe("terrenos n2 e n3 e a ala de expansão (dados prontos, sem botão no jogo)", () => {
  it.each([2])("o terreno n%i soma os módulos extras e tira os removidos do nível anterior", (nivel) => {
    const anterior = encaixesDoTerreno(nivel - 1);
    const atual = encaixesDoTerreno(nivel);
    const { modulos_extras: extras, modulos_removidos: removidos } = LOTES.jogador[`n${nivel}`];
    const ids = new Set(atual.map((e) => e.id));
    expect(ids.size).toBe(atual.length);
    for (const id of removidos) expect(ids.has(id), id).toBe(false);
    for (const item of extras.filter((i) => !ehGrama(i))) expect(ids.has(item.id), item.id).toBe(true);
    for (const e of anterior.filter((x) => !removidos.includes(x.id))) expect(ids.has(e.id), e.id).toBe(true);
  });

  it.each([1, 2, 3])("o terreno n%i: grama fora das construções, tudo no lote e toda peça com GLB ou forma simples", (nivel) => {
    const lista = encaixesDoTerreno(nivel);
    expect(gramaDentro(lista)).toEqual([]);
    expect(gramaDentro(semGramaNasConstrucoes([...lista, ...encaixesDaExpansao(nivel)]))).toEqual([]);
    const lote = LOTES.jogador[`n${nivel}`];
    const doLote = /^(cerca|placa(?!-a-venda)|grama-alta|portao|caminho|carro($|-n)|arbusto|movel|garagem|horta|arvore|entrada|casa|porta|janela|fachada|telhado)/;
    for (const e of lista.filter((x) => doLote.test(x.id))) {
      expect(e.pos[0], e.id).toBeGreaterThanOrEqual(lote.x[0]);
      expect(e.pos[0], e.id).toBeLessThanOrEqual(lote.x[1]);
      expect(e.pos[2], e.id).toBeGreaterThanOrEqual(lote.z[0]);
      expect(e.pos[2], e.id).toBeLessThanOrEqual(lote.z[1]);
    }
    for (const e of lista) expect(Boolean(escolherGlb(e.peca, e.nivel, DISPONIVEIS)) || temForma(e.peca), e.peca).toBe(true);
  });

  it("o terreno n2 tem a garagem, a entrada de carro e a muda; o n3, a horta e a garagem de alvenaria", () => {
    const pecas = (nivel) => [...new Set(encaixesDoTerreno(nivel).map((e) => e.peca))];
    expect(pecas(2)).toEqual(expect.arrayContaining(["garagem-n1.glb", "entrada-carro.glb", "arvore-n1.glb"]));
    expect(pecas(3)).toEqual(expect.arrayContaining(["garagem-n2.glb", "horta-n2.glb", "arvore-n2.glb"]));
  });

  it.each([1, 2, 3])("a ala de expansão n%i monta com a porta de ligação e as três janelas", (nivel) => {
    const ala = encaixesDaExpansao(nivel);
    expect(ala.map((e) => e.id).sort()).toEqual(["ala", "ala-janela-1", "ala-janela-2", "ala-janela-3", "ala-porta-ligacao"]);
    expect(ala.find((e) => e.id === "ala").peca).toBe(`ala-n${nivel}.glb`);
  });

  it("o terreno n3 é o lote completo da cena (lotes.jogador.n3.itens) com a vizinhança de fora dele, sem derivar do n2", () => {
    const { itens, x, z } = LOTES.jogador.n3;
    const ids = new Set(encaixesDoTerreno(3).map((e) => e.id));
    const fora = referencia.itens.filter((i) => i.pos[0] < x[0] || i.pos[0] > x[1] || i.pos[2] < z[0] || i.pos[2] > z[1]);
    expect(fora.map((i) => i.id)).toEqual(expect.arrayContaining(["vizinha-chique-1", "vizinha-simples", "rua-01", "carro-vizinho-1"]));
    for (const item of [...itens.filter((i) => !ehGrama(i)), ...fora]) expect(ids.has(item.id), item.id).toBe(true);
    expect(ids.size).toBe(encaixesDoTerreno(3).length);
    // Do n1 só fica a vizinhança: a casa do n3 é a da lista dele (casa-n3), não a do n1.
    expect(ids.has("casa")).toBe(false);
    expect(ids.has("casa-n3")).toBe(true);
  });

  it("o pior caso junta o terreno n3 e a ala, e cada peça entra uma vez", () => {
    const pecas = pecasDoPiorCaso();
    expect(new Set(pecas).size).toBe(pecas.length);
    expect(pecas).toEqual(expect.arrayContaining(["ala-n3.glb", "horta-n2.glb", "carro-n1.glb", "vizinha-chique-2.glb"]));
  });
});
