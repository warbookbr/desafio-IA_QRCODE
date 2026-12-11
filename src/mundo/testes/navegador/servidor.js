// Ajuda dos testes de navegador do mundo: um build próprio numa pasta
// temporária, servido pelo preview do Vite, e o Chromium sem tela.
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { build, preview } from "vite";
import { CAMINHO_BASE } from "../../../../vite.config.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
const CHROMIUM_LOCAL = "/opt/pw-browsers/chromium";
const executablePath = process.env.CHROMIUM_CAMINHO ?? (existsSync(CHROMIUM_LOCAL) ? CHROMIUM_LOCAL : undefined);
export const SEM_WEBGL = ["--disable-webgl", "--disable-webgl2", "--disable-3d-apis"];

/**
 * Sobe o build e o navegador; devolve { url, navegador, fechar }. O modo
 * "teste" (padrão) liga o gancho de leitura window.__mundo; "production" é o
 * build publicado, sem ele.
 */
export async function subir({ argumentos = [], modo = "teste" } = {}) {
  const pasta = mkdtempSync(join(tmpdir(), "mundo-"));
  await build({ root: RAIZ, mode: modo, logLevel: "silent", build: { outDir: pasta, emptyOutDir: true } });
  const servidor = await preview({
    configFile: false,
    root: RAIZ,
    base: CAMINHO_BASE,
    appType: "mpa",
    logLevel: "silent",
    build: { outDir: pasta },
    preview: { host: "127.0.0.1", port: 0 },
  });
  const navegador = await chromium.launch({ executablePath, args: argumentos });
  return {
    url: servidor.resolvedUrls.local[0],
    navegador,
    async fechar() {
      await navegador.close();
      await servidor.close();
      rmSync(pasta, { recursive: true, force: true });
    },
  };
}

/** Abre uma página no tamanho pedido e espera o mundo (ou a planta) ficar pronto. */
export async function abrir(ambiente, largura, altura, { antes, ...extra } = {}) {
  const contexto = await ambiente.navegador.newContext({ viewport: { width: largura, height: altura }, ...extra });
  if (antes) await contexto.addInitScript(antes);
  const pagina = await contexto.newPage();
  const scripts = [];
  pagina.on("response", async (resposta) => {
    if (!resposta.url().endsWith(".js")) return;
    const corpo = await resposta.body().catch(() => null);
    scripts.push({ url: resposta.url(), bytes: corpo?.length ?? 0 });
  });
  const erros = [];
  pagina.on("pageerror", (erro) => erros.push(String(erro)));
  pagina.on("console", (msg) => msg.type() === "error" && erros.push(msg.text()));
  await pagina.goto(ambiente.url);
  await pagina.waitForSelector('html[data-estado="pronta"], html[data-estado="sem-webgl"]', { timeout: 30_000 });
  return { pagina, erros, scripts, fechar: () => contexto.close() };
}

/** A página não rola: o conteúdo cabe na janela nas duas direções. */
export const semRolagem = (pagina) =>
  pagina.evaluate(() => {
    const raiz = document.scrollingElement;
    return raiz.scrollHeight <= window.innerHeight && raiz.scrollWidth <= window.innerWidth;
  });

/**
 * O que é interativo ou informa e aparece na tela, mas sai da janela: botões,
 * medidores, balão e diálogos. Cada um vira "nome x,y largura x altura".
 */
export const foraDaJanela = (pagina) =>
  pagina.evaluate(() => {
    const seletor = "button, a[href], [role='radio'], .medidor, .barra-tempo, .balao, [role='dialog'], [role='alertdialog']";
    return [...document.querySelectorAll(seletor)]
      .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden" && !e.closest("[hidden]"))
      .map((e) => ({ nome: e.getAttribute("aria-label") ?? e.className, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)
      .map(({ nome, r }) => `${nome} ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  });

/** Antes da página: o navegador só tem WebGL 1 (o Three.js 0.187 pede WebGL 2). */
export const SO_WEBGL1 = () => {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (tipo, ...resto) {
    return tipo === "webgl2" ? null : original.call(this, tipo, ...resto);
  };
};

/** Antes da página: o WebGL 2 passa na conferência, mas o renderizador não consegue criar o contexto. */
export const FALHA_NO_RENDERIZADOR = () => {
  const original = HTMLCanvasElement.prototype.getContext;
  let pedidos = 0;
  HTMLCanvasElement.prototype.getContext = function (tipo, ...resto) {
    if (tipo === "webgl2" && ++pedidos > 1) return null;
    return original.call(this, tipo, ...resto);
  };
};
