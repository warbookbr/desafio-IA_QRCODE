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

/**
 * Abre uma página no tamanho pedido e espera o mundo (ou a planta) ficar
 * pronto. Com `comecar` (padrão), sai da tela inicial pela dificuldade normal,
 * como o jogador, e o teste começa na semana 1 do mês 1.
 */
/** Faz o rancho do mês pela tela (deixa a oferta, o primeiro prato nas quatro semanas e paga): cofrinho e melhoria só valem depois dele. */
export async function fazerRancho(pagina) {
  await pagina.locator("button.botao-avancar").click();
  await pagina.locator(".dialogo-rancho").waitFor();
  const deixar = pagina.locator(".dialogo-rancho .oferta-botoes .botao-secundario");
  if (await deixar.isVisible()) await deixar.click();
  for (let semana = 1; semana <= 4; semana++) await pagina.locator(".dialogo-rancho .prato").first().click();
  await pagina.locator(".dialogo-rancho .botao-pagar").click();
  await pagina.locator(".dialogo-rancho").waitFor({ state: "hidden" });
}

export async function abrir(ambiente, largura, altura, { antes, comecar = true, rancho = false, ...extra } = {}) {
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
  // Os GLB entram aos poucos depois de a página ficar pronta: o teste começa com todos no lugar.
  await pagina.waitForFunction(() => window.__mundo?.modelosProntos?.() ?? true, null, { timeout: 60_000 });
  const normal = pagina.locator('[data-dificuldade="normal"]');
  if (comecar && (await normal.isVisible())) {
    await normal.click();
    await normal.waitFor({ state: "hidden" });
    // O teste começa sem foco em nada, como a página recém-aberta, com a câmera parada.
    await pagina.evaluate(() => document.activeElement?.blur());
    // O começo da partida reenquadra a câmera no quadro seguinte: espera esse enquadramento antes de medir.
    await pagina.waitForFunction(() => !window.__mundo?.enquadrando?.() && (window.__mundo?.camera()?.velocidade ?? [0, 0]).every((v) => v === 0));
    if (rancho) {
      await fazerRancho(pagina);
      await pagina.waitForFunction(() => !window.__mundo.estado().aviso, null, { timeout: 10_000 }).catch(() => {});
    }
  }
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
    // O "!" do lembrete segue o objeto no mundo: sai da tela junto com ele.
    return [...document.querySelectorAll(seletor)]
      .filter((e) => !e.classList.contains("marcador"))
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

/** Botões visíveis com menos de 44 x 44 px: "nome larguraxaltura". */
export const alvosPequenos = (pagina) =>
  pagina.evaluate(() =>
    [...document.querySelectorAll("button, [role='radio']")]
      .filter((b) => b.getClientRects().length > 0 && getComputedStyle(b).visibility !== "hidden" && !b.closest("[hidden]"))
      .map((b) => ({ nome: b.getAttribute("aria-label") ?? b.textContent.trim(), r: b.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 43.5 || r.height < 43.5)
      .map(({ nome, r }) => `${nome} ${Math.round(r.width)}x${Math.round(r.height)}`),
  );

/** Espera as animações de abrir (balão, diálogos) terminarem: medidas no meio da escala enganam. */
export const semAnimacao = (pagina) =>
  pagina.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.target?.classList?.contains("marcador")));

/** Passa as semanas que faltam pela tela (avançar e fechar o resumo com Esc) e começa o mês seguinte pelo cartão do balanço. */
export async function passarMesPelaTela(pagina) {
  const cartao = pagina.locator(".dialogo-balanco");
  const resumo = pagina.locator(".dialogo-resumo");
  for (let vez = 0; vez < 12 && !(await cartao.isVisible()); vez++) {
    if (await resumo.isVisible()) await pagina.keyboard.press("Escape");
    else await pagina.locator("button.botao-avancar").click();
    await pagina.waitForTimeout(50);
  }
  await pagina.locator(".dialogo-balanco .rotulo-proximo-mes").click();
  await cartao.waitFor({ state: "hidden" });
}
