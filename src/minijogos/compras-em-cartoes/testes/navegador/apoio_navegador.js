// Apoio dos testes de navegador do minijogo: o servidor de desenvolvimento do
// Vite, o Chromium, a página de demonstração e os ajudantes de jogo.
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";
import { CAMINHO_BASE } from "../../../../../vite.config.js";
import { criarPartida, escolher, resultadoDaPartida } from "../../regras/partida.js";
export { formatarReais as formatar } from "../../regras/explicacoes.js";
import { estadoDeTeste } from "../apoio.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..", "..");
const DEMO = "src/minijogos/compras-em-cartoes/interface/demo.html";
/** Caminho do módulo no servidor, para montar a tela direto na página (import dinâmico). */
export const MODULO = `${CAMINHO_BASE}src/minijogos/compras-em-cartoes/`;
const CHROMIUM_LOCAL = "/opt/pw-browsers/chromium";
const executablePath = process.env.CHROMIUM_CAMINHO ?? (existsSync(CHROMIUM_LOCAL) ? CHROMIUM_LOCAL : undefined);
/** Pasta de screenshots (COMPRAS_SCREENSHOTS), ou null. */
export const SCREENSHOTS = process.env.COMPRAS_SCREENSHOTS ?? null;
export const CELULAR = { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
export const DESKTOP = { viewport: { width: 1280, height: 800 } };

/** Sobe o servidor e o Chromium; devolve { abrir, fechar }. */
export async function iniciarNavegador() {
  const servidor = await createServer({
    configFile: false,
    root: RAIZ,
    base: CAMINHO_BASE,
    logLevel: "silent",
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { host: "127.0.0.1", port: 0 },
  });
  await servidor.listen();
  const url = `${servidor.resolvedUrls.local[0]}${DEMO}`;
  const navegador = await chromium.launch({ executablePath });

  async function abrir(semente, { contexto = DESKTOP, somLigado = false, mundo = null } = {}) {
    const ctx = await navegador.newContext(contexto);
    const pagina = await ctx.newPage();
    const erros = [];
    pagina.on("pageerror", (erro) => erros.push(erro.message));
    pagina.on("console", (msg) => msg.type() === "error" && erros.push(msg.text()));
    await pagina.addInitScript(contarAudio, somLigado);
    await pagina.goto(`${url}?semente=${semente}${mundo ? `&mundo=${mundo}` : ""}`);
    await pagina.waitForSelector('#compras .compras[data-tela="item"]', { timeout: 20_000 });
    return { pagina, erros, fechar: () => ctx.close() };
  }

  return {
    abrir,
    fechar: async () => {
      await navegador.close();
      await servidor.close();
    },
  };
}

// Conta os AudioContext criados e as fontes iniciadas, antes de qualquer script da página.
function contarAudio(somLigado) {
  if (somLigado) localStorage.setItem("corrida-do-carrinho.som", "ligado");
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

/** Partida das regras com a semente (a mesma que a demonstração cria). */
export const partidaDasRegras = (semente) => criarPartida(estadoDeTeste(semente)).partida;
export const jogarRegras = (semente, escolhas) => escolhas.reduce((partida, escolha, i) => escolher(partida, i, escolha), partidaDasRegras(semente));
export const resultadoDasRegras = (semente, escolhas) => resultadoDaPartida(jogarRegras(semente, escolhas));

export const focado = (pagina) => pagina.evaluate(() => document.activeElement?.className ?? "");
export const indiceFocado = (pagina) => pagina.evaluate(() => [...document.querySelectorAll("#compras .compras-cartao")].indexOf(document.activeElement));
export const textosDosCartoes = (pagina) => pagina.$$eval("#compras .compras-cartao", (b) => b.map((x) => x.innerText.replace(/\s+/g, " ").trim()));
export const titulo = (pagina) => pagina.locator("#compras .compras-item-titulo, #compras .compras-fim-titulo").first().textContent();
export const resultadoDaTela = (pagina) => pagina.evaluate(() => window.__resultado ?? null);
export const audio = (pagina) => pagina.evaluate(() => ({ contextos: window.__contextos, iniciadas: window.__iniciadas }));
export const semRolagemHorizontal = (pagina) => pagina.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
/** Espera a tela aceitar toque e clique (passou a trava depois do desenho). */
export const esperarPronta = (pagina, seletor = "#compras") => pagina.waitForSelector(`${seletor} .compras[data-pronta]`);

/** Aperta Tab até o foco chegar ao elemento com a classe `classe` (no máximo 5 vezes). */
export async function tabAte(pagina, classe) {
  for (let vez = 0; vez < 5 && !(await focado(pagina)).includes(classe); vez += 1) await pagina.keyboard.press("Tab");
  return focado(pagina);
}

/** Joga só com o teclado; devolve os textos dos cartões de cada item. */
export async function jogarComTeclado(pagina, escolhas, expect) {
  const vistos = [];
  await pagina.keyboard.press("Tab");
  for (const [i, escolha] of escolhas.entries()) {
    expect(await indiceFocado(pagina)).toBe(0);
    vistos.push(await textosDosCartoes(pagina));
    if (escolha === null) {
      expect(await tabAte(pagina, "compras-pular")).toContain("compras-pular");
      await pagina.keyboard.press("Enter");
    } else {
      for (let passo = 0; passo < escolha; passo += 1) await pagina.keyboard.press("ArrowRight");
      expect(await indiceFocado(pagina)).toBe(escolha);
      await pagina.keyboard.press(i % 2 === 0 ? "Enter" : "Space");
    }
  }
  await pagina.waitForSelector('#compras .compras[data-tela="fim"]');
  expect(await tabAte(pagina, "compras-concluir")).toContain("compras-concluir");
  await pagina.keyboard.press("Enter");
  await pagina.waitForFunction(() => window.__resultado);
  return vistos;
}

/** Espera a tela ficar pronta e toca (ou clica) no cartão `escolha` ou em pular (null). */
export async function tocarNoItem(pagina, escolha, { toque = true } = {}) {
  await esperarPronta(pagina);
  const alvo = escolha === null ? pagina.locator("#compras .compras-pular") : pagina.locator("#compras .compras-cartao").nth(escolha);
  await (toque ? alvo.tap() : alvo.click());
}

/** Joga com toque (ou clique, com `toque: false`), esperando a tela ficar pronta a cada item. */
export async function jogarComToque(pagina, escolhas, { toque = true } = {}) {
  for (const escolha of escolhas) await tocarNoItem(pagina, escolha, { toque });
  await pagina.waitForSelector('#compras .compras[data-tela="fim"]');
  await esperarPronta(pagina);
}

/** Salva um screenshot se COMPRAS_SCREENSHOTS estiver definido. */
export async function fotografar(pagina, nome, opcoes = {}) {
  if (!SCREENSHOTS) return;
  mkdirSync(SCREENSHOTS, { recursive: true });
  await pagina.screenshot({ path: join(SCREENSHOTS, `${nome}.png`), ...opcoes });
}
