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
import { caixaDoGlb, lerGlb } from "../../../tools/glb.mjs";
import orcamento from "../../compartilhado/visual/orcamento.json" with { type: "json" };
import { arquivosDaCena, encaixesDaExpansao, encaixesDoTerreno, LOTES, pecasDoPiorCaso } from "../regras/terrenos.js";
import {
  arquivosDoManifesto,
  candidatosGlb,
  ehConstrucao,
  ehGrama,
  ENCAIXES,
  encaixePorId,
  escolherGlb,
  MODELOS_DO_JOGO,
  nivelDaPeca,
  pegada,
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
  it("há um encaixe por item da cena (menos a grama que cairia dentro de construção), com o id estável, posição, giro e tamanho", () => {
    const porIdDaCena = new Map(ENCAIXES.map((e) => [e.idDaCena, e]));
    const filtrados = new Set(referencia.itens.filter((item) => !porIdDaCena.has(item.id)).map((item) => item.id));
    for (const id of filtrados) expect(id).toMatch(/^(grama-alta|placa)-/);
    for (const item of referencia.itens.filter((i) => !filtrados.has(i.id))) {
      const encaixe = porIdDaCena.get(item.id);
      expect(encaixe.id).toBe(item.id === "placa-a-venda-expansao-n2" ? "placa-a-venda" : item.id);
      expect(encaixe.pos).toEqual(item.pos);
      expect(encaixe.rotY).toBe(item.rotY);
      expect(encaixe.tamanho).toEqual(item.tamanho);
      expect(encaixe.peca).toBe(item.peca === "patio-placa.glb" ? "patio-placa-lisa.glb" : item.peca);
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

describe("cena n1 do Modelar (rascunho/jogo 63bcb6e)", () => {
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
    expect(placas(1)).toEqual([["placa-a-venda", [3.4, 0.03, 6.8], 45]]);
    expect(placas(2)).toEqual([["placa-a-venda", [7, 0.03, -7], 45]]);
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

  it("o interior aprovado no Modelar: a mesa girada 90 graus no piso livre e o micro-ondas sobre a bancada da cozinha", () => {
    const casa = encaixePorId("casa");
    const mesa = encaixePorId("movel-mesa");
    expect(mesa.rotY).toBe(90);
    expect(mesa.pos.map((v, i) => Number((v - casa.pos[i]).toFixed(2)))).toEqual([-0.2, 0.1, -0.6]);
    const micro = encaixePorId("movel-micro-ondas");
    expect(micro).toMatchObject({ peca: "micro-ondas.glb", rotY: 0, tamanho: [0.504, 0.3, 0.366] });
    expect(micro.pos.map((v, i) => Number((v - casa.pos[i]).toFixed(2)))).toEqual([1.1, 1.12, -2.21]);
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
    ["movel-micro-ondas", "casa", "ancora-micro-ondas"],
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
  });

  // Revisão do PR #24, achado 3: o n1 da decisão 003 não tem horta, árvore nem garagem.
  it("o terreno n1 do jogo não tem horta, árvore nem garagem (nem a ala)", () => {
    for (const lista of [ENCAIXES, encaixesDoTerreno(1)]) {
      const proibidas = lista.filter((e) => /^(horta|arvore|garagem|ala)(-|\.)/.test(e.peca) || /^(horta|arvore|garagem|ala)($|-)/.test(e.id));
      expect(proibidas.map((e) => e.id)).toEqual([]);
    }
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
    expect(new Set(atual.map((e) => e.id)).size).toBe(atual.length);
    // A conta é pelos ids da cena do Modelar (o id do jogo é estável entre terrenos).
    const ids = new Set(atual.map((e) => e.idDaCena));
    for (const id of removidos) expect(ids.has(id), id).toBe(false);
    for (const item of extras.filter((i) => !ehGrama(i))) expect(ids.has(item.id), item.id).toBe(true);
    for (const e of anterior.filter((x) => !removidos.includes(x.idDaCena))) expect(ids.has(e.idDaCena), e.idDaCena).toBe(true);
  });

  it.each([1, 2, 3])("o terreno n%i: grama fora das construções, tudo no lote e toda peça com GLB ou forma simples", (nivel) => {
    const lista = encaixesDoTerreno(nivel);
    expect(gramaDentro(lista)).toEqual([]);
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
    const ids = new Set(encaixesDoTerreno(3).map((e) => e.idDaCena));
    const fora = referencia.itens.filter((i) => i.pos[0] < x[0] || i.pos[0] > x[1] || i.pos[2] < z[0] || i.pos[2] > z[1]);
    expect(fora.map((i) => i.id)).toEqual(expect.arrayContaining(["vizinha-chique-1", "vizinha-simples", "rua-01", "carro-vizinho-1"]));
    for (const item of [...itens.filter((i) => !ehGrama(i)), ...fora]) expect(ids.has(item.id), item.id).toBe(true);
    expect(ids.size).toBe(encaixesDoTerreno(3).length);
    // Do n1 só fica a vizinhança: a casa do n3 é a da lista dele (casa-n3 na cena), não a do n1.
    expect(ids.has("casa")).toBe(false);
    expect(ids.has("casa-n3")).toBe(true);
    expect(encaixesDoTerreno(3).find((e) => e.idDaCena === "casa-n3")).toMatchObject({ id: "casa", peca: "casa-jogador-n2.glb" });
  });

  // Revisão do PR #24, achado 9: o id é do encaixe e do bem; o terreno não entra nele.
  it.each([1, 2, 3])("no terreno n%i, o carro, o portão de carro, a casa, a garagem e a placa À VENDA têm ids estáveis", (nivel) => {
    const lista = encaixesDoTerreno(nivel);
    const idDe = (regra) => lista.filter((e) => regra.test(e.peca)).map((e) => e.id);
    expect(idDe(/^carro-n\d\.glb$/)).toEqual(["carro"]);
    expect(idDe(/^portao-carro-n\d\.glb$/)).toEqual(["portao-carro"]);
    expect(idDe(/^casa-jogador-n\d\.glb$/)).toEqual(["casa"]);
    expect(idDe(/^casa-jogador-fachada-n\d\.glb$/)).toEqual(["fachada"]);
    expect(idDe(/^garagem-n\d\.glb$/)).toEqual(nivel === 1 ? [] : ["garagem"]);
    expect(idDe(/^placa-a-venda\.glb$/)).toEqual(nivel === 3 ? [] : ["placa-a-venda"]);
    for (const e of lista) expect(e.id, e.idDaCena).not.toMatch(/-n\d$/);
    // A casa do n3 também some com a fachada no corte.
    expect(lista.find((e) => e.id === "janela-3").someCom).toBe("fachada");
  });

  // Revisão do PR #24, achado 3: a ala entra pelo jogo, com o filtro de grama dele.
  it.each([
    [2, 1],
    [2, 2],
    [3, 3],
  ])("no terreno n%i com a ala n%i, a ala entra no lugar da tampa e a grama da pegada dela sai pelo jogo", (terreno, ala) => {
    const lista = encaixesDoTerreno(terreno, { ala });
    const ids = new Set(lista.map((e) => e.id));
    for (const id of ["ala", "ala-janela-1", "ala-janela-2", "ala-janela-3", "ala-porta-ligacao"]) expect(ids.has(id), id).toBe(true);
    expect(lista.find((e) => e.id === "ala").peca).toBe(`ala-n${ala}.glb`);
    expect(ids.has("casa-tampa-baixa") || ids.has("casa-tampa-alta")).toBe(false);
    expect(ids.size).toBe(lista.length);
    expect(gramaDentro(lista)).toEqual([]);
    // Sem o filtro do jogo, haveria grama dentro da ala: o teste não filtra nada por conta própria.
    expect(gramaDentro([...encaixesDoTerreno(terreno), ...encaixesDaExpansao(ala)]).length).toBeGreaterThan(0);
    // Sem a ala, a tampa fica.
    expect(encaixesDoTerreno(terreno).some((e) => e.id === "casa-tampa-alta")).toBe(true);
  });

  // Revisão do PR #24, achado 3: a horta cresce (n1 4x3, n3 8x5) no lugar da n2 do terreno n3.
  it.each([1, 2, 3])("a horta n%i cabe no lote n3, no lugar da horta da cena, sem encostar em construção, cerca ou árvore", (nivel) => {
    const lista = encaixesDoTerreno(3, { ala: 3 });
    const daCena = lista.find((e) => e.id === "horta");
    const { min, max } = caixaDoGlb(lerGlb(readFileSync(join(MODELOS, `horta-n${nivel}.glb`))).json);
    const tamanho = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    expect(tamanho[0]).toBeCloseTo(orcamento.niveis.excecoes.horta.pegadas[nivel][0], 1);
    const horta = { ...daCena, peca: `horta-n${nivel}.glb`, tamanho };
    const p = pegada(horta);
    const lote = LOTES.jogador.n3;
    expect(p.x[0]).toBeGreaterThanOrEqual(lote.x[0]);
    expect(p.x[1]).toBeLessThanOrEqual(lote.x[1]);
    expect(p.z[0]).toBeGreaterThanOrEqual(lote.z[0]);
    expect(p.z[1]).toBeLessThanOrEqual(lote.z[1]);
    const solidos = lista.filter((e) => e !== daCena && !ehGrama(e) && !/^(terreno-baldio|calcada|rua)/.test(e.peca));
    expect(solidos.filter((e) => sobrepoe(p, pegada(e))).map((e) => e.id)).toEqual([]);
  });

  it("o pior caso junta o terreno n3 e a ala, e cada peça entra uma vez", () => {
    const pecas = pecasDoPiorCaso();
    expect(new Set(pecas).size).toBe(pecas.length);
    expect(pecas).toEqual(expect.arrayContaining(["ala-n3.glb", "horta-n2.glb", "carro-n1.glb", "vizinha-chique-2.glb"]));
  });
});

describe("gramado sem manchas claras (pedido da pessoa usuária)", () => {
  it("todo o gramado usa a placa lisa, nos três terrenos, só na forma simples de uma cor, sem GLB", async () => {
    const { encaixesDoTerreno } = await import("../regras/terrenos.js");
    const { criarForma } = await import("../cena/formas.js");
    for (const nivel of [1, 2, 3]) expect(encaixesDoTerreno(nivel).filter((e) => e.peca === "patio-placa.glb")).toEqual([]);
    const placas = ENCAIXES.filter((e) => e.peca === "patio-placa-lisa.glb");
    expect(placas.length).toBeGreaterThan(20);
    const cores = new Set();
    criarForma(placas[0]).traverse((o) => o.isMesh && [o.material].flat().forEach((m) => cores.add(m.name)));
    expect([...cores]).toEqual(["grama"]);
    // Rente (2 cm), para as pedras e os tufos do caminho ficarem à vista.
    const { Box3 } = await import("three");
    expect(new Box3().setFromObject(criarForma(placas[0])).max.y).toBeLessThanOrEqual(0.0201);
    // As duas placas do Modelar têm a mancha clara (a parte "mancha"): o gramado fica na forma simples, sem GLB.
    expect([...MODELOS_DO_JOGO].filter((a) => a.startsWith("patio-placa"))).toEqual([]);
  });
});

describe("caminhos novos do Modelar (commit 94930b61)", () => {
  it("o n3 é piso com borda, sem as balizas de LED e com 0,15 m de altura; o n1 e o n2, rentes (tufos até 0,17 m)", async () => {
    const { readFileSync } = await import("node:fs");
    const manifesto = JSON.parse(readFileSync(new URL("../../../public/modelos/manifesto.json", import.meta.url)));
    const caminhos = Object.fromEntries(manifesto.pecas.filter((p) => /^jogo-caminho-n\d$/.test(p.peca)).map((p) => [p.peca, p]));
    expect(caminhos["jogo-caminho-n3"].partes).toEqual(["bordas", "friso", "juntas", "piso"]);
    for (const p of Object.values(caminhos)) expect(p.partes.some((parte) => /luz|poste|baliza/.test(parte)), p.peca).toBe(false);
    const { lerGlb } = await import("../../../tools/glb.mjs");
    for (const nivel of [1, 2, 3]) {
      const { json } = lerGlb(readFileSync(new URL(`../../../public/modelos/caminho-n${nivel}.glb`, import.meta.url)));
      const topo = Math.max(...json.meshes.flatMap((m) => m.primitives.map((p) => json.accessors[p.attributes.POSITION].max[1])));
      expect(topo, `caminho-n${nivel}`).toBeLessThanOrEqual(nivel === 3 ? 0.151 : 0.17);
    }
  });
});
