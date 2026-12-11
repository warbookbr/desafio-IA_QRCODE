// Critério 6 (Peso): os gates falham quando dist/ passa do limite,
// informando o tamanho e o limite.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { lerLimiteDoPrincipal, medirPasta, verificarPeso, verificarPrincipal } from "../../tools/verificar_peso.mjs";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(RAIZ_REPO, "tools", "verificar_peso.mjs");

let pasta;

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), "peso-"));
  mkdirSync(join(pasta, "assets"));
  writeFileSync(join(pasta, "index.html"), "x".repeat(1000));
  writeFileSync(join(pasta, "assets", "jogo.js"), "y".repeat(3000));
});

afterEach(() => rmSync(pasta, { recursive: true, force: true }));

function rodar(args) {
  try {
    return { codigo: 0, saida: execFileSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", stdio: "pipe" }) };
  } catch (erro) {
    return { codigo: erro.status, saida: erro.stdout + erro.stderr };
  }
}

describe("verificar_peso", () => {
  it("soma o tamanho de todos os arquivos, inclusive em subpastas", () => {
    expect(medirPasta(pasta)).toBe(4000);
  });

  it("não conta a pasta modelos/ do topo: o peso dos modelos tem gate próprio (verificar:modelos)", () => {
    mkdirSync(join(pasta, "modelos"));
    writeFileSync(join(pasta, "modelos", "casa.glb"), "z".repeat(5000));
    mkdirSync(join(pasta, "assets", "modelos"));
    writeFileSync(join(pasta, "assets", "modelos", "codigo.js"), "w".repeat(10));
    expect(medirPasta(pasta)).toBe(9010);
    const resultado = verificarPeso(pasta, 4010);
    expect(resultado.ok).toBe(true);
    expect(resultado.total).toBe(4010);
    expect(resultado.mensagem).toMatch(/sem modelos\//);
  });

  it("passa quando o total está dentro do limite", () => {
    expect(verificarPeso(pasta, 4000).ok).toBe(true);
  });

  it("falha informando tamanho e limite quando passa do limite", () => {
    const resultado = verificarPeso(pasta, 3999);
    expect(resultado.ok).toBe(false);
    expect(resultado.mensagem).toContain("4000 bytes");
    expect(resultado.mensagem).toContain("3999 bytes");
  });

  it("falha quando a pasta do build não existe", () => {
    const resultado = verificarPeso(join(pasta, "nao-existe"), 1000);
    expect(resultado.ok).toBe(false);
    expect(resultado.mensagem).toMatch(/npm run build/);
  });

  it.each([[Number.NaN], [undefined], [0], [-5], [10.5], ["4000"]])("falha com limite inválido (%s)", (limite) => {
    const resultado = verificarPeso(pasta, limite);
    expect(resultado.ok).toBe(false);
    expect(resultado.mensagem).toMatch(/limite.*inteiro positivo/);
  });

  it("pela linha de comando, sai com erro quando o limite não é número", () => {
    const { codigo, saida } = rodar(["--pasta", pasta, "--limite", "abc"]);
    expect(codigo).not.toBe(0);
    expect(saida).toMatch(/inteiro positivo/);
  });

  it("pela linha de comando, sai com erro acima do limite", () => {
    const { codigo, saida } = rodar(["--pasta", pasta, "--limite", "100"]);
    expect(codigo).not.toBe(0);
    expect(saida).toContain("4000 bytes");
    expect(saida).toContain("100 bytes");
  });

  it("pela linha de comando, passa dentro do limite (com o arquivo principal pequeno)", () => {
    writeFileSync(join(pasta, "assets", "index-x.js"), "p".repeat(500));
    expect(rodar(["--pasta", pasta, "--limite", "5000"]).codigo).toBe(0);
  });

  it("pela linha de comando, falha sem o arquivo principal", () => {
    const { codigo, saida } = rodar(["--pasta", pasta, "--limite", "5000"]);
    expect(codigo).not.toBe(0);
    expect(saida).toMatch(/arquivo principal/);
  });

  it("o limite do repositório está em peso.config.json, com explicação", () => {
    const config = JSON.parse(readFileSync(join(RAIZ_REPO, "peso.config.json"), "utf8"));
    expect(Number.isInteger(config.limiteBytes)).toBe(true);
    expect(config.limiteBytes).toBeGreaterThan(0);
    expect(config.explicacao.length).toBeGreaterThan(20);
  });
});

// Mundo 2a.2, revisão do PR #43, achado 9: o pacote principal (sem o 3D, que vem depois) tem limite próprio.
describe("pacote principal sem 3D", () => {
  it("o limite do repositório é 200 KB", () => {
    expect(lerLimiteDoPrincipal()).toBe(200 * 1024);
  });

  it("mede só assets/index-*.js e falha acima do limite, dizendo o arquivo, o tamanho e o limite", () => {
    writeFileSync(join(pasta, "assets", "index-abc.js"), "p".repeat(2000));
    expect(verificarPrincipal(pasta, 2000)).toMatchObject({ ok: true, total: 2000 });
    const r = verificarPrincipal(pasta, 1999);
    expect(r.ok).toBe(false);
    expect(r.mensagem).toMatch(/index-abc\.js.*2000 bytes.*limite 1999 bytes/);
  });

  it("sem o arquivo principal no build, falha dizendo que falta", () => {
    expect(verificarPrincipal(pasta, 2000)).toMatchObject({ ok: false });
    expect(verificarPrincipal(pasta, 2000).mensagem).toMatch(/index-\*\.js/);
  });
});

