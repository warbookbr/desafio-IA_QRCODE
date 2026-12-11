// Ferramenta de foto, critério 4 (lento, com Chromium): `npm run foto -- casa
// celular` sobe o Vite sozinho, salva o PNG, imprime o caminho, não acha erro
// de página e encerra o servidor (o processo termina). E o que o jogo ainda não
// tem falha antes de abrir o navegador, dizendo isso.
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

async function rodar(argumentos) {
  try {
    const { stdout, stderr } = await promisify(execFile)(process.execPath, [SCRIPT, ...argumentos, "--saida", saida], { cwd: RAIZ_REPO, timeout: 150_000 });
    return { codigo: 0, texto: stdout + stderr };
  } catch (erro) {
    return { codigo: erro.code, texto: `${erro.stdout}${erro.stderr}` };
  }
}

afterAll(() => rmSync(saida, { recursive: true, force: true }));

describe("npm run foto", () => {
  it("fotografa a casa no celular sem erro de página", async () => {
    const { codigo, texto } = await rodar(["casa", "celular"]);
    const arquivo = join(saida, "casa_celular_abertura_n1.png");
    expect(codigo, texto).toBe(0);
    expect(texto).toContain(`Foto: ${arquivo}`);
    expect(texto).toContain("Erros de página: nenhum");
    expect(texto).toMatch(/Elementos cortados pela borda: /);
    expect(existsSync(arquivo)).toBe(true);
    const png = readFileSync(arquivo);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    // Largura e altura no cabeçalho IHDR: o tamanho do celular.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([390, 844]);
  }, 180_000);

  it("recusa o rancho, que o jogo ainda não tem, com código 2 e sem foto", async () => {
    const { codigo, texto } = await rodar(["rua", "celular", "rancho"]);
    expect(codigo).toBe(2);
    expect(texto).toMatch(/ainda não existe no jogo/);
    expect(existsSync(join(saida, "rua_celular_rancho_n1.png"))).toBe(false);
  });
});
