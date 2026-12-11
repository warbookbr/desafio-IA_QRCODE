// Critério 1 (Build publicado): o CI roda os gates antes de publicar o build
// do Vite no Pages, só em push na branch jogo, com o caminho certo.
// A cena abrindo com esse caminho é conferida pelo harness (npm run inspecionar).
// Sem parser de YAML (nenhuma dependência nova): o texto é lido por blocos de
// indentação, e qualquer forma de ignorar a falha de um passo é recusada.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import configVite, { CAMINHO_BASE } from "../../vite.config.js";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ler = (caminho) => readFileSync(join(RAIZ_REPO, caminho), "utf8").replace(/\r\n/g, "\n");

/** Linhas de um bloco YAML: da chave `nome:` com `recuo` espaços até a próxima chave no mesmo recuo. */
function bloco(texto, nome, recuo) {
  const linhas = texto.split("\n");
  const inicio = linhas.findIndex((l) => l === `${" ".repeat(recuo)}${nome}:` || l.startsWith(`${" ".repeat(recuo)}${nome}: `));
  expect(inicio, `falta o bloco "${nome}"`).toBeGreaterThanOrEqual(0);
  const fim = linhas.findIndex((l, i) => i > inicio && l.trim() !== "" && l.search(/\S/) <= recuo);
  return linhas.slice(inicio, fim === -1 ? undefined : fim).join("\n").replace(/\n+$/, "");
}

/** Passos de um job, cada um como texto. */
function passos(textoDoJob) {
  return textoDoJob.split(/\n(?= {6}- )/).slice(1);
}

const FORMAS_DE_IGNORAR_FALHA = [
  /continue-on-error/,
  /\|\|\s*(true|:|exit 0)/,
  /;\s*(true|:|exit 0)\s*$/m,
  /set \+e/,
];

function semIgnorarFalha(texto) {
  for (const forma of FORMAS_DE_IGNORAR_FALHA) expect(texto).not.toMatch(forma);
}

function passoDosGates(textoDoJob) {
  const encontrados = passos(textoDoJob).filter((p) => /run:.*npm run gates/.test(p));
  expect(encontrados).toHaveLength(1);
  const [passo] = encontrados;
  expect(passo).toMatch(/^ {8}run: npm run gates$/m);
  expect(passo).not.toMatch(/^ {8}if:/m);
  return passo;
}

function posicao(texto, trecho) {
  const indice = texto.indexOf(trecho);
  expect(indice, `falta "${trecho}"`).toBeGreaterThanOrEqual(0);
  return indice;
}

describe("detecção de falha ignorada (o próprio teste)", () => {
  it.each([
    "        run: npm run gates || true",
    "        run: npm run gates\n        continue-on-error: true",
    "        run: npm run gates; true",
    "        run: |\n          set +e\n          npm run gates",
  ])("recusa %j", (trecho) => {
    expect(() => semIgnorarFalha(trecho)).toThrow();
  });
});

describe("publicação no Pages", () => {
  const pages = ler(".github/workflows/pages.yml");
  const construir = bloco(pages, "construir", 2);
  const publicar = bloco(pages, "publicar", 2);

  it("roda só em push na branch jogo", () => {
    expect(bloco(pages, "on", 0)).toMatch(/^on:\n {2}push:\n {4}branches: \[jogo\]$/);
  });

  it("não ignora falha em nenhum passo", () => {
    semIgnorarFalha(pages);
  });

  it("o job de build roda os gates com só contents: read e envia dist/", () => {
    expect(pages).toMatch(/^permissions: \{\}$/m);
    expect(bloco(construir, "permissions", 4)).toBe("    permissions:\n      contents: read");
    const instalar = posicao(construir, "run: npm ci");
    const gates = posicao(construir, passoDosGates(construir));
    const enviar = posicao(construir, "actions/upload-pages-artifact");
    expect(instalar).toBeLessThan(gates);
    expect(gates).toBeLessThan(enviar);
    expect(construir.slice(enviar)).toMatch(/path: dist\b/);
    expect(construir).not.toMatch(/pages: write|id-token/);
  });

  it("o job de publicação só recebe o artefato, depois do build", () => {
    expect(publicar).toMatch(/^ {4}needs: construir$/m);
    expect(bloco(publicar, "permissions", 4)).toBe("    permissions:\n      pages: write\n      id-token: write");
    const usados = passos(publicar).map((p) => p.match(/uses: (\S+)/)?.[1] ?? p);
    expect(usados).toEqual(["actions/deploy-pages@v4"]);
  });

  it("o Vite gera os caminhos para https://warbookbr.github.io/desafio-IA_QRCODE/", () => {
    expect(CAMINHO_BASE).toBe("/desafio-IA_QRCODE/");
    expect(configVite.base).toBe(CAMINHO_BASE);
  });
});

describe("workflow de gates", () => {
  const gates = ler(".github/workflows/gates.yml");
  const rapidos = bloco(gates, "rapidos", 2);
  const navegador = bloco(gates, "navegador", 2);
  const final = bloco(gates, "gates", 2);

  it("roda só em pull request para jogo (o push do ramo não dispara; o push na jogo é coberto pelo Pages)", () => {
    expect(bloco(gates, "on", 0)).toBe("on:\n  pull_request:\n    branches: [jogo]\n  # Para rodar à mão: ramo sem PR, PR empilhado ou PR com conflito.\n  workflow_dispatch:");
  });

  it("só lê o repositório: contents: read no topo, nada a mais nos jobs, e o job gates sem permissão", () => {
    expect(gates).toMatch(/^permissions:\n {2}contents: read$/m);
    expect(gates).not.toMatch(/pull_request_target|: write/);
    expect(rapidos).not.toMatch(/^ {4}permissions:/m);
    expect(navegador).not.toMatch(/^ {4}permissions:/m);
    expect(final).toMatch(/^ {4}permissions: \{\}$/m);
  });

  it("rapidos e navegador não têm if: no job (pulado não pode virar verde) e têm limite de tempo", () => {
    for (const job of [rapidos, navegador]) expect(job).not.toMatch(/^ {4}if:/m);
    expect(rapidos).toMatch(/^ {4}timeout-minutes: 15$/m);
    expect(navegador).toMatch(/^ {4}timeout-minutes: 20$/m);
  });

  it.each(["rapidos", "navegador"])("o job %s guarda o Chromium em cache pela versão do Playwright no lockfile, antes de instalar", (nome) => {
    const job = nome === "rapidos" ? rapidos : navegador;
    const versao = posicao(job, "packages['node_modules/playwright'].version");
    const cache = posicao(job, "uses: actions/cache@v4");
    const chave = posicao(job, "key: ms-playwright-${{ runner.os }}-${{ steps.playwright.outputs.versao }}");
    const instalar = posicao(job, "run: npx playwright install --with-deps chromium");
    expect(job).toMatch(/path: ~\/\.cache\/ms-playwright/);
    expect(versao).toBeLessThan(cache);
    expect(cache).toBeLessThan(chave);
    expect(chave).toBeLessThan(instalar);
  });

  it("mantém o concurrency com cancelamento", () => {
    expect(bloco(gates, "concurrency", 0)).toBe("concurrency:\n  group: gates-${{ github.ref }}\n  cancel-in-progress: true");
  });

  it("não ignora falha em nenhum passo", () => {
    semIgnorarFalha(gates);
  });

  it.each([
    ["rapidos", "run: node tools/gates.mjs completo --sem-navegador"],
    ["navegador", "run: node tools/gates.mjs completo --so-navegador --parte ${{ matrix.parte }}/3"],
  ])("o job %s usa Node 22, instala o Chromium e roda o executor dos gates", (nome, comando) => {
    const job = nome === "rapidos" ? rapidos : navegador;
    expect(job).toMatch(/node-version: 22/);
    const instalar = posicao(job, "run: npm ci");
    const chromium = posicao(job, "run: npx playwright install --with-deps chromium");
    const rodar = posicao(job, comando);
    expect(instalar).toBeLessThan(chromium);
    expect(chromium).toBeLessThan(rodar);
    const passo = passos(job).find((p) => p.includes(comando));
    expect(passo).not.toMatch(/^ {8}if:/m);
  });

  it("o navegador roda em 3 partes, sem cancelar as outras quando uma falha", () => {
    expect(bloco(navegador, "strategy", 4)).toBe("    strategy:\n      fail-fast: false\n      matrix:\n        parte: [1, 2, 3]");
  });

  it("o job gates depende dos outros, roda sempre e só passa se todos passaram", () => {
    expect(final).toMatch(/^ {4}needs: \[rapidos, navegador\]$/m);
    expect(final).toMatch(/^ {4}if: always\(\)$/m);
    const [passo] = passos(final);
    expect(passos(final)).toHaveLength(1);
    expect(passo).toMatch(/test "\$\{\{ needs\.rapidos\.result \}\}" = success && test "\$\{\{ needs\.navegador\.result \}\}" = success/);
    expect(final).not.toMatch(/uses:|npm/);
  });

  it("as 3 partes do vitest distribuem todos os testes de navegador, cada um numa parte só", () => {
    const listar = (...extra) =>
      execFileSync(process.execPath, [join(RAIZ_REPO, "node_modules", "vitest", "vitest.mjs"), "list", "--project", "navegador", "--filesOnly", ...extra], {
        cwd: RAIZ_REPO,
        encoding: "utf8",
      })
        .split("\n")
        .map((l) => l.replace(/^\[navegador\]\s*/, "").trim())
        .filter((l) => l.endsWith(".test.js"));
    const todos = listar();
    expect(todos.length).toBeGreaterThan(3);
    const partes = [1, 2, 3].map((i) => listar(`--shard=${i}/3`));
    for (const parte of partes) expect(parte.length).toBeGreaterThan(0);
    expect(partes.flat().sort()).toEqual([...todos].sort());
  }, 60_000);
});

describe("scripts dos gates", () => {
  const { scripts } = JSON.parse(ler("package.json"));

  it.each(["gates", "gates:rapido", "gates:rapido:tudo"])("%s não ignora falha", (nome) => {
    semIgnorarFalha(scripts[nome]);
    expect(scripts[nome]).not.toMatch(/(^|[^&])&([^&]|$)/);
  });
});
