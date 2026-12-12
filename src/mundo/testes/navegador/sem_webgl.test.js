// Mundo 1, critério 9: sem WebGL, a tela vira a planta 2D com os mesmos
// objetos tocáveis, o aviso fica visível, nada rola e nada quebra.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { abrir, alvosPequenos, fazerRancho, foraDaJanela, passarMesPelaTela, SEM_WEBGL, semRolagem, subir } from "./servidor.js";

let ambiente;

beforeAll(async () => {
  ambiente = await subir({ argumentos: SEM_WEBGL, modo: "production" });
}, 180_000);

afterAll(async () => {
  await ambiente?.fechar();
});

describe("mundo sem WebGL", { timeout: 90_000 }, () => {
  it.each([
    [360, 640],
    [1280, 720],
  ])("em %ix%i mostra a planta com os objetos, o aviso e a barra, sem canvas", async (largura, altura) => {
    const { pagina, erros, fechar } = await abrir(ambiente, largura, altura);
    expect(await pagina.evaluate(() => document.documentElement.dataset.estado)).toBe("sem-webgl");
    expect(await pagina.locator("canvas").count()).toBe(0);
    // Build de produção: o gancho dos testes (window.__mundo) não vai junto.
    expect(await pagina.evaluate(() => "__mundo" in window)).toBe(false);
    await expect(pagina.locator("#aviso").isVisible()).resolves.toBe(true);
    expect(await pagina.locator("#aviso").textContent()).toContain("WebGL");
    await expect(pagina.locator(".planta").isVisible()).resolves.toBe(true);
    expect(await pagina.locator(".planta-botao").count()).toBe(await pagina.locator(".planta-alvo").count());
    await expect(pagina.getByRole("button", { name: "Menu" }).isVisible()).resolves.toBe(true);
    expect(await semRolagem(pagina)).toBe(true);
    expect(await foraDaJanela(pagina)).toEqual([]);
    expect(await alvosPequenos(pagina)).toEqual([]);

    // Pelo teclado: a geladeira da lista abre o balão; Esc fecha e devolve o foco.
    const geladeira = pagina.locator('.planta-botao[data-objeto="geladeira"]');
    await geladeira.focus();
    await pagina.keyboard.press("Enter");
    await expect(pagina.getByText("Geladeira velha. Gasta mais energia e estraga comida.").isVisible()).resolves.toBe(true);
    expect(await semRolagem(pagina)).toBe(true);
    expect(await foraDaJanela(pagina)).toEqual([]);
    expect(await alvosPequenos(pagina)).toEqual([]);
    await pagina.keyboard.press("Escape");
    expect(await geladeira.evaluate((b) => b === document.activeElement)).toBe(true);

    // Pelo toque na planta: o portão abre o balão com as saídas.
    await pagina.locator('.planta-alvo[data-alvo="portao"]').click();
    await expect(pagina.getByRole("button", { name: /Ir ao Mercadão/ }).isVisible()).resolves.toBe(true);
    await pagina.keyboard.press("Escape");

    // O rancho pausa também aqui.
    await pagina.getByRole("button", { name: /Avançar semana/ }).click();
    await expect(pagina.locator(".dialogo-rancho").isVisible()).resolves.toBe(true);
    expect(await semRolagem(pagina)).toBe(true);
    expect(await foraDaJanela(pagina)).toEqual([]);
    expect(await alvosPequenos(pagina)).toEqual([]);
    expect(erros).toEqual([]);
    await fechar();
  });

  it("a lista da planta diz o nível de cada objeto melhorável e muda ao melhorar (a frente da cerca no mês 3)", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720, { rancho: true });
    const cerca = pagina.locator('.planta-botao[data-objeto="cerca"]');
    expect(await cerca.getAttribute("aria-label")).toBe("Cerca, nível 1 de 3");
    expect(await cerca.textContent()).toContain("nível 1");
    expect(await pagina.locator('.planta-botao[data-objeto="portao"]').getAttribute("aria-label")).toBe("Portão");
    // No mês 1 o dinheiro não cobre a frente (R$ 480); no mês 3, cobre.
    await cerca.click();
    await expect(pagina.getByRole("button", { name: /Melhorar a frente/ }).isDisabled()).resolves.toBe(true);
    await pagina.keyboard.press("Escape");
    await passarMesPelaTela(pagina);
    await fazerRancho(pagina);
    await passarMesPelaTela(pagina);
    await fazerRancho(pagina);
    await cerca.click();
    await pagina.getByRole("button", { name: /Melhorar a frente \(R\$ 480\)/ }).click();
    expect(await cerca.getAttribute("aria-label")).toBe("Cerca, nível 2 de 3");
    expect(await cerca.textContent()).toContain("nível 2");
    await fechar();
  });
});
