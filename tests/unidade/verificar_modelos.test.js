// Modelos 3D 1, critérios 3 a 7, e Modelos 3D 2, critérios 1 a 5: o gate de
// recebimento dos modelos (tools/verificar_modelos.mjs) confere manifesto,
// triângulos, tamanho, cores da paleta v2 pelo nome do material, transparência,
// níveis com a mesma pegada, o total e o que a cena n1 baixa. Os GLB são
// mínimos, gerados aqui (src/compartilhado/visual/testes/glb_minimo.js); só o
// último teste lê as peças reais de public/modelos/.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { arquivoDaPeca, contarTriangulos, lerGlb, limiteDaPeca, verificarModelos } from "../../tools/verificar_modelos.mjs";
import { hexParaLinear, linearParaHex, PALETA } from "../../src/compartilhado/visual/regras/cores.js";
import orcamentoDoRepositorio from "../../src/compartilhado/visual/orcamento.json" with { type: "json" };
import { criarGlb } from "../../src/compartilhado/visual/testes/glb_minimo.js";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(RAIZ_REPO, "tools", "verificar_modelos.mjs");

const COR_A = [...hexParaLinear(PALETA[0].cor), 1];
const COR_B = hexParaLinear(PALETA[7].cor);
const FORA_DA_PALETA = [1, 0, 1, 1]; // magenta puro

let pasta;

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), "modelos-"));
});

afterEach(() => rmSync(pasta, { recursive: true, force: true }));

function entrada(peca, extra = {}) {
  return {
    peca,
    receita: `procedural/pecas/${peca}/receita.js`,
    commit: "0123456789abcdef0123456789abcdef01234567",
    triangulos: 1,
    kb: 1,
    cores: [PALETA[0].cor],
    partes: ["corpo"],
    ancoras: [],
    ...extra,
  };
}

function gravar(arquivo, glb) {
  writeFileSync(join(pasta, arquivo), glb);
}

/**
 * Grava o GLB da peça (nome do arquivo pela regra do gate) e devolve a entrada
 * do manifesto que bate com ele: triângulos, KB com 2 casas, cores e âncoras.
 * `cores` é obrigatório quando o GLB usa cores de vértice.
 */
function gravarPeca(peca, opcoes = {}, extra = {}) {
  const glb = criarGlb(opcoes);
  gravar(`${peca.split("/").at(-1).replace(/^jogo-/, "")}.glb`, glb);
  return entrada(peca, {
    triangulos: (opcoes.triangulos ?? 1) * (opcoes.instancias ?? 1),
    kb: Math.round((glb.byteLength / 1024) * 100) / 100,
    cores: opcoes.cor === undefined || opcoes.cor === null ? ["#FFFFFF"] : [linearParaHex(opcoes.cor)],
    ancoras: opcoes.ancoras ?? [],
    ...extra,
  });
}

function gravarManifesto(pecas) {
  writeFileSync(join(pasta, "manifesto.json"), JSON.stringify({ versao: 1, pecas }));
}

function rodar(args) {
  try {
    return { codigo: 0, saida: execFileSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", stdio: "pipe" }) };
  } catch (erro) {
    return { codigo: erro.status, saida: erro.stdout + erro.stderr };
  }
}

const mensagens = (resultado) => resultado.problemas.join("\n");

describe("leitura do GLB", () => {
  it("lê o bloco JSON e conta triângulos com e sem índices", () => {
    expect(contarTriangulos(lerGlb(criarGlb({ triangulos: 7 })).json)).toBe(7);
    expect(contarTriangulos(lerGlb(criarGlb({ triangulos: 5, indexado: true })).json)).toBe(5);
  });

  it("recusa arquivo que não é GLB", () => {
    expect(() => lerGlb(new TextEncoder().encode("não sou glb"))).toThrow(/GLB/);
  });

  it("o arquivo de uma peça é o último pedaço do nome, sem o prefixo jogo-, ou o campo arquivo", () => {
    expect(arquivoDaPeca(entrada("jogo-produtos/caixa"))).toBe("caixa.glb");
    expect(arquivoDaPeca(entrada("jogo-caixa-registradora"))).toBe("caixa-registradora.glb");
    expect(arquivoDaPeca(entrada("jogo-casa", { arquivo: "casa-v2.glb" }))).toBe("casa-v2.glb");
  });
});

describe("verificar_modelos", () => {
  it("passa com um GLB válido no manifesto (cor no material, sem normais, com âncora)", () => {
    gravarManifesto([gravarPeca("jogo-produtos/caixa", { triangulos: 10, cor: COR_A, ancoras: ["ancora-base"] })]);
    const resultado = verificarModelos(pasta);
    expect(mensagens(resultado)).toBe("");
    expect(resultado.ok).toBe(true);
  });

  it("passa com a pasta só com o manifesto vazio", () => {
    gravarManifesto([]);
    expect(verificarModelos(pasta).ok).toBe(true);
  });

  it("passa com cores de vértice (float e byte) da paleta sobre material branco", () => {
    gravarManifesto([
      gravarPeca("jogo-produtos/lata", { triangulos: 4, coresVertice: [COR_B, COR_A.slice(0, 3)] }, { cores: [PALETA[7].cor, PALETA[0].cor] }),
      gravarPeca("jogo-produtos/pacote", { triangulos: 4, cor: null, coresVertice: [COR_B], tipoCorVertice: "byte" }, { cores: [PALETA[7].cor] }),
    ]);
    const resultado = verificarModelos(pasta);
    expect(mensagens(resultado)).toBe("");
  });

  // Critério 3 (Manifesto)
  it("reprova GLB fora do manifesto, apontando o nome", () => {
    gravar("intruso.glb", criarGlb({ cor: COR_A }));
    gravarManifesto([]);
    const resultado = verificarModelos(pasta);
    expect(resultado.ok).toBe(false);
    expect(mensagens(resultado)).toMatch(/intruso\.glb.*fora do manifesto/);
  });

  it("reprova entrada do manifesto sem arquivo, apontando o nome", () => {
    gravarManifesto([entrada("jogo-produtos/garrafa")]);
    const resultado = verificarModelos(pasta);
    expect(resultado.ok).toBe(false);
    expect(mensagens(resultado)).toMatch(/jogo-produtos\/garrafa.*garrafa\.glb.*não existe/);
  });

  it("reprova entrada fora do formato de entrega do nos-modelar", () => {
    gravar("caixa.glb", criarGlb({ cor: COR_A }));
    const { commit: _c, ancoras: _a, ...semCampos } = entrada("jogo-produtos/caixa");
    gravarManifesto([semCampos]);
    const texto = mensagens(verificarModelos(pasta));
    expect(texto).toMatch(/jogo-produtos\/caixa.*commit/);
    expect(texto).toMatch(/jogo-produtos\/caixa.*ancoras/);
  });

  it("reprova manifesto que não bate com o arquivo: triângulos, KB, cores e âncoras", () => {
    const certa = gravarPeca("jogo-produtos/caixa", { triangulos: 10, cor: COR_A, ancoras: ["ancora-base"] });
    gravarManifesto([{ ...certa, triangulos: 99, kb: 0.01, cores: [PALETA[0].cor, PALETA[1].cor], ancoras: ["ancora-que-nao-existe"] }]);
    const texto = mensagens(verificarModelos(pasta));
    expect(texto).toMatch(/caixa\.glb.*manifesto diz 99 triângulos.*arquivo tem 10/);
    expect(texto).toMatch(new RegExp(`caixa\\.glb.*manifesto diz 0\\.01 KB.*arquivo tem ${certa.kb} KB`));
    expect(texto).toMatch(new RegExp(`caixa\\.glb.*cores.*${PALETA[1].cor}`));
    expect(texto).toMatch(/caixa\.glb.*âncoras.*ancora-que-nao-existe.*ancora-base/);
  });

  it("aceita KB com 2 casas e cores e âncoras em qualquer ordem", () => {
    const peca = gravarPeca("jogo-produtos/lata", { coresVertice: [COR_B, COR_A.slice(0, 3)], ancoras: ["ancora-b", "ancora-a"] });
    gravarManifesto([{ ...peca, cores: [PALETA[0].cor, PALETA[7].cor.toLowerCase()], ancoras: ["ancora-a", "ancora-b"] }]);
    expect(mensagens(verificarModelos(pasta))).toBe("");
  });

  it("reprova a falta do manifesto", () => {
    gravar("caixa.glb", criarGlb({ cor: COR_A }));
    const resultado = verificarModelos(pasta);
    expect(resultado.ok).toBe(false);
    expect(mensagens(resultado)).toMatch(/manifesto\.json/);
  });

  it("reprova peça sem categoria no orçamento", () => {
    gravar("bicicleta.glb", criarGlb({ cor: COR_A }));
    gravarManifesto([entrada("jogo-bicicleta")]);
    expect(mensagens(verificarModelos(pasta))).toMatch(/jogo-bicicleta.*categoria/);
  });

  // Critério 4 (Triângulos)
  it("reprova GLB acima do limite de triângulos, dizendo o modelo, a contagem e o limite", () => {
    gravar("caixa.glb", criarGlb({ triangulos: 201, cor: COR_A }));
    gravar("fruta.glb", criarGlb({ triangulos: 151, indexado: true, cor: COR_A }));
    gravarManifesto([entrada("jogo-produtos/caixa"), entrada("jogo-produtos/fruta")]);
    const texto = mensagens(verificarModelos(pasta));
    expect(texto).toMatch(/caixa\.glb.*201 triângulos.*limite.*200/);
    expect(texto).toMatch(/fruta\.glb.*151 triângulos.*limite.*150/);
  });

  it("aceita no limite e usa o teto da peça (carrinho até 2.500 triângulos)", () => {
    gravarManifesto([gravarPeca("jogo-produtos/caixa", { triangulos: 200, cor: COR_A }), gravarPeca("jogo-carrinho", { modo: 5, triangulos: 2500, cor: COR_A })]);
    expect(mensagens(verificarModelos(pasta))).toBe("");
    gravarManifesto([gravarPeca("jogo-carrinho", { modo: 5, triangulos: 2501, cor: COR_A })]);
    expect(mensagens(verificarModelos(pasta))).toMatch(/carrinho\.glb.*2501 triângulos.*limite.*2500/);
  });

  // Critério 5 (Tamanho)
  it("reprova GLB acima do limite de tamanho, dizendo o modelo, o tamanho e o limite", () => {
    gravar("caixa.glb", criarGlb({ cor: COR_A, bytesExtras: 21 * 1024 }));
    gravarManifesto([entrada("jogo-produtos/caixa")]);
    const texto = mensagens(verificarModelos(pasta));
    expect(texto).toMatch(/caixa\.glb.*2\d\.\d+ KB.*limite.*20 KB/);
  });

  it("reprova o conjunto acima de 400 KB, dizendo o total e o limite", () => {
    const pecas = [];
    for (const nome of ["a", "b", "c"]) {
      gravar(`${nome}.glb`, criarGlb({ cor: COR_A, bytesExtras: 140 * 1024 }));
      pecas.push(entrada(`jogo-${nome}`));
    }
    gravarManifesto(pecas);
    const orcamento = { totalKb: 400, categorias: { cenario: { triangulos: 5000, kb: 200 } }, pecas: {}, prefixos: { "jogo-": "cenario" }, excecoes: {} };
    const texto = mensagens(verificarModelos(pasta, { orcamento }));
    expect(texto).toMatch(/conjunto.*42\d\.\d+ KB.*limite.*400 KB/);
  });

  // Critério 6 (Cores da paleta)
  it("reprova cor de material fora da paleta, dizendo o modelo e a cor", () => {
    gravar("caixa.glb", criarGlb({ cor: FORA_DA_PALETA }));
    gravarManifesto([entrada("jogo-produtos/caixa")]);
    expect(mensagens(verificarModelos(pasta))).toMatch(/caixa\.glb.*#FF00FF.*fora da paleta/);
  });

  it("reprova material sem cor (branco padrão do glTF), que não é da paleta", () => {
    gravar("caixa.glb", criarGlb({ cor: null }));
    gravarManifesto([entrada("jogo-produtos/caixa")]);
    expect(mensagens(verificarModelos(pasta))).toMatch(/caixa\.glb.*#FFFFFF.*fora da paleta/);
  });

  it("reprova cor de vértice fora da paleta", () => {
    gravar("lata.glb", criarGlb({ triangulos: 2, cor: [1, 1, 1, 1], coresVertice: [COR_B, [0, 1, 0]] }));
    gravarManifesto([entrada("jogo-produtos/lata")]);
    expect(mensagens(verificarModelos(pasta))).toMatch(/lata\.glb.*vértice.*#00FF00.*fora da paleta/);
  });

  it("reprova a cor da paleta gravada em sRGB em vez de linear (cor errada na tela)", () => {
    const valor = Number.parseInt(PALETA[7].cor.slice(1), 16);
    const semConverter = [16, 8, 0].map((d) => ((valor >> d) & 255) / 255);
    gravar("caixa.glb", criarGlb({ cor: [...semConverter, 1] }));
    gravarManifesto([entrada("jogo-produtos/caixa")]);
    expect(mensagens(verificarModelos(pasta))).toMatch(/caixa\.glb.*fora da paleta/);
  });

  // Critério 7 (Sem textura)
  it("reprova GLB com imagem ou textura embutida, apontando o modelo", () => {
    gravar("caixa.glb", criarGlb({ cor: COR_A, textura: true }));
    gravarManifesto([entrada("jogo-produtos/caixa")]);
    expect(mensagens(verificarModelos(pasta))).toMatch(/caixa\.glb.*textura/);
  });

  // Revisão, achado 1: o orçamento não se contorna com arquivo ao lado do GLB.
  it("reprova GLB com buffer externo (uri), mesmo com o .bin dentro do limite", () => {
    const peca = gravarPeca("jogo-produtos/caixa", {
      cor: COR_A,
      ajustarJson: (json) => (json.buffers = [{ uri: "grande.bin", byteLength: json.buffers[0].byteLength }]),
    });
    gravarManifesto([peca]);
    expect(mensagens(verificarModelos(pasta))).toMatch(/caixa\.glb.*buffer externo.*grande\.bin/);
  });

  // Revisão do PR #24, achado 6: todo byte da pasta é contado; .gitkeep também reprova.
  it("reprova qualquer arquivo que não seja GLB do manifesto ou manifesto.json (fora a origem), em qualquer nível, .gitkeep também", () => {
    gravarManifesto([gravarPeca("jogo-produtos/caixa", { cor: COR_A })]);
    mkdirSync(join(pasta, "sub", "fundo"), { recursive: true });
    gravar("sub/intruso.glb", criarGlb({ cor: FORA_DA_PALETA, triangulos: 9000 }));
    gravar("sub/fundo/tex.png", new Uint8Array(500 * 1024));
    gravar("solto.gltf", "{}");
    gravar("grande.bin", new Uint8Array(10));
    gravar("sub/manifesto.json", "{}");
    gravar(".gitkeep", "");
    gravar("sub/.gitkeep", "");
    const texto = mensagens(verificarModelos(pasta));
    for (const arquivo of ["sub/intruso.glb", "sub/fundo/tex.png", "solto.gltf", "grande.bin", "sub/manifesto.json", ".gitkeep", "sub/.gitkeep"]) {
      expect(texto).toContain(`${arquivo}: arquivo não permitido`);
    }
    expect(texto).not.toMatch(/^caixa\.glb/m);
  });

  // Revisão, achado 2: nenhuma extensão do glTF é permitida hoje.
  it.each([
    ["extensionsUsed", "KHR_lights_punctual"],
    ["extensionsUsed", "EXT_meshopt_compression"],
    ["extensionsRequired", "KHR_draco_mesh_compression"],
  ])("reprova %s com %s, apontando o modelo e a extensão", (campo, extensao) => {
    gravarManifesto([gravarPeca("jogo-produtos/caixa", { cor: COR_A, ajustarJson: (json) => (json[campo] = [extensao]) })]);
    expect(mensagens(verificarModelos(pasta))).toMatch(new RegExp(`caixa\\.glb.*extensão ${extensao}.*não permitida`));
  });

  // Revisão, achado 6: o estilo não tem transparência.
  it("reprova alfa menor que 1 no material, dizendo o modelo e o alfa", () => {
    gravarManifesto([gravarPeca("jogo-produtos/caixa", { cor: [...COR_A.slice(0, 3), 0.3] })]);
    expect(mensagens(verificarModelos(pasta))).toMatch(/caixa\.glb.*alfa 0\.3.*opaco/);
  });

  it.each(["BLEND", "MASK"])("reprova alphaMode %s, mesmo com alfa 1", (modo) => {
    gravarManifesto([gravarPeca("jogo-produtos/caixa", { cor: COR_A, ajustarJson: (json) => (json.materials[0].alphaMode = modo) })]);
    expect(mensagens(verificarModelos(pasta))).toMatch(new RegExp(`caixa\\.glb.*alphaMode ${modo}.*OPAQUE`));
  });

  it("aceita alphaMode OPAQUE escrito", () => {
    gravarManifesto([gravarPeca("jogo-produtos/caixa", { cor: COR_A, ajustarJson: (json) => (json.materials[0].alphaMode = "OPAQUE") })]);
    expect(mensagens(verificarModelos(pasta))).toBe("");
  });

  // Revisão, achado 4: peças sem normais (o flatShading as ignora) e 300 KB no total.
  it("reprova GLB com o atributo NORMAL, apontando o modelo", () => {
    gravarManifesto([gravarPeca("jogo-produtos/caixa", { cor: COR_A, normais: true })]);
    expect(mensagens(verificarModelos(pasta))).toMatch(/caixa\.glb.*NORMAL.*sem normais/);
  });

  it("o orçamento do repositório: 4 MB guardados e o carrinho até 2.500 triângulos e 70 KB (guia v2)", () => {
    expect(orcamentoDoRepositorio.totalKb).toBe(4096);
    expect(limiteDaPeca("jogo-carrinho", orcamentoDoRepositorio)).toMatchObject({ triangulos: 2500, kb: 70 });
    const pecas = ["a", "b"].map((nome) => gravarPeca(`jogo-carrinho-${nome}`, { cor: COR_A, bytesExtras: 2100 * 1024 }));
    gravarManifesto(pecas);
    const orcamento = { ...orcamentoDoRepositorio, prefixos: { "jogo-carrinho-": "casa" }, categorias: { casa: { triangulos: 10, kb: 2000 } } };
    expect(mensagens(verificarModelos(pasta, { orcamento }))).toMatch(/conjunto.*42\d\d\.\d+ KB.*limite de 4096 KB/);
  });

  // Revisão, achado 7: JSON fora do esperado vira problema da peça, e as outras seguem conferidas.
  it.each([
    ["baseColorFactor que não é lista", (json) => (json.materials[0].pbrMetallicRoughness.baseColorFactor = 5)],
    ["meshes como objeto", (json) => (json.meshes = { corpo: json.meshes[0] })],
    ["primitives como número", (json) => (json.meshes[0].primitives = 3)],
    ["nodes como texto", (json) => (json.nodes = "corpo")],
  ])("com %s, aponta o arquivo e continua conferindo os outros", (_caso, ajustarJson) => {
    const ruim = gravarPeca("jogo-produtos/caixa", { cor: COR_A, ajustarJson });
    gravarManifesto([ruim, gravarPeca("jogo-produtos/lata", { cor: FORA_DA_PALETA })]);
    const resultado = verificarModelos(pasta);
    expect(resultado.ok).toBe(false);
    expect(mensagens(resultado)).toMatch(/caixa\.glb: JSON do GLB fora do formato/);
    expect(mensagens(resultado)).toMatch(/lata\.glb.*#FF00FF/);
  });

  // Revisão, achado 5: cada regra tem um teste que falharia sem ela.
  describe("textura, cada caminho isolado", () => {
    it.each([
      ["só imagem, sem uso", (json) => (json.images = [{ uri: "data:image/png;base64,AAAA" }])],
      ["só textura, sem uso", (json) => (json.textures = [{ source: 0 }])],
      ["só referência no material", (json) => (json.materials[0].normalTexture = { index: 0 })],
    ])("reprova %s", (_caso, ajustarJson) => {
      gravarManifesto([gravarPeca("jogo-produtos/caixa", { cor: COR_A, ajustarJson })]);
      expect(mensagens(verificarModelos(pasta))).toMatch(/caixa\.glb.*textura/);
    });
  });

  describe("contagem de triângulos", () => {
    it.each([
      [5, "tira", 9],
      [6, "leque", 7],
      [4, "soltos", 4],
    ])("modo %i (%s): %i triângulos", (modo, _nome, triangulos) => {
      expect(contarTriangulos(lerGlb(criarGlb({ modo, triangulos })).json)).toBe(triangulos);
      expect(contarTriangulos(lerGlb(criarGlb({ modo, triangulos, indexado: true })).json)).toBe(triangulos);
    });

    it.each([0, 1, 2, 3])("modo %i (pontos e linhas) não conta triângulo", (modo) => {
      expect(contarTriangulos(lerGlb(criarGlb({ triangulos: 4, ajustarJson: (json) => (json.meshes[0].primitives[0].mode = modo) })).json)).toBe(0);
    });

    it("cada nó que usa a malha conta de novo, e o limite vale para a soma", () => {
      expect(contarTriangulos(lerGlb(criarGlb({ triangulos: 10, instancias: 3 })).json)).toBe(30);
      gravarManifesto([gravarPeca("jogo-produtos/caixa", { triangulos: 70, instancias: 3, cor: COR_A })]);
      expect(mensagens(verificarModelos(pasta))).toMatch(/caixa\.glb: 210 triângulos.*limite.*200/);
    });

    it("tira no limite passa e um a mais reprova", () => {
      gravarManifesto([gravarPeca("jogo-produtos/caixa", { modo: 5, triangulos: 200, cor: COR_A })]);
      expect(mensagens(verificarModelos(pasta))).toBe("");
      gravarManifesto([gravarPeca("jogo-produtos/caixa", { modo: 6, triangulos: 201, cor: COR_A })]);
      expect(mensagens(verificarModelos(pasta))).toMatch(/caixa\.glb: 201 triângulos/);
    });
  });

  describe("cor de vértice", () => {
    it("respeita o byteStride (elementos intercalados com lixo)", () => {
      gravarManifesto([
        gravarPeca("jogo-produtos/caixa", { coresVertice: [COR_B], passoCorVertice: 16 }, { cores: [PALETA[7].cor] }),
        gravarPeca("jogo-produtos/lata", { coresVertice: [COR_B], tipoCorVertice: "byte", passoCorVertice: 8 }, { cores: [PALETA[7].cor] }),
      ]);
      expect(mensagens(verificarModelos(pasta))).toBe("");
    });

    it("lê UNSIGNED_SHORT normalizado: da paleta passa, fora reprova", () => {
      gravarManifesto([gravarPeca("jogo-produtos/caixa", { coresVertice: [COR_B], tipoCorVertice: "short" }, { cores: [PALETA[7].cor] })]);
      expect(mensagens(verificarModelos(pasta))).toBe("");
      gravarManifesto([gravarPeca("jogo-produtos/caixa", { coresVertice: [[0, 1, 0]], tipoCorVertice: "short" }, { cores: ["#00FF00"] })]);
      expect(mensagens(verificarModelos(pasta))).toMatch(/caixa\.glb.*vértice.*#00FF00/);
    });

    it("a cor final é o fator do material vezes a cor do vértice", () => {
      gravarManifesto([gravarPeca("jogo-produtos/caixa", { cor: COR_A, coresVertice: [[1, 1, 1]] }, { cores: [PALETA[0].cor] })]);
      expect(mensagens(verificarModelos(pasta))).toBe("");
      gravarManifesto([gravarPeca("jogo-produtos/caixa", { cor: COR_A, coresVertice: [COR_B] }, { cores: [PALETA[7].cor] })]);
      expect(mensagens(verificarModelos(pasta))).toMatch(/caixa\.glb.*vértice.*fora da paleta/);
    });
  });

  describe("campos do manifesto", () => {
    it.each([
      ["peca", ""],
      ["receita", ""],
      ["commit", "xyz"],
      ["triangulos", 1.5],
      ["kb", "1"],
      ["cores", ["vermelho"]],
      ["ancoras", ["base"]],
    ])("reprova %s inválido (%j)", (campo, valor) => {
      const peca = gravarPeca("jogo-produtos/caixa", { cor: COR_A });
      gravarManifesto([{ ...peca, [campo]: valor }]);
      expect(mensagens(verificarModelos(pasta))).toMatch(new RegExp(`manifesto\\.json: peça .*inválido\\(s\\): ${campo}\\.$`, "m"));
    });

    it("reprova duas peças com o mesmo arquivo", () => {
      const peca = gravarPeca("jogo-produtos/caixa", { cor: COR_A });
      gravarManifesto([peca, { ...peca, peca: "jogo-caixa" }]);
      expect(mensagens(verificarModelos(pasta))).toMatch(/peça jogo-caixa: o arquivo caixa\.glb já é de outra peça/);
    });
  });

  it("pela linha de comando, sai com erro e diz o problema", () => {
    gravar("caixa.glb", criarGlb({ cor: FORA_DA_PALETA }));
    gravarManifesto([entrada("jogo-produtos/caixa")]);
    const { codigo, saida } = rodar([pasta]);
    expect(codigo).not.toBe(0);
    expect(saida).toMatch(/caixa\.glb.*#FF00FF/);
  });

  it("pela linha de comando, passa com a pasta do repositório (public/modelos/)", () => {
    const { codigo, saida } = rodar([]);
    expect(saida).toMatch(/Modelos:/);
    expect(codigo).toBe(0);
  });
});
