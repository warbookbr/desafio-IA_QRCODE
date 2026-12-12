// Modelos 3D 2, critérios 2 a 5: o gate de recebimento no guia v2. Paleta v2
// pelo nome do material, transparência só na tela de sombreamento, no plástico de
// estufa e na parede translúcida das divisórias do banheiro, orçamento por tipo de peça e a casa somada por nível, níveis com a
// mesma pegada e origem (a horta cresce de propósito), o total de 1,5 MB e o
// que a cena n1 baixa. GLB mínimos, gerados aqui.
import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { caixaDoGlb, lerGlb } from "../../tools/glb.mjs";
import { limiteDaPeca, verificarModelos } from "../../tools/verificar_modelos.mjs";
import { corPorNome, hexParaLinear, linearParaHex } from "../../src/compartilhado/visual/regras/cores.js";
import orcamento from "../../src/compartilhado/visual/orcamento.json" with { type: "json" };
import { criarGlb } from "../../src/compartilhado/visual/testes/glb_minimo.js";

const linear = (nome, alfa = 1) => [...hexParaLinear(corPorNome(nome)), alfa];
const FOLHA = linear("folha");
const MADEIRA = linear("madeira");

let pasta;
beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), "modelos-v2-"));
});
afterEach(() => rmSync(pasta, { recursive: true, force: true }));

/** Grava a peça e devolve a entrada do manifesto que bate com o arquivo. */
function peca(nome, opcoes = {}) {
  const glb = criarGlb({ cor: FOLHA, ...opcoes });
  writeFileSync(join(pasta, `${nome.replace(/^jogo-/, "")}.glb`), glb);
  const cor = opcoes.cor === undefined ? FOLHA : opcoes.cor;
  return {
    peca: nome,
    receita: `procedural/pecas/${nome}/receita.js`,
    commit: "4598573",
    triangulos: (opcoes.triangulos ?? 1) * (opcoes.instancias ?? 1),
    kb: Math.round((glb.byteLength / 1024) * 100) / 100,
    cores: [linearParaHex(cor)],
    ancoras: [],
  };
}

const manifesto = (pecas) => writeFileSync(join(pasta, "manifesto.json"), JSON.stringify({ versao: 1, pecas }));
const conferir = (opcoes) => verificarModelos(pasta, opcoes).problemas.join("\n");

describe("paleta v2 pelo nome do material", () => {
  it("passa com o nome de uma cor e a cor dessa entrada", () => {
    manifesto([peca("jogo-arbusto"), peca("jogo-rua", { cor: linear("asfalto") })]);
    expect(conferir()).toBe("");
  });

  it("reprova nome que não é de cor da paleta, dizendo o modelo, o material e a cor", () => {
    manifesto([peca("jogo-arbusto", { nomeMaterial: "verdinho" })]);
    expect(conferir()).toMatch(/arbusto\.glb: material "verdinho".*não é de uma cor da paleta v2.*#[0-9A-F]{6}/);
  });

  it("reprova nome de uma cor com a cor de outra entrada", () => {
    manifesto([peca("jogo-arbusto", { nomeMaterial: "folha", cor: MADEIRA })]);
    expect(conferir()).toMatch(new RegExp(`arbusto\\.glb: material "folha" tem a cor ${corPorNome("madeira")}.*"folha" da paleta é ${corPorNome("folha")}`));
  });

  it("aceita parede-interna e piso com qualquer cor da paleta, e reprova cor fora dela", () => {
    manifesto([peca("jogo-casa-jogador-n1", { nomeMaterial: "parede-interna", cor: linear("creme") }), peca("jogo-casa-jogador-n2", { nomeMaterial: "piso", cor: linear("pedra") })]);
    expect(conferir()).toBe("");
    manifesto([peca("jogo-casa-jogador-n1", { nomeMaterial: "piso", cor: [1, 0, 1, 1] })]);
    expect(conferir()).toMatch(/casa-jogador-n1\.glb: material "piso" tem a cor #FF00FF, fora da paleta/);
  });
});

describe("transparência só na tela de sombreamento da horta n2 e no plástico de estufa da horta n3", () => {
  const blend = (json) => {
    json.materials[0].alphaMode = "BLEND";
    json.materials[0].doubleSided = true;
  };
  const HORTA = { 2: { pegada: [5, 3.5], centro: [0, -1.75] }, 3: { pegada: [8, 5], centro: [0, -2.5] } };
  const horta = (nivel, nome, alfa, ajustarJson = blend) => peca(`jogo-horta-n${nivel}`, { nomeMaterial: nome, cor: linear(nome, alfa), ajustarJson, ...HORTA[nivel] });

  it.each([
    [2, "tela-sombreamento", 0.55],
    [3, "plastico-estufa", 0.6],
  ])("aceita na horta n%i o material %s em BLEND, dos dois lados, com o alfa da paleta (%s) e a cor da entrada dele", (nivel, nome, alfa) => {
    manifesto([horta(nivel, nome, alfa)]);
    expect(conferir()).toBe("");
  });

  // Decisão da usuária em 2026-12-12: a parede translúcida do banheiro, só nas três casas do jogador.
  // As divisórias do banheiro: a malha leva o nome de uma das permitidas no orçamento.
  const divisoria = (ajustar = blend) => (json) => {
    ajustar(json);
    json.meshes[0].name = "divisoriaLeste";
  };
  const casa = (nivel, alfa, ajustarJson = blend, material = "parede-translucida") =>
    peca(`jogo-casa-jogador-n${nivel}`, { nomeMaterial: material, cor: linear(material === "parede-interna" ? "creme" : material, alfa), ajustarJson: divisoria(ajustarJson) });

  it.each([1, 2, 3])("aceita a parede translúcida na casa do jogador n%i em BLEND, dos dois lados e com alfa 0,3", (nivel) => {
    manifesto([casa(nivel, 0.3)]);
    expect(conferir()).toBe("");
  });

  it("reprova a parede translúcida fora das casas do jogador, opaca ou com outro alfa", () => {
    manifesto([peca("jogo-janela-n1", { nomeMaterial: "parede-translucida", cor: linear("parede-translucida", 0.3), ajustarJson: blend })]);
    expect(conferir()).toMatch(/janela-n1\.glb: material "parede-translucida" é translúcido e só entra em jogo-casa-jogador-n1, jogo-casa-jogador-n2 e jogo-casa-jogador-n3/);
    manifesto([peca("jogo-vizinha-simples", { nomeMaterial: "parede-translucida", cor: linear("parede-translucida", 0.3), ajustarJson: blend })]);
    expect(conferir()).toMatch(/vizinha-simples\.glb: material "parede-translucida" é translúcido e só entra em/);
    manifesto([casa(1, 1, (json) => (json.materials[0].doubleSided = true))]);
    expect(conferir()).toMatch(/casa-jogador-n1\.glb: material "parede-translucida" é opaco; ele é sempre BLEND/);
    manifesto([casa(2, 0.6)]);
    expect(conferir()).toMatch(/casa-jogador-n2\.glb: material "parede-translucida" tem alfa 0\.6; a paleta pede 0\.3/);
  });

  it.each(["jogo-casa-jogador-fachada-n1", "jogo-casa-jogador-telhado-n1"])("reprova a parede translúcida em %s, que não é o corpo da casa", (nome) => {
    manifesto([peca(nome, { nomeMaterial: "parede-translucida", cor: linear("parede-translucida", 0.3), ajustarJson: divisoria() })]);
    expect(conferir()).toMatch(/material "parede-translucida" é translúcido e só entra em jogo-casa-jogador-n1, jogo-casa-jogador-n2 e jogo-casa-jogador-n3/);
  });

  it("reprova a parede translúcida numa malha da casa que não é divisória do banheiro", () => {
    manifesto([peca("jogo-casa-jogador-n1", { nomeMaterial: "parede-translucida", cor: linear("parede-translucida", 0.3), ajustarJson: blend })]);
    expect(conferir()).toMatch(/casa-jogador-n1\.glb: material "parede-translucida" está na malha "corpo"; ele só entra nas malhas divisoriaLeste, divisoriaSulA e divisoriaSulB/);
  });

  it.each(["creme", "parede-interna", "plastico-estufa"])("reprova %s translúcido na casa do jogador (a exceção é só a parede translúcida)", (material) => {
    manifesto([casa(1, 0.3, blend, material)]);
    expect(conferir()).toMatch(new RegExp(`casa-jogador-n1\\.glb: material "${material}" (tem alphaMode BLEND|é translúcido e só entra em jogo-horta-n3)`));
  });

  it("reprova a parede translúcida de um lado só e em MASK", () => {
    manifesto([casa(1, 0.3, (json) => (json.materials[0].alphaMode = "BLEND"))]);
    expect(conferir()).toMatch(/casa-jogador-n1\.glb: material "parede-translucida" não é dos dois lados \(doubleSided\)/);
    manifesto([casa(1, 0.3, (json) => Object.assign(json.materials[0], { alphaMode: "MASK", doubleSided: true }))]);
    expect(conferir()).toMatch(/casa-jogador-n1\.glb: material "parede-translucida" tem alphaMode MASK/);
  });

  // Revisão do PR #24, achado 4: a exceção vale só nas duas peças, com o alfa da paleta e dos dois lados.
  it("reprova o plástico de estufa (ou a tela) fora da peça dele, mesmo em BLEND e com o alfa certo", () => {
    manifesto([peca("jogo-janela-n1", { nomeMaterial: "plastico-estufa", cor: linear("plastico-estufa", 0.6), ajustarJson: blend })]);
    expect(conferir()).toMatch(/janela-n1\.glb: material "plastico-estufa" é translúcido e só entra em jogo-horta-n3/);
    manifesto([horta(3, "tela-sombreamento", 0.55)]);
    expect(conferir()).toMatch(/horta-n3\.glb: material "tela-sombreamento" é translúcido e só entra em jogo-horta-n2/);
    manifesto([peca("jogo-janela-n1", { nomeMaterial: "plastico-estufa", cor: linear("plastico-estufa") })]);
    expect(conferir()).toMatch(/janela-n1\.glb: material "plastico-estufa" é translúcido e só entra em jogo-horta-n3/);
  });

  it.each([
    [1, "alfa 1"],
    [0.05, "alfa 0.05"],
  ])("reprova a tela de sombreamento com alfa %s (a paleta pede 0,55)", (alfa, texto) => {
    manifesto([horta(2, "tela-sombreamento", alfa)]);
    expect(conferir()).toMatch(new RegExp(`horta-n2\\.glb: material "tela-sombreamento" tem ${texto}; a paleta pede 0\\.55`));
  });

  it("reprova a tela de sombreamento de um lado só (doubleSided ausente ou false)", () => {
    manifesto([horta(2, "tela-sombreamento", 0.55, (json) => (json.materials[0].alphaMode = "BLEND"))]);
    expect(conferir()).toMatch(/horta-n2\.glb: material "tela-sombreamento" não é dos dois lados \(doubleSided\)/);
  });

  it("reprova a tela de sombreamento com a cor de outra entrada, e opaca (ela é sempre BLEND)", () => {
    manifesto([peca("jogo-horta-n2", { nomeMaterial: "tela-sombreamento", cor: linear("branco-quente", 0.55), ajustarJson: blend, ...HORTA[2] })]);
    expect(conferir()).toMatch(/horta-n2\.glb: material "tela-sombreamento" tem a cor #F5F2EB.*"tela-sombreamento" da paleta é #111111/);
    manifesto([horta(3, "plastico-estufa", 0.6, (json) => (json.materials[0].doubleSided = true))]);
    expect(conferir()).toMatch(/horta-n3\.glb: material "plastico-estufa" é opaco; ele é sempre BLEND/);
  });

  it("reprova BLEND e alfa em qualquer outro material", () => {
    manifesto([peca("jogo-arbusto", { cor: linear("folha", 0.5), ajustarJson: blend })]);
    const texto = conferir();
    expect(texto).toMatch(/arbusto\.glb: material "folha" tem alphaMode BLEND.*o estilo é opaco/);
    expect(texto).toMatch(/arbusto\.glb: material "folha" tem alfa 0\.5/);
  });

  it("reprova a tela de sombreamento em MASK (só BLEND) e com cor fora da paleta", () => {
    manifesto([
      peca("jogo-horta-n2", {
        nomeMaterial: "tela-sombreamento",
        cor: [1, 0, 1, 0.55],
        ajustarJson: (json) => Object.assign(json.materials[0], { alphaMode: "MASK", doubleSided: true }),
        ...HORTA[2],
      }),
    ]);
    const texto = conferir();
    expect(texto).toMatch(/horta-n2\.glb: material "tela-sombreamento" tem alphaMode MASK/);
    expect(texto).toMatch(/horta-n2\.glb: material "tela-sombreamento" tem a cor #FF00FF \(fora da paleta\)/);
  });
});

// Revisão do PR #24, achado 5: o que a carga não corrige (emissivo, extensão no
// material) e marca em nome de nó ou de malha também reprovam.
describe("emissivo, extensões no material e marcas nos nomes", () => {
  it("reprova emissivo diferente de zero, dizendo o modelo e o material", () => {
    manifesto([peca("jogo-arbusto", { ajustarJson: (json) => (json.materials[0].emissiveFactor = [1, 0, 0]) })]);
    expect(conferir()).toMatch(/arbusto\.glb: material "folha" tem emissivo \[1, 0, 0\]; as peças não brilham/);
    manifesto([peca("jogo-arbusto", { ajustarJson: (json) => (json.materials[0].emissiveFactor = [0, 0, 0]) })]);
    expect(conferir()).toBe("");
  });

  it("reprova extensão escrita só dentro do material (sem extensionsUsed)", () => {
    manifesto([peca("jogo-arbusto", { ajustarJson: (json) => (json.materials[0].extensions = { KHR_materials_transmission: { transmissionFactor: 1 } }) })]);
    expect(conferir()).toMatch(/arbusto\.glb: material "folha" usa a extensão KHR_materials_transmission, não permitida/);
  });

  it.each([
    ["nó", (json) => (json.nodes[0].name = "tela Nestlé")],
    ["malha", (json) => (json.meshes[0].name = "caixa-nescau")],
  ])("reprova marca no nome de %s (lista de marcas barradas do conteúdo)", (onde, ajustarJson) => {
    manifesto([peca("jogo-arbusto", { ajustarJson })]);
    expect(conferir()).toMatch(new RegExp(`arbusto\\.glb: o nome d[oa] ${onde} ".*" contém a marca "(Nestlé|Nescau)"`));
  });
});

describe("orçamento v2", () => {
  it.each([
    ["jogo-geladeira-n1", 700, 25],
    ["jogo-sofa-n2", 700, 25],
    ["jogo-carro-n1", 4500, 110],
    ["jogo-carro-vizinho-2", 4500, 110],
    ["jogo-caminho-n3", 650, 18],
    ["jogo-portao-carro-n3", 400, 21],
    ["jogo-patio-placa", 100, 6],
    ["jogo-terreno-baldio-a", 100, 6],
    ["jogo-grama-alta-b", 150, 7],
    ["jogo-ala-n1", 1500, 55],
    ["jogo-ala-n2", 500, 18],
    ["jogo-ala-n3", 800, 28],
    ["jogo-casa-jogador-tampa-baixa-n1", 200, 8],
    ["jogo-casa-jogador-tampa-alta-n3", 200, 8],
    ["jogo-janela-n2", 250, 12],
    ["jogo-janela-pequena-n1", 250, 12],
    ["jogo-porta-n3", 200, 10],
    ["jogo-casa-jogador-n1", 4000, 110],
    ["jogo-tv-n1", 300, 12],
    ["jogo-cozinha-n2", 400, 15],
    ["jogo-banheiro-n3", 600, 22],
    ["jogo-horta-n1", 700, 25],
    ["jogo-horta-n2", 700, 22],
    ["jogo-horta-n3", 700, 22],
    ["jogo-garagem-n2", 900, 35],
    ["jogo-arvore-n3", 700, 25],
    ["jogo-arbusto", 150, 7],
    ["jogo-cerca-n1", 200, 10],
    ["jogo-portao-n2", 200, 10],
    ["jogo-rua", 100, 6],
    ["jogo-vizinha-simples", 1000, 35],
    ["jogo-vizinha-chique-2", 2000, 60],
    ["jogo-placa-a-venda", 150, 8],
  ])("%s: até %i triângulos e %i KB (tabela do guia)", (nome, triangulos, kb) => {
    expect(limiteDaPeca(nome, orcamento)).toMatchObject({ triangulos, kb });
  });

  it("reprova acima do teto, dizendo o modelo, a medida e o limite", () => {
    manifesto([peca("jogo-geladeira-n1", { triangulos: 701 }), peca("jogo-patio-placa", { bytesExtras: 6 * 1024 })]);
    const texto = conferir();
    expect(texto).toMatch(/geladeira-n1\.glb: 701 triângulos; limite de .*: 700/);
    expect(texto).toMatch(/patio-placa\.glb: 6\.\d\d KB; limite de .*: 6 KB/);
  });

  it("soma corpo, fachada e telhado da casa de cada nível contra 4.000 triângulos e 110 KB", () => {
    manifesto([
      peca("jogo-casa-jogador-n1", { modo: 5, triangulos: 1500 }),
      peca("jogo-casa-jogador-fachada-n1", { modo: 5, triangulos: 1500 }),
      peca("jogo-casa-jogador-telhado-n1", { modo: 5, triangulos: 1001 }),
      peca("jogo-casa-jogador-n2", { modo: 5, triangulos: 1500 }),
      peca("jogo-casa-jogador-fachada-n2", { modo: 5, triangulos: 1500 }),
      peca("jogo-casa-jogador-telhado-n2", { modo: 5, triangulos: 1000 }),
    ]);
    const texto = conferir();
    expect(texto).toMatch(/casa do jogador n1 \(corpo, fachada e telhado\): 4001 triângulos; limite 4000/);
    expect(texto).not.toMatch(/casa do jogador n2/);
  });
});

describe("níveis com a mesma pegada e origem", () => {
  it("lê a pegada do GLB pelos nós (escala e deslocamento)", () => {
    const { min, max } = caixaDoGlb(lerGlb(criarGlb({ pegada: [2, 0.9], centro: [0, 0] })).json);
    expect(max[0] - min[0]).toBeCloseTo(2);
    expect(max[2] - min[2]).toBeCloseTo(0.9);
    expect(min[1]).toBeCloseTo(0);
  });

  it("passa com os três níveis na mesma pegada e no mesmo centro", () => {
    manifesto([1, 2, 3].map((n) => peca(`jogo-geladeira-n${n}`, { pegada: [0.9, 0.84 + n * 0.01] })));
    expect(conferir()).toBe("");
  });

  it("reprova pegada diferente, dizendo as medidas", () => {
    manifesto([peca("jogo-geladeira-n1", { pegada: [0.9, 0.84] }), peca("jogo-geladeira-n2", { pegada: [1.2, 0.84] })]);
    expect(conferir()).toMatch(/geladeira-n2\.glb: pegada 1\.20 × 0\.84 m; geladeira-n1\.glb tem 0\.90 × 0\.84 m/);
  });

  it("o sofá n1 é exceção do guia (dois lugares, 1,92 por 1,02 m): só o n2 e o n3 têm a mesma pegada", () => {
    manifesto([peca("jogo-sofa-n1", { pegada: [1.92, 1.02] }), peca("jogo-sofa-n2", { pegada: [2.4, 1.08] }), peca("jogo-sofa-n3", { pegada: [2.4, 1.08] })]);
    expect(conferir()).toBe("");
    manifesto([peca("jogo-sofa-n1", { pegada: [1.92, 1.02] }), peca("jogo-sofa-n2", { pegada: [2.4, 1.08] }), peca("jogo-sofa-n3", { pegada: [2, 1.08] })]);
    expect(conferir()).toMatch(/sofa-n3\.glb: pegada 2\.00 × 1\.08 m; sofa-n2\.glb tem 2\.40 × 1\.08 m/);
  });

  it("reprova centro deslocado e origem fora do chão", () => {
    manifesto([
      peca("jogo-geladeira-n1", { pegada: [0.9, 0.84] }),
      peca("jogo-geladeira-n2", { pegada: [0.9, 0.84], centro: [0.3, 0] }),
      peca("jogo-geladeira-n3", { pegada: [0.9, 0.84], ajustarJson: (json) => (json.nodes[0].translation[1] = 0.2) }),
    ]);
    const texto = conferir();
    expect(texto).toMatch(/geladeira-n2\.glb: centro da pegada em \(0\.30; 0\.00\); geladeira-n1\.glb tem \(0\.00; 0\.00\)/);
    expect(texto).toMatch(/geladeira-n3\.glb: a base está em y = 0\.20 m; a origem fica no chão/);
  });

  it("a horta cresce por nível (4x3, 5x3,5, 8x5) com a origem no centro da borda da frente", () => {
    const horta = (n, [l, f], deslocar = 0) => peca(`jogo-horta-n${n}`, { pegada: [l, f], centro: [0, -f / 2 + deslocar] });
    manifesto([horta(1, [4, 3]), horta(2, [5, 3.5]), horta(3, [8, 5])]);
    expect(conferir()).toBe("");
    manifesto([horta(1, [4, 3]), horta(2, [5, 3.5], 2)]);
    expect(conferir()).toMatch(/horta-n2\.glb: a frente da pegada está em z = 2\.00; a origem fica no centro da borda da frente \(z = 0\)/);
    manifesto([horta(1, [4, 3]), horta(2, [6, 4])]);
    expect(conferir()).toMatch(/horta-n2\.glb: pegada 6\.00 × 4\.00 m; o nível 2 da horta tem 5 × 3.5 m/);
  });
});

describe("o que uma cena baixa (1,5 MB no pior caso) e o total guardado (4 MB)", () => {
  it("o orçamento do repositório: 1.536 KB por cena e 4.096 KB guardados", () => {
    expect(orcamento.cenaKb).toBe(1536);
    expect(orcamento.totalKb).toBe(4096);
  });

  it("mede o que a cena n1 baixa: só os arquivos dela que estão na pasta", () => {
    const a = peca("jogo-arbusto");
    const b = peca("jogo-rua", { cor: linear("asfalto"), bytesExtras: 2048 });
    manifesto([a, b, peca("jogo-sofa-n2", { pegada: [2, 0.9] })]);
    const resultado = verificarModelos(pasta, { cenaN1: ["arbusto.glb", "rua.glb", "nao-existe.glb"] });
    expect(resultado.ok).toBe(true);
    expect(resultado.cenaN1).toMatchObject({ arquivos: 2 });
    expect(resultado.cenaN1.kb).toBeCloseTo(a.kb + b.kb, 1);
  });

  // Revisão do PR #24, achado 6: todo byte de public/modelos/ é contado.
  it("o total guardado conta todo byte da pasta (GLB, manifesto e origem) e informa o manifesto", () => {
    const a = peca("jogo-arbusto");
    manifesto([a]);
    writeFileSync(join(pasta, "terceiros.json"), JSON.stringify({ nome: "x", arquivos: {} }));
    writeFileSync(join(pasta, "LICENSE"), "MIT ".repeat(100));
    const bytes = ["arbusto.glb", "manifesto.json", "terceiros.json", "LICENSE"].reduce((t, nome) => t + statSync(join(pasta, nome)).size, 0);
    const resultado = verificarModelos(pasta);
    expect(resultado.ok).toBe(true);
    expect(resultado.totalKb).toBeCloseTo(bytes / 1024, 6);
    expect(resultado.manifestoKb).toBeCloseTo(statSync(join(pasta, "manifesto.json")).size / 1024, 6);
  });

  it("a cena n1 soma a lista dos modelos que o jogo leva no código, e a lista tem de bater com os GLB da pasta", () => {
    const a = peca("jogo-arbusto");
    const b = peca("jogo-rua", { cor: linear("asfalto") });
    manifesto([a, b]);
    const lista = join(pasta, "..", `lista-${Date.now()}.json`);
    try {
      writeFileSync(lista, JSON.stringify({ arquivos: ["arbusto.glb", "rua.glb"] }));
      const resultado = verificarModelos(pasta, { cenaN1: ["arbusto.glb"], listaDoJogo: lista });
      expect(resultado.ok).toBe(true);
      expect(resultado.cenaN1.listaKb).toBeCloseTo(statSync(lista).size / 1024, 6);
      expect(resultado.cenaN1.kb).toBeCloseTo(a.kb + statSync(lista).size / 1024, 1);
      writeFileSync(lista, JSON.stringify({ arquivos: ["arbusto.glb", "sofa-n1.glb"] }));
      expect(verificarModelos(pasta, { listaDoJogo: lista }).problemas.join("\n")).toMatch(/lista dos modelos do jogo .*: falta rua\.glb; sobra sofa-n1\.glb/);
    } finally {
      rmSync(lista, { force: true });
    }
  });

  it("no pior caso, cada peça da cena entra no nível mais pesado que existe, cada arquivo uma vez", () => {
    const leve = peca("jogo-sofa-n1", { pegada: [2, 0.9] });
    const pesado = peca("jogo-sofa-n2", { pegada: [2, 0.9], bytesExtras: 4096 });
    peca("jogo-sofa-n3", { pegada: [2, 0.9], bytesExtras: 1024 });
    const arbusto = peca("jogo-arbusto");
    manifesto([leve, pesado, arbusto, peca("jogo-sofa-n3", { pegada: [2, 0.9], bytesExtras: 1024 })]);
    const resultado = verificarModelos(pasta, { piorCaso: ["sofa-n1.glb", "sofa-n1.glb", "arbusto.glb", "garagem-n1.glb"] });
    expect(resultado.piorCaso.arquivos).toEqual(["arbusto.glb", "sofa-n2.glb"]);
    expect(resultado.piorCaso.kb).toBeCloseTo(pesado.kb + arbusto.kb, 1);
  });

  it("reprova o pior caso acima de 1.536 KB e o total guardado acima de 4.096 KB, dizendo a medida e o limite", () => {
    const pecas = [1, 2, 3].map((n) => peca(`jogo-casa-jogador-n${n}`, { bytesExtras: 600 * 1024 }));
    manifesto(pecas);
    const proprio = { ...orcamento, categorias: { ...orcamento.categorias, casa: { triangulos: 4000, kb: 9000 } }, grupos: {}, cenaKb: 500, totalKb: 1700 };
    const texto = verificarModelos(pasta, { orcamento: proprio, piorCaso: ["casa-jogador-n1.glb", "arbusto.glb"] }).problemas.join("\n");
    expect(texto).toMatch(/pior caso da cena: 1 GLB, 600\.\d\d KB; limite de 500 KB/);
    expect(texto).toMatch(/conjunto dos modelos: 18\d\d\.\d\d KB; limite de 1700 KB/);
  });
});
