// Mundo 1, critérios 3 a 8, 10 e 11 na página de verdade (build próprio,
// Chromium sem tela): balão ancorado que segue a câmera, melhorar este e
// todos, urgente que pausa, cartão do balanço, nada rola em quatro tamanhos,
// teclado e leitor de tela, alvos de 44 px, movimento reduzido e enquadramento.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarGlb } from "../../../compartilhado/visual/testes/glb_minimo.js";
import { encaixePorId } from "../../regras/encaixes.js";
import { contraste } from "../../regras/paleta.js";
import { abrir, alvosPequenos, FALHA_NO_RENDERIZADOR, foraDaJanela, semAnimacao, semRolagem, SO_WEBGL1, subir } from "./servidor.js";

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
/**
 * Pontos de um encaixe, do centro para as bordas: um móvel ou uma janela pode
 * ter o centro atrás de outro móvel ou de uma parede, e o toque vale num ponto visível dele.
 */
function pontosDoEncaixe(id) {
  const { pos, tamanho } = encaixePorId(id);
  const desvios = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]];
  return [0.5, 0.8, 0.25].flatMap((altura) => desvios.map(([dx, dz]) => [pos[0] + dx * tamanho[0], pos[1] + tamanho[1] * altura, pos[2] + dz * tamanho[2]]));
}
/** Toca pontos do encaixe até um abrir o balão esperado; devolve o ponto da tela (ou null). */
async function tocarNoEncaixe(pagina, alvo, esperado, tocar = (p) => pagina.mouse.click(p.x, p.y)) {
  for (const ponto of pontosDoEncaixe(alvo)) {
    const p = await pagina.evaluate((x) => window.__mundo.projetar(x), ponto);
    await tocar(p);
    const balao = await pagina.evaluate(() => window.__mundo.estado().balao);
    if (balao?.objeto === esperado.objeto && (!esperado.alvo || balao.alvo === esperado.alvo)) return p;
    if (balao) await pagina.keyboard.press("Escape");
  }
  return null;
}
/** Toque curto direto no canvas, mesmo com algo por cima. */
const tocarNoCanvas = (pagina, { x, y }) =>
  pagina.locator("canvas").evaluate((canvas, { x, y }) => {
    const base = { clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", bubbles: true, isPrimary: true, button: 0 };
    canvas.dispatchEvent(new PointerEvent("pointerdown", base));
    canvas.dispatchEvent(new PointerEvent("pointerup", base));
  }, { x, y });
const abrirObjeto = (pagina, id) => pagina.locator(`.alvo-objeto[data-objeto="${id}"]`).evaluate((b) => b.click());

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
    await pagina.getByRole("button", { name: /Avançar semana/ }).click();
    await expect(pagina.getByRole("alertdialog").isVisible()).resolves.toBe(true);
    await conferir("urgente");
    await pagina.getByRole("button", { name: /^Levar ao mecânico/ }).click();
    await pagina.getByRole("button", { name: /Avançar semana/ }).click();
    await pagina.getByRole("button", { name: /Avançar semana/ }).click();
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

  it("balão: melhorar desconta o dinheiro na barra, o nível 3 não tem botão e o desligado diz quanto falta, legível", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    const dinheiro = () => pagina.locator(".medidor-dinheiro .medidor-valor").textContent();
    expect(await dinheiro()).toBe("R$ 3.240");
    await abrirObjeto(pagina, "fogao");
    await expect(pagina.getByText(/Nível 1 de 3/).isVisible()).resolves.toBe(true);
    await pagina.getByRole("button", { name: /^Melhorar \(R\$ 899\)/ }).click();
    expect(await dinheiro()).toBe("R$ 2.341");
    await expect(pagina.getByText(/Nível 2 de 3/).isVisible()).resolves.toBe(true);
    await pagina.getByRole("button", { name: /^Melhorar \(R\$ 1\.599\)/ }).click();
    expect(await dinheiro()).toBe("R$ 742");
    await expect(pagina.getByText(/Nível 3 de 3/).isVisible()).resolves.toBe(true);
    await expect(pagina.locator(".balao").getByText("Nível máximo").isVisible()).resolves.toBe(true);
    expect(await pagina.locator(".balao").getByRole("button", { name: /Melhorar/ }).count()).toBe(0);
    await pagina.keyboard.press("Escape");
    // A geladeira custa mais do que sobrou: o botão fica desligado e diz quanto falta.
    await abrirObjeto(pagina, "geladeira");
    const desligado = pagina.locator(".balao").getByRole("button", { name: /^Melhorar/ });
    await expect(desligado.isDisabled()).resolves.toBe(true);
    expect(await desligado.textContent()).toContain("Faltam R$ 1.757");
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

  it("cerca: \"Melhorar este\" melhora só o módulo tocado", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    await abrirObjeto(pagina, "cerca");
    await pagina.getByRole("button", { name: /Melhorar este/ }).click();
    const niveis = await pagina.evaluate(() => window.__mundo.estado().niveis);
    expect(niveis["cerca-frente-m1p5"]).toBe(2);
    expect(niveis["cerca-frente-m2p5"]).toBe(1);
    await fechar();
  });

  it("o urgente pausa: com o mesmo toque que abre o fogão, nada abre; avançar não anda; Esc não fecha", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    await pagina.waitForFunction(() => window.__mundo.fonte("movel-fogao") !== "forma-simples");
    // Controle positivo: sem pausa, o toque no canvas (num ponto visível do fogão) abre o fogão.
    const p = await tocarNoEncaixe(pagina, "movel-fogao", { objeto: "fogao" }, (ponto) => tocarNoCanvas(pagina, ponto));
    expect(p).not.toBe(null);
    expect(await pagina.evaluate(() => window.__mundo.estado().balao?.objeto)).toBe("fogao");
    await pagina.keyboard.press("Escape");
    await pagina.getByRole("button", { name: /Avançar semana/ }).click();
    const urgente = pagina.getByRole("alertdialog");
    await expect(urgente.isVisible()).resolves.toBe(true);
    await expect(urgente.getByText("O carro quebrou").isVisible()).resolves.toBe(true);
    expect(await pagina.evaluate(() => document.documentElement.dataset.pausado)).toBe("true");
    const semana = await pagina.evaluate(() => window.__mundo.estado().semana);
    // Controle negativo: o mesmo toque, direto no canvas, não abre nada.
    await tocarNoCanvas(pagina, p);
    expect(await pagina.evaluate(() => window.__mundo.estado().balao)).toBe(null);
    await expect(pagina.locator(".botao-avancar").isDisabled()).resolves.toBe(true);
    await pagina.keyboard.press("Escape");
    await expect(urgente.isVisible()).resolves.toBe(true);
    expect(await pagina.evaluate(() => window.__mundo.estado().semana)).toBe(semana);
    await pagina.getByRole("button", { name: /^Deixar parado e ir de ônibus/ }).click();
    await expect(urgente.isVisible()).resolves.toBe(false);
    expect(await pagina.evaluate(() => document.documentElement.dataset.pausado)).toBe("false");
    expect(await pagina.evaluate(() => window.__mundo.estado().semana)).toBe(semana + 1);
    await fechar();
  });

  it("o carro quebrou: cada opção diz na tela como a pessoa vai ao trabalho", async () => {
    const { pagina, fechar } = await abrir(ambiente, 390, 844);
    await pagina.getByRole("button", { name: /Avançar semana/ }).click();
    const opcoes = pagina.getByRole("alertdialog").locator("button.escolha");
    expect(await opcoes.count()).toBe(3);
    const textos = await opcoes.allTextContents();
    expect(textos[0]).toMatch(/^Levar ao mecânico.*R\$ 650 agora.*ônibus R\$ 45/);
    expect(textos[1]).toMatch(/^Mecânico mais barato.*R\$ 350.*quebrar de novo/);
    expect(textos[2]).toMatch(/^Deixar parado e ir de ônibus.*R\$ 180 por mês.*energia −10/);
    for (const texto of textos) expect(texto).toMatch(/Vai de ônibus/);
    await fechar();
  });

  it("Esc não tira o foco do urgente e, sem nada aberto, não mexe no foco", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    const som = pagina.locator(".botao-som");
    await som.focus();
    await pagina.keyboard.press("Escape");
    expect(await som.evaluate((b) => b === document.activeElement)).toBe(true);
    // Menu aberto pelo teclado; depois o urgente: Esc não manda o foco para trás do véu.
    await pagina.getByRole("button", { name: "Menu" }).focus();
    await pagina.keyboard.press("Enter");
    await pagina.locator(".botao-avancar").focus();
    await pagina.keyboard.press("Enter");
    const urgente = pagina.getByRole("alertdialog");
    await expect(urgente.isVisible()).resolves.toBe(true);
    // Decisão 003 J: o foco vai para o título do alertdialog, não para o primeiro botão.
    expect(await pagina.evaluate(() => document.activeElement.id)).toBe("urgente-titulo");
    await pagina.keyboard.press("Escape");
    await expect(urgente.isVisible()).resolves.toBe(true);
    expect(await pagina.evaluate(() => document.activeElement.id)).toBe("urgente-titulo");
    // Shift+Tab a partir do título não sai do diálogo: vai para a última opção.
    await pagina.keyboard.press("Shift+Tab");
    expect(await pagina.evaluate(() => document.activeElement.textContent)).toMatch(/^Deixar parado e ir de ônibus/);
    await pagina.keyboard.press("Tab");
    expect(await urgente.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    expect(await pagina.evaluate(() => document.activeElement.textContent)).toMatch(/^Levar ao mecânico/);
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
    const { pagina, erros, fechar } = await abrir(ambiente, 1280, 720);
    await abrirObjeto(pagina, "cerca");
    await pagina.getByRole("button", { name: /Melhorar todos/ }).click();
    const dinheiro = await pagina.evaluate(() => window.__mundo.estado().medidores.dinheiro);
    await pagina.keyboard.press("Escape");
    await pagina.locator("canvas").evaluate((canvas) => canvas.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
    await conferirPlanta(pagina);
    expect(await pagina.evaluate(() => window.__mundo.estado().medidores.dinheiro)).toBe(dinheiro);
    expect(semAvisoDoWebgl(erros)).toEqual([]);
    await fechar();
  });
});

describe("teclado no mundo", { timeout: 90_000 }, () => {
  it("dificuldade é um radiogroup: um só no Tab, setas trocam a escolha e o foco", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    await pagina.getByRole("button", { name: "Menu" }).click();
    const radios = pagina.getByRole("radio");
    expect(await radios.count()).toBe(3);
    expect(await radios.evaluateAll((lista) => lista.map((r) => r.tabIndex))).toEqual([-1, 0, -1]);
    const camera = await pagina.evaluate(() => window.__mundo.camera().alvo);
    await pagina.getByRole("radio", { name: "Normal" }).focus();
    await pagina.keyboard.press("ArrowRight");
    const apertada = pagina.getByRole("radio", { name: "Apertada" });
    expect(await apertada.getAttribute("aria-checked")).toBe("true");
    expect(await apertada.evaluate((r) => r === document.activeElement && r.tabIndex === 0)).toBe(true);
    await pagina.keyboard.press("ArrowRight");
    expect(await pagina.getByRole("radio", { name: "Tranquila" }).getAttribute("aria-checked")).toBe("true");
    await pagina.keyboard.press("ArrowLeft");
    expect(await apertada.getAttribute("aria-checked")).toBe("true");
    expect(await pagina.evaluate(() => window.__mundo.camera().alvo)).toEqual(camera);
    await fechar();
  });

  it("Tab num objeto fora da tela leva a câmera até ele, e o balão abre apontando para ele", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    const carro = () => pagina.evaluate(() => window.__mundo.projetar(window.__mundo.pontoDoBalao("carro")));
    for (let i = 0; i < 30 && (await carro()).x < 1340; i++) await pagina.keyboard.press("ArrowLeft");
    expect((await carro()).x).toBeGreaterThan(1280);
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

describe("GLB do Modelar no mundo", { timeout: 90_000 }, () => {
  it("troca a forma pelo GLB, remonta ao melhorar (vale o último pedido) e, sem o arquivo, fica a forma simples", async () => {
    // As rotas entram antes da página: o mundo pede os GLB logo ao abrir (a lista deles vem no código).
    const contexto = await ambiente.navegador.newContext({ viewport: { width: 1280, height: 720 } });
    const glb = Buffer.from(criarGlb({ triangulos: 2 }));
    await contexto.route("**/modelos/*.glb", async (rota) => {
      const arquivo = rota.request().url().split("/").at(-1);
      if (arquivo === "cerca-n1.glb") return rota.fulfill({ status: 404, body: "<html>não achou</html>", contentType: "text/html" });
      if (arquivo === "fogao-n2.glb") await new Promise((pronto) => setTimeout(pronto, 1500));
      return rota.fulfill({ body: glb, contentType: "model/gltf-binary" });
    });
    const p = await contexto.newPage();
    const errosDaPagina = [];
    p.on("pageerror", (e) => errosDaPagina.push(String(e)));
    p.on("console", (m) => m.type() === "error" && errosDaPagina.push(m.text()));
    await p.goto(ambiente.url);
    await p.waitForSelector('html[data-estado="pronta"]');
    await p.waitForFunction(() => window.__mundo.fonte("movel-fogao") === "fogao-n1.glb");
    // Sem o arquivo (404 em HTML), a cerca fica com a forma simples, sem erro.
    expect(await p.evaluate(() => window.__mundo.fonte("cerca-frente-m5p5"))).toBe("forma-simples");
    await abrirObjeto(p, "fogao");
    await p.getByRole("button", { name: /^Melhorar \(/ }).click();
    await p.getByRole("button", { name: /^Melhorar \(/ }).click();
    expect(await p.evaluate(() => window.__mundo.estado().niveis["movel-fogao"])).toBe(3);
    await p.waitForFunction(() => window.__mundo.fonte("movel-fogao") === "fogao-n3.glb");
    // O nível 2 chega depois e não passa por cima do 3.
    await p.waitForTimeout(1800);
    expect(await p.evaluate(() => window.__mundo.fonte("movel-fogao"))).toBe("fogao-n3.glb");
    expect(errosDaPagina.filter((e) => !e.startsWith("Failed to load resource"))).toEqual([]);
    await contexto.close();
  });

  it("depois de melhorar um módulo da cerca, o anel continua nele", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720);
    expect(await tocarNoEncaixe(pagina, "cerca-direita-x2-m3p5", { objeto: "cerca", alvo: "cerca-direita-x2-m3p5" })).not.toBe(null);
    expect(await pagina.evaluate(() => window.__mundo.estado().balao)).toEqual({ objeto: "cerca", alvo: "cerca-direita-x2-m3p5" });
    const { pos } = encaixePorId("cerca-direita-x2-m3p5");
    const perto = (anel) => Math.hypot(anel.x - pos[0], anel.z - pos[2]) < 0.01;
    expect(perto(await pagina.evaluate(() => window.__mundo.anel()))).toBe(true);
    await pagina.getByRole("button", { name: /Melhorar este/ }).click();
    expect(await pagina.evaluate(() => window.__mundo.estado().niveis["cerca-direita-x2-m3p5"])).toBe(2);
    await pagina.waitForTimeout(100);
    expect(perto(await pagina.evaluate(() => window.__mundo.anel()))).toBe(true);
    await fechar();
  });
});
