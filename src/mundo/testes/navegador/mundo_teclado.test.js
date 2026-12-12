// Mundo na página: a planta quando o 3D não dá e o teclado no mundo.
// Parte do antigo mundo.test.js, dividido na etapa 2a.2 para as partes do CI.
// Mundo 1, critérios 3 a 8, 10 e 11 na página de verdade (build próprio,
// Chromium sem tela): balão ancorado que segue a câmera, melhorar este e
// todos, urgente que pausa, cartão do balanço, nada rola em quatro tamanhos,
// teclado e leitor de tela, alvos de 44 px, movimento reduzido e enquadramento.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { abrir, FALHA_NO_RENDERIZADOR, semAnimacao, SO_WEBGL1, subir } from "./servidor.js";
import { abrirObjeto, caixa } from "./ajuda_mundo.js";

let ambiente;

beforeAll(async () => {
  ambiente = await subir();
}, 180_000);

afterAll(async () => {
  await ambiente?.fechar();
});

/** A planta 2D está no lugar do 3D: aviso, botões da lista, nada do 3D pela metade. */
async function conferirPlanta(pagina) {
  await pagina.waitForSelector('html[data-estado="sem-webgl"]');
  await expect(pagina.locator(".planta").isVisible()).resolves.toBe(true);
  await expect(pagina.locator("#aviso").isVisible()).resolves.toBe(true);
  expect(await pagina.locator("canvas").count()).toBe(0);
  expect(await pagina.locator(".alvo-objeto").count()).toBe(0);
  expect(await pagina.locator(".barra").count()).toBe(1);
  await pagina.locator('.planta-botao[data-objeto="geladeira"]').click();
  await expect(pagina.getByText("Geladeira velha. Gasta mais energia e estraga comida.").isVisible()).resolves.toBe(true);
}

const semAvisoDoWebgl = (erros) => erros.filter((e) => !/WebGL/i.test(e));

describe("quando o 3D não dá", { timeout: 90_000 }, () => {
  it("só com WebGL 1, abre a planta sem baixar o Three.js", async () => {
    const { pagina, erros, scripts, fechar } = await abrir(ambiente, 1280, 720, { antes: SO_WEBGL1 });
    await conferirPlanta(pagina);
    const bytes = scripts.reduce((soma, s) => soma + s.bytes, 0);
    expect(bytes).toBeLessThan(250_000);
    expect(semAvisoDoWebgl(erros)).toEqual([]);
    await fechar();
  });

  it("se o renderizador falha, cai na planta (não no aviso de erro)", async () => {
    const { pagina, erros, fechar } = await abrir(ambiente, 390, 844, { antes: FALHA_NO_RENDERIZADOR });
    await conferirPlanta(pagina);
    expect(semAvisoDoWebgl(erros)).toEqual([]);
    await fechar();
  });

  it("se o contexto do WebGL se perde no meio do jogo, cai na planta com o mesmo estado", async () => {
    const { pagina, erros, fechar } = await abrir(ambiente, 1280, 720, { rancho: true });
    await abrirObjeto(pagina, "fogao");
    await pagina.getByRole("button", { name: /Comprar micro-ondas/ }).click();
    const dinheiro = await pagina.evaluate(() => window.__mundo.estado().medidores.dinheiro);
    // R$ 360 depois do rancho, menos os R$ 300 do micro-ondas.
    expect(dinheiro).toBe(6000);
    await pagina.keyboard.press("Escape");
    await pagina.locator("canvas").evaluate((canvas) => canvas.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
    await conferirPlanta(pagina);
    expect(await pagina.evaluate(() => window.__mundo.estado().medidores.dinheiro)).toBe(dinheiro);
    expect(semAvisoDoWebgl(erros)).toEqual([]);
    await fechar();
  });
});

describe("teclado no mundo", { timeout: 90_000 }, () => {
  it("Tab num objeto fora da tela leva a câmera até ele, e o balão abre apontando para ele", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    const carro = () => pagina.evaluate(() => window.__mundo.projetar(window.__mundo.pontoDoBalao("carro")));
    for (let i = 0; i < 60 && (await carro()).x < 1340; i++) await pagina.keyboard.press("ArrowLeft");
    // A câmera para no limite do terreno: o carro fica na beirada da janela, sem área segura para o balão.
    expect((await carro()).x).toBeGreaterThan(1240);
    await pagina.locator('.alvo-objeto[data-objeto="carro"]').focus();
    await pagina.waitForFunction(() => {
      const p = window.__mundo.projetar(window.__mundo.pontoDoBalao("carro"));
      return p.x > 24 && p.x < innerWidth - 24 && p.y > 0 && p.y < innerHeight;
    });
    await pagina.keyboard.press("Enter");
    await expect(pagina.locator(".balao").isVisible()).resolves.toBe(true);
    await expect(pagina.locator(".balao-seta").isVisible()).resolves.toBe(true);
    const seta = await caixa(pagina, ".balao-seta");
    const p = await carro();
    expect(Math.abs(seta.x + seta.width / 2 - p.x)).toBeLessThan(16);
    await fechar();
  });

  // Revisão do PR #24, achado 2: um toque só, no centro do alvo de 44 px da placa,
  // abre o balão dela; o alvo fica na tela, fora do botão de avançar e da barra.
  it.each([
    [360, 640, true],
    [390, 844, true],
    [1280, 720, false],
  ])("em %ix%i, um toque no centro do alvo da placa À VENDA abre o balão dela", async (largura, altura, toque) => {
    const { pagina, erros, fechar } = await abrir(ambiente, largura, altura, toque ? { hasTouch: true } : {});
    await semAnimacao(pagina);
    const alvo = await caixa(pagina, '.alvo-objeto[data-objeto="placa-a-venda"]');
    const botao = await caixa(pagina, ".botao-avancar");
    const barra = await caixa(pagina, ".barra");
    expect(alvo.width).toBeGreaterThanOrEqual(44);
    expect(alvo.height).toBeGreaterThanOrEqual(44);
    expect(alvo.x).toBeGreaterThanOrEqual(0);
    expect(alvo.x + alvo.width).toBeLessThanOrEqual(largura);
    expect(alvo.y).toBeGreaterThanOrEqual(barra.y + barra.height);
    expect(alvo.y + alvo.height).toBeLessThanOrEqual(altura);
    const sobreOBotao = alvo.x + alvo.width > botao.x && alvo.y + alvo.height > botao.y;
    expect(sobreOBotao, JSON.stringify({ alvo, botao })).toBe(false);
    // A placa está mesmo ali: o centro do alvo cai dentro da caixa dela projetada.
    const centro = { x: alvo.x + alvo.width / 2, y: alvo.y + alvo.height / 2 };
    const placa = await pagina.evaluate(() => window.__mundo.projetar(window.__mundo.pontoDoBalao("placa-a-venda")));
    expect(Math.abs(placa.x - centro.x)).toBeLessThan(alvo.width);
    // Quem recebe o toque ali é o botão da placa (o alvo de 44 px), não o canvas atrás dele.
    const noPonto = await pagina.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.dataset.objeto ?? null, centro);
    expect(noPonto).toBe("placa-a-venda");
    if (toque) await pagina.touchscreen.tap(centro.x, centro.y);
    else await pagina.mouse.click(centro.x, centro.y);
    expect(await pagina.evaluate(() => window.__mundo.estado().balao)).toEqual({ objeto: "placa-a-venda", alvo: "placa-a-venda" });
    await expect(pagina.locator(".balao").isVisible()).resolves.toBe(true);
    await expect(pagina.locator(".balao").textContent()).resolves.toMatch(/terreno ao lado/);
    expect(erros).toEqual([]);
    await fechar();
  });

  it("as setas só movem a câmera com o foco no mundo", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    const alvo = () => pagina.evaluate(() => window.__mundo.camera().alvo);
    const inicio = await alvo();
    await pagina.getByRole("button", { name: "Menu" }).focus();
    await pagina.keyboard.press("ArrowLeft");
    expect(await alvo()).toEqual(inicio);
    await pagina.evaluate(() => document.activeElement.blur());
    await pagina.keyboard.press("ArrowLeft");
    const depois = await alvo();
    expect(depois).not.toEqual(inicio);
    await pagina.locator('.alvo-objeto[data-objeto="geladeira"]').focus();
    await pagina.keyboard.press("ArrowUp");
    expect(await alvo()).not.toEqual(depois);
    await fechar();
  });
});

// Mundo 2a.2, critério 1: o botão "Ver a rua" e "Ver a casa", o atalho V e o corte com movimento reduzido.
// Revisão do PR #43, achados 2 e 3: as conferências são feitas em um ou dois quadros, sem espera longa.
const doisQuadros = (pagina) => pagina.evaluate(() => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))));
const lerVista = (pagina) =>
  pagina.evaluate(() => ({ vista: window.__mundo.vista(), telhado: window.__mundo.telhado(), distancia: window.__mundo.camera().distancia, botao: document.querySelector(".botao-vista").textContent }));

describe("vista da rua e da casa", { timeout: 90_000 }, () => {
  it.each([
    [390, 844],
    [1280, 720],
    [640, 360],
  ])("em %ix%i, com movimento reduzido, o botão corta para a rua e de volta para a casa em dois quadros, sem cobrir o botão de avançar", async (largura, altura) => {
    const { pagina, erros, fechar } = await abrir(ambiente, largura, altura, { reducedMotion: "reduce" });
    const botao = pagina.locator(".botao-vista");
    const inicio = await lerVista(pagina);
    expect(inicio).toMatchObject({ vista: "casa", telhado: 0, botao: "Ver a rua" });
    const [vista, avancar] = [await caixa(pagina, ".botao-vista"), await caixa(pagina, ".botao-avancar")];
    expect(vista.height).toBeGreaterThanOrEqual(44);
    expect(vista.x + vista.width).toBeLessThan(avancar.x);
    await botao.click();
    await doisQuadros(pagina);
    const rua = await lerVista(pagina);
    expect(rua).toMatchObject({ vista: "rua", telhado: 1, botao: "Ver a casa" });
    expect(rua.distancia).toBeGreaterThan(inicio.distancia);
    // Um corte: no quadro seguinte nada mais anda.
    await doisQuadros(pagina);
    expect((await lerVista(pagina)).distancia).toBe(rua.distancia);
    await botao.click();
    await doisQuadros(pagina);
    const casa = await lerVista(pagina);
    expect(casa).toMatchObject({ vista: "casa", telhado: 0, botao: "Ver a rua" });
    expect(casa.distancia).toBeCloseTo(inicio.distancia, 3);
    expect(erros).toEqual([]);
    await fechar();
  });

  it("sem movimento reduzido, o V com o foco no mundo troca a vista aos poucos", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    const inicio = await lerVista(pagina);
    await pagina.keyboard.press("v");
    // Um quadro só (no máximo 64 ms de passo): a câmera andou, mas ainda não chegou à rua (1,7 vez a distância da casa).
    await pagina.evaluate(() => new Promise((pronto) => requestAnimationFrame(pronto)));
    const meio = await lerVista(pagina);
    expect(meio).toMatchObject({ vista: "rua", botao: "Ver a casa" });
    expect(meio.distancia).toBeLessThan(inicio.distancia * 1.69);
    await doisQuadros(pagina);
    expect((await lerVista(pagina)).distancia).toBeGreaterThan(inicio.distancia);
    await fechar();
  });

  it("com o foco no menu, o V não muda a vista; com o foco no botão da vista, muda; segurar o V não repete", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720, { reducedMotion: "reduce" });
    const inicio = await lerVista(pagina);
    await pagina.getByRole("button", { name: "Menu" }).focus();
    await pagina.keyboard.press("v");
    await doisQuadros(pagina);
    expect(await lerVista(pagina)).toEqual(inicio);
    await pagina.locator(".botao-vista").focus();
    await pagina.keyboard.press("v");
    await doisQuadros(pagina);
    expect(await lerVista(pagina)).toMatchObject({ vista: "rua", botao: "Ver a casa" });
    // Tecla segurada: só o primeiro aperto conta (os repetidos vêm com repeat).
    await pagina.locator(".botao-vista").evaluate((b) => {
      for (let i = 0; i < 3; i++) b.dispatchEvent(new KeyboardEvent("keydown", { key: "v", repeat: true, bubbles: true }));
    });
    await doisQuadros(pagina);
    expect(await lerVista(pagina)).toMatchObject({ vista: "rua", botao: "Ver a casa" });
    await fechar();
  });
});
