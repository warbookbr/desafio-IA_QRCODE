// Critério 4 (Regras separadas): src/regras/ não importa three, cena,
// interface nem som, e não usa document/window. Os exemplos que violam a regra
// são criados numa pasta temporária, fora do repositório.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verificarArquitetura } from "../../tools/verificar_arquitetura.mjs";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(RAIZ_REPO, "tools", "verificar_arquitetura.mjs");

let raiz;

function escrever(caminho, conteudo) {
  const completo = join(raiz, caminho);
  mkdirSync(dirname(completo), { recursive: true });
  writeFileSync(completo, conteudo);
}

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), "arquitetura-"));
  escrever("src/regras/limpo.js", "export const dobro = (n) => n * 2;\n");
  escrever("src/cena/cena.js", "export const x = 1;\n");
});

afterEach(() => rmSync(raiz, { recursive: true, force: true }));

describe("verificarArquitetura", () => {
  it("aceita regras sem dependência de cena, interface ou navegador", () => {
    expect(verificarArquitetura(raiz)).toEqual([]);
  });

  it.each([
    ["import de three", 'import { Vector3 } from "three";'],
    ["import de submódulo de three", 'import { OrbitControls } from "three/addons/controls/OrbitControls.js";'],
    ["import da cena", 'import { x } from "../../cena/cena.js";'],
    ["import da interface", 'import "../../interface/placar.js";'],
    ["import do som", 'export * from "../../som/tocar.js";'],
    ["import dinâmico da cena", 'export const carregar = () => import("../../cena/cena.js");'],
    ["uso de document", "export const t = () => document.title;"],
    ["uso de window", "export const l = () => window.innerWidth;"],
    ["uso de globalThis.document", "export const d = () => globalThis.document;"],
  ])("aponta o arquivo quando há %s", (_nome, codigo) => {
    escrever("src/regras/sub/ruim.js", `${codigo}\n`);
    const violacoes = verificarArquitetura(raiz);
    expect(violacoes).toHaveLength(1);
    expect(violacoes[0].arquivo).toBe("src/regras/sub/ruim.js");
    expect(violacoes[0].linha).toBe(1);
  });

  it("não confunde propriedade ou chave de objeto com o global", () => {
    escrever(
      "src/regras/ok.js",
      "export const f = (o) => o.document + o.window;\nexport const g = { window: 1, document: 2 };\n",
    );
    expect(verificarArquitetura(raiz)).toEqual([]);
  });

  it("pela linha de comando, falha e mostra o arquivo", () => {
    escrever("src/regras/ruim.js", 'import * as THREE from "three";\nexport default THREE;\n');
    let saida = "";
    let codigo = 0;
    try {
      execFileSync(process.execPath, [SCRIPT, raiz], { encoding: "utf8", stdio: "pipe" });
    } catch (erro) {
      codigo = erro.status;
      saida = erro.stdout + erro.stderr;
    }
    expect(codigo).not.toBe(0);
    expect(saida).toContain("src/regras/ruim.js:1");
    expect(saida).toContain("three");
  });

  it("passa no próprio repositório", () => {
    expect(verificarArquitetura(RAIZ_REPO)).toEqual([]);
  });
});
