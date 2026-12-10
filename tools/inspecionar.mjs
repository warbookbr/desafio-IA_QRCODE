// Harness de inspeção: serve o build, abre num Chromium sem tela (computador,
// celular e sem WebGL), salva screenshots, lista erros do console e requisições
// com falha e confere a tela de carregamento, a cena e a mensagem sem WebGL.
// Sai com código 1 se houver qualquer problema.
// Uso: node tools/inspecionar.mjs [--pasta dist] [--saida inspecao] [--espera ms]
import { existsSync, mkdirSync, writeFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chromium, devices } from "playwright";
import { preview } from "vite";
import { CAMINHO_BASE } from "../vite.config.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
// Chromium já instalado no ambiente dos agentes; no CI, o do Playwright.
const CHROMIUM_LOCAL = "/opt/pw-browsers/chromium";
const ARGS_SEM_WEBGL = ["--disable-webgl", "--disable-webgl2", "--disable-3d-apis"];
const ESPERA_PADRAO_MS = 15_000;

const { defaultBrowserType: _tipo, ...IPHONE } = devices["iPhone 15"];
const CENARIOS = [
  { nome: "computador", contexto: { viewport: { width: 1366, height: 800 } }, webgl: true },
  { nome: "celular", contexto: IPHONE, webgl: true },
  { nome: "sem-webgl", contexto: { viewport: { width: 1366, height: 800 } }, webgl: false },
];

function caminhoDoChromium() {
  if (process.env.CHROMIUM_CAMINHO) return process.env.CHROMIUM_CAMINHO;
  return existsSync(CHROMIUM_LOCAL) ? CHROMIUM_LOCAL : undefined;
}

async function servir(pasta) {
  const servidor = await preview({
    configFile: false,
    root: RAIZ,
    base: CAMINHO_BASE,
    appType: "mpa",
    logLevel: "silent",
    build: { outDir: pasta },
    preview: { host: "127.0.0.1", port: 0 },
  });
  return { servidor, url: servidor.resolvedUrls.local[0] };
}

function observar(pagina, problemas) {
  pagina.on("console", (mensagem) => {
    if (mensagem.type() === "error") problemas.push(`erro no console: ${mensagem.text()}`);
  });
  pagina.on("pageerror", (erro) => problemas.push(`erro não tratado: ${erro.message}`));
  pagina.on("requestfailed", (requisicao) =>
    problemas.push(`requisição com falha: ${requisicao.url()} (${requisicao.failure()?.errorText})`),
  );
  pagina.on("response", (resposta) => {
    if (resposta.status() >= 400) problemas.push(`requisição com falha: ${resposta.url()} (HTTP ${resposta.status()})`);
  });
}

// Segura os scripts até ver a tela de carregamento, para provar que ela aparece
// antes da cena ficar pronta (critério 3).
async function conferirCarregamento(pagina, url, problemas, espera) {
  let liberar;
  const liberado = new Promise((resolver) => (liberar = resolver));
  await pagina.route("**/*.js", async (rota) => {
    await liberado;
    await rota.continue();
  });
  await pagina.goto(url, { waitUntil: "commit" });
  try {
    await pagina.locator("#carregando").waitFor({ state: "visible", timeout: Math.min(espera, 5_000) });
  } catch {
    problemas.push("a tela de carregamento (#carregando) não apareceu antes da cena");
  }
  liberar();
  await pagina.unrouteAll({ behavior: "wait" });
}

async function esperarEstado(pagina, estado, espera) {
  try {
    await pagina.waitForSelector(`html[data-estado="${estado}"]`, { timeout: espera });
    return true;
  } catch {
    return false;
  }
}

async function conferirCena(pagina, problemas, espera) {
  if (!(await esperarEstado(pagina, "pronta", espera))) {
    problemas.push('a cena não desenhou o primeiro quadro (html[data-estado="pronta"] não apareceu)');
    return;
  }
  if (await pagina.locator("#carregando").isVisible()) problemas.push("a tela de carregamento não sumiu");
  const canvas = pagina.locator("canvas").first();
  if (!(await canvas.isVisible())) {
    problemas.push("a cena (canvas) não está visível");
    return;
  }
  const cores = await analisarImagem(pagina, await canvas.screenshot());
  if (cores.distintas < 2 || cores.topo === cores.baixo) {
    problemas.push(
      `o canvas está em branco: a cena não mostra chão e luz (${cores.distintas} cor(es); topo ${cores.topo}, baixo ${cores.baixo})`,
    );
  }
}

// Decodifica o PNG no próprio navegador (sem dependência nova) e devolve quantas
// cores distintas há (em 4 bits por canal) e a cor mais comum no topo (céu) e no
// quarto de baixo (chão). Uma cena com chão e luz tem as duas diferentes.
/* global Image, OffscreenCanvas -- usados dentro de pagina.evaluate, no navegador */
async function analisarImagem(pagina, png) {
  return pagina.evaluate(async (base64) => {
    const imagem = new Image();
    imagem.src = `data:image/png;base64,${base64}`;
    await imagem.decode();
    const tela = new OffscreenCanvas(imagem.width, imagem.height);
    const contexto = tela.getContext("2d");
    contexto.drawImage(imagem, 0, 0);
    const { data, width, height } = contexto.getImageData(0, 0, imagem.width, imagem.height);
    const corEm = (x, y) => {
      const i = (y * width + x) * 4;
      return ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    };
    const maisComum = (y0, y1) => {
      const contagem = new Map();
      for (let y = y0; y < y1; y += 2) {
        for (let x = 0; x < width; x += 2) contagem.set(corEm(x, y), (contagem.get(corEm(x, y)) ?? 0) + 1);
      }
      return [...contagem].sort((a, b) => b[1] - a[1])[0][0].toString(16).padStart(3, "0");
    };
    const distintas = new Set();
    for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) distintas.add(corEm(x, y));
    return {
      distintas: distintas.size,
      topo: maisComum(0, Math.max(1, Math.floor(height * 0.1))),
      baixo: maisComum(Math.floor(height * 0.75), height),
    };
  }, png.toString("base64"));
}

async function conferirSemWebgl(pagina, problemas, espera) {
  if (!(await esperarEstado(pagina, "sem-webgl", espera))) {
    problemas.push('sem WebGL, a página não mostrou o aviso (html[data-estado="sem-webgl"] não apareceu)');
    return;
  }
  const aviso = pagina.locator("#aviso");
  const texto = (await aviso.isVisible()) ? await aviso.innerText() : "";
  if (!texto.includes("WebGL")) problemas.push("sem WebGL, o aviso em português não está visível");
  if (await pagina.locator("#carregando").isVisible()) problemas.push("sem WebGL, a tela de carregamento não sumiu");
  if ((await pagina.locator("canvas").count()) > 0) problemas.push("sem WebGL, a página ainda criou um canvas");
}

async function inspecionarCenario(navegador, cenario, { url, saida, espera }) {
  const problemas = [];
  const contexto = await navegador.newContext(cenario.contexto);
  const pagina = await contexto.newPage();
  observar(pagina, problemas);
  try {
    await conferirCarregamento(pagina, url, problemas, espera);
    const conferir = cenario.webgl ? conferirCena : conferirSemWebgl;
    await conferir(pagina, problemas, espera);
    await pagina.waitForTimeout(500); // pega erros que chegam logo depois do primeiro quadro
    await pagina.screenshot({ path: join(saida, `${cenario.nome}.png`) });
  } catch (erro) {
    problemas.push(`falha ao inspecionar: ${erro.message}`);
  } finally {
    await contexto.close();
  }
  return { cenario: cenario.nome, problemas };
}

export async function inspecionar({ pasta, saida, espera = ESPERA_PADRAO_MS }) {
  mkdirSync(saida, { recursive: true });
  const { servidor, url } = await servir(pasta);
  const executablePath = caminhoDoChromium();
  const resultados = [];
  try {
    for (const comWebgl of [true, false]) {
      const navegador = await chromium.launch({ executablePath, args: comWebgl ? [] : ARGS_SEM_WEBGL });
      try {
        for (const cenario of CENARIOS.filter((c) => c.webgl === comWebgl)) {
          resultados.push(await inspecionarCenario(navegador, cenario, { url, saida, espera }));
        }
      } finally {
        await navegador.close();
      }
    }
  } finally {
    await servidor.close();
  }
  writeFileSync(join(saida, "relatorio.json"), JSON.stringify({ url, resultados }, null, 2));
  return resultados;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const { values } = parseArgs({
    options: { pasta: { type: "string" }, saida: { type: "string" }, espera: { type: "string" } },
  });
  const pasta = resolve(values.pasta ?? join(RAIZ, "dist"));
  const saida = resolve(values.saida ?? join(RAIZ, "inspecao"));
  if (!existsSync(join(pasta, "index.html"))) {
    console.error(`Inspeção: ${pasta}/index.html não existe. Rode \`npm run build\` antes.`);
    process.exit(1);
  }
  const espera = values.espera ? Number(values.espera) : ESPERA_PADRAO_MS;
  const resultados = await inspecionar({ pasta, saida, espera });
  let total = 0;
  for (const { cenario, problemas } of resultados) {
    total += problemas.length;
    console.log(`${problemas.length === 0 ? "ok  " : "ERRO"} ${cenario}`);
    for (const problema of problemas) console.log(`     - ${problema}`);
  }
  console.log(`Screenshots e relatorio.json em ${saida}`);
  if (total > 0) {
    console.error(`Inspeção: ${total} problema(s).`);
    process.exit(1);
  }
  console.log("Inspeção: sem erros de console nem requisições com falha.");
}
