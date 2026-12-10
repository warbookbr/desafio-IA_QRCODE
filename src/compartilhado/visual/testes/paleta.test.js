// Modelos 3D 1, critérios 1 (Guia de estilo) e 2 (Paleta única).
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import orcamento from "../orcamento.json" with { type: "json" };
import paleta from "../paleta.json" with { type: "json" };
import { corDaPaleta, hexParaLinear, linearParaHex, PALETA } from "../regras/cores.js";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
const ler = (caminho) => readFileSync(join(RAIZ_REPO, caminho), "utf8");

function listar(pasta) {
  return readdirSync(join(RAIZ_REPO, pasta), { withFileTypes: true }).flatMap((entrada) => {
    const caminho = join(pasta, entrada.name);
    return entrada.isDirectory() ? listar(caminho) : [caminho];
  });
}

describe("paleta", () => {
  it("tem 16 cores com nome, em #RRGGBB, sem repetir nome nem cor", () => {
    expect(paleta).toHaveLength(16);
    for (const { nome, cor } of paleta) {
      expect(nome.length).toBeGreaterThan(0);
      expect(cor).toMatch(/^#[0-9A-F]{6}$/);
    }
    expect(new Set(paleta.map((c) => c.nome)).size).toBe(16);
    expect(new Set(paleta.map((c) => c.cor)).size).toBe(16);
  });

  it("toda cor da paleta vai e volta de linear sem perda e é reconhecida", () => {
    for (const { nome, cor } of PALETA) {
      expect(linearParaHex(hexParaLinear(cor))).toBe(cor);
      expect(corDaPaleta(hexParaLinear(cor))?.nome).toBe(nome);
    }
    expect(corDaPaleta([1, 0, 1])).toBeNull();
  });

  it("o jogo e o gate leem o mesmo arquivo, e nenhuma cor da paleta aparece repetida em outro lugar de src/ ou tools/", () => {
    expect(ler("tools/verificar_modelos.mjs")).toContain("src/compartilhado/visual/regras/cores.js");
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
    for (const { nome, cor } of paleta) expect(guia).toMatch(new RegExp(`${nome}.*${cor}`, "i"));
  });

  it("traz a tabela de orçamento com os limites do gate", () => {
    for (const { triangulos, kb } of Object.values(orcamento.categorias)) {
      expect(guia).toContain(triangulos.toLocaleString("pt-BR"));
      expect(guia).toContain(`${kb} KB`);
    }
    expect(guia).toContain(`${orcamento.totalKb} KB`);
  });

  it("traz o estilo e o comando de exportação do nos-modelar", () => {
    expect(guia).toMatch(/cartoon low poly/i);
    expect(guia).toMatch(/MeshToonMaterial/);
    expect(guia).toMatch(/npm run exportar:gltf -- .*--paleta=.*--orcamento=.*--manifesto=/);
  });
});
