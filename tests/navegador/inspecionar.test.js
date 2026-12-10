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

async function rodarInspecao(pastaDaPagina, pastaDeSaida) {
  try {
    const { stdout, stderr } = await promisify(execFile)(process.execPath, [
      SCRIPT,
      "--pasta",
      pastaDaPagina,
      "--saida",
      pastaDeSaida,
      "--espera",
      "2000",
    ]);
    return { codigo: 0, saida: stdout + stderr };
  } catch (erro) {
    return { codigo: erro.code, saida: erro.stdout + erro.stderr };
  }
}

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
  resultado = await rodarInspecao(pasta, saida);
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
    expect(resultado.saida).toContain("a tela de carregamento (#carregando) não apareceu");
    expect(resultado.saida).toContain("a cena não desenhou o primeiro quadro");
  });

  it("salva screenshots de computador, celular e sem WebGL", () => {
    for (const nome of ["computador", "celular", "sem-webgl"]) {
      expect(existsSync(join(saida, `${nome}.png`)), nome).toBe(true);
    }
    expect(existsSync(join(saida, "relatorio.json"))).toBe(true);
  });
});

// Critério 1: a cena precisa desenhar de fato (chão e luz), não só marcar
// "pronta". Uma página com canvas em branco tem de falhar.
describe("tools/inspecionar.mjs com canvas em branco", () => {
  let pastaVazia;
  let saidaVazia;
  let resultadoVazio;

  beforeAll(async () => {
    pastaVazia = mkdtempSync(join(tmpdir(), "inspecao-vazia-"));
    saidaVazia = mkdtempSync(join(tmpdir(), "inspecao-vazia-saida-"));
    writeFileSync(
      join(pastaVazia, "index.html"),
      `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><link rel="icon" href="data:,"><title>Vazia</title>
<style>html,body{margin:0;height:100%}canvas{display:block;width:100%;height:100%}</style></head>
<body><div id="carregando">Carregando…</div><canvas></canvas><script type="module" src="./app.js"></script></body></html>`,
    );
    writeFileSync(
      join(pastaVazia, "app.js"),
      'document.getElementById("carregando").hidden = true;\ndocument.documentElement.dataset.estado = "pronta";\n',
    );
    resultadoVazio = await rodarInspecao(pastaVazia, saidaVazia);
  }, 120_000);

  afterAll(() => {
    rmSync(pastaVazia, { recursive: true, force: true });
    rmSync(saidaVazia, { recursive: true, force: true });
  });

  it("falha apontando que a cena não aparece no canvas", () => {
    expect(resultadoVazio.codigo).not.toBe(0);
    expect(resultadoVazio.saida).toContain("o canvas está em branco");
    expect(resultadoVazio.saida).not.toContain("a cena não desenhou o primeiro quadro");
  });
});
