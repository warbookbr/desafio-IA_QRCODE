// Mundo na página: nada rola, alvos de 44 px, enquadramento da casa, GLB do nível 1 e desenho sob demanda.
// Parte do antigo mundo.test.js, dividido na etapa 2a.2 para as partes do CI.
// Mundo 1, critérios 3 a 8, 10 e 11 na página de verdade (build próprio,
// Chromium sem tela): balão ancorado que segue a câmera, melhorar este e
// todos, urgente que pausa, cartão do balanço, nada rola em quatro tamanhos,
// teclado e leitor de tela, alvos de 44 px, movimento reduzido e enquadramento.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { encaixePorId } from "../../regras/encaixes.js";
import { abrir, alvosPequenos, foraDaJanela, semAnimacao, semRolagem, subir } from "./servidor.js";
import { abrirObjeto, caixa, TAMANHOS } from "./ajuda_mundo.js";

let ambiente;

beforeAll(async () => {
  ambiente = await subir();
}, 180_000);

afterAll(async () => {
  await ambiente?.fechar();
});

describe("mundo na página", { timeout: 90_000 }, () => {
  it.each(TAMANHOS)("em %ix%i nada rola, tudo o que se toca cabe na janela e tem 44 px, com balão, menu, lembretes, urgente ou cartão", async (largura, altura) => {
    const { pagina, erros, fechar } = await abrir(ambiente, largura, altura);
    const conferir = async (estado) => {
      await semAnimacao(pagina);
      expect(await semRolagem(pagina), estado).toBe(true);
      expect(await foraDaJanela(pagina), estado).toEqual([]);
      expect(await alvosPequenos(pagina), estado).toEqual([]);
    };
    await conferir("início");
    await abrirObjeto(pagina, "geladeira");
    await expect(pagina.locator(".balao").isVisible()).resolves.toBe(true);
    await conferir("balão");
    await pagina.keyboard.press("Escape");
    await abrirObjeto(pagina, "cerca");
    await conferir("balão da cerca");
    await pagina.keyboard.press("Escape");
    await pagina.getByRole("button", { name: "Menu" }).click();
    await conferir("menu");
    await pagina.keyboard.press("Escape");
    await pagina.getByRole("button", { name: /^Lembretes/ }).click();
    await conferir("lembretes");
    await pagina.keyboard.press("Escape");
    await pagina.locator(".medidor-dinheiro").click();
    await conferir("cofrinho");
    await pagina.keyboard.press("Escape");
    // Avançar com o rancho por fazer abre o rancho.
    await pagina.getByRole("button", { name: /Avançar semana/ }).click();
    await expect(pagina.locator(".dialogo-rancho").isVisible()).resolves.toBe(true);
    await conferir("oferta");
    await pagina.getByRole("button", { name: "Deixar", exact: true }).click();
    await conferir("pergunta");
    for (let semana = 1; semana <= 4; semana++) await pagina.locator(".dialogo-rancho .prato").first().click();
    await pagina.locator(".dialogo-rancho .botao-pagar").click();
    await pagina.getByRole("button", { name: /Avançar semana/ }).click();
    await expect(pagina.locator(".dialogo-resumo").isVisible()).resolves.toBe(true);
    await conferir("resumo");
    for (let i = 0; i < 3; i++) {
      await pagina.keyboard.press("Escape");
      await pagina.getByRole("button", { name: /Avançar semana/ }).click();
    }
    await expect(pagina.locator(".dialogo-balanco").isVisible()).resolves.toBe(true);
    await conferir("cartão");
    expect(erros).toEqual([]);
    await fechar();
  });

  it("as peças trocam a forma simples pelo GLB do nível 1 e a casa fica entre a barra e o botão", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    const ids = ["casa", "movel-geladeira", "cerca-frente-m1p5", "vizinha-chique-1"];
    await pagina.waitForFunction((lista) => lista.every((id) => window.__mundo.fonte(id) !== "forma-simples"), ids, { timeout: 30_000 });
    expect(await pagina.evaluate((lista) => lista.map((id) => window.__mundo.fonte(id)), ids)).toEqual(["casa-jogador-n1.glb", "geladeira-n1.glb", "cerca-n1.glb", "vizinha-chique-1.glb"]);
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

  it.each(TAMANHOS)("em %ix%i a casa inteira, com o telhado, fica entre a barra e o botão medidos", async (largura, altura) => {
    const { pagina, fechar } = await abrir(ambiente, largura, altura);
    const barra = await caixa(pagina, ".barra");
    const botao = await caixa(pagina, ".botao-avancar");
    const { pos, tamanho } = encaixePorId("casa");
    const cantos = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, 2.7 + 1.49]) cantos.push([pos[0] + (sx * tamanho[0]) / 2, y, pos[2] + (sz * tamanho[2]) / 2]);
    const pontos = await pagina.evaluate((lista) => lista.map((p) => window.__mundo.projetar(p)), cantos);
    for (const p of pontos) {
      expect(p.y).toBeGreaterThan(barra.y + barra.height);
      expect(p.y).toBeLessThan(botao.y);
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(largura);
    }
    await fechar();
  });

  it("mudar o tamanho da janela mantém a posição e o zoom da câmera", async () => {
    const { pagina, fechar } = await abrir(ambiente, 390, 844);
    await pagina.mouse.move(200, 500);
    await pagina.mouse.down();
    await pagina.mouse.move(150, 420, { steps: 5 });
    await pagina.mouse.up();
    await pagina.mouse.wheel(0, -120);
    await pagina.waitForFunction(() => window.__mundo.camera().velocidade.every((v) => v === 0));
    const antes = await pagina.evaluate(() => window.__mundo.camera());
    await pagina.setViewportSize({ width: 390, height: 788 });
    await pagina.waitForFunction(() => window.innerHeight === 788);
    await pagina.waitForTimeout(100);
    const depois = await pagina.evaluate(() => window.__mundo.camera());
    expect(depois.alvo).toEqual(antes.alvo);
    expect(depois.distancia).toBe(antes.distancia);
    await fechar();
  });

});

describe("mundo na página: desenho", { timeout: 90_000 }, () => {
  it("sem placa de vídeo (o Chromium dos testes usa SwiftShader), desenha com 3/4 dos pixels e sem antisserrilhado", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    const tela = await pagina.evaluate(() => {
      const canvas = document.querySelector("canvas");
      const contexto = canvas.getContext("webgl2");
      return { largura: canvas.width, altura: canvas.height, amostras: contexto.getContextAttributes().antialias };
    });
    expect(tela).toEqual({ largura: 960, altura: 540, amostras: false });
    await fechar();
  });

  it.each([
    ["reduce", 0],
    ["no-preference", 1],
  ])("movimento %s: no reduzido a câmera para ao soltar e o telhado troca sem meio-termo; sem ele, passa pelo meio", async (preferencia, comTransicao) => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720, { reducedMotion: preferencia });
    await pagina.mouse.move(900, 500);
    await pagina.mouse.down();
    await pagina.mouse.move(700, 500, { steps: 3 });
    await pagina.mouse.up();
    // No reduzido, a inércia é zero ao soltar (sem ele, depende do ritmo do arraste).
    if (!comTransicao) expect((await pagina.evaluate(() => window.__mundo.camera())).velocidade).toEqual([0, 0]);
    const antes = await pagina.evaluate(() => window.__mundo.quadros().transicao);
    await pagina.mouse.move(640, 400);
    for (let i = 0; i < 8; i++) await pagina.mouse.wheel(0, 120);
    await pagina.waitForFunction(() => window.__mundo.telhado() === 1);
    const quadrosNoMeio = (await pagina.evaluate(() => window.__mundo.quadros().transicao)) - antes;
    if (comTransicao) expect(quadrosNoMeio).toBeGreaterThan(0);
    else expect(quadrosNoMeio).toBe(0);
    await fechar();
  });

  it("parado, o mundo não redesenha: o pulso do destaque para depois de poucos ciclos", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    await pagina.locator('.alvo-objeto[data-objeto="geladeira"]').focus();
    const quadros = () => pagina.evaluate(() => window.__mundo.quadros().desenhados);
    // Pulsando, desenha (o Chromium sem placa, no CI, desenha poucos quadros por segundo).
    const inicio = Date.now();
    const a = await quadros();
    await pagina.waitForFunction((antes) => window.__mundo.quadros().desenhados >= antes + 2, a, { timeout: 4000 });
    // O pulso dura 4,8 s pelo relógio; depois, nenhum quadro novo.
    await pagina.waitForTimeout(Math.max(0, 6500 - (Date.now() - inicio)));
    const b = await quadros();
    await pagina.waitForTimeout(2000);
    expect((await quadros()) - b).toBe(0);
    await fechar();
  });

  it("o \"!\" do lembrete pula poucas vezes e o main se chama Casa em Dia", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    expect(await pagina.locator("main#jogo").getAttribute("aria-label")).toBe("Casa em Dia");
    const repeticoes = await pagina.locator(".marcador").first().evaluate((m) => getComputedStyle(m).animationIterationCount);
    expect(Number(repeticoes)).toBeLessThanOrEqual(3);
    await fechar();
  });
});

