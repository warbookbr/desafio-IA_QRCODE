// Sons, etapa 1, critério 4 na página de verdade: o build mostra o botão de som
// com nome acessível "Som" e aria-pressed, nenhum AudioContext existe antes do
// gesto, e o teclado (Tab, Espaço, Enter) liga e desliga. Faz um build próprio
// numa pasta temporária e abre no Chromium sem tela. O build é o de modo
// "teste" (com o gancho window.__mundo, como o servidor.js do mundo) para
// esperar os GLB e o enquadramento do começo da partida: sem isso, o teclado
// disputava a página com os modelos ainda entrando e estourava o tempo numa
// máquina fria (a parte do CI que começa por este arquivo).
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { build, preview } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CAMINHO_BASE } from "../../vite.config.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CHROMIUM_LOCAL = "/opt/pw-browsers/chromium";
const executablePath =
  process.env.CHROMIUM_CAMINHO ??
  (existsSync(CHROMIUM_LOCAL) ? CHROMIUM_LOCAL : undefined);

/* global window, document -- usados em addInitScript e pagina.evaluate, no navegador */
let pasta;
let servidor;
let navegador;
let pagina;

// Conta os AudioContext criados e as fontes iniciadas, antes de qualquer script da página.
function contarAudio() {
  window.__contextos = 0;
  window.__iniciadas = 0;
  const Original = window.AudioContext;
  window.AudioContext = class extends Original {
    constructor(...argumentos) {
      super(...argumentos);
      window.__contextos += 1;
    }
  };
  const iniciar = window.AudioScheduledSourceNode.prototype.start;
  window.AudioScheduledSourceNode.prototype.start = function (...argumentos) {
    window.__iniciadas += 1;
    return iniciar.apply(this, argumentos);
  };
}

const contagem = () =>
  pagina.evaluate(() => ({
    contextos: window.__contextos,
    iniciadas: window.__iniciadas,
  }));

beforeAll(async () => {
  pasta = mkdtempSync(join(tmpdir(), "botao-som-"));
  await build({
    root: RAIZ,
    mode: "teste",
    logLevel: "silent",
    build: { outDir: pasta, emptyOutDir: true },
  });
  servidor = await preview({
    configFile: false,
    root: RAIZ,
    base: CAMINHO_BASE,
    appType: "mpa",
    logLevel: "silent",
    build: { outDir: pasta },
    preview: { host: "127.0.0.1", port: 0 },
  });
  navegador = await chromium.launch({ executablePath });
  pagina = await navegador.newPage();
  await pagina.addInitScript(contarAudio);
  await pagina.goto(servidor.resolvedUrls.local[0]);
  await pagina.waitForSelector('html[data-estado="pronta"]', {
    timeout: 20_000,
  });
  // Os GLB entram depois de a página ficar pronta: o teste começa com todos no lugar.
  await pagina.waitForFunction(() => window.__mundo.modelosProntos(), null, {
    timeout: 60_000,
  });
}, 120_000);

afterAll(async () => {
  await navegador?.close();
  await servidor?.close();
  if (pasta) rmSync(pasta, { recursive: true, force: true });
});

describe("botão de som na página", () => {
  it("aparece com nome acessível Som, desligado e sem AudioContext antes do gesto", async () => {
    const botao = pagina.getByRole("button", { name: "Som", exact: true });
    await expect(botao.count()).resolves.toBe(1);
    expect(await botao.getAttribute("aria-pressed")).toBe("false");
    expect(await contagem()).toEqual({ contextos: 0, iniciadas: 0 });
  });

  describe("depois de começar a partida", () => {
    // A tela inicial é modal: começa a partida e espera ela sair e a câmera parar de
    // reenquadrar. A ordem do Tab a partir do botão de som é coberta em
    // src/mundo/testes/navegador/mundo.test.js; aqui vale o teclado no botão.
    beforeAll(async () => {
      const normal = pagina.getByRole("button", { name: /Normal/ });
      await normal.click();
      await normal.waitFor({ state: "hidden" });
      await pagina.waitForFunction(
        () =>
          !window.__mundo.enquadrando() &&
          (window.__mundo.camera()?.velocidade ?? [0, 0]).every((v) => v === 0),
        null,
        { timeout: 30_000 },
      );
    }, 60_000);

    it("com foco, Espaço liga e toca, Enter desliga", async () => {
      const botao = pagina.getByRole("button", { name: "Som", exact: true });
      await botao.focus();
      expect(
        await botao.evaluate((elemento) => elemento === document.activeElement),
      ).toBe(true);

      await pagina.keyboard.press("Space");
      expect(await botao.getAttribute("aria-pressed")).toBe("true");
      const ligado = await contagem();
      expect(ligado.contextos).toBe(1);
      expect(ligado.iniciadas).toBeGreaterThan(0);

      await pagina.keyboard.press("Enter");
      expect(await botao.getAttribute("aria-pressed")).toBe("false");
      expect(await contagem()).toEqual(ligado);
    });
  });
});
