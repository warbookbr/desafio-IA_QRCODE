// Mundo na página: os GLB do Modelar no mundo.
// Parte do antigo mundo.test.js, dividido na etapa 2a.2 para as partes do CI.
// Mundo 1, critérios 3 a 8, 10 e 11 na página de verdade (build próprio,
// Chromium sem tela): balão ancorado que segue a câmera, melhorar este e
// todos, urgente que pausa, cartão do balanço, nada rola em quatro tamanhos,
// teclado e leitor de tela, alvos de 44 px, movimento reduzido e enquadramento.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarGlb } from "../../../compartilhado/visual/testes/glb_minimo.js";
import { encaixePorId } from "../../regras/encaixes.js";
import { abrir, fazerRancho, subir } from "./servidor.js";
import { abrirObjeto, tocarNoEncaixe } from "./ajuda_mundo.js";

let ambiente;

beforeAll(async () => {
  ambiente = await subir();
}, 180_000);

afterAll(async () => {
  await ambiente?.fechar();
});


describe("GLB do Modelar no mundo", { timeout: 90_000 }, () => {
  it("troca a forma pelo GLB, remonta ao melhorar (vale o último pedido) e, sem o arquivo, fica a forma simples", async () => {
    // As rotas entram antes da página: o mundo pede os GLB logo ao abrir (a lista deles vem no código).
    const contexto = await ambiente.navegador.newContext({ viewport: { width: 1280, height: 720 } });
    const glb = Buffer.from(criarGlb({ triangulos: 2 }));
    await contexto.route("**/modelos/*.glb", async (rota) => {
      const arquivo = rota.request().url().split("/").at(-1);
      if (arquivo === "geladeira-n1.glb") return rota.fulfill({ status: 404, body: "<html>não achou</html>", contentType: "text/html" });
      if (arquivo === "cerca-n2.glb") await new Promise((pronto) => setTimeout(pronto, 1500));
      return rota.fulfill({ body: glb, contentType: "model/gltf-binary" });
    });
    const p = await contexto.newPage();
    const errosDaPagina = [];
    p.on("pageerror", (e) => errosDaPagina.push(String(e)));
    p.on("console", (m) => m.type() === "error" && errosDaPagina.push(m.text()));
    await p.goto(ambiente.url);
    await p.waitForSelector('html[data-estado="pronta"]');
    await p.locator('[data-dificuldade="normal"]').click();
    await fazerRancho(p);
    const modulo = "cerca-frente-m1p5";
    await p.waitForFunction((id) => window.__mundo.fonte(id) === "cerca-n1.glb", modulo);
    // Sem o arquivo (404 em HTML), a geladeira fica com a forma simples, sem erro.
    expect(await p.evaluate(() => window.__mundo.fonte("movel-geladeira"))).toBe("forma-simples");
    // O módulo da cerca é barato (preço por metro): dá para subir dois níveis no mês 1. O balão vende só
    // a frente ou a cerca toda (mundo 2a.3); um módulo só vai pela API da partida, que o núcleo aceita.
    await abrirObjeto(p, "cerca");
    await p.evaluate((id) => window.__mundo.jogar({ tipo: "melhorar", objeto: "cerca", alvos: [id], nivel: 2 }), modulo);
    await p.evaluate((id) => window.__mundo.jogar({ tipo: "melhorar", objeto: "cerca", alvos: [id], nivel: 3 }), modulo);
    expect(await p.evaluate((id) => window.__mundo.estado().niveis[id], modulo)).toBe(3);
    await p.waitForFunction((id) => window.__mundo.fonte(id) === "cerca-n3.glb", modulo);
    // O nível 2 chega depois e não passa por cima do 3.
    await p.waitForTimeout(1800);
    expect(await p.evaluate((id) => window.__mundo.fonte(id), modulo)).toBe("cerca-n3.glb");
    expect(errosDaPagina.filter((e) => !e.startsWith("Failed to load resource"))).toEqual([]);
    await contexto.close();
  });

  it("depois de melhorar um módulo da cerca, o anel continua nele", async () => {
    const { pagina, fechar } = await abrir(ambiente, 1280, 720, { rancho: true });
    expect(await tocarNoEncaixe(pagina, "cerca-direita-x2-m3p5", { objeto: "cerca", alvo: "cerca-direita-x2-m3p5" })).not.toBe(null);
    expect(await pagina.evaluate(() => window.__mundo.estado().balao)).toEqual({ objeto: "cerca", alvo: "cerca-direita-x2-m3p5" });
    const { pos } = encaixePorId("cerca-direita-x2-m3p5");
    const perto = (anel) => Math.hypot(anel.x - pos[0], anel.z - pos[2]) < 0.01;
    expect(perto(await pagina.evaluate(() => window.__mundo.anel()))).toBe(true);
    // Um módulo só, pela API da partida (o balão da cerca vende a frente ou a cerca toda, mundo 2a.3).
    await pagina.evaluate((id) => window.__mundo.jogar({ tipo: "melhorar", objeto: "cerca", alvos: [id], nivel: 2 }), "cerca-direita-x2-m3p5");
    expect(await pagina.evaluate(() => window.__mundo.estado().niveis["cerca-direita-x2-m3p5"])).toBe(2);
    await pagina.waitForTimeout(100);
    expect(perto(await pagina.evaluate(() => window.__mundo.anel()))).toBe(true);
    await fechar();
  });
});

