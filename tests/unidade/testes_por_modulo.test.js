// Núcleo 1, critério 6 (Testes por módulo): um arquivo de teste novo em
// src/<módulo>/testes/ roda no `npm run teste` (parte do gates:rapido) sem
// mudar nenhuma configuração. O teste monta uma cópia mínima do projeto numa
// pasta temporária (configuração e package.json do repositório, node_modules
// por link) e roda o mesmo comando lá, só com o relatório detalhado.
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

let raiz;

function escrever(caminho, conteudo) {
  const completo = join(raiz, caminho);
  mkdirSync(dirname(completo), { recursive: true });
  writeFileSync(completo, conteudo);
}

function teste(nome, passa) {
  return `import { expect, it } from "vitest";\nit(${JSON.stringify(nome)}, () => expect(${passa}).toBe(true));\n`;
}

function rodar(script) {
  const resultado = spawnSync(npm, ["run", script, "--", "--reporter=verbose"], {
    cwd: raiz,
    encoding: "utf8",
    shell: process.platform === "win32",
    env: { ...process.env, CI: "1", FORCE_COLOR: "0", NO_COLOR: "1" },
  });
  return { codigo: resultado.status, saida: resultado.stdout + resultado.stderr };
}

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), "testes-modulo-"));
  mkdirSync(join(raiz, "tests", "unidade"), { recursive: true });
  for (const arquivo of ["package.json", "vite.config.js", "tests/unidade/limpar_ambiente_git.js"]) {
    copyFileSync(join(RAIZ_REPO, arquivo), join(raiz, arquivo));
  }
  symlinkSync(join(RAIZ_REPO, "node_modules"), join(raiz, "node_modules"), "junction");
  escrever("tests/unidade/base.test.js", teste("teste das ferramentas", true));
  escrever("tests/navegador/lento.test.js", teste("teste de navegador", false));
});

afterEach(() => rmSync(raiz, { recursive: true, force: true }));

describe("testes descobertos por módulo", () => {
  it("npm run teste roda o teste novo de src/<módulo>/testes/ e os de tests/unidade/", () => {
    escrever("src/qualquer-modulo/testes/novo.test.js", teste("teste novo do módulo", true));
    escrever("src/minijogos/exemplo/testes/sub/fundo.test.js", teste("teste de minijogo em subpasta", true));
    const { codigo, saida } = rodar("teste");
    expect(saida).toContain("teste novo do módulo");
    expect(saida).toContain("teste de minijogo em subpasta");
    expect(saida).toContain("teste das ferramentas");
    expect(saida).not.toContain("teste de navegador");
    expect(codigo).toBe(0);
  }, 60_000);

  it("um teste que falha em src/<módulo>/testes/ faz o npm run teste falhar", () => {
    escrever("src/qualquer-modulo/testes/quebrado.test.js", teste("teste quebrado", false));
    const { codigo, saida } = rodar("teste");
    expect(saida).toContain("teste quebrado");
    expect(codigo).not.toBe(0);
  }, 60_000);

  it("npm run teste:navegador roda só tests/navegador/", () => {
    escrever("src/qualquer-modulo/testes/novo.test.js", teste("teste novo do módulo", true));
    const { saida } = rodar("teste:navegador");
    expect(saida).toContain("teste de navegador");
    expect(saida).not.toContain("teste novo do módulo");
  }, 60_000);
});
