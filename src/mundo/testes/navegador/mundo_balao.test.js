// Mundo na página: balão ancorado, toque no canvas, melhorar, rancho que pausa e teclado com Tab.
// Parte do antigo mundo.test.js, dividido na etapa 2a.2 para as partes do CI.
// Mundo 1, critérios 3 a 8, 10 e 11 na página de verdade (build próprio,
// Chromium sem tela): balão ancorado que segue a câmera, melhorar este e
// todos, urgente que pausa, cartão do balanço, nada rola em quatro tamanhos,
// teclado e leitor de tela, alvos de 44 px, movimento reduzido e enquadramento.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { contraste } from "../../regras/paleta.js";
import { abrir, fazerRancho, subir } from "./servidor.js";
import { abrirObjeto, caixa, tocarNoCanvas, tocarNoEncaixe } from "./ajuda_mundo.js";

let ambiente;

beforeAll(async () => {
  ambiente = await subir();
}, 180_000);

afterAll(async () => {
  await ambiente?.fechar();
});

describe("mundo na página: balão e toque", { timeout: 90_000 }, () => {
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

  it("cerca: o balão mostra o nível, \"Melhorar a frente\" e \"Melhorar a cerca toda\", que dizem quanto falta (mundo 2a.3)", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720, { rancho: true });
    await abrirObjeto(pagina, "cerca");
    await expect(pagina.getByText(/Nível 1 de 3/).isVisible()).resolves.toBe(true);
    const compras = pagina.locator(".balao").getByRole("button", { name: /^Melhorar/ });
    expect(await compras.count()).toBe(2);
    const frente = pagina.getByRole("button", { name: /Melhorar a frente/ });
    await expect(frente.isDisabled()).resolves.toBe(true);
    await expect(frente.textContent()).resolves.toMatch(/Faltam R\$ 120/);
    const conjunto = pagina.getByRole("button", { name: /Melhorar a cerca toda/ });
    // O conjunto da cerca (todos os módulos) custa mais que o dinheiro mais o cofrinho do mês 1.
    await expect(conjunto.isDisabled()).resolves.toBe(true);
    await expect(conjunto.textContent()).resolves.toMatch(/Faltam R\$/);
    await fechar();
  });

  it("o toque no canvas abre janela, porta, móveis e cerca; o telhado não abre balão", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    // O telhado (de longe) só reenquadra: nenhum balão abre.
    await pagina.mouse.move(640, 360);
    for (let i = 0; i < 6; i++) await pagina.mouse.wheel(0, 200);
    await pagina.waitForFunction(() => window.__mundo.telhado() === 1);
    const telhado = await pagina.evaluate(() => window.__mundo.projetar([-4.5, 3.6, -2.4]));
    await pagina.mouse.click(telhado.x, telhado.y);
    expect(await pagina.evaluate(() => window.__mundo.estado().balao)).toBe(null);
    await pagina.waitForFunction(() => window.__mundo.telhado() < 0.05);
    await pagina.waitForFunction(() => ["movel-geladeira", "movel-fogao", "porta-entrada"].every((id) => window.__mundo.fonte(id) !== "forma-simples"));
    // A cerca vem primeiro: os balões de dentro descem o mundo para caber e a frente sai da tela.
    for (const [alvo, objeto] of [
      ["cerca-frente-m5p5", "cerca"],
      ["janela-1", "janelas"],
      ["janela-2", "janelas"],
      ["porta-entrada", "porta"],
      ["movel-geladeira", "geladeira"],
      ["movel-fogao", "fogao"],
    ]) {
      expect(await tocarNoEncaixe(pagina, alvo, { objeto, alvo }), alvo).not.toBe(null);
      expect(await pagina.evaluate(() => window.__mundo.estado().balao), alvo).toEqual({ objeto, alvo });
      await pagina.keyboard.press("Escape");
    }
    await fechar();
  });

  it("balão: melhorar desconta o dinheiro na barra e o desligado diz quanto falta, legível", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720, { rancho: true });
    const dinheiro = () => pagina.locator(".medidor-dinheiro .medidor-valor").textContent();
    // Mês 1 da normal: R$ 3.000 de salário menos R$ 1.595 de contas e R$ 1.045 do rancho; preços de bens.json.
    expect(await dinheiro()).toBe("R$ 360");
    // O micro-ondas (R$ 300, mundo 2a.3) sai do dinheiro e o balão fecha.
    await abrirObjeto(pagina, "fogao");
    await pagina.getByRole("button", { name: /^Comprar micro-ondas \(R\$ 300\)/ }).click();
    expect(await dinheiro()).toBe("R$ 60");
    // O fogão novo custa mais do que sobrou: o botão fica desligado e diz quanto falta.
    await abrirObjeto(pagina, "fogao");
    const desligado = pagina.locator(".balao").getByRole("button", { name: /^Melhorar este/ });
    await expect(desligado.isDisabled()).resolves.toBe(true);
    expect(await desligado.textContent()).toContain("Faltam R$ 839");
    const cores = await desligado.evaluate((b) => {
      const rgb = (texto) => "#" + texto.match(/\d+/g).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("");
      const detalhe = b.querySelector(".botao-detalhe");
      return { texto: rgb(getComputedStyle(b).color), fundo: rgb(getComputedStyle(b).backgroundColor), opacidade: getComputedStyle(b).opacity, detalhe: getComputedStyle(detalhe).opacity };
    });
    expect(cores.opacidade).toBe("1");
    expect(cores.detalhe).toBe("1");
    expect(contraste(cores.texto, cores.fundo)).toBeGreaterThanOrEqual(4.5);
    await fechar();
  });

  it("fogão e placa (revisão do PR #45, achado 8): o micro-ondas espera o rancho, some depois da compra, e a placa diz a entrada e o que falta", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    await abrirObjeto(pagina, "fogao");
    const micro = pagina.locator(".balao").getByRole("button", { name: /^Comprar micro-ondas \(R\$ 300\)/ });
    await expect(micro.isDisabled()).resolves.toBe(true);
    await expect(micro.textContent()).resolves.toContain("Antes, as compras do mês");
    await pagina.keyboard.press("Escape");
    await fazerRancho(pagina);
    await abrirObjeto(pagina, "placa-a-venda");
    await expect(pagina.locator(".balao .balao-texto").textContent()).resolves.toBe(
      "O terreno ao lado está à venda. A entrada é de R$ 4.500. Faltam R$ 4.140, contando o dinheiro e o cofrinho. A compra do terreno chega numa próxima versão do jogo.",
    );
    await pagina.keyboard.press("Escape");
    await abrirObjeto(pagina, "fogao");
    await expect(micro.textContent()).resolves.toContain("Fica na bancada da cozinha");
    await micro.click();
    await abrirObjeto(pagina, "fogao");
    await expect(pagina.locator(".balao").getByRole("button", { name: /Comprar micro-ondas/ }).count()).resolves.toBe(0);
    await fechar();
  });

  it("o rancho pausa: com o mesmo toque que abre o fogão, nada abre; avançar não anda; Esc fecha o rancho", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    await pagina.waitForFunction(() => window.__mundo.fonte("movel-fogao") !== "forma-simples");
    // Controle positivo: sem pausa, o toque no canvas (num ponto visível do fogão) abre o fogão.
    const p = await tocarNoEncaixe(pagina, "movel-fogao", { objeto: "fogao" }, (ponto) => tocarNoCanvas(pagina, ponto));
    expect(p).not.toBe(null);
    expect(await pagina.evaluate(() => window.__mundo.estado().balao?.objeto)).toBe("fogao");
    await pagina.keyboard.press("Escape");
    await pagina.getByRole("button", { name: /Avançar semana/ }).click();
    const rancho = pagina.locator(".dialogo-rancho");
    await expect(rancho.isVisible()).resolves.toBe(true);
    expect(await pagina.evaluate(() => document.documentElement.dataset.pausado)).toBe("true");
    // O foco fica preso no rancho.
    expect(await rancho.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    await pagina.keyboard.press("Shift+Tab");
    expect(await rancho.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    // Controle negativo: o mesmo toque, direto no canvas, não abre nada.
    await tocarNoCanvas(pagina, p);
    expect(await pagina.evaluate(() => window.__mundo.estado().balao)).toBe(null);
    await expect(pagina.locator(".botao-avancar").isDisabled()).resolves.toBe(true);
    await pagina.keyboard.press("Escape");
    await expect(rancho.isVisible()).resolves.toBe(false);
    expect(await pagina.evaluate(() => window.__mundo.estado().semana)).toBe(1);
    expect(await pagina.evaluate(() => document.documentElement.dataset.pausado)).toBe("false");
    await fechar();
  });

  it("Esc sem nada aberto não mexe no foco", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    const som = pagina.locator(".botao-som");
    await som.focus();
    await pagina.keyboard.press("Escape");
    expect(await som.evaluate((b) => b === document.activeElement)).toBe(true);
    await fechar();
  });

  it("teclado: Tab passa por som, menu, dinheiro, lembretes, objetos e avançar; Enter abre e Esc fecha", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    await pagina.locator(".botao-som").focus();
    const nomes = [await pagina.evaluate(() => document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent.trim())];
    for (let i = 0; i < 5; i++) {
      await pagina.keyboard.press("Tab");
      nomes.push(await pagina.evaluate(() => document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent.trim()));
    }
    expect(nomes[0]).toMatch(/^Som/);
    expect(nomes[1]).toBe("Menu");
    expect(nomes[2]).toMatch(/^Dinheiro: R\$ 1\.405; no cofrinho, R\$ 0/);
    expect(nomes[3]).toMatch(/^Lembretes/);
    expect(nomes[4]).toMatch(/^Porta/);
    expect(nomes[5]).toMatch(/^Geladeira/);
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

  it("decisão 003 J: os números da barra não têm aria-live, e o mundo tem uma só região viva", async () => {
    const { pagina, fechar } = await abrir(ambiente, 390, 844);
    expect(await pagina.locator(".barra-medidores").getAttribute("aria-live")).toBe(null);
    expect(await pagina.locator(".barra-tempo").getAttribute("aria-live")).toBe(null);
    const vivas = await pagina.evaluate(() =>
      [...document.querySelectorAll("[aria-live], [role='status'], [role='alert'], [role='log'], [role='timer'], [role='marquee']")]
        .filter((e) => !e.closest("[hidden]"))
        .map((e) => e.className || e.id),
    );
    expect(vivas).toEqual(["aviso-rapido"]);
    await fechar();
  });

});
