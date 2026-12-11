// Foto do jogo: sobe o Vite em modo de desenvolvimento (com o gancho
// window.__mundo), abre o jogo num Chromium sem tela no tamanho pedido, leva o
// jogo ao estado e à vista pedidos, salva um PNG em fotos/ (fora do git), lista
// os erros de console e de página e os elementos da interface cortados pela
// borda da tela. Sai com código 1 se houver erro de página e 2 se os argumentos
// não valem. Guia: docs/frentes/evals.md, seção "Fotografar o jogo".
// Uso: npm run foto -- <rua|casa|movel:<id>> <celular|computador> [abertura|inicio-do-mes|semana-3|rancho] [--terreno n1] [--saida pasta]
import { existsSync, mkdirSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";
import { elementosCortados, lerArgumentos, nomeDoArquivo } from "./foto_regras.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHROMIUM_LOCAL = "/opt/pw-browsers/chromium";
const ESPERA_MS = 60_000;
// O que é interativo ou informa (o mesmo critério dos testes de navegador do mundo).
const SELETOR_INTERFACE = "button, a[href], [role='radio'], .medidor, .barra-tempo, .balao, [role='dialog'], [role='alertdialog']";

/* global window, document, getComputedStyle -- usados dentro de pagina.evaluate e waitForFunction, no navegador */
const caminhoDoChromium = () => process.env.CHROMIUM_CAMINHO ?? (existsSync(CHROMIUM_LOCAL) ? CHROMIUM_LOCAL : undefined);

/** Espera as animações de abrir (balão, diálogos) e a viagem da câmera terminarem. */
async function assentar(pagina) {
  await pagina.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.target?.classList?.contains("marcador")), null, { timeout: ESPERA_MS });
  await pagina.waitForFunction(() => (window.__mundo?.camera()?.velocidade ?? [0, 0]).every((v) => v === 0), null, { timeout: ESPERA_MS });
  await pagina.waitForTimeout(400);
}

// Quando cada estado chegou. O jogo abre na semana 2 do mês 1 (dados de exemplo
// do mundo); o início do mês é a semana 1 do mês seguinte, depois do balanço.
const CHEGOU = {
  "inicio-do-mes": (e) => e.mes > 1 && e.semana === 1 && !e.cartao,
  "semana-3": (e) => e.semana === 3 && !e.urgente && !e.cartao,
};

/** Joga pela interface, como o jogador: avança a semana, escolhe a primeira saída do urgente e fecha o balanço. */
async function levarAoEstado(pagina, estado) {
  if (estado === "abertura") return;
  for (let passo = 0; passo < 12; passo++) {
    const atual = await pagina.evaluate(() => window.__mundo.estado());
    if (CHEGOU[estado](atual)) return;
    if (atual.urgente) await pagina.getByRole("alertdialog").locator("button.escolha").first().click();
    else if (atual.cartao) await pagina.locator(".dialogo-balanco button.botao-largo").click();
    else await pagina.locator("button.botao-avancar").click();
    await pagina.waitForFunction((antes) => JSON.stringify(window.__mundo.estado()) !== antes, JSON.stringify(atual), { timeout: ESPERA_MS });
  }
  throw new Error(`o jogo não chegou ao estado "${estado}" em 12 passos`);
}

async function levarAVista(pagina, vista) {
  if (vista.tipo === "casa") {
    // Aproxima a câmera no mesmo alvo até o interior aparecer (telhado e fachada somem).
    await pagina.evaluate(() => {
      const camera = window.__mundo.camera();
      window.__mundo.definirCamera(camera.alvo, camera.distanciaBase * 0.5);
    });
    await pagina.waitForFunction(() => window.__mundo.telhado() < 0.05, null, { timeout: ESPERA_MS });
  } else if (vista.tipo === "movel") {
    // O botão acessível do objeto abre o balão dele, como o toque.
    await pagina.evaluate((id) => document.querySelector(`.objetos button[data-objeto="${id}"]`).click(), vista.id);
    await pagina.waitForFunction((id) => window.__mundo.estado().balao?.objeto === id, vista.id, { timeout: ESPERA_MS });
  }
}

const medirInterface = (pagina) =>
  pagina.evaluate((seletor) =>
    [...document.querySelectorAll(seletor)]
      .filter((e) => !e.classList.contains("marcador"))
      .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden" && !e.closest("[hidden]"))
      .map((e) => {
        const r = e.getBoundingClientRect();
        const nome = e.getAttribute("aria-label") ?? (e.textContent.trim().slice(0, 40) || e.className);
        return { nome, x: r.x, y: r.y, largura: r.width, altura: r.height };
      }),
  SELETOR_INTERFACE);

/** Tira a foto; devolve { arquivo, console, pagina, cortados }. */
export async function fotografar(pedido) {
  const saida = resolve(pedido.saida ?? join(RAIZ, "fotos"));
  mkdirSync(saida, { recursive: true });
  const arquivo = join(saida, nomeDoArquivo(pedido));
  const servidor = await createServer({ root: RAIZ, mode: "development", logLevel: "silent", server: { host: "127.0.0.1", port: 0, strictPort: false, hmr: false } });
  const erros = { console: [], pagina: [] };
  let navegador;
  try {
    await servidor.listen();
    const url = servidor.resolvedUrls.local[0];
    navegador = await chromium.launch({ executablePath: caminhoDoChromium() });
    const { largura, altura } = pedido.tamanho;
    const pagina = await navegador.newPage({ viewport: { width: largura, height: altura } });
    pagina.on("console", (m) => m.type() === "error" && erros.console.push(m.text()));
    pagina.on("pageerror", (e) => erros.pagina.push(e.message));
    await pagina.goto(url);
    await pagina.waitForSelector('html[data-estado="pronta"], html[data-estado="sem-webgl"], html[data-estado="erro"]', { timeout: ESPERA_MS });
    const estadoDaPagina = await pagina.evaluate(() => document.documentElement.dataset.estado);
    if (estadoDaPagina !== "pronta") throw new Error(`o jogo não abriu em 3D (html[data-estado="${estadoDaPagina}"])`);
    await pagina.waitForFunction(() => window.__mundo?.modelosProntos?.() ?? true, null, { timeout: ESPERA_MS });
    await levarAoEstado(pagina, pedido.estado);
    await levarAVista(pagina, pedido.vista);
    await assentar(pagina);
    await pagina.screenshot({ path: arquivo });
    const cortados = elementosCortados(await medirInterface(pagina), pedido.tamanho);
    return { arquivo, ...erros, cortados };
  } finally {
    await navegador?.close();
    await servidor.close();
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  let pedido;
  try {
    pedido = lerArgumentos(process.argv.slice(2));
  } catch (erro) {
    console.error(`Foto: ${erro.message}`);
    process.exit(2);
  }
  let resultado;
  try {
    resultado = await fotografar(pedido);
  } catch (erro) {
    console.error(`Foto: falhou: ${erro.message}`);
    process.exit(1);
  }
  const lista = (titulo, itens) => {
    console.log(`${titulo}: ${itens.length === 0 ? "nenhum" : itens.length}`);
    for (const item of itens) console.log(`  - ${item}`);
  };
  console.log(`Foto: ${resultado.arquivo}`);
  lista("Erros de console", resultado.console);
  lista("Erros de página", resultado.pagina);
  lista("Elementos cortados pela borda", resultado.cortados);
  if (resultado.pagina.length > 0) process.exit(1);
}
