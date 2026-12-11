// Sons, etapa 1, critério 4 no build publicado (modo production, sem o gancho
// window.__mundo): o botão de som tem nome acessível "Som", começa com
// aria-pressed="false" e nenhum AudioContext existe antes do gesto. O teclado
// fica em botao_som.test.js, no build de modo "teste", que espera os GLB.
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { build, preview } from "vite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { CAMINHO_BASE } from "../../vite.config.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CHROMIUM_LOCAL = "/opt/pw-browsers/chromium";
const executablePath = process.env.CHROMIUM_CAMINHO ?? (existsSync(CHROMIUM_LOCAL) ? CHROMIUM_LOCAL : undefined);

/* global window */
let pasta;
let servidor;
let navegador;
let pagina;

beforeAll(async () => {
  pasta = mkdtempSync(join(tmpdir(), "botao-som-producao-"));
  await build({ root: RAIZ, mode: "production", logLevel: "silent", build: { outDir: pasta, emptyOutDir: true } });
  servidor = await preview({ configFile: false, root: RAIZ, base: CAMINHO_BASE, appType: "mpa", logLevel: "silent", build: { outDir: pasta }, preview: { host: "127.0.0.1", port: 0 } });
  navegador = await chromium.launch({ executablePath });
  pagina = await navegador.newPage();
  await pagina.addInitScript(() => {
    window.__contextos = 0;
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor(...argumentos) {
        super(...argumentos);
        window.__contextos += 1;
      }
    };
  });
  await pagina.goto(servidor.resolvedUrls.local[0]);
  await pagina.waitForSelector('html[data-estado="pronta"]', { timeout: 20_000 });
}, 120_000);

afterAll(async () => {
  await navegador?.close();
  await servidor?.close();
  if (pasta) rmSync(pasta, { recursive: true, force: true });
});

it("no build publicado, o botão Som aparece desligado, sem gancho de teste e sem AudioContext antes do gesto", async () => {
  const botao = pagina.getByRole("button", { name: "Som", exact: true });
  await botao.waitFor();
  expect(await botao.getAttribute("aria-pressed")).toBe("false");
  expect(await pagina.evaluate(() => ({ gancho: "__mundo" in window, contextos: window.__contextos }))).toEqual({ gancho: false, contextos: 0 });
}, 30_000);
