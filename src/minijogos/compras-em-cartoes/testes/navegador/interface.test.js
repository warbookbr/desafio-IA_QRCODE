// Etapa 2, critérios 1 a 8 e 10, no Chromium sem tela: abre a página de
// demonstração (interface/demo.html) pelo servidor de desenvolvimento do Vite,
// joga com teclado e com toque e compara com as regras da etapa 1.
// Screenshots opcionais: COMPRAS_SCREENSHOTS=<pasta> salva desktop e 360 px.
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CAMINHO_BASE } from "../../../../../vite.config.js";
import { formatarReais } from "../../regras/explicacoes.js";
import { avaliarPartida, criarPartida, escolher, resultadoDaPartida } from "../../regras/partida.js";
import { rotulosDoCartao } from "../../regras/rotulos.js";
import { jogarComRobo } from "../../robos/robos_compras.js";
import { estadoDeTeste } from "../apoio.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..", "..");
const DEMO = "src/minijogos/compras-em-cartoes/interface/demo.html";
const CHROMIUM_LOCAL = "/opt/pw-browsers/chromium";
const executablePath = process.env.CHROMIUM_CAMINHO ?? (existsSync(CHROMIUM_LOCAL) ? CHROMIUM_LOCAL : undefined);
const SCREENSHOTS = process.env.COMPRAS_SCREENSHOTS;
const CELULAR = { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const DESKTOP = { viewport: { width: 1280, height: 800 } };

let servidor;
let navegador;
let url;

beforeAll(async () => {
  servidor = await createServer({
    configFile: false,
    root: RAIZ,
    base: CAMINHO_BASE,
    logLevel: "silent",
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { host: "127.0.0.1", port: 0 },
  });
  await servidor.listen();
  url = `${servidor.resolvedUrls.local[0]}${DEMO}`;
  navegador = await chromium.launch({ executablePath });
}, 120_000);

afterAll(async () => {
  await navegador?.close();
  await servidor?.close();
});

/** Partida das regras e escolhas: as mesmas que a tela recebe com a semente. */
const partidaDasRegras = (semente) => criarPartida(estadoDeTeste(semente)).partida;
const resultadoDasRegras = (semente, escolhas) =>
  resultadoDaPartida(escolhas.reduce((partida, escolha, i) => escolher(partida, i, escolha), partidaDasRegras(semente)));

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

async function abrir(semente, { contexto = DESKTOP, somLigado = false } = {}) {
  const ctx = await navegador.newContext(contexto);
  const pagina = await ctx.newPage();
  const erros = [];
  pagina.on("pageerror", (erro) => erros.push(erro.message));
  pagina.on("console", (msg) => msg.type() === "error" && erros.push(msg.text()));
  await pagina.addInitScript(contarAudio, somLigado);
  await pagina.goto(`${url}?semente=${semente}`);
  await pagina.waitForSelector('.compras[data-tela="item"]', { timeout: 20_000 });
  return { pagina, erros, fechar: () => ctx.close() };
}

const focado = (pagina) => pagina.evaluate(() => document.activeElement?.className ?? "");
const indiceFocado = (pagina) => pagina.evaluate(() => [...document.querySelectorAll(".compras-cartao")].indexOf(document.activeElement));
const textosDosCartoes = (pagina) => pagina.$$eval(".compras-cartao", (botoes) => botoes.map((b) => b.innerText.replace(/\s+/g, " ").trim()));
const resultadoDaTela = (pagina) => pagina.evaluate(() => window.__resultado ?? null);
const audio = (pagina) => pagina.evaluate(() => ({ contextos: window.__contextos, iniciadas: window.__iniciadas }));
const semRolagemHorizontal = (pagina) => pagina.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

/** Joga só com o teclado; devolve os textos dos cartões de cada item. */
async function jogarComTeclado(pagina, escolhas) {
  const vistos = [];
  await pagina.keyboard.press("Tab");
  for (const [i, escolha] of escolhas.entries()) {
    expect(await indiceFocado(pagina)).toBe(0);
    vistos.push(await textosDosCartoes(pagina));
    if (escolha === null) {
      await pagina.keyboard.press("Tab");
      expect(await focado(pagina)).toContain("compras-pular");
      await pagina.keyboard.press("Enter");
    } else {
      for (let passo = 0; passo < escolha; passo += 1) await pagina.keyboard.press("ArrowRight");
      expect(await indiceFocado(pagina)).toBe(escolha);
      await pagina.keyboard.press(i % 2 === 0 ? "Enter" : "Space");
    }
  }
  await pagina.waitForSelector('.compras[data-tela="fim"]');
  await pagina.keyboard.press("Tab");
  expect(await focado(pagina)).toContain("compras-concluir");
  await pagina.keyboard.press("Enter");
  await pagina.waitForFunction(() => window.__resultado);
  return vistos;
}

/** Joga só com toque. */
async function jogarComToque(pagina, escolhas) {
  for (const escolha of escolhas) {
    if (escolha === null) await pagina.locator(".compras-pular").tap();
    else await pagina.locator(".compras-cartao").nth(escolha).tap();
  }
  await pagina.waitForSelector('.compras[data-tela="fim"]');
}

describe("interface da compra em cartões", { timeout: 60_000 }, () => {
  it("critérios 1, 2 e 4: o teclado joga as escolhas do comparador, com os mesmos cartões, o resultado das regras e 3 estrelas", async () => {
    const semente = 7;
    const robo = jogarComRobo("comparador", estadoDeTeste(semente));
    const escolhas = robo.partida.escolhas;
    const vistos = [];
    for (let vez = 0; vez < 2; vez += 1) {
      const { pagina, erros, fechar } = await abrir(semente);
      vistos.push(await jogarComTeclado(pagina, escolhas));
      expect(await resultadoDaTela(pagina)).toEqual(robo.resultado);
      expect(await pagina.evaluate(() => window.__resultadoDoCallback)).toEqual(robo.resultado);
      expect(await pagina.locator(".compras-estrelas").innerText()).toContain("3 de 3 estrelas");
      expect(erros).toEqual([]);
      await fechar();
    }
    expect(vistos[1]).toEqual(vistos[0]);
    // Os cartões da tela são os da lista das regras, na mesma ordem, com os textos dos rótulos.
    robo.partida.lista.itens.forEach((item, i) => {
      expect(vistos[0][i]).toHaveLength(3);
      item.cartoes.forEach((cartao, j) => {
        const rotulos = rotulosDoCartao(cartao);
        for (const parte of [rotulos.nome, rotulos.leva, rotulos.preco, rotulos.porUnidade, rotulos.pelaLista, rotulos.promocao]) {
          if (parte) expect(vistos[0][i][j]).toContain(parte);
        }
      });
    });
  });

  it("critério 2: as setas dão a volta nas pontas, Home e End vão às pontas e o foco é visível", async () => {
    const { pagina, fechar } = await abrir(11);
    await pagina.keyboard.press("Tab");
    await pagina.keyboard.press("ArrowLeft");
    expect(await indiceFocado(pagina)).toBe(2);
    await pagina.keyboard.press("ArrowDown");
    expect(await indiceFocado(pagina)).toBe(0);
    await pagina.keyboard.press("End");
    expect(await indiceFocado(pagina)).toBe(2);
    await pagina.keyboard.press("Home");
    expect(await indiceFocado(pagina)).toBe(0);
    await pagina.keyboard.press("ArrowUp");
    expect(await indiceFocado(pagina)).toBe(2);
    // Só um cartão na ordem do Tab (foco itinerante).
    expect(await pagina.$$eval(".compras-cartao", (b) => b.map((x) => x.tabIndex))).toEqual([-1, -1, 0]);
    const contorno = await pagina.evaluate(() => {
      const estilo = getComputedStyle(document.activeElement);
      return { estilo: estilo.outlineStyle, largura: parseFloat(estilo.outlineWidth) };
    });
    expect(contorno.estilo).not.toBe("none");
    expect(contorno.largura).toBeGreaterThanOrEqual(3);
    await fechar();
  });

  it("critérios 3, 4 e 6: o toque em 360 px joga com itens pulados, sem rolagem horizontal, alvos de 44 px e o resultado das regras", async () => {
    const semente = 23;
    const partida = partidaDasRegras(semente);
    const escolhas = partida.lista.itens.map((_, i) => (i % 3 === 1 ? null : i % 3));
    const { pagina, erros, fechar } = await abrir(semente, { contexto: CELULAR });
    expect(await semRolagemHorizontal(pagina)).toBe(true);
    const alvos = await pagina.$$eval(".compras-cartao, .compras-pular", (els) => els.map((e) => e.getBoundingClientRect()).map((r) => [r.width, r.height]));
    for (const [largura, altura] of alvos) {
      expect(largura).toBeGreaterThanOrEqual(44);
      expect(altura).toBeGreaterThanOrEqual(44);
    }
    if (SCREENSHOTS) {
      mkdirSync(SCREENSHOTS, { recursive: true });
      await pagina.screenshot({ path: join(SCREENSHOTS, "celular-360-item.png"), fullPage: true });
    }
    await jogarComToque(pagina, escolhas);
    expect(await semRolagemHorizontal(pagina)).toBe(true);
    const concluir = await pagina.locator(".compras-concluir").boundingBox();
    expect(concluir.width).toBeGreaterThanOrEqual(44);
    expect(concluir.height).toBeGreaterThanOrEqual(44);
    if (SCREENSHOTS) await pagina.screenshot({ path: join(SCREENSHOTS, "celular-360-fim.png"), fullPage: true });
    await pagina.locator(".compras-concluir").tap();
    await pagina.waitForFunction(() => window.__resultado);
    expect(await resultadoDaTela(pagina)).toEqual(resultadoDasRegras(semente, escolhas));
    expect(erros).toEqual([]);
    await fechar();
  });

  it("critério 6: desktop sem rolagem horizontal, no item e no fim", async () => {
    const semente = 7;
    const { pagina, fechar } = await abrir(semente);
    expect(await semRolagemHorizontal(pagina)).toBe(true);
    if (SCREENSHOTS) {
      mkdirSync(SCREENSHOTS, { recursive: true });
      await pagina.screenshot({ path: join(SCREENSHOTS, "desktop-item.png"), fullPage: true });
    }
    for (const escolha of jogarComRobo("promocao", estadoDeTeste(semente)).partida.escolhas) await pagina.locator(".compras-cartao").nth(escolha).click();
    await pagina.waitForSelector('.compras[data-tela="fim"]');
    expect(await semRolagemHorizontal(pagina)).toBe(true);
    if (SCREENSHOTS) await pagina.screenshot({ path: join(SCREENSHOTS, "desktop-fim.png"), fullPage: true });
    await fechar();
  });

  it("critério 5: gasto e orçamento numa região aria-live que muda a cada escolha; cartões com nome acessível", async () => {
    const semente = 5;
    const partida = partidaDasRegras(semente);
    const { pagina, fechar } = await abrir(semente);
    const regiao = pagina.locator('[aria-live="polite"]').filter({ hasText: "Gasto" });
    await expect(regiao.count()).resolves.toBe(1);
    const antes = await regiao.innerText();
    expect(antes).toContain("Gasto R$ 0,00");
    expect(antes).toContain(`de ${formatarReais(partida.orcamentoCentavos)}`);
    expect(await pagina.locator(".compras-item-titulo").innerText()).toContain(`Item 1 de ${partida.lista.itens.length}`);
    const primeiro = partida.lista.itens[0].cartoes[0];
    const botao = pagina.getByRole("button", { name: rotulosDoCartao(primeiro).nomeAcessivel, exact: true });
    await expect(botao.count()).resolves.toBe(1);
    await botao.click();
    const depois = await regiao.innerText();
    expect(depois).not.toBe(antes);
    expect(depois).toContain(rotulosDoCartao(primeiro).preco.replace("Paga ", ""));
    expect(await pagina.locator(".compras-item-titulo").innerText()).toContain(`Item 2 de ${partida.lista.itens.length}`);
    await fechar();
  });

  it("critério 7: som desligado não cria AudioContext nem toca; ligado, toca ao escolher, pular e terminar", async () => {
    const semente = 9;
    const total = partidaDasRegras(semente).lista.itens.length;
    const desligado = await abrir(semente);
    await jogarComTeclado(desligado.pagina, Array.from({ length: total }, (_, i) => (i === 1 ? null : 0)));
    expect(await audio(desligado.pagina)).toEqual({ contextos: 0, iniciadas: 0 });
    await desligado.fechar();

    const ligado = await abrir(semente, { somLigado: true });
    const { pagina } = ligado;
    await pagina.locator(".compras-cartao").first().click();
    const aposEscolha = (await audio(pagina)).iniciadas;
    expect(aposEscolha).toBeGreaterThan(0);
    await pagina.locator(".compras-pular").click();
    const aposPulo = (await audio(pagina)).iniciadas;
    expect(aposPulo).toBeGreaterThan(aposEscolha);
    for (let i = 2; i < total; i += 1) await pagina.locator(".compras-cartao").first().click();
    await pagina.waitForSelector('.compras[data-tela="fim"]');
    expect((await audio(pagina)).iniciadas).toBeGreaterThan(aposPulo);
    await ligado.fechar();
  });

  it("critério 8: o fim mostra estrelas, critérios, resumo e uma explicação por item, iguais às das regras", async () => {
    const semente = 31;
    const partida = partidaDasRegras(semente);
    const escolhas = partida.lista.itens.map((_, i) => (i === 0 ? null : 2));
    const final = escolhas.reduce((p, escolha, i) => escolher(p, i, escolha), partida);
    const avaliacao = avaliarPartida(final);
    const { pagina, fechar } = await abrir(semente);
    for (const escolha of escolhas) {
      if (escolha === null) await pagina.locator(".compras-pular").click();
      else await pagina.locator(".compras-cartao").nth(escolha).click();
    }
    await pagina.waitForSelector('.compras[data-tela="fim"]');
    expect(await pagina.locator(".compras-estrelas").innerText()).toContain(`${avaliacao.estrelas} de 3 estrelas`);
    expect(await pagina.locator(".compras-criterios li").count()).toBe(3);
    expect(await pagina.locator(".compras-resumo").innerText()).toBe(resultadoDaPartida(final).resumo);
    expect(await pagina.$$eval(".compras-explicacoes li", (lis) => lis.map((li) => li.innerText.trim()))).toEqual(avaliacao.explicacoes.map((e) => e.texto));
    expect(await focado(pagina)).toContain("compras-fim-titulo");
    await fechar();
  });

  it("critério 10: com movimento reduzido, os cartões não têm transição nem animação", async () => {
    const duracoes = async (pagina) =>
      pagina.$$eval(".compras-cartao", (botoes) => botoes.map((b) => [getComputedStyle(b).transitionDuration, getComputedStyle(b).animationName]));
    const normal = await abrir(3);
    expect((await duracoes(normal.pagina)).some(([duracao]) => duracao !== "0s")).toBe(true);
    await normal.fechar();
    const reduzido = await abrir(3, { contexto: { ...DESKTOP, reducedMotion: "reduce" } });
    for (const [duracao, animacao] of await duracoes(reduzido.pagina)) {
      expect(duracao.split(",").every((d) => d.trim() === "0s")).toBe(true);
      expect(animacao).toBe("none");
    }
    await reduzido.fechar();
  });
});
