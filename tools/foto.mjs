// Foto do jogo: sobe o Vite em modo de desenvolvimento (com o gancho
// window.__mundo), abre o jogo num Chromium sem tela no tamanho pedido (o
// celular com o mesmo perfil de tools/inspecionar.mjs), leva o jogo ao estado e
// à vista pedidos, salva um PNG em fotos/ (fora do git), lista os erros de
// console e de página e os elementos da interface fora da tela. Se uma etapa
// falha ou passa do tempo, diz qual, lista os erros já coletados e salva a foto
// do estado em que parou (<nome>_falha.png), se der. Sai com código 1 se houver
// erro de página ou falha e 2 se os argumentos não valem.
// Guia: docs/frentes/evals.md, seção "Fotografar o jogo".
// Uso: npm run foto -- <rua|casa|movel:<id>> <celular|computador> [tela-inicial|abertura|oferta|rancho|resumo|semana-3|balanco|inicio-do-mes] [--terreno n1] [--saida pasta]
// Só para os testes: FOTO_INJETAR (script rodado antes da página) e FOTO_LIMITE_MS (limite total).
import { existsSync, mkdirSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, devices } from "playwright";
import { createServer } from "vite";
import { encaixePorId } from "../src/mundo/regras/encaixes.js";
import { elementosCortados, lerArgumentos, nomeDoArquivo, nomeDoElemento } from "./foto_regras.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHROMIUM_LOCAL = "/opt/pw-browsers/chromium";
const ESPERA_MS = 60_000;
const LIMITE_TOTAL_MS = Number(process.env.FOTO_LIMITE_MS) || 150_000;
// O que é interativo ou informa (o mesmo critério do foraDaJanela dos testes do mundo).
const SELETOR_INTERFACE = "button, a[href], [role='radio'], .medidor, .barra-tempo, .balao, [role='dialog'], [role='alertdialog']";
// O mesmo perfil de celular do tools/inspecionar.mjs (densidade de pixels e toque), no tamanho pedido.
const { defaultBrowserType: _tipo, ...IPHONE } = devices["iPhone 15"];

/* global window, document, getComputedStyle, Node -- usados dentro de pagina.evaluate e waitForFunction, no navegador */
const caminhoDoChromium = () => process.env.CHROMIUM_CAMINHO ?? (existsSync(CHROMIUM_LOCAL) ? CHROMIUM_LOCAL : undefined);

function contextoDo(tamanho) {
  const viewport = { width: tamanho.largura, height: tamanho.altura };
  return tamanho.nome === "celular" ? { ...IPHONE, viewport, screen: viewport } : { viewport };
}

/** Espera as animações de abrir, a viagem da câmera e o aviso temporário ("Escolhido: ...") sumirem. */
async function assentar(pagina) {
  await pagina.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.target?.classList?.contains("marcador")), null, { timeout: ESPERA_MS });
  await pagina.waitForFunction(() => (window.__mundo?.camera()?.velocidade ?? [0, 0]).every((v) => v === 0), null, { timeout: ESPERA_MS });
  await pagina.waitForFunction(() => !window.__mundo?.estado().aviso, null, { timeout: ESPERA_MS });
  await pagina.waitForTimeout(400);
}

// Quando cada estado chegou. O jogo abre na tela inicial; a abertura é a
// partida normal recém-começada (semana 1 do mês 1, com o rancho por fazer).
const livre = (e) => e.partida && !e.rancho && !e.resumo && !e.cartao && !e.urgente;
const CHEGOU = {
  "tela-inicial": (e) => !e.partida,
  abertura: (e) => livre(e) && e.mes === 1 && e.semana === 1,
  oferta: (e) => e.rancho && e.partida.roteiroDoMes.oferta && e.partida.rancho.oferta === null,
  rancho: (e) => e.rancho && (!e.partida.roteiroDoMes.oferta || e.partida.rancho.oferta !== null),
  resumo: (e) => e.resumo,
  "semana-3": (e) => livre(e) && e.semana === 3,
  balanco: (e) => e.cartao,
  "inicio-do-mes": (e) => livre(e) && e.mes > 1 && e.semana === 1,
};

/** Joga pela interface, como o jogador: começa na normal, faz o rancho (deixa a oferta, escolhe o primeiro prato e paga), segue o resumo, avança e fecha o balanço. */
async function levarAoEstado(pagina, estado) {
  for (let passo = 0; passo < 40; passo++) {
    const atual = await pagina.evaluate(() => window.__mundo.estado());
    if (CHEGOU[estado](atual)) return;
    if (!atual.partida) await pagina.locator('[data-dificuldade="normal"]').click();
    else if (atual.urgente) await pagina.getByRole("alertdialog").locator("button.escolha").first().click();
    else if (atual.cartao) await pagina.locator(".dialogo-balanco button.botao-largo").click();
    else if (atual.resumo) await pagina.locator(".dialogo-resumo button.botao-largo").click();
    else if (atual.rancho && CHEGOU.oferta(atual)) await pagina.locator(".oferta-botoes .botao-secundario").click();
    else if (atual.rancho && atual.partida.rancho.pratos.length === 4) await pagina.locator(".dialogo-rancho .botao-pagar").click();
    else if (atual.rancho) await pagina.locator(".dialogo-rancho .prato").first().click();
    else await pagina.locator("button.botao-avancar").click();
    await pagina.waitForFunction((antes) => JSON.stringify(window.__mundo.estado()) !== antes, JSON.stringify(atual), { timeout: ESPERA_MS });
  }
  throw new Error(`o jogo não chegou ao estado "${estado}" em 40 passos`);
}

/** Cantos da casa (paredes; o telhado some na vista de dentro). */
function cantosDaCasa() {
  const { pos, tamanho } = encaixePorId("casa");
  const pontos = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, tamanho[1]]) pontos.push([pos[0] + (sx * tamanho[0]) / 2, pos[1] + y, pos[2] + (sz * tamanho[2]) / 2]);
  return { centro: [pos[0], pos[2]], pontos };
}

async function levarAVista(pagina, vista) {
  if (vista.tipo === "rua") {
    // O botão "Ver a rua" (mundo 2a.2) afasta a câmera até o telhado voltar; sem o botão (planta, ou um estado pausado), fica como está.
    const botao = pagina.locator(".botao-vista");
    if ((await botao.count()) > 0 && (await botao.isEnabled()) && (await botao.textContent()) === "Ver a rua") {
      // Clique pelo DOM: outro elemento por cima (como no teste que tira o botão de avançar do lugar) não trava a foto.
      await botao.evaluate((b) => b.click());
      await pagina.waitForFunction(() => window.__mundo.vista() === "rua" && window.__mundo.telhado() > 0.95, null, { timeout: ESPERA_MS });
      // Espera a câmera parar (a distância não muda entre duas leituras).
      await pagina.waitForFunction(
        () => {
          const d = window.__mundo.camera().distancia;
          const parada = window.__fotoDistancia === d;
          window.__fotoDistancia = d;
          return parada;
        },
        null,
        { timeout: ESPERA_MS, polling: 100 },
      );
    }
  } else if (vista.tipo === "casa") {
    // Centra na casa e procura a menor distância em que ela cabe inteira entre a
    // barra e o botão de avançar, sem passar do ponto em que o telhado some.
    await pagina.evaluate(({ centro, pontos }) => {
      const m = window.__mundo;
      const base = m.camera().distanciaBase;
      const topo = document.querySelector(".barra")?.getBoundingClientRect().bottom ?? 0;
      const baixo = document.querySelector(".botao-avancar")?.getBoundingClientRect().top ?? window.innerHeight;
      const cabe = () => pontos.map((p) => m.projetar(p)).every((p) => !p.atras && p.x >= 0 && p.x <= window.innerWidth && p.y >= topo && p.y <= baixo);
      let distancia = base * 0.4;
      m.definirCamera(centro, distancia);
      while (!cabe() && distancia < base * 1.2) m.definirCamera(centro, (distancia *= 1.04));
    }, cantosDaCasa());
    await pagina.waitForFunction(() => window.__mundo.telhado() < 0.05, null, { timeout: ESPERA_MS });
  } else if (vista.tipo === "movel") {
    // O botão acessível do objeto abre o balão dele, como o toque.
    await pagina.evaluate((id) => document.querySelector(`.objetos button[data-objeto="${id}"]`).click(), vista.id);
    await pagina.waitForFunction((id) => window.__mundo.estado().balao?.objeto === id, vista.id, { timeout: ESPERA_MS });
  }
}

const medirInterface = (pagina) =>
  pagina.evaluate(
    (seletor) =>
      [...document.querySelectorAll(seletor)]
        .filter((e) => !e.classList.contains("marcador"))
        .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden" && !e.closest("[hidden]"))
        .map((e) => {
          const r = e.getBoundingClientRect();
          const textos = [];
          const andar = (no) => (no.nodeType === Node.TEXT_NODE ? textos.push(no.textContent) : no.childNodes.forEach(andar));
          andar(e);
          return { ariaLabel: e.getAttribute("aria-label"), textos, x: r.x, y: r.y, largura: r.width, altura: r.height };
        }),
    SELETOR_INTERFACE,
  );

/** Roda uma promessa com limite de tempo; ao estourar, diz qual etapa travou. */
function comLimite(promessa, ms, etapa) {
  let relogio;
  const limite = new Promise((_, recusar) => {
    relogio = setTimeout(() => recusar(new Error(`passou do limite total de ${Math.round(ms / 1000)} s na etapa "${etapa()}"`)), ms);
  });
  return Promise.race([promessa, limite]).finally(() => clearTimeout(relogio));
}

/**
 * Tira a foto; devolve { arquivo, console, pagina, cortados, falha }. Com
 * falha, `arquivo` é a foto do estado em que parou (ou null) e `falha` diz a
 * etapa e o motivo.
 */
export async function fotografar(pedido) {
  const saida = resolve(pedido.saida ?? join(RAIZ, "fotos"));
  mkdirSync(saida, { recursive: true });
  const nome = nomeDoArquivo(pedido);
  const erros = { console: [], pagina: [] };
  let etapa = "subir o Vite";
  let servidor;
  let navegador;
  let pagina;
  const trabalho = async () => {
    servidor = await createServer({ root: RAIZ, mode: "development", logLevel: "silent", server: { host: "127.0.0.1", port: 0, hmr: false } });
    await servidor.listen();
    etapa = "abrir o Chromium";
    navegador = await chromium.launch({ executablePath: caminhoDoChromium() });
    const contexto = await navegador.newContext(contextoDo(pedido.tamanho));
    if (process.env.FOTO_INJETAR) await contexto.addInitScript(process.env.FOTO_INJETAR);
    pagina = await contexto.newPage();
    pagina.on("console", (m) => m.type() === "error" && erros.console.push(m.text()));
    pagina.on("pageerror", (e) => erros.pagina.push(e.message));
    etapa = "abrir o jogo";
    await pagina.goto(servidor.resolvedUrls.local[0]);
    await pagina.waitForSelector('html[data-estado="pronta"], html[data-estado="sem-webgl"], html[data-estado="erro"]', { timeout: ESPERA_MS });
    const estadoDaPagina = await pagina.evaluate(() => document.documentElement.dataset.estado);
    if (estadoDaPagina !== "pronta") throw new Error(`o jogo não abriu em 3D (html[data-estado="${estadoDaPagina}"])`);
    etapa = "esperar os modelos";
    await pagina.waitForFunction(() => window.__mundo?.modelosProntos?.() ?? true, null, { timeout: ESPERA_MS });
    etapa = `levar ao estado ${pedido.estado}`;
    await levarAoEstado(pagina, pedido.estado);
    etapa = "levar à vista";
    await levarAVista(pagina, pedido.vista);
    etapa = "esperar a tela assentar";
    await assentar(pagina);
    etapa = "salvar a foto";
    const arquivo = join(saida, nome);
    await pagina.screenshot({ path: arquivo });
    etapa = "medir a interface";
    const medidas = (await medirInterface(pagina)).map((m) => ({ ...m, nome: nomeDoElemento(m.ariaLabel, m.textos) }));
    return { arquivo, cortados: elementosCortados(medidas, pedido.tamanho), falha: null };
  };
  try {
    return { ...erros, ...(await comLimite(trabalho(), LIMITE_TOTAL_MS, () => etapa)) };
  } catch (erro) {
    let arquivo = null;
    if (pagina) {
      const caminho = join(saida, nome.replace(/\.png$/, "_falha.png"));
      arquivo = await pagina.screenshot({ path: caminho, timeout: 10_000 }).then(() => caminho, () => null);
    }
    return { ...erros, arquivo, cortados: [], falha: `na etapa "${etapa}": ${erro.message.split("\n")[0]}` };
  } finally {
    await navegador?.close().catch(() => {});
    await servidor?.close().catch(() => {});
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
  const resultado = await fotografar(pedido);
  const lista = (titulo, itens) => {
    console.log(`${titulo}: ${itens.length === 0 ? "nenhum" : itens.length}`);
    for (const item of itens) console.log(`  - ${item}`);
  };
  if (resultado.falha) console.error(`Foto: falhou ${resultado.falha}`);
  console.log(resultado.falha ? `Foto do estado em que parou: ${resultado.arquivo ?? "não deu para salvar"}` : `Foto: ${resultado.arquivo}`);
  lista("Erros de console", resultado.console);
  lista("Erros de página", resultado.pagina);
  if (!resultado.falha) lista("Elementos fora da tela", resultado.cortados);
  process.exit(resultado.falha || resultado.pagina.length > 0 ? 1 : 0);
}
