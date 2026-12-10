// Mundo 1, critérios 3 a 8, 10 e 11 na página de verdade (build próprio,
// Chromium sem tela): balão ancorado que segue a câmera, melhorar este e
// todos, urgente que pausa, cartão do balanço, nada rola em quatro tamanhos,
// teclado e leitor de tela, alvos de 44 px, movimento reduzido e enquadramento.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { abrir, semRolagem, subir } from "./servidor.js";

let ambiente;

beforeAll(async () => {
  ambiente = await subir();
}, 180_000);

afterAll(async () => {
  await ambiente?.fechar();
});

const TAMANHOS = [
  [360, 640],
  [390, 844],
  [1280, 720],
  [1920, 1080],
];

const caixa = (pagina, seletor) => pagina.locator(seletor).first().boundingBox();
const abrirObjeto = (pagina, id) => pagina.locator(`.alvo-objeto[data-objeto="${id}"]`).evaluate((b) => b.click());

describe("mundo na página", { timeout: 90_000 }, () => {
  it.each(TAMANHOS)("em %ix%i nada rola, nem com balão, menu, urgente ou cartão abertos", async (largura, altura) => {
    const { pagina, erros, fechar } = await abrir(ambiente, largura, altura);
    expect(await semRolagem(pagina)).toBe(true);
    await abrirObjeto(pagina, "geladeira");
    await expect(pagina.locator(".balao").isVisible()).resolves.toBe(true);
    expect(await semRolagem(pagina)).toBe(true);
    await pagina.keyboard.press("Escape");
    await pagina.getByRole("button", { name: "Menu" }).click();
    expect(await semRolagem(pagina)).toBe(true);
    await pagina.keyboard.press("Escape");
    await pagina.getByRole("button", { name: /Avançar semana/ }).click();
    await expect(pagina.getByRole("alertdialog").isVisible()).resolves.toBe(true);
    expect(await semRolagem(pagina)).toBe(true);
    await pagina.getByRole("button", { name: /Levar ao mecânico/ }).click();
    await pagina.getByRole("button", { name: /Avançar semana/ }).click();
    await pagina.getByRole("button", { name: /Avançar semana/ }).click();
    await expect(pagina.locator(".dialogo-balanco").isVisible()).resolves.toBe(true);
    expect(await semRolagem(pagina)).toBe(true);
    expect(erros).toEqual([]);
    await fechar();
  });

  it("as peças sem GLB usam a forma simples e a casa fica entre a barra e o botão", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    expect(await pagina.evaluate(() => ["casa", "geladeira", "cerca-frente-09", "vizinha-chique-1"].map((id) => window.__mundo.fonte(id)))).toEqual(Array(4).fill("forma-simples"));
    const barra = await caixa(pagina, ".barra");
    const botao = await caixa(pagina, ".botao-avancar");
    const centro = await pagina.evaluate(() => window.__mundo.projetar([-4.5, 1.3, -4.25]));
    expect(centro.y).toBeGreaterThan(barra.y + barra.height);
    expect(centro.y).toBeLessThan(botao.y);
    expect(centro.x).toBeGreaterThan(0);
    expect(centro.x).toBeLessThan(1280);
    // De perto, o telhado some e o interior aparece.
    expect(await pagina.evaluate(() => window.__mundo.telhado())).toBeLessThan(0.05);
    await fechar();
  });

  it("o balão aponta para o objeto e o segue quando a câmera anda", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    await abrirObjeto(pagina, "geladeira");
    const ancora = () => pagina.evaluate(() => window.__mundo.projetar(window.__mundo.pontoDoBalao("geladeira")));
    const seta = async () => {
      const r = await caixa(pagina, ".balao-seta");
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    };
    const a = await ancora();
    const s = await seta();
    expect(Math.abs(s.x - a.x)).toBeLessThan(16);
    expect(Math.abs(s.y - a.y)).toBeLessThan(24);
    // O balão fica acima do objeto, sem cobri-lo.
    expect(await pagina.locator(".balao").getAttribute("data-lado")).toBe("acima");
    await pagina.mouse.move(1100, 600);
    await pagina.mouse.down();
    await pagina.mouse.move(1000, 640, { steps: 6 });
    await pagina.mouse.up();
    await pagina.waitForTimeout(400);
    const b = await ancora();
    const t = await seta();
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThan(30);
    expect(Math.abs(t.x - b.x)).toBeLessThan(16);
    await expect(pagina.getByText("Geladeira velha. Gasta mais energia e estraga comida.").isVisible()).resolves.toBe(true);
    await fechar();
  });

  it("cerca: o balão mostra o nível e melhora este ou todos", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    await abrirObjeto(pagina, "cerca");
    await expect(pagina.getByText(/Nível 1 de 3/).isVisible()).resolves.toBe(true);
    await expect(pagina.getByRole("button", { name: /Melhorar este/ }).isVisible()).resolves.toBe(true);
    await pagina.getByRole("button", { name: /Melhorar todos/ }).click();
    const niveis = await pagina.evaluate(() => Object.entries(window.__mundo.estado().niveis).filter(([id]) => id.startsWith("cerca-") && !id.startsWith("cerca-canto")));
    expect(niveis.length).toBeGreaterThan(30);
    expect(niveis.every(([, nivel]) => nivel === 2)).toBe(true);
    await expect(pagina.getByText(/Nível 2 de 3/).isVisible()).resolves.toBe(true);
    await fechar();
  });

  it("o urgente pausa: o toque no mundo não abre nada e Esc não fecha", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    await pagina.getByRole("button", { name: /Avançar semana/ }).click();
    const urgente = pagina.getByRole("alertdialog");
    await expect(urgente.isVisible()).resolves.toBe(true);
    await expect(urgente.getByText("O carro quebrou").isVisible()).resolves.toBe(true);
    expect(await pagina.evaluate(() => document.documentElement.dataset.pausado)).toBe("true");
    const geladeira = await pagina.evaluate(() => window.__mundo.projetar(window.__mundo.pontoDoBalao("geladeira")));
    await pagina.mouse.click(geladeira.x, geladeira.y + 10);
    await pagina.keyboard.press("Escape");
    expect(await pagina.evaluate(() => window.__mundo.estado().balao)).toBe(null);
    await expect(urgente.isVisible()).resolves.toBe(true);
    await pagina.getByRole("button", { name: /Ir de ônibus/ }).click();
    await expect(urgente.isVisible()).resolves.toBe(false);
    expect(await pagina.evaluate(() => document.documentElement.dataset.pausado)).toBe("false");
    await fechar();
  });

  it("teclado: Tab passa por som, menu, lembretes, objetos e avançar; Enter abre e Esc fecha", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    const nomes = [];
    for (let i = 0; i < 5; i++) {
      await pagina.keyboard.press("Tab");
      nomes.push(await pagina.evaluate(() => document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent.trim()));
    }
    expect(nomes[0]).toMatch(/^Som/);
    expect(nomes[1]).toBe("Menu");
    expect(nomes[2]).toMatch(/^Lembretes/);
    expect(nomes[3]).toMatch(/^Porta/);
    expect(nomes[4]).toMatch(/^Geladeira/);
    // O resto segue a ordem do documento: todos os objetos e, depois, avançar.
    const ordem = await pagina.evaluate(() =>
      [...document.querySelectorAll(".alvo-objeto, .botao-avancar")].map((b) => b.dataset.objeto ?? "avancar"),
    );
    expect(ordem.at(-1)).toBe("avancar");
    expect(ordem).toContain("portao");
    expect(await pagina.evaluate(() => document.querySelector(".objetos").compareDocumentPosition(document.querySelector(".botao-avancar")) & 4)).toBe(4);
    // Volta para a geladeira e abre com Enter.
    const geladeira = pagina.locator('.alvo-objeto[data-objeto="geladeira"]');
    await geladeira.focus();
    await pagina.keyboard.press("Enter");
    await expect(pagina.locator(".balao").isVisible()).resolves.toBe(true);
    expect(await pagina.evaluate(() => document.querySelector(".balao").contains(document.activeElement))).toBe(true);
    await pagina.keyboard.press("Escape");
    await expect(pagina.locator(".balao").isVisible()).resolves.toBe(false);
    expect(await geladeira.evaluate((b) => b === document.activeElement)).toBe(true);
    await fechar();
  });

  it.each([
    [390, 844],
    [1280, 720],
  ])("em %ix%i todo botão visível tem pelo menos 44 px e os números têm aria-live", async (largura, altura) => {
    const { pagina, fechar } = await abrir(ambiente, largura, altura);
    await abrirObjeto(pagina, "cerca");
    const pequenos = await pagina.evaluate(() =>
      [...document.querySelectorAll(".interface button")]
        .filter((b) => b.getClientRects().length > 0 && !b.closest("[hidden]"))
        .map((b) => ({ nome: b.getAttribute("aria-label") ?? b.textContent.trim(), r: b.getBoundingClientRect() }))
        .filter(({ r }) => r.width < 44 || r.height < 44)
        .map(({ nome, r }) => `${nome} ${Math.round(r.width)}x${Math.round(r.height)}`),
    );
    expect(pequenos).toEqual([]);
    expect(await pagina.locator(".barra-medidores").getAttribute("aria-live")).toBe("polite");
    expect(await pagina.locator(".barra-tempo").getAttribute("aria-live")).toBe("polite");
    await fechar();
  });

  it("com movimento reduzido, a câmera para ao soltar e o telhado troca na hora", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720, { reducedMotion: "reduce" });
    await pagina.mouse.move(900, 500);
    await pagina.mouse.down();
    await pagina.mouse.move(700, 500, { steps: 3 });
    await pagina.mouse.up();
    const camera = await pagina.evaluate(() => window.__mundo.camera());
    expect(camera.velocidade).toEqual([0, 0]);
    await pagina.mouse.move(640, 400);
    for (let i = 0; i < 8; i++) await pagina.mouse.wheel(0, 120);
    await pagina.waitForTimeout(120);
    expect(await pagina.evaluate(() => window.__mundo.telhado())).toBe(1);
    await fechar();
  });
});
