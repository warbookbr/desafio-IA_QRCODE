// Mundo 2a.2, critério 7: o pacote do jogo leva só a cópia enxuta da cena
// (dados/cena-do-jogo.json), igual à câmera e aos itens da cena de referência;
// os terrenos n2 e n3 e a ala ficam em regras/terrenos.js, fora do pacote.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import copia from "../dados/cena-do-jogo.json" with { type: "json" };
import { ENCAIXES } from "../regras/encaixes.js";
import { cenaDoJogo, encaixesDoTerreno } from "../regras/terrenos.js";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("cena enxuta do jogo", () => {
  it("é a câmera e os itens da cena de referência, sem os lotes nem as notas", () => {
    // Para refazer: grave { origem, ...cenaDoJogo() } em dados/cena-do-jogo.json, numa linha só.
    const { origem, ...resto } = copia;
    expect(origem).toMatch(/cena-referencia\.json/);
    expect(resto).toEqual(cenaDoJogo());
    expect(Object.keys(copia)).not.toContain("lotes");
  });

  it("os encaixes do jogo são os do terreno n1 montado da cena inteira", () => {
    expect(ENCAIXES).toEqual(encaixesDoTerreno(1));
  });

  // Revisão do PR #43, achado 9: todo o src/, fora das pastas de testes, e não só o mundo.
  it("nenhum arquivo do jogo em src/ (fora dos testes) importa a cena inteira ou os terrenos", () => {
    const arquivos = readdirSync(SRC, { recursive: true })
      .map(String)
      .filter((nome) => /\.(m?js)$/.test(nome) && !nome.split(/[\\/]/).includes("testes") && !nome.endsWith("terrenos.js"));
    expect(arquivos.length).toBeGreaterThan(50);
    const culpados = arquivos.filter((arquivo) => /cena-referencia\.json|terrenos\.js/.test(readFileSync(join(SRC, arquivo), "utf8").replace(/^\s*\/\/.*$/gm, "")));
    expect(culpados).toEqual([]);
  });
});
