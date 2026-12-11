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

const MUNDO = join(dirname(fileURLToPath(import.meta.url)), "..");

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

  it("nenhum arquivo do jogo (fora dos testes) importa a cena inteira ou os terrenos", () => {
    const arquivos = ["regras", "cena", "interface"].flatMap((pasta) =>
      readdirSync(join(MUNDO, pasta), { recursive: true })
        .filter((nome) => String(nome).endsWith(".js") && !String(nome).endsWith("terrenos.js"))
        .map((nome) => join(pasta, String(nome))),
    );
    arquivos.push("iniciar.js");
    const culpados = arquivos.filter((arquivo) => /cena-referencia\.json|terrenos\.js/.test(readFileSync(join(MUNDO, arquivo), "utf8").replace(/^\s*\/\/.*$/gm, "")));
    expect(culpados).toEqual([]);
  });
});
