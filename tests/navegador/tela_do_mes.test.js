// Núcleo 5, a tela do mês no Chromium (critérios 7 a 19 do plano da etapa 5).
// Sobe o servidor do Vite e serve uma página de teste: o index.html de verdade,
// com a entrada trocada por uma que registra minijogos falsos (só no teste) e
// fixa a semente. Vai para src/nucleo/testes/navegador/ quando o projeto
// "navegador" descobrir essa pasta (depois do PR #15).
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CHROMIUM_LOCAL = "/opt/pw-browsers/chromium";
const executablePath = process.env.CHROMIUM_CAMINHO ?? (existsSync(CHROMIUM_LOCAL) ? CHROMIUM_LOCAL : undefined);
const ARGS_SEM_WEBGL = ["--disable-webgl", "--disable-webgl2", "--disable-3d-apis"];
const CHAVE = "corrida-do-carrinho.progresso.v1";

// Entrada da página de teste: o mercado (compras) leva a cesta inteira e a
// feira (recuperação) pede +2 de saúde; "?vazio" não registra nenhum.
const ENTRADA_DE_TESTE = `
import { iniciarEntrada } from "/src/nucleo/interface/entrada.js";
import { criarRegistro } from "/src/nucleo/regras/registro.js";
const registro = criarRegistro();
if (!location.search.includes("vazio")) {
  registro.registrar({ id: "mercado-de-teste", nome: "Mercado de teste", tipo: "compras", jogar: () => ({
    minijogo: "mercado-de-teste", variacaoDinheiroCentavos: -127500, variacaoSaude: 3,
    itens: [{ produto: "Cesta do mês", quantidade: 1, precoUnitarioCentavos: 127500 }], resumo: "Comprou a cesta do mês." }) });
  registro.registrar({ id: "feira-de-teste", nome: "Feira de teste", tipo: "recuperacao", jogar: () => ({
    minijogo: "feira-de-teste", variacaoDinheiroCentavos: 0, variacaoSaude: 2, itens: [], resumo: "Correu pela feira." }) });
}
let semente = 41;
iniciarEntrada({ registro, novaSemente: () => semente++ });
`;

/* global window, document, getComputedStyle -- usados em pagina.evaluate, no navegador */
let servidor;
let url;
const navegadores = {};

beforeAll(async () => {
  const html = readFileSync(join(RAIZ, "index.html"), "utf8").replace(
    '<script type="module" src="/src/main.js"></script>',
    `<script type="module">${ENTRADA_DE_TESTE}</script>`,
  );
  servidor = await createServer({
    root: RAIZ,
    configFile: false,
    logLevel: "silent",
    appType: "custom",
    server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
    plugins: [
      {
        name: "pagina-de-teste",
        configureServer(s) {
          s.middlewares.use(async (requisicao, resposta, seguir) => {
            if (!requisicao.url.startsWith("/teste.html")) return seguir();
            resposta.setHeader("Content-Type", "text/html; charset=utf-8");
            resposta.end(await s.transformIndexHtml(requisicao.url, html));
          });
        },
      },
    ],
  });
  await servidor.listen();
  url = `${servidor.resolvedUrls.local[0].replace(/\/$/, "")}/teste.html`;
  navegadores.comWebgl = await chromium.launch({ executablePath });
  navegadores.semWebgl = await chromium.launch({ executablePath, args: ARGS_SEM_WEBGL });
}, 120_000);

afterAll(async () => {
  await navegadores.comWebgl?.close();
  await navegadores.semWebgl?.close();
  await servidor?.close();
});

/**
 * Abre a página num contexto novo; `antes` (função, texto ou [função, argumento])
 * roda antes dos scripts da página, para preparar o localStorage.
 */
async function abrir({ webgl = true, busca = "", viewport = { width: 1280, height: 800 }, antes, reducedMotion } = {}) {
  const contexto = await (webgl ? navegadores.comWebgl : navegadores.semWebgl).newContext({ viewport, reducedMotion });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("console", (m) => m.type() === "error" && problemas.push(m.text()));
  pagina.on("pageerror", (e) => problemas.push(e.message));
  if (antes) await pagina.addInitScript(...(Array.isArray(antes) ? antes : [antes]));
  await pagina.goto(`${url}${busca}`);
  await pagina.waitForSelector(`html[data-estado="${webgl ? "pronta" : "sem-webgl"}"]`, { timeout: 30_000 });
  return { pagina, contexto, problemas };
}

const botao = (pagina, nome) => pagina.getByRole("button", { name: nome, exact: true });
const texto = (pagina, seletor) => pagina.locator(seletor).innerText();
const salvo = (pagina) => pagina.evaluate((chave) => JSON.parse(window.localStorage.getItem(chave)), CHAVE);

describe("mês completo jogável com os minijogos falsos (critérios 6, 8, 9, 13 e 16)", () => {
  let pagina;
  let contexto;
  let problemas;
  beforeAll(async () => ({ pagina, contexto, problemas } = await abrir()), 60_000);
  afterAll(() => contexto?.close());

  it("a casa abre no mês 1 com a cena 3D, a lista dos minijogos e o calendário de 1 + 5 dias", async () => {
    expect(await texto(pagina, "#titulo-tela")).toBe("Mês 1");
    expect(await pagina.locator(".casa-vista canvas").count()).toBe(1);
    expect(await pagina.locator(".calendario .dia").count()).toBe(6);
    expect(await botao(pagina, "Jogar Mercado de teste").isEnabled()).toBe(true);
    expect(await pagina.locator(".dica .dica-fonte").first().innerText()).toMatch(/^Fonte: /);
  });

  it("as compras marcam o dia, não gastam energia e ficam indisponíveis no mês", async () => {
    await botao(pagina, "Jogar Mercado de teste").click();
    await pagina.locator(".dia-compras.dia-feito").waitFor();
    expect(await texto(pagina, ".dia-compras")).toMatch(/Mercado de teste: Comprou a cesta do mês/);
    expect(await botao(pagina, "Jogar Mercado de teste").isDisabled()).toBe(true);
    expect(await texto(pagina, ".resumo-do-mes")).toMatch(/Energia\s+100/);
    expect(await texto(pagina, "#anuncio")).toMatch(/Mercado de teste: Comprou a cesta do mês\. Mês 1: saldo R\$ 130,00, saúde 63/);
  });

  it("cada partida de recuperação gasta 20 até acabar a energia, e a saúde não passa do começo do mês", async () => {
    for (let i = 0; i < 5; i += 1) {
      await botao(pagina, "Jogar Feira de teste").click();
      await pagina.locator(".dia-recuperacao.dia-feito").nth(i).waitFor();
    }
    expect(await botao(pagina, "Jogar Feira de teste").isDisabled()).toBe(true);
    expect(await texto(pagina, "#minijogo-feira-de-teste")).toMatch(/Sem energia: a partida custa 20 e resta 0/);
    expect(await texto(pagina, ".resumo-do-mes")).toMatch(/Saúde\s+63 \(regular\)/);
    expect(await texto(pagina, "#anuncio")).toMatch(/energia 0/);
  });

  it("fechar o mês mostra o balanço com situação, cartão, reserva, saúde, cesta e energia do mês seguinte", async () => {
    await botao(pagina, "Fechar o mês 1").click();
    expect(await texto(pagina, "#titulo-tela")).toBe("Balanço do mês 1");
    expect(await pagina.evaluate(() => document.activeElement.id)).toBe("titulo-tela");
    const balanco = await texto(pagina, "#conteudo");
    for (const trecho of ["O mês fechou com R$ 130,00 de sobra", "Cartão", "Reserva de emergência", "Cesta comprada", "Recuperação", "Energia 80"]) {
      expect(balanco).toContain(trecho);
    }
    expect(await texto(pagina, "#anuncio")).toMatch(/Mês 1 fechado/);
  });

  it("o mês seguinte já começou: guardar com valor errado mostra o erro; guardar e comprar à vista seguem as regras", async () => {
    const campo = pagina.getByLabel("Valor em reais");
    await campo.fill("abc");
    await botao(pagina, "Guardar na reserva").click();
    expect(await texto(pagina, "#erros")).toMatch(/Escreva um valor em reais/);
    await campo.fill("100");
    await botao(pagina, "Guardar na reserva").click();
    await pagina.waitForFunction(() => document.querySelector("#anuncio").textContent.startsWith("Guardou R$ 100,00"));
    expect(await texto(pagina, "#erros")).toBe("");
    await botao(pagina, "Comprar Horta em vasos à vista").click();
    await pagina.waitForFunction(() => document.querySelector("#anuncio").textContent.includes("Horta em vasos"));
    expect(await texto(pagina, ".melhoria-comprada")).toMatch(/Já está na casa/);
  });

  it("na casa do mês 2, a horta aparece na legenda e o progresso salvo é o começo do mês 2", async () => {
    await botao(pagina, "Ir para a casa no mês 2").click();
    expect(await texto(pagina, "#titulo-tela")).toBe("Mês 2");
    expect(await texto(pagina, ".legenda")).toMatch(/Horta: Horta em vasos, já na casa/);
    expect(await pagina.locator(".calendario .dia").count()).toBe(1 + 4);
    const progresso = await salvo(pagina);
    expect(progresso.versao).toBe(1);
    expect(progresso.inicio).toMatchObject({ mes: 2, saldoCentavos: 13000, saude: 63, energia: 80 });
    expect(problemas).toEqual([]);
  });

  it("recarregar volta ao começo do mês 2, com o mesmo saldo, saúde e energia", async () => {
    await pagina.reload();
    await pagina.waitForSelector('html[data-estado="pronta"]');
    expect(await texto(pagina, "#titulo-tela")).toBe("Mês 2");
    expect(await texto(pagina, ".resumo-do-mes")).toMatch(/Energia\s+80/);
    expect(await texto(pagina, ".legenda")).not.toMatch(/Horta: Horta em vasos, já na casa/); // comprada no mês 2, depois do começo: não foi salva
  });

  it("recomeçar pede confirmação: cancelar não muda nada e confirmar volta ao mês 1", async () => {
    await botao(pagina, "Recomeçar o jogo").click();
    const dialogo = pagina.getByRole("dialog", { name: "Recomeçar o jogo?" });
    await dialogo.waitFor();
    await botao(pagina, "Cancelar").click();
    expect(await dialogo.isVisible()).toBe(false);
    expect(await texto(pagina, "#titulo-tela")).toBe("Mês 2");
    await botao(pagina, "Recomeçar o jogo").click();
    await botao(pagina, "Apagar e recomeçar").click();
    await pagina.waitForFunction(() => document.querySelector("#titulo-tela").textContent === "Mês 1");
    expect((await salvo(pagina)).inicio.mes).toBe(1);
  });
});

describe("estado vazio (critério 7)", () => {
  it("sem minijogos, a tela diz que ainda não há minijogos e o mês fecha", async () => {
    const { pagina, contexto, problemas } = await abrir({ busca: "?vazio" });
    expect(await texto(pagina, ".secao-minijogos")).toMatch(/Ainda não há minijogos/);
    expect(await pagina.locator(".secao-minijogos button").count()).toBe(0);
    await botao(pagina, "Fechar o mês 1").click();
    expect(await texto(pagina, "#conteudo")).toMatch(/abaixo dos R\$ 892,50 da cesta mínima: saúde -10/);
    expect(problemas).toEqual([]);
    await contexto.close();
  }, 60_000);
});

describe("dado corrompido ou de versão antiga (critério 11)", () => {
  it.each([
    ["danificado", "{ isto não é json", /danificado/],
    ["de outra versão", JSON.stringify({ versao: 0, inicio: {} }), /versão antiga/],
  ])("progresso %s: recomeça do mês 1 com aviso, sem quebrar, e grava o novo", async (_nome, lixo, aviso) => {
    const antes = ([chave, valor]) => {
      if (!window.sessionStorage.getItem("preparado")) {
        window.localStorage.setItem(chave, valor);
        window.sessionStorage.setItem("preparado", "1");
      }
    };
    const { pagina, contexto, problemas } = await abrir({ antes: [antes, [CHAVE, lixo]] });
    expect(await texto(pagina, ".aviso-progresso")).toMatch(aviso);
    expect(await texto(pagina, ".aviso-progresso")).toMatch(/recomeçou do mês 1/);
    expect(await texto(pagina, "#titulo-tela")).toBe("Mês 1");
    expect((await salvo(pagina)).inicio.mes).toBe(1);
    expect(problemas).toEqual([]);
    await contexto.close();
  }, 60_000);

  it("chave de uma versão antiga: aviso e a chave antiga apagada", async () => {
    const antes = `window.sessionStorage.getItem("p") || (window.localStorage.setItem("corrida-do-carrinho.progresso.v0", "{}"), window.sessionStorage.setItem("p", "1"))`;
    const { pagina, contexto } = await abrir({ antes });
    expect(await texto(pagina, ".aviso-progresso")).toMatch(/versão antiga/);
    expect(await pagina.evaluate(() => window.localStorage.getItem("corrida-do-carrinho.progresso.v0"))).toBeNull();
    await contexto.close();
  }, 60_000);
});

describe("sem WebGL (critério 14)", () => {
  it("mostra o aviso que cita o WebGL, a casa em 2D, nenhum canvas, e o mês inteiro funciona", async () => {
    const { pagina, contexto, problemas } = await abrir({ webgl: false });
    expect(await texto(pagina, "#aviso")).toMatch(/WebGL/);
    expect(await pagina.locator("canvas").count()).toBe(0);
    expect(await pagina.locator(".planta .planta-sala").count()).toBe(6);
    await botao(pagina, "Jogar Mercado de teste").click();
    await pagina.locator(".dia-compras.dia-feito").waitFor();
    await botao(pagina, "Jogar Feira de teste").click();
    await pagina.locator(".dia-recuperacao.dia-feito").waitFor();
    await botao(pagina, "Fechar o mês 1").click();
    await botao(pagina, "Ir para a casa no mês 2").click();
    expect(await texto(pagina, "#titulo-tela")).toBe("Mês 2");
    expect(problemas).toEqual([]);
    await contexto.close();
  }, 60_000);
});

describe("teclado, foco e alvos (critério 15)", () => {
  it("o botão de som é o primeiro Tab; todo controle é alcançável, com foco visível e pelo menos 44 px", async () => {
    const { pagina, contexto } = await abrir();
    const controles = await pagina.locator("#jogo :is(button, input):not([disabled]):not(dialog *)").count();
    let vistos = 0;
    for (let i = 0; i < controles + 2; i += 1) {
      await pagina.keyboard.press("Tab");
      const foco = await pagina.evaluate(() => {
        const e = document.activeElement;
        const r = e.getBoundingClientRect();
        const estilo = getComputedStyle(e);
        const novo = e !== document.body && !e.dataset.tabVisto;
        if (novo) e.dataset.tabVisto = "1";
        const nome = `${e.tagName}:${e.getAttribute("aria-label") || e.textContent || e.id}`;
        return { nome, novo, largura: r.width, altura: r.height, contorno: estilo.outlineStyle, som: e.classList.contains("botao-som") };
      });
      if (i === 0) expect(foco.som).toBe(true);
      if (foco.nome.startsWith("BODY")) continue;
      expect(foco.contorno, foco.nome).not.toBe("none");
      expect(Math.min(foco.largura, foco.altura), foco.nome).toBeGreaterThanOrEqual(44);
      if (foco.novo) vistos += 1;
    }
    // Todos os controles do jogo e o de som (fora de #jogo só ele).
    expect(vistos).toBeGreaterThanOrEqual(controles);
    // Enter num minijogo joga pelo teclado.
    await pagina.getByRole("button", { name: "Jogar Mercado de teste" }).focus();
    await pagina.keyboard.press("Enter");
    await pagina.locator(".dia-compras.dia-feito").waitFor();
    await contexto.close();
  }, 60_000);
});

describe("360 px e movimento reduzido (critério 17)", () => {
  it("sem rolagem horizontal na casa e no balanço, e sem animação com prefers-reduced-motion", async () => {
    const { pagina, contexto } = await abrir({ viewport: { width: 360, height: 740 }, reducedMotion: "reduce" });
    const larguraDoConteudo = () => pagina.evaluate(() => document.documentElement.scrollWidth);
    expect(await larguraDoConteudo()).toBeLessThanOrEqual(360);
    expect(await pagina.evaluate(() => document.getAnimations().length)).toBe(0);
    expect(await pagina.evaluate(() => getComputedStyle(document.querySelector(".carregando-roda")).animationName)).toBe("none");
    await botao(pagina, "Jogar Mercado de teste").click();
    await pagina.locator(".dia-compras.dia-feito").waitFor();
    await botao(pagina, "Fechar o mês 1").click();
    await pagina.locator(".situacao").waitFor();
    expect(await larguraDoConteudo()).toBeLessThanOrEqual(360);
    await contexto.close();
  }, 60_000);
});
