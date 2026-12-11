// Etapa 2, critérios 11 a 17 (revisão do PR #15), no Chromium sem tela:
// entrada repetida e voltar, título e foco abaixo do painel em telas pequenas e
// com texto grande, erros de som e de callback, desmontar no meio, ids únicos e
// nível do título, sons por evento, contraste do foco e hover só com mouse.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as A from "./apoio_navegador.js";

let navegador;
beforeAll(async () => (navegador = await A.iniciarNavegador()), 120_000);
afterAll(async () => navegador?.fechar());

/** Monta telas extras na página da demonstração, direto pelo módulo, e roda `corpo` com elas. */
function noModulo(pagina, corpo) {
  // Em texto: o Vitest reescreveria o import() de uma função passada ao evaluate.
  return pagina.evaluate(`(async () => {
    const modulo = await import("${A.MODULO}interface/compras.js");
    const { criarPartida } = await import("${A.MODULO}regras/partida.js");
    const { VERSAO_CONTRATO } = await import("${A.MODULO}../../nucleo/contrato/index.js");
    const nova = (semente = 7) => criarPartida({ versaoContrato: VERSAO_CONTRATO, mes: 1, semente, saldoCentavos: 140500, saude: 60, energia: 100 }).partida;
    const conteiner = () => document.body.appendChild(document.createElement("div"));
    const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
    const ctx = { montarCompras: modulo.montarCompras, nova, conteiner, esperar };
    return await (async () => { ${corpo} })();
  })()`);
}

/** Rolagem da página e do corpo do cartão, e posições da cabeça, do título e do foco (relativas à janela). */
const vista = (pagina) =>
  pagina.evaluate(() => {
    const caixa = (e) => e?.getBoundingClientRect();
    const raiz = document.documentElement;
    const janela = caixa(document.querySelector("#compras .compras-janela"));
    const corpo = document.querySelector("#compras .compras-corpo");
    const painel = caixa(document.querySelector("#compras .compras-painel"));
    const titulo = caixa(document.querySelector("#compras .compras-item-titulo, #compras .compras-fim-titulo"));
    const ativo = caixa(document.activeElement);
    return {
      paginaRola: raiz.scrollHeight > innerHeight || raiz.scrollWidth > innerWidth || scrollY !== 0,
      janelaDentro: janela.top >= 0 && janela.left >= 0 && janela.bottom <= innerHeight && janela.right <= innerWidth,
      corpoRola: corpo.scrollHeight > corpo.clientHeight + 1,
      corpoBaixo: caixa(corpo).bottom,
      painelBaixo: painel.bottom,
      tituloTopo: titulo.top,
      tituloBaixo: titulo.bottom,
      ativoTopo: ativo.top,
      ativoBaixo: ativo.bottom,
      altura: innerHeight,
    };
  });

describe("robustez da tela", { timeout: 90_000 }, () => {
  it("critério 11: clique duplo, dois toques e Enter segurado escolhem um item só", async () => {
    const { pagina, fechar } = await navegador.abrir(7);
    await A.esperarPronta(pagina);
    await pagina.locator(".compras-cartao").first().dblclick();
    expect(await A.titulo(pagina)).toMatch(/^Item 2 de /);
    await fechar();
    const celular = await navegador.abrir(7, { contexto: A.CELULAR });
    await A.esperarPronta(celular.pagina);
    await celular.pagina.locator(".compras-pular").scrollIntoViewIfNeeded();
    await A.esperarPronta(celular.pagina);
    const caixa = await celular.pagina.locator(".compras-pular").boundingBox();
    await celular.pagina.touchscreen.tap(caixa.x + 20, caixa.y + 20);
    await celular.pagina.touchscreen.tap(caixa.x + 20, caixa.y + 20);
    expect(await A.titulo(celular.pagina)).toMatch(/^Item 2 de /);
    await celular.fechar();
    const teclado = await navegador.abrir(7);
    await teclado.pagina.keyboard.press("Tab");
    for (let i = 0; i < 4; i += 1) await teclado.pagina.keyboard.down("Enter");
    await teclado.pagina.keyboard.up("Enter");
    expect(await A.titulo(teclado.pagina)).toMatch(/^Item 2 de /);
    await teclado.fechar();
  });

  it("critério 11: dois toques em cartões diferentes em menos de 300 ms escolhem um só; um clique entre 300 e 500 ms depois é aceito", async () => {
    const celular = await navegador.abrir(7, { contexto: A.CELULAR });
    await A.esperarPronta(celular.pagina);
    const cartoes = celular.pagina.locator(".compras-cartao");
    const [a, b] = [await cartoes.nth(0).boundingBox(), await cartoes.nth(2).boundingBox()];
    await celular.pagina.touchscreen.tap(a.x + 20, a.y + 20);
    await celular.pagina.waitForTimeout(120);
    await celular.pagina.touchscreen.tap(b.x + 20, b.y + 20);
    expect(await A.titulo(celular.pagina)).toMatch(/^Item 2 de /);
    await celular.fechar();
    const { pagina, fechar } = await navegador.abrir(7);
    await A.esperarPronta(pagina);
    const caixa = await pagina.locator(".compras-cartao").first().boundingBox();
    await pagina.mouse.click(caixa.x + 30, caixa.y + 30);
    await pagina.waitForTimeout(400);
    // Mesmo ponto, ~400 ms depois: o navegador marca detail 2 (o segundo clique de um duplo), e a escolha vale.
    const detalhe = pagina.evaluate(() => new Promise((r) => document.addEventListener("click", (e) => r(e.detail), { once: true, capture: true })));
    await pagina.mouse.down({ clickCount: 2 });
    await pagina.mouse.up({ clickCount: 2 });
    expect(await detalhe).toBe(2);
    expect(await A.titulo(pagina)).toMatch(/^Item 3 de /);
    await fechar();
  });

  it("critério 18: o valor do caixa é o maior texto de cada cartão", async () => {
    const { pagina, fechar } = await navegador.abrir(4, { contexto: { ...A.CELULAR, viewport: { width: 360, height: 640 } } });
    const maiores = await pagina.$$eval(".compras-cartao", (cartoes) =>
      cartoes.map((c) => {
        const tamanho = (e) => parseFloat(getComputedStyle(e).fontSize);
        const pago = tamanho(c.querySelector(".compras-cartao-pago"));
        const outros = [...c.querySelectorAll("span")].filter((e) => !e.closest(".compras-cartao-pago") && !e.hidden && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
        return pago > Math.max(...outros.map(tamanho));
      }),
    );
    expect(maiores).toEqual([true, true, true]);
    await fechar();
  });

  it("valores em dinheiro não se partem em 360 px, no cartão e no fim", async () => {
    const semente = 2;
    const { pagina, fechar } = await navegador.abrir(semente, { contexto: { ...A.CELULAR, viewport: { width: 360, height: 640 } } });
    const conferir = () =>
      pagina.evaluate(() => {
        const valores = [...document.querySelectorAll(".compras .compras-dinheiro")];
        const partidos = valores.filter((e) => e.getClientRects().length > 1).map((e) => e.textContent);
        // Todo "R$" visível da tela (fora das descrições escondidas) está num valor que não quebra.
        const caminhante = document.createTreeWalker(document.querySelector(".compras"), NodeFilter.SHOW_TEXT);
        const soltos = [];
        for (let n = caminhante.nextNode(); n; n = caminhante.nextNode()) if (n.textContent.includes("R$") && !n.parentElement.closest(".compras-dinheiro, [hidden]")) soltos.push(n.textContent);
        return { quantos: valores.length, partidos, soltos };
      });
    const item = await conferir();
    expect(item.quantos).toBeGreaterThan(3);
    expect(item.partidos).toEqual([]);
    expect(item.soltos).toEqual([]);
    await A.jogarComToque(pagina, A.partidaDasRegras(semente).lista.itens.map(() => 0));
    const fim = await conferir();
    expect(fim.quantos).toBeGreaterThan(8);
    expect(fim.partidos).toEqual([]);
    expect(fim.soltos).toEqual([]);
    await fechar();
  });

  it("a marca do item pulado é um ícone, sem traço no CSS", async () => {
    const { pagina, fechar } = await navegador.abrir(7);
    await A.tocarNoItem(pagina, null, { toque: false });
    await A.esperarPronta(pagina);
    const pulado = pagina.locator(".compras-lista-pulado").first();
    expect(await pulado.locator(".icone-fechar").count()).toBe(1);
    const marcas = await pagina.$$eval(".compras-lista-item", (lis) => lis.map((li) => getComputedStyle(li, "::before").content));
    expect(marcas.some((m) => /[\u2010-\u2015-]/.test(m))).toBe(false);
    await fechar();
  });

  it("critério 11: voltar desfaz a última escolha, também do fim, e o resultado continua igual ao das regras", async () => {
    const semente = 13;
    const partida = A.partidaDasRegras(semente);
    const escolhas = partida.lista.itens.map((_, i) => i % 3);
    const { pagina, fechar } = await navegador.abrir(semente);
    expect(await pagina.locator(".compras-voltar").count()).toBe(0);
    await A.tocarNoItem(pagina, 2, { toque: false });
    await A.esperarPronta(pagina);
    await pagina.locator(".compras-voltar").click();
    expect(await A.titulo(pagina)).toMatch(/^Item 1 de /);
    expect(await pagina.$$eval(".compras-cartao", (b) => b.map((x) => x.tabIndex))).toEqual([-1, -1, 0]);
    expect(await pagina.locator(".compras-gasto").textContent()).toContain("Gasto R$ 0,00");
    await A.jogarComToque(pagina, escolhas, { toque: false });
    await pagina.locator(".compras-voltar").click();
    expect(await A.titulo(pagina)).toBe(`Item ${escolhas.length} de ${escolhas.length}: ${partida.lista.itens.at(-1).nome}`);
    await A.jogarComToque(pagina, escolhas.slice(-1), { toque: false });
    await pagina.locator(".compras-concluir").click();
    await pagina.waitForFunction(() => window.__resultado);
    expect(await A.resultadoDaTela(pagina)).toEqual(A.resultadoDasRegras(semente, escolhas));
    expect(await pagina.locator(".compras-voltar").count()).toBe(0);
    await fechar();
  });

  it("critério 12: sem rolagem de página em 360x640, 390x844, 1280x720 e 1920x1080; o item cabe no cartão e o título e o foco ficam à vista", async () => {
    const tamanhos = [
      { viewport: { width: 360, height: 640 }, celular: true },
      { viewport: { width: 390, height: 844 }, celular: true },
      { viewport: { width: 1280, height: 720 } },
      { viewport: { width: 1920, height: 1080 } },
    ];
    for (const { viewport, celular } of tamanhos) {
      // Sementes com armadilha de nome longo e com 8 itens.
      for (const semente of [4, 7]) {
        const { pagina, fechar } = await navegador.abrir(semente, { contexto: celular ? { ...A.CELULAR, viewport } : { viewport } });
        const painel = await pagina.locator(".compras-painel").boundingBox();
        expect(painel.height).toBeLessThanOrEqual(viewport.height * 0.3);
        for (const escolha of [null, 1, null, 0, 2]) {
          const v = await vista(pagina);
          expect(v.paginaRola, `${viewport.width}x${viewport.height}`).toBe(false);
          expect(v.janelaDentro).toBe(true);
          expect(v.corpoRola, `item cabe em ${viewport.width}x${viewport.height}, semente ${semente}`).toBe(false);
          expect(v.tituloTopo).toBeGreaterThanOrEqual(v.painelBaixo - 1);
          expect(v.tituloBaixo).toBeLessThanOrEqual(v.corpoBaixo);
          await A.tocarNoItem(pagina, escolha, { toque: Boolean(celular) });
          const p = await vista(pagina);
          expect(p.ativoTopo).toBeGreaterThanOrEqual(p.painelBaixo - 1);
          expect(p.ativoBaixo).toBeLessThanOrEqual(p.corpoBaixo + 1);
        }
        await fechar();
      }
    }
    // No fim, também sem rolagem de página e com os botões à vista.
    for (const { viewport, celular } of tamanhos) {
      const semente = 9;
      const { pagina, fechar } = await navegador.abrir(semente, { contexto: celular ? { ...A.CELULAR, viewport } : { viewport } });
      await A.jogarComToque(pagina, A.partidaDasRegras(semente).lista.itens.map(() => 0), { toque: Boolean(celular) });
      const v = await vista(pagina);
      expect(v.paginaRola).toBe(false);
      expect(v.janelaDentro).toBe(true);
      const concluir = await pagina.locator(".compras-concluir").boundingBox();
      expect(concluir.y + concluir.height).toBeLessThanOrEqual(viewport.height);
      await fechar();
    }
  });

  it("critério 12: celular deitado (640x360) e tela baixa pelo teclado: o cartão focado fica dentro do cartão grande, abaixo da cabeça", async () => {
    for (const contexto of [{ ...A.CELULAR, viewport: { width: 640, height: 360 } }, { viewport: { width: 360, height: 500 } }]) {
      const { pagina, fechar } = await navegador.abrir(4, { contexto });
      await pagina.keyboard.press("Tab");
      for (const tecla of ["ArrowDown", "ArrowDown", "ArrowDown", "ArrowUp"]) {
        await pagina.keyboard.press(tecla);
        const p = await vista(pagina);
        expect(p.paginaRola).toBe(false);
        expect(p.ativoTopo).toBeGreaterThanOrEqual(p.painelBaixo - 1);
        expect(p.ativoBaixo).toBeLessThanOrEqual(p.corpoBaixo + 1);
      }
      await fechar();
    }
  });

  it("critério 12: com texto a 200%, a cabeça passa a rolar junto e o título continua visível", async () => {
    const { pagina, fechar } = await navegador.abrir(4, { contexto: { ...A.CELULAR, viewport: { width: 360, height: 640 } } });
    const solto = () => pagina.locator(".compras").evaluate((e) => e.classList.contains("compras-painel-solto"));
    expect(await solto()).toBe(false);
    await pagina.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    await pagina.waitForFunction(() => document.querySelector(".compras").classList.contains("compras-painel-solto"));
    expect(await A.semRolagemHorizontal(pagina)).toBe(true);
    await A.tocarNoItem(pagina, null);
    const p = await vista(pagina);
    expect(p.paginaRola).toBe(false);
    expect(p.tituloTopo).toBeGreaterThanOrEqual(0);
    expect(p.tituloTopo).toBeLessThan(p.altura);
    await A.fotografar(pagina, "celular-360x640-texto-200");
    await fechar();
  });

  it("critérios 13 e 14: erro do som e de aoTerminar não param a tela; desmontar no meio resolve com null; concluir duas vezes chama uma vez", async () => {
    const { pagina, fechar } = await navegador.abrir(7);
    const saida = await noModulo(
      pagina,
      `const { montarCompras, nova, conteiner, esperar } = ctx;
       const out = {};
       const a = conteiner();
       const ta = montarCompras(a, nova(), { motor: { tocar() { throw new Error("som quebrou"); } } });
       await esperar(350); a.querySelector(".compras-cartao").click();
       await esperar(350); a.querySelector(".compras-cartao").click();
       out.somQuebrado = [a.querySelector(".compras-item-titulo").textContent.slice(0, 9), a.querySelector(".compras-gasto").textContent.startsWith("Gasto R$ 0,00")];
       ta.desmontar();
       const b = conteiner(); let chamadasB = 0;
       const tb = montarCompras(b, nova(), { aoTerminar: () => chamadasB++ });
       await esperar(350); b.querySelector(".compras-cartao").click();
       tb.desmontar(); tb.desmontar();
       out.desmontar = { resultado: await tb.terminou, filhos: b.children.length, chamadasB };
       const c = conteiner(); let chamadasC = 0;
       const tc = montarCompras(c, nova(), { aoTerminar: () => { chamadasC++; throw new Error("callback"); } });
       while (c.querySelector(".compras-pular")) { await esperar(310); c.querySelector(".compras-pular").click(); }
       await esperar(310);
       const concluir = c.querySelector(".compras-concluir");
       concluir.click(); concluir.click(); concluir.dispatchEvent(new MouseEvent("click", { bubbles: true }));
       const resultado = await Promise.race([tc.terminou, esperar(300).then(() => "pendente")]);
       out.callback = { minijogo: resultado.minijogo, chamadasC, desabilitado: concluir.disabled, foco: document.activeElement.className };
       tc.desmontar();
       out.depoisDeDesmontar = await tc.terminou === resultado;
       return out;`,
    );
    expect(saida.somQuebrado).toEqual(["Item 3 de", false]);
    expect(saida.desmontar).toEqual({ resultado: null, filhos: 0, chamadasB: 0 });
    expect(saida.callback).toEqual({ minijogo: "compras-em-cartoes", chamadasC: 1, desabilitado: true, foco: "compras-fim-titulo" });
    expect(saida.depoisDeDesmontar).toBe(true);
    await fechar();
  });

  it("critério 15: cada evento toca a própria receita, depois de a tela mudar", async () => {
    const { pagina, fechar } = await navegador.abrir(6);
    const tocadas = await noModulo(
      pagina,
      `const { montarCompras, nova, conteiner, esperar } = ctx;
       const tocadas = [];
       const raiz = conteiner();
       const motor = { tocar: (receita) => tocadas.push([receita, raiz.querySelector(".compras-item-titulo, .compras-fim-titulo").textContent.slice(0, 9)]) };
       montarCompras(raiz, nova(6), { motor, receitas: { escolha: "escolha", pular: "pular", fim: "fim" } });
       const total = raiz.querySelectorAll(".compras-lista li").length;
       for (let i = 0; i < total; i += 1) { await esperar(310); raiz.querySelector(i === 1 ? ".compras-pular" : ".compras-cartao").click(); }
       return { tocadas, total };`,
    );
    const esperado = Array.from({ length: tocadas.total }, (_, i) => [i === tocadas.total - 1 ? "fim" : i === 1 ? "pular" : "escolha", i === tocadas.total - 1 ? "Compra fe" : `Item ${i + 2} de`]);
    expect(tocadas.tocadas).toEqual(esperado);
    await fechar();
  });

  it("critério 16: ids únicos por montagem e nível do título como opção (padrão h2)", async () => {
    const { pagina, fechar } = await navegador.abrir(7);
    const saida = await noModulo(
      pagina,
      `const { montarCompras, nova, conteiner } = ctx;
       montarCompras(conteiner(), nova()); montarCompras(conteiner(), nova(), { nivelDoTitulo: 3 });
       const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
       const telas = [...document.querySelectorAll(".compras")];
       return { repetidos: ids.filter((id, i) => ids.indexOf(id) !== i), niveis: telas.map((t) => [t.querySelector(".compras-titulo").tagName, t.querySelector(".compras-item-titulo").tagName]), h1: document.querySelectorAll("h1").length };`,
    );
    expect(saida.repetidos).toEqual([]);
    expect(saida.niveis).toEqual([["H2", "H3"], ["H2", "H3"], ["H3", "H4"]]);
    expect(saida.h1).toBe(0);
    await fechar();
  });

  it("critério 17: contorno do foco com 4,5:1 ou mais sobre o próprio fundo e o de fora; etiquetas de 14 px ou mais", async () => {
    const { pagina, fechar } = await navegador.abrir(4);
    const contraste = () =>
      pagina.evaluate(() => {
        const rgb = (cor) => cor.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
        const luz = (cor) => rgb(cor).map((c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0);
        const razao = (a, b) => (Math.max(luz(a), luz(b)) + 0.05) / (Math.min(luz(a), luz(b)) + 0.05);
        const fundo = (e) => {
          for (let no = e; no; no = no.parentElement) if (rgb(getComputedStyle(no).backgroundColor).length && !/rgba\(.*, 0\)|transparent/.test(getComputedStyle(no).backgroundColor)) return getComputedStyle(no).backgroundColor;
          return "rgb(255, 255, 255)";
        };
        const ativo = document.activeElement;
        const estilo = getComputedStyle(ativo);
        return { classe: ativo.className, largura: parseFloat(estilo.outlineWidth), proprio: razao(estilo.outlineColor, fundo(ativo)), fora: razao(estilo.outlineColor, fundo(ativo.parentElement)) };
      });
    const vistos = [];
    await pagina.keyboard.press("Tab");
    vistos.push(await contraste());
    await pagina.keyboard.press("Tab");
    vistos.push(await contraste());
    await pagina.keyboard.press("Enter");
    await pagina.keyboard.press("Tab");
    vistos.push(await contraste());
    expect(vistos.map((v) => v.classe.split(" ").find((c) => /^compras-(cartao|pular|voltar)$/.test(c)))).toEqual(["compras-cartao", "compras-pular", "compras-voltar"]);
    for (const visto of vistos) {
      expect(visto.largura).toBeGreaterThanOrEqual(3);
      expect(visto.proprio).toBeGreaterThanOrEqual(4.5);
      expect(visto.fora).toBeGreaterThanOrEqual(4.5);
    }
    const etiquetas = await pagina.$$eval(".compras-etiqueta, .compras-lista-item", (es) => es.map((e) => parseFloat(getComputedStyle(e).fontSize)));
    expect(etiquetas.length).toBeGreaterThan(0);
    for (const tamanho of etiquetas) expect(tamanho).toBeGreaterThanOrEqual(14);
    await fechar();
  });

  // As estrelas desenhadas são enfeite (aria-hidden), com contorno escuro; o número delas está no texto ao lado.
  it("critério 17: todo texto da tela, no item e no fim, tem contraste de 4,5:1 ou mais sobre o próprio fundo", async () => {
    const medir = (pagina) =>
      pagina.evaluate(() => {
        const rgba = (cor) => cor.match(/[\d.]+/g).map(Number);
        const luz = (cor) => rgba(cor).slice(0, 3).map((c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0);
        const razao = (a, b) => (Math.max(luz(a), luz(b)) + 0.05) / (Math.min(luz(a), luz(b)) + 0.05);
        const fundo = (e) => {
          for (let no = e; no; no = no.parentElement) {
            const cor = getComputedStyle(no).backgroundColor;
            const partes = rgba(cor);
            if (partes.length === 3 || partes[3] === 1) return cor;
          }
          return "rgb(255, 255, 255)";
        };
        const ruins = [];
        const textos = [...document.querySelectorAll(".compras *")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.getClientRects().length && !e.closest("[hidden], .so-leitor, .compras-lista-detalhe, .compras-estrelas-desenho"));
        for (const e of textos) {
          const r = razao(getComputedStyle(e).color, fundo(e));
          if (r < 4.5) ruins.push(`${e.className || e.tagName}: ${r.toFixed(2)}`);
        }
        return { quantos: textos.length, ruins };
      });
    // Semente 4: o item 1 tem a armadilha (etiquetas e "leva a mais"); mede todos os itens e o fim.
    const semente = 4;
    const { pagina, fechar } = await navegador.abrir(semente);
    const primeiro = await medir(pagina);
    expect(primeiro.quantos).toBeGreaterThan(10);
    expect(await pagina.locator(".compras-cartao-amais").count()).toBeGreaterThan(0);
    expect(await pagina.locator(".compras-etiqueta-promocao").count()).toBeGreaterThan(0);
    for (const _ of A.partidaDasRegras(semente).lista.itens) {
      expect((await medir(pagina)).ruins).toEqual([]);
      await A.tocarNoItem(pagina, 2, { toque: false });
    }
    await A.esperarPronta(pagina);
    expect((await medir(pagina)).ruins).toEqual([]);
    await fechar();
  });

  it("diálogo: abre com o foco no título, o primeiro Tab chega ao primeiro cartão e o Tab dá a volta dentro do cartão grande", async () => {
    const { pagina, fechar } = await navegador.abrir(7);
    expect(await A.focado(pagina)).toContain("compras-titulo");
    await pagina.keyboard.press("Tab");
    expect(await A.indiceFocado(pagina)).toBe(0);
    await pagina.keyboard.press("Tab");
    expect(await A.focado(pagina)).toContain("compras-pular");
    await pagina.keyboard.press("Tab");
    expect(await A.indiceFocado(pagina)).toBe(0);
    await pagina.keyboard.press("Shift+Tab");
    expect(await A.focado(pagina)).toContain("compras-pular");
    await fechar();
  });

  it("critério 17: o hover levanta o cartão só com mouse; no toque, não", async () => {
    const mouse = await navegador.abrir(4);
    await mouse.pagina.locator(".compras-cartao").nth(1).hover();
    await mouse.pagina.waitForTimeout(250);
    expect(await mouse.pagina.locator(".compras-cartao").nth(1).evaluate((e) => getComputedStyle(e).transform)).not.toBe("none");
    await mouse.fechar();
    const toque = await navegador.abrir(4, { contexto: A.CELULAR });
    expect(await toque.pagina.evaluate(() => matchMedia("(hover: hover)").matches)).toBe(false);
    await toque.pagina.locator(".compras-cartao").nth(1).hover();
    await toque.pagina.waitForTimeout(250);
    expect(await toque.pagina.locator(".compras-cartao").nth(1).evaluate((e) => getComputedStyle(e).transform)).toBe("none");
    await toque.fechar();
  });
});
