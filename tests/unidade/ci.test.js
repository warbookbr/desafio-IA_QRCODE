// Critério 1 (Build publicado): o CI roda os gates antes de publicar o build
// do Vite no Pages, só em push na branch jogo, com o caminho certo.
// A cena abrindo com esse caminho é conferida pelo harness (npm run inspecionar).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import configVite, { CAMINHO_BASE } from "../../vite.config.js";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ler = (caminho) => readFileSync(join(RAIZ_REPO, caminho), "utf8").replace(/\r\n/g, "\n");

function posicao(texto, trecho) {
  const indice = texto.indexOf(trecho);
  expect(indice, `falta "${trecho}"`).toBeGreaterThanOrEqual(0);
  return indice;
}

describe("publicação no Pages", () => {
  const pages = ler(".github/workflows/pages.yml");

  it("roda só em push na branch jogo", () => {
    expect(pages).toMatch(/on:\n {2}push:\n {4}branches: \[jogo\]\n/);
    expect(pages).not.toMatch(/pull_request|workflow_dispatch/);
  });

  it("instala, passa os gates e só depois publica dist/", () => {
    const instalar = posicao(pages, "run: npm ci");
    const gates = posicao(pages, "run: npm run gates");
    const enviar = posicao(pages, "actions/upload-pages-artifact");
    const publicar = posicao(pages, "actions/deploy-pages");
    expect(instalar).toBeLessThan(gates);
    expect(gates).toBeLessThan(enviar);
    expect(enviar).toBeLessThan(publicar);
    expect(pages.slice(enviar)).toMatch(/path: dist\b/);
  });

  it("o Vite gera os caminhos para https://warbookbr.github.io/desafio-IA_QRCODE/", () => {
    expect(CAMINHO_BASE).toBe("/desafio-IA_QRCODE/");
    expect(configVite.base).toBe(CAMINHO_BASE);
  });
});

describe("workflow de gates", () => {
  const gates = ler(".github/workflows/gates.yml");

  it("roda em push e pull request para jogo e nas branches de fase", () => {
    expect(gates).toMatch(/push:\n {4}branches: \[jogo, "fase-\*"\]/);
    expect(gates).toMatch(/pull_request:\n {4}branches: \[jogo\]/);
  });

  it("usa Node 22, instala o Chromium do Playwright e roda todos os gates", () => {
    expect(gates).toMatch(/node-version: 22/);
    const instalar = posicao(gates, "run: npm ci");
    const chromium = posicao(gates, "npx playwright install --with-deps chromium");
    const rodar = posicao(gates, "run: npm run gates");
    expect(instalar).toBeLessThan(chromium);
    expect(chromium).toBeLessThan(rodar);
  });
});
