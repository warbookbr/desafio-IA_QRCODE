// Modelos 3D 1, critérios 1 (Guia de estilo) e 2 (Paleta única), na paleta v2
// da etapa 2 (37 cores com a aspereza de cada uma: 34 opacas, as duas
// translúcidas das hortas, tela de sombreamento e plástico de estufa, e a
// parede translúcida do banheiro, com a cor do creme).
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import orcamento from "../orcamento.json" with { type: "json" };
import paleta from "../paleta.json" with { type: "json" };
import { corDaPaleta, corPorNome, hexParaLinear, linearParaHex, opacidadePorNome, PALETA } from "../regras/cores.js";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
const ler = (caminho) => readFileSync(join(RAIZ_REPO, caminho), "utf8");

function listar(pasta) {
  return readdirSync(join(RAIZ_REPO, pasta), { withFileTypes: true }).flatMap((entrada) => {
    const caminho = join(pasta, entrada.name);
    return entrada.isDirectory() ? listar(caminho) : [caminho];
  });
}

describe("paleta", () => {
  it("tem as 37 cores da paleta v2 com nome, #RRGGBB e aspereza de 0,15 a 0,95, sem repetir nome nem cor (menos a parede translúcida, da cor do creme)", () => {
    expect(paleta).toHaveLength(37);
    for (const { nome, cor, aspereza } of paleta) {
      expect(nome).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(cor).toMatch(/^#[0-9A-F]{6}$/);
      expect(aspereza).toBeGreaterThanOrEqual(0.15);
      expect(aspereza).toBeLessThanOrEqual(0.95);
    }
    expect(new Set(paleta.map((c) => c.nome)).size).toBe(37);
    // A parede translúcida tem a cor do creme (a parede interna), com opacidade 0,3.
    expect(new Set(paleta.map((c) => c.cor)).size).toBe(36);
    expect(corPorNome("parede-translucida")).toBe(corPorNome("creme"));
    expect(corDaPaleta(hexParaLinear(corPorNome("creme")))?.nome).toBe("creme");
  });

  it("só a tela de sombreamento, o plástico de estufa e a parede do banheiro são translúcidos, e são os transparentes do orçamento", () => {
    const transparentes = paleta.filter((c) => c.mistura === "transparente");
    expect(transparentes.map((c) => [c.nome, c.opacidade])).toEqual([
      ["tela-sombreamento", 0.55],
      ["plastico-estufa", 0.6],
      ["parede-translucida", 0.3],
    ]);
    expect(orcamento.transparentes.materiais).toEqual(transparentes.map((c) => c.nome));
    // A tela só na horta n2 e o plástico só na n3 (decisão 003 F); a parede translúcida só nas três casas do jogador (decisão da usuária em 2026-12-12).
    expect(orcamento.transparentes.pecas).toEqual({
      "jogo-horta-n2": ["tela-sombreamento"],
      "jogo-horta-n3": ["plastico-estufa"],
      "jogo-casa-jogador-n1": ["parede-translucida"],
      "jogo-casa-jogador-n2": ["parede-translucida"],
      "jogo-casa-jogador-n3": ["parede-translucida"],
    });
    expect([opacidadePorNome("tela-sombreamento"), opacidadePorNome("plastico-estufa"), opacidadePorNome("madeira")]).toEqual([0.55, 0.6, null]);
  });

  it("toda cor da paleta vai e volta de linear sem perda e é reconhecida", () => {
    for (const { nome, cor } of PALETA) {
      expect(linearParaHex(hexParaLinear(cor))).toBe(cor);
      // A parede translúcida tem a cor do creme: pela cor, vale o creme (o nome do material diz qual é).
      expect(corDaPaleta(hexParaLinear(cor))?.nome).toBe(nome === "parede-translucida" ? "creme" : nome);
    }
    expect(corDaPaleta([1, 0, 1])).toBeNull();
  });

  it("o jogo e o gate leem o mesmo arquivo, e nenhuma cor da paleta aparece repetida em outro lugar de src/ ou tools/", () => {
    expect(ler("tools/verificar_modelos.mjs")).toContain("src/compartilhado/visual/regras/cores.js");
    expect(ler("src/mundo/regras/paleta.js")).toContain("compartilhado/visual/paleta.json");
    expect(ler("src/compartilhado/visual/cena/carregar_modelo.js")).not.toMatch(/#[0-9a-f]{6}/i);
    const codigos = paleta.map((c) => c.cor.slice(1).toLowerCase());
    const arquivos = [...listar("src"), ...listar("tools")].filter((arquivo) => /\.(m?js|json|css|html)$/.test(arquivo));
    const repetidas = arquivos
      .filter((arquivo) => relative("src/compartilhado/visual", arquivo) !== "paleta.json")
      .flatMap((arquivo) => {
        const texto = readFileSync(join(RAIZ_REPO, arquivo), "utf8").toLowerCase();
        return codigos.filter((codigo) => new RegExp(`(#|0x)${codigo}\\b`).test(texto)).map((codigo) => `${arquivo}: ${codigo}`);
      });
    expect(repetidas).toEqual([]);
  });
});

describe("guia de estilo (docs/frentes/modelos-3d-estilo.md)", () => {
  const guia = ler("docs/frentes/modelos-3d-estilo.md");

  it("traz cada cor da paleta com o nome e o código", () => {
    for (const { nome, cor } of paleta) expect(guia).toMatch(new RegExp(`\\| ${nome} \\| \`${cor}\` \\|`, "i"));
  });

  it("traz a tabela de orçamento com os limites do gate", () => {
    for (const [nome, { triangulos, kb }] of Object.entries(orcamento.categorias)) {
      expect(guia, nome).toMatch(new RegExp(`\\| ${triangulos.toLocaleString("pt-BR").replace(".", "\\.")} \\| ${kb} \\|`));
    }
    expect(guia).toContain(`${orcamento.cenaKb.toLocaleString("pt-BR")} KB`);
    expect(guia).toContain(`${orcamento.totalKb.toLocaleString("pt-BR")} KB`);
  });

  it("traz o estilo e o comando de exportação do nos-modelar", () => {
    expect(guia).toMatch(/MeshStandardMaterial/);
    expect(guia).toMatch(/computeVertexNormals/);
    expect(guia).toMatch(/tela-sombreamento/);
    expect(guia).toMatch(/npm run exportar:gltf -- .*--sem-normais=quebras.*--paleta=.*paleta-v2\.json.*--manifesto=/);
  });
});
