// Núcleo 1, critério 1 (Pastas por módulo): o código da base técnica fica em
// src/compartilhado/ e as pastas antigas não existem mais. A inspeção do jogo
// (npm run inspecionar) confere que a página continua igual nos três cenários.
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("pastas por módulo", () => {
  it.each(["src/regras", "src/cena", "src/interface", "src/dados", "src/som"])("a pasta antiga %s não existe", (pasta) => {
    expect(existsSync(join(RAIZ_REPO, pasta))).toBe(false);
  });

  it.each([
    "src/compartilhado/regras/aleatorio.js",
    "src/compartilhado/cena/cena_minima.js",
    "src/compartilhado/cena/suporte_webgl.js",
    "src/compartilhado/interface/aviso.js",
    "src/compartilhado/interface/carregando.js",
    "src/compartilhado/interface/estado.js",
    "src/compartilhado/interface/estilos.css",
    "src/compartilhado/README.md",
  ])("a base técnica tem %s", (arquivo) => {
    expect(existsSync(join(RAIZ_REPO, arquivo))).toBe(true);
  });

  it("em src/ ficam só a entrada da página e as pastas dos módulos", () => {
    const entradas = readdirSync(join(RAIZ_REPO, "src")).sort();
    expect(entradas).toEqual(["compartilhado", "conteudo", "main.js", "minijogos", "mundo", "nucleo"]);
  });
});
