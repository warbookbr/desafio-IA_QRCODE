// Ferramenta de foto, critérios 2, 4, 5 e 6 (lento, com Chromium): fotos de
// verdade, erro de página injetado (código 1), falha numa etapa e limite total
// estourado, e o que o jogo ainda não tem falhando antes do navegador.
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, describe, expect, it } from "vitest";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(RAIZ_REPO, "tools", "foto.mjs");
const saida = mkdtempSync(join(tmpdir(), "foto-"));

async function rodar(argumentos, ambiente = {}) {
  try {
    const { stdout, stderr } = await promisify(execFile)(process.execPath, [SCRIPT, ...argumentos, "--saida", saida], { cwd: RAIZ_REPO, timeout: 170_000, env: { ...process.env, ...ambiente } });
    return { codigo: 0, texto: stdout + stderr };
  } catch (erro) {
    return { codigo: erro.code, texto: `${erro.stdout}${erro.stderr}` };
  }
}

/** Linhas de uma seção da saída ("Erros de página: 2" e os itens "  - ..."). */
function secao(texto, titulo) {
  const linhas = texto.split("\n");
  const i = linhas.findIndex((l) => l.startsWith(`${titulo}: `));
  if (i === -1) return null;
  const itens = [];
  for (const l of linhas.slice(i + 1)) {
    if (!l.startsWith("  - ")) break;
    itens.push(l.slice(4));
  }
  return { cabecalho: linhas[i].slice(titulo.length + 2), itens };
}

/** Largura e altura no cabeçalho IHDR do PNG. */
function tamanhoDoPng(arquivo) {
  const png = readFileSync(arquivo);
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

afterAll(() => rmSync(saida, { recursive: true, force: true }));

describe("npm run foto", () => {
  it("fotografa a casa no celular (perfil de celular, 3x) sem erro e sem nada fora da tela", async () => {
    const { codigo, texto } = await rodar(["casa", "celular"]);
    const arquivo = join(saida, "casa_celular_abertura_n1.png");
    expect(codigo, texto).toBe(0);
    expect(texto).toContain(`Foto: ${arquivo}`);
    expect(secao(texto, "Erros de página")).toEqual({ cabecalho: "nenhum", itens: [] });
    expect(secao(texto, "Elementos fora da tela")).toEqual({ cabecalho: "nenhum", itens: [] });
    // 390x844 com a densidade de pixels do perfil de celular do inspecionar (iPhone 15: 3).
    expect(tamanhoDoPng(arquivo)).toEqual([1170, 2532]);
  }, 180_000);

  it("fotografa a geladeira na semana 3 no computador", async () => {
    const { codigo, texto } = await rodar(["movel:geladeira", "computador", "semana-3"]);
    const arquivo = join(saida, "movel-geladeira_computador_semana-3_n1.png");
    expect(codigo, texto).toBe(0);
    expect(texto).toContain(`Foto: ${arquivo}`);
    expect(secao(texto, "Elementos fora da tela")).toEqual({ cabecalho: "nenhum", itens: [] });
    expect(tamanhoDoPng(arquivo)).toEqual([1280, 800]);
  }, 180_000);

  it("com erro de página sai com código 1 e lista o erro e o botão que saiu da tela", async () => {
    const injetar = `
      addEventListener("DOMContentLoaded", () => {
        const estilo = document.createElement("style");
        estilo.textContent = ".botao-avancar { position: fixed !important; left: -400px !important; }";
        document.head.append(estilo);
        setTimeout(() => { throw new Error("erro de teste injetado"); });
      });`;
    const { codigo, texto } = await rodar(["rua", "computador"], { FOTO_INJETAR: injetar });
    expect(codigo, texto).toBe(1);
    expect(secao(texto, "Erros de página").itens).toEqual(["erro de teste injetado"]);
    const fora = secao(texto, "Elementos fora da tela");
    expect(fora.cabecalho).toBe("1");
    expect(fora.itens).toHaveLength(1);
    expect(fora.itens[0]).toMatch(/^Avançar semana -400,\d+ \d+x\d+$/);
  }, 180_000);

  it("se uma etapa falha, diz qual, lista os erros já coletados e salva a foto de onde parou", async () => {
    // O gancho __mundo some: a vista casa quebra ao ler a câmera.
    const injetar = `
      console.error("erro de console injetado");
      Object.defineProperty(window, "__mundo", { configurable: false, get: () => undefined, set: () => {} });`;
    const { codigo, texto } = await rodar(["casa", "computador"], { FOTO_INJETAR: injetar });
    expect(codigo, texto).toBe(1);
    expect(texto).toMatch(/Foto: falhou na etapa "levar ao estado abertura": /);
    expect(secao(texto, "Erros de console").itens).toContain("erro de console injetado");
    const arquivo = join(saida, "casa_computador_abertura_n1_falha.png");
    expect(texto).toContain(`Foto do estado em que parou: ${arquivo}`);
    expect(tamanhoDoPng(arquivo)).toEqual([1280, 800]);
  }, 180_000);

  it("com o limite total estourado, diz a etapa que travou", async () => {
    const { codigo, texto } = await rodar(["rua", "computador"], { FOTO_LIMITE_MS: "1500" });
    expect(codigo, texto).toBe(1);
    expect(texto).toMatch(/passou do limite total de 2 s na etapa "[^"]+"/);
  }, 180_000);

  it("recusa o terreno n2, que o jogo ainda não tem, com código 2 e sem foto", async () => {
    const { codigo, texto } = await rodar(["rua", "celular", "--terreno", "n2"]);
    expect(codigo).toBe(2);
    expect(texto).toMatch(/ainda não existe no jogo/);
    expect(existsSync(join(saida, "rua_celular_abertura_n2.png"))).toBe(false);
  });
});
