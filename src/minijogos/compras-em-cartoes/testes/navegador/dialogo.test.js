// Etapa 2, critérios 21 e 22 (2ª revisão do PR #15), no Chromium sem tela: o
// foco não sai do diálogo (véu, Shift+Tab, Tab, fim depois de "Concluir"), o
// mundo por baixo fica inerte e não recebe teclas (Enter, Esc, + e setas da
// câmera), e desmontar tira o inerte e devolve o foco a quem abriu.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as A from "./apoio_navegador.js";

let navegador;
beforeAll(async () => (navegador = await A.iniciarNavegador()), 120_000);
afterAll(async () => navegador?.fechar());

const dentro = (pagina) => pagina.evaluate(() => Boolean(document.activeElement?.closest(".compras")));
const estadoDoMundo = (pagina) => pagina.evaluate(() => {
  const e = window.__mundo.estado();
  return { semana: e.semana, menu: e.menu, balao: e.balao, urgente: e.urgente, cartao: e.cartao };
});
/** Botões do mundo que o Tab ainda alcança (fora de algo inerte). */
const focaveisDoMundo = (pagina) =>
  pagina.evaluate(() => [...document.querySelectorAll("button, [href], [tabindex]:not([tabindex='-1'])")].filter((e) => !e.closest(".compras") && !e.closest("[inert]") && !e.disabled && e.getClientRects().length).length);

describe("o diálogo prende o foco e isola o mundo", { timeout: 90_000 }, () => {
  it("clicar no véu e andar com Shift+Tab e Tab não tira o foco do diálogo, e Enter não aciona o mundo", async () => {
    const { pagina, erros, fechar } = await navegador.abrir(7);
    await A.esperarPronta(pagina);
    const antes = await estadoDoMundo(pagina);
    expect(await focaveisDoMundo(pagina)).toBe(0);
    await pagina.mouse.click(5, 400);
    for (const tecla of ["Shift+Tab", "Shift+Tab", "Enter", "Shift+Tab", "Shift+Tab", "Shift+Tab", "Tab", "Tab", "Tab", "Tab", "Tab"]) {
      // Enter num cartão escolhe o item; aqui importa que o mundo não mude e o foco fique dentro.
      await pagina.keyboard.press(tecla);
      expect(await dentro(pagina), tecla).toBe(true);
    }
    expect(await estadoDoMundo(pagina)).toEqual(antes);
    expect(erros).toEqual([]);
    await fechar();
  });

  it("Shift+Tab logo ao abrir, com o foco no título, vai ao último botão do diálogo; Tab no último volta ao primeiro", async () => {
    const { pagina, fechar } = await navegador.abrir(7);
    expect(await A.focado(pagina)).toContain("compras-titulo");
    await pagina.keyboard.press("Shift+Tab");
    expect(await A.focado(pagina)).toContain("compras-pular");
    await pagina.keyboard.press("Tab");
    expect(await dentro(pagina)).toBe(true);
    expect(await A.indiceFocado(pagina)).toBeGreaterThanOrEqual(0);
    // Com o foco itinerante no último cartão, Shift+Tab também dá a volta.
    await pagina.keyboard.press("End");
    await pagina.keyboard.press("Shift+Tab");
    expect(await A.focado(pagina)).toContain("compras-pular");
    await fechar();
  });

  it("depois de Concluir, o foco fica no título do fim e o Tab não sai do diálogo", async () => {
    const semente = 9;
    const { pagina, fechar } = await navegador.abrir(semente);
    await A.jogarComToque(pagina, A.partidaDasRegras(semente).lista.itens.map(() => 0), { toque: false });
    await pagina.locator(".compras-concluir").click();
    await pagina.waitForFunction(() => window.__resultado);
    expect(await A.focado(pagina)).toContain("compras-fim-titulo");
    for (const tecla of ["Tab", "Tab", "Shift+Tab", "Enter"]) {
      await pagina.keyboard.press(tecla);
      expect(await dentro(pagina), tecla).toBe(true);
    }
    expect(await pagina.evaluate(() => window.__chamadasDoCallback)).toBe(1);
    await fechar();
  });

  it("Esc não fecha a tela nem chega ao mundo: o menu aberto por baixo continua aberto e o foco fica dentro", async () => {
    const { pagina, fechar } = await navegador.abrir(7);
    // Tira a tela da demonstração, abre o menu do mundo e monta a tela de novo por cima.
    await pagina.evaluate(() => window.__compras.desmontar());
    await pagina.locator(".botao-menu").click();
    expect((await estadoDoMundo(pagina)).menu).toBe(true);
    await pagina.evaluate(() => window.__montar());
    await pagina.waitForSelector("#compras .compras[data-pronta]");
    await pagina.keyboard.press("Tab");
    expect(await A.indiceFocado(pagina)).toBe(0);
    const prevenido = await pagina.evaluate(() => {
      const evento = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      document.activeElement.dispatchEvent(evento);
      return evento.defaultPrevented;
    });
    expect(prevenido).toBe(true);
    await pagina.keyboard.press("Escape");
    expect((await estadoDoMundo(pagina)).menu).toBe(true);
    expect(await A.indiceFocado(pagina)).toBe(0);
    expect(await pagina.locator("#compras .compras").count()).toBe(1);
    await fechar();
  });

  it("desmontar tira o inerte do mundo e devolve o foco a quem abriu", async () => {
    const { pagina, fechar } = await navegador.abrir(7);
    expect(await pagina.evaluate(() => document.querySelectorAll("[inert]").length)).toBeGreaterThan(0);
    await pagina.evaluate(() => window.__compras.desmontar());
    expect(await pagina.evaluate(() => document.querySelectorAll("[inert]").length)).toBe(0);
    await pagina.locator(".botao-menu").focus();
    await pagina.evaluate(() => window.__montar());
    expect(await A.focado(pagina)).toContain("compras-titulo");
    expect(await focaveisDoMundo(pagina)).toBe(0);
    await pagina.evaluate(() => window.__compras.desmontar());
    expect(await A.focado(pagina)).toContain("botao-menu");
    expect(await pagina.evaluate(() => document.querySelectorAll("[inert]").length)).toBe(0);
    await fechar();
  });

  it("com o mundo em 3D, + e as setas com o foco no véu ou no texto não mexem a câmera", async () => {
    const { pagina, fechar } = await navegador.abrir(7, { mundo: "3d" });
    await pagina.waitForFunction(() => window.__mundo?.camera() !== null, null, { timeout: 30_000 });
    const camera = () => pagina.evaluate(() => JSON.stringify(window.__mundo.camera()));
    const antes = await camera();
    // Véu, texto do item e foco perdido (o elemento focado sumiu e o foco caiu no corpo da página).
    const perderFoco = () => pagina.evaluate(() => document.activeElement?.blur());
    for (const alvo of [() => pagina.mouse.click(5, 400), () => pagina.locator(".compras-item-nome").click(), perderFoco]) {
      await alvo();
      for (const tecla of ["+", "ArrowLeft", "ArrowUp", "-"]) await pagina.keyboard.press(tecla);
      await pagina.waitForTimeout(300);
      expect(await camera()).toBe(antes);
    }
    // Do corpo da página, o Tab volta para dentro do diálogo.
    await pagina.keyboard.press("Tab");
    expect(await dentro(pagina)).toBe(true);
    await fechar();
  });
});
