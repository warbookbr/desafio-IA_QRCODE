// Etapa 2, critérios 1 a 8 e 10, no Chromium sem tela: abre a página de
// demonstração (interface/demo.html) pelo servidor de desenvolvimento do Vite,
// joga com teclado, toque e clique e compara com as regras da etapa 1.
// Screenshots opcionais: COMPRAS_SCREENSHOTS=<pasta>.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { avaliarPartida, resultadoDaPartida } from "../../regras/partida.js";
import { rotulosDoCartao, rotulosDoFim } from "../../regras/rotulos.js";
import { jogarComRobo } from "../../robos/robos_compras.js";
import { estadoDeTeste } from "../apoio.js";
import * as A from "./apoio_navegador.js";

let navegador;
beforeAll(async () => (navegador = await A.iniciarNavegador()), 120_000);
afterAll(async () => navegador?.fechar());

const estilo = (pagina, seletor, propriedade) => pagina.locator(seletor).first().evaluate((e, p) => getComputedStyle(e)[p], propriedade);

describe("interface da compra em cartões", { timeout: 60_000 }, () => {
  it("critérios 1, 2 e 4: o teclado joga as escolhas do comparador, com os mesmos cartões, o resultado das regras e 3 estrelas", async () => {
    const semente = 7;
    const robo = jogarComRobo("comparador", estadoDeTeste(semente));
    const vistos = [];
    for (let vez = 0; vez < 2; vez += 1) {
      const { pagina, erros, fechar } = await navegador.abrir(semente);
      vistos.push(await A.jogarComTeclado(pagina, robo.partida.escolhas, expect));
      expect(await A.resultadoDaTela(pagina)).toEqual(robo.resultado);
      // Critério 20: o resultado já leva a cobertura da cesta (lista completa: 1).
      expect((await A.resultadoDaTela(pagina)).coberturaDaCesta).toBe(1);
      expect(await pagina.evaluate(() => [window.__resultadoDoCallback, window.__chamadasDoCallback])).toEqual([robo.resultado, 1]);
      expect(await pagina.locator(".compras-estrelas-texto").innerText()).toBe("3 de 3 estrelas");
      // Depois de concluir, o foco fica no título do fim, que existe e não está desabilitado.
      expect(await A.focado(pagina)).toContain("compras-fim-titulo");
      expect(erros).toEqual([]);
      await fechar();
    }
    expect(vistos[1]).toEqual(vistos[0]);
    robo.partida.lista.itens.forEach((item, i) => {
      expect(vistos[0][i]).toHaveLength(3);
      item.cartoes.forEach((cartao, j) => {
        const r = rotulosDoCartao(cartao);
        for (const parte of [r.nome, r.leva, r.pelaLista, r.antes, r.porMedida, r.destaque, r.promocao].filter(Boolean)) expect(vistos[0][i][j]).toContain(parte);
      });
    });
  });

  it("critério 2: setas com volta, Home e End, foco itinerante, setas sem rolar a página e dica só no teclado", async () => {
    const { pagina, fechar } = await navegador.abrir(11);
    const tabindex = () => pagina.$$eval("#compras .compras-cartao", (b) => b.map((x) => x.tabIndex));
    expect(await tabindex()).toEqual([0, -1, -1]);
    expect(await pagina.locator(".compras-dica").isHidden()).toBe(true);
    const grupo = pagina.locator(".compras-cartoes");
    expect(await grupo.getAttribute("role")).toBe("group");
    const [rotulo, instrucao] = await grupo.evaluate((g) => [g.getAttribute("aria-labelledby"), g.getAttribute("aria-describedby")].map((id) => document.getElementById(id).textContent));
    expect(rotulo).toMatch(/^Item 1 de \d: /);
    expect(instrucao).toContain("setas");
    await pagina.evaluate(() => {
      window.__prevenidas = [];
      window.addEventListener("keydown", (e) => window.__prevenidas.push([e.key, e.defaultPrevented]));
    });
    await pagina.keyboard.press("Tab");
    expect(await pagina.locator(".compras-dica").isVisible()).toBe(true);
    for (const [tecla, indice] of [["ArrowLeft", 2], ["ArrowDown", 0], ["End", 2], ["Home", 0], ["ArrowUp", 2]]) {
      await pagina.keyboard.press(tecla);
      expect(await A.indiceFocado(pagina)).toBe(indice);
    }
    expect(await tabindex()).toEqual([-1, -1, 0]);
    const prevenidas = await pagina.evaluate(() => window.__prevenidas);
    expect(prevenidas.filter(([tecla]) => tecla !== "Tab").every(([, prevenida]) => prevenida)).toBe(true);
    // O foco que chega de fora das setas (toque, programa) vira o foco da tela.
    await pagina.locator(".compras-cartao").nth(1).focus();
    await pagina.keyboard.press("ArrowRight");
    expect(await A.indiceFocado(pagina)).toBe(2);
    await fechar();
  });

  it("critérios 3, 4 e 6: o toque em 360 px joga com itens pulados, sem rolagem horizontal, alvos de 44 px, sem dica das setas e com o resultado das regras", async () => {
    const semente = 23;
    const escolhas = A.partidaDasRegras(semente).lista.itens.map((_, i) => (i % 3 === 1 ? null : i % 3));
    const { pagina, erros, fechar } = await navegador.abrir(semente, { contexto: A.CELULAR });
    expect(await A.semRolagemHorizontal(pagina)).toBe(true);
    await A.fotografar(pagina, "celular-360x740-item", { fullPage: true });
    await A.esperarPronta(pagina);
    await pagina.locator(".compras-cartao").nth(escolhas[0]).tap();
    expect(await pagina.locator(".compras-dica").isHidden()).toBe(true);
    for (const escolha of escolhas.slice(1, -1)) await A.tocarNoItem(pagina, escolha);
    await A.esperarPronta(pagina);
    for (const seletor of [".compras-cartao", ".compras-pular", ".compras-voltar"]) {
      expect(parseFloat(await estilo(pagina, seletor, "minHeight"))).toBeGreaterThanOrEqual(44);
      expect(parseFloat(await estilo(pagina, seletor, "minWidth"))).toBeGreaterThanOrEqual(44);
    }
    await A.jogarComToque(pagina, escolhas.slice(-1));
    expect(await A.semRolagemHorizontal(pagina)).toBe(true);
    await A.fotografar(pagina, "celular-360x740-fim", { fullPage: true });
    for (const seletor of [".compras-concluir", ".compras-voltar"]) {
      expect(parseFloat(await estilo(pagina, seletor, "minHeight"))).toBeGreaterThanOrEqual(44);
      const caixa = await pagina.locator(seletor).boundingBox();
      expect(Math.min(caixa.width, caixa.height)).toBeGreaterThanOrEqual(44);
    }
    await pagina.locator(".compras-concluir").tap();
    await pagina.waitForFunction(() => window.__resultado);
    expect(await A.resultadoDaTela(pagina)).toEqual(A.resultadoDasRegras(semente, escolhas));
    expect(erros).toEqual([]);
    await fechar();
  });

  it("critério 6: desktop com cartões em 3 colunas, num cartão grande por cima do mundo, e sem rolagem horizontal", async () => {
    const { pagina, fechar } = await navegador.abrir(7);
    expect(await A.semRolagemHorizontal(pagina)).toBe(true);
    const topos = await pagina.$$eval(".compras-cartao", (b) => b.map((x) => Math.round(x.getBoundingClientRect().top)));
    expect(new Set(topos).size).toBe(1);
    expect(await estilo(pagina, ".compras", "position")).toBe("fixed");
    expect(await pagina.locator(".compras").evaluate((e) => [e.getAttribute("role"), e.getAttribute("aria-modal"), document.getElementById(e.getAttribute("aria-labelledby")).textContent])).toEqual(["dialog", "true", "Compras do mês"]);
    // O mundo continua por baixo.
    expect(await pagina.locator(".interface .barra").count()).toBe(1);
    await A.fotografar(pagina, "desktop-item", { fullPage: true });
    await A.jogarComToque(pagina, jogarComRobo("promocao", estadoDeTeste(7)).partida.escolhas, { toque: false });
    expect(await A.semRolagemHorizontal(pagina)).toBe(true);
    await A.fotografar(pagina, "desktop-fim", { fullPage: true });
    await fechar();
  });

  it("critério 5: região viva com gasto e saldo, trocada só quando o texto muda; nome curto do cartão e detalhes na descrição; lista com a situação de cada item", async () => {
    const semente = 5;
    const partida = A.partidaDasRegras(semente);
    const { pagina, fechar } = await navegador.abrir(semente);
    const regiao = pagina.locator(".compras-gasto");
    const textoDaRegiao = () => regiao.evaluate((r) => r.textContent);
    expect(await regiao.evaluate((r) => [r.getAttribute("role"), r.getAttribute("aria-live"), r.getAttribute("aria-atomic")])).toEqual(["status", "polite", "true"]);
    expect(await textoDaRegiao()).toBe(`Gasto R$ 0,00 de ${A.formatar(partida.orcamentoCentavos)}. Sobram ${A.formatar(partida.orcamentoCentavos)}.`);
    await pagina.evaluate(() => {
      window.__trocas = 0;
      new MutationObserver((m) => (window.__trocas += m.length)).observe(document.querySelector(".compras-gasto"), { childList: true, subtree: true, characterData: true });
    });
    await A.tocarNoItem(pagina, null, { toque: false });
    await A.tocarNoItem(pagina, null, { toque: false });
    expect(await pagina.evaluate(() => window.__trocas)).toBe(0);
    const cartao = partida.lista.itens[2].cartoes[0];
    const r = rotulosDoCartao(cartao);
    const botao = pagina.getByRole("button", { name: r.nomeAcessivel, exact: true });
    expect(await botao.evaluate((b) => document.getElementById(b.getAttribute("aria-describedby")).textContent)).toBe(r.descricao);
    await A.esperarPronta(pagina);
    await botao.click();
    expect(await pagina.evaluate(() => window.__trocas)).toBeGreaterThan(0);
    expect(await textoDaRegiao()).toBe(`Gasto ${A.formatar(cartao.custoCentavos)} de ${A.formatar(partida.orcamentoCentavos)}. Sobram ${A.formatar(partida.orcamentoCentavos - cartao.custoCentavos)}.`);
    expect(await A.titulo(pagina)).toBe(`Item 4 de ${partida.lista.itens.length}: ${partida.lista.itens[3].nome}`);
    const lista = await pagina.$$eval(".compras-lista li", (lis) => lis.map((li) => [li.textContent, li.getAttribute("aria-current")]));
    const nomes = partida.lista.itens.map((item) => item.nome);
    expect(lista.slice(0, 4)).toEqual([[`${nomes[0]}: pulado`, null], [`${nomes[1]}: pulado`, null], [`${nomes[2]}: ${cartao.nome}`, null], [`${nomes[3]}: agora`, "step"]]);
    expect(lista.slice(4)).toEqual(nomes.slice(4).map((nome) => [nome, null]));
    expect(await pagina.locator(".compras").evaluate((e) => e.classList.contains("compras-estourou"))).toBe(false);
    await fechar();
  });

  it("critério 5: passar do orçamento muda o saldo e marca o painel", async () => {
    const { pagina, fechar } = await navegador.abrir(7);
    await A.jogarComToque(pagina, jogarComRobo("promocao", estadoDeTeste(7)).partida.escolhas, { toque: false });
    expect(await pagina.locator(".compras-gasto").innerText()).toMatch(/Passou R\$ [\d.,]+ do orçamento\.$/);
    expect(await pagina.locator(".compras").evaluate((e) => e.classList.contains("compras-estourou"))).toBe(true);
    await fechar();
  });

  it("critério 7: som desligado não cria AudioContext nem toca; ligado, toca pelo motor", async () => {
    const semente = 9;
    const total = A.partidaDasRegras(semente).lista.itens.length;
    const desligado = await navegador.abrir(semente);
    await A.jogarComTeclado(desligado.pagina, Array.from({ length: total }, (_, i) => (i === 1 ? null : 0)), expect);
    expect(await A.audio(desligado.pagina)).toEqual({ contextos: 0, iniciadas: 0 });
    await desligado.fechar();
    const ligado = await navegador.abrir(semente, { somLigado: true });
    await ligado.pagina.keyboard.press("Tab");
    await ligado.pagina.keyboard.press("Enter");
    expect((await A.audio(ligado.pagina)).iniciadas).toBeGreaterThan(0);
    await ligado.fechar();
  });

  it("critério 8: o fim mostra estrelas, o motivo de cada uma com os números, a saúde, o resumo e as explicações das regras", async () => {
    const semente = 31;
    const escolhas = A.partidaDasRegras(semente).lista.itens.map((_, i) => (i === 0 ? null : 2));
    const final = A.jogarRegras(semente, escolhas);
    const avaliacao = avaliarPartida(final);
    const textos = rotulosDoFim(avaliacao, escolhas.length);
    const { pagina, fechar } = await navegador.abrir(semente);
    await A.jogarComToque(pagina, escolhas, { toque: false });
    expect(await pagina.locator(".compras-estrelas-texto").innerText()).toBe(textos.estrelas);
    expect(await pagina.locator(".compras-estrelas-desenho").innerText()).toBe("★".repeat(avaliacao.estrelas) + "☆".repeat(3 - avaliacao.estrelas));
    expect(await pagina.locator(".compras-estrelas-desenho").getAttribute("aria-hidden")).toBe("true");
    const criterios = await pagina.$$eval(".compras-criterios li", (lis) => lis.map((li) => [li.className, li.innerText.replace(/\s+/g, " ").trim()]));
    expect(criterios).toEqual(textos.criterios.map(({ texto, ganhou }) => [ganhou ? "compras-criterio-ganhou" : "compras-criterio-faltou", `${ganhou ? "★" : "☆"} ${texto}`]));
    expect(await pagina.locator(".compras-saude").innerText()).toBe(textos.saude);
    expect(await pagina.locator(".compras-resumo").innerText()).toBe(resultadoDaPartida(final).resumo);
    expect(await pagina.$$eval(".compras-explicacoes li", (lis) => lis.map((li) => li.innerText.trim()))).toEqual(avaliacao.explicacoes.map((e) => e.texto));
    // O título do fim recebe o foco e descreve as estrelas e o resumo para o leitor de tela.
    expect(await A.focado(pagina)).toContain("compras-fim-titulo");
    const titulo = pagina.locator(".compras-fim-titulo");
    expect(await titulo.evaluate((t) => t.tagName)).toBe("H3");
    expect(await titulo.evaluate((t) => t.getAttribute("aria-describedby").split(" ").map((id) => document.getElementById(id).textContent))).toEqual([textos.estrelas, resultadoDaPartida(final).resumo]);
    await fechar();
  });

  it("critério 10: com movimento reduzido, os cartões não têm transição nem deslocamento no foco", async () => {
    const medir = (pagina) => pagina.evaluate(() => [...document.querySelectorAll(".compras-cartao")].map((b) => [getComputedStyle(b).transitionDuration, getComputedStyle(b).animationName]));
    const normal = await navegador.abrir(3);
    expect((await medir(normal.pagina)).some(([duracao]) => duracao !== "0s")).toBe(true);
    await normal.pagina.keyboard.press("Tab");
    await normal.pagina.waitForTimeout(250);
    expect(await estilo(normal.pagina, ".compras-cartao:focus", "transform")).not.toBe("none");
    await normal.fechar();
    const reduzido = await navegador.abrir(3, { contexto: { ...A.DESKTOP, reducedMotion: "reduce" } });
    for (const [duracao, animacao] of await medir(reduzido.pagina)) {
      expect(duracao.split(",").every((d) => d.trim() === "0s")).toBe(true);
      expect(animacao).toBe("none");
    }
    await reduzido.pagina.keyboard.press("Tab");
    expect(await estilo(reduzido.pagina, ".compras-cartao:focus", "transform")).toBe("none");
    await reduzido.pagina.locator(".compras-cartao").nth(1).hover();
    expect(await estilo(reduzido.pagina, ".compras-cartao:hover", "transform")).toBe("none");
    await reduzido.fechar();
  });
});
