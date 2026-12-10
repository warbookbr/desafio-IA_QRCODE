// Critério 8 (Harness): o comando de inspeção abre a página num Chromium sem
// tela, salva screenshots de computador e celular, lista erros do console e
// requisições com falha e termina com erro se houver algum.
// Usa uma página de exemplo com problemas, numa pasta temporária.
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(RAIZ_REPO, "tools", "inspecionar.mjs");

let pasta;
let saida;
let resultado;

beforeAll(async () => {
  pasta = mkdtempSync(join(tmpdir(), "inspecao-pagina-"));
  saida = mkdtempSync(join(tmpdir(), "inspecao-saida-"));
  writeFileSync(
    join(pasta, "index.html"),
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Exemplo</title></head>
<body><p>Página com problemas</p>
<img src="imagem-que-nao-existe.png" alt="">
<script>console.error("erro proposital do exemplo");</script>
</body></html>`,
  );
  try {
    const { stdout, stderr } = await promisify(execFile)(process.execPath, [
      SCRIPT,
      "--pasta",
      pasta,
      "--saida",
      saida,
      "--espera",
      "2000",
    ]);
    resultado = { codigo: 0, saida: stdout + stderr };
  } catch (erro) {
    resultado = { codigo: erro.code, saida: erro.stdout + erro.stderr };
  }
}, 120_000);

afterAll(() => {
  rmSync(pasta, { recursive: true, force: true });
  rmSync(saida, { recursive: true, force: true });
});

describe("tools/inspecionar.mjs", () => {
  it("termina com erro quando há problema", () => {
    expect(resultado.codigo).not.toBe(0);
  });

  it("lista o erro do console", () => {
    expect(resultado.saida).toContain("erro proposital do exemplo");
  });

  it("lista a requisição com falha", () => {
    expect(resultado.saida).toContain("imagem-que-nao-existe.png");
  });

  it("aponta a falta da tela de carregamento e da cena", () => {
    expect(resultado.saida).toMatch(/carregamento/i);
    expect(resultado.saida).toMatch(/cena/i);
  });

  it("salva screenshots de computador, celular e sem WebGL", () => {
    for (const nome of ["computador", "celular", "sem-webgl"]) {
      expect(existsSync(join(saida, `${nome}.png`)), nome).toBe(true);
    }
    expect(existsSync(join(saida, "relatorio.json"))).toBe(true);
  });
});
