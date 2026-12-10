// Sons, etapa 1, critério 6: a cópia do nos-sonorizar é fiel. Cada arquivo bate
// com o sha256 do manifesto e o runtime, desfeita a troca do `== null` (única
// mudança, pelo eqeqeq do ESLint), volta à assinatura docs/runtime.json de lá.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const MODULO = join(dirname(fileURLToPath(import.meta.url)), "..");
const PASTA = join(MODULO, "nos-sonorizar");
const manifesto = JSON.parse(readFileSync(join(PASTA, "terceiros.json"), "utf8"));
const sha256 = (texto) => createHash("sha256").update(texto).digest("hex");
const ler = (arquivo) => readFileSync(join(PASTA, arquivo));

// Assinatura do runtime em docs/runtime.json do nos-sonorizar, no commit copiado.
const ASSINATURA_DO_RUNTIME = {
  "somnucleo.js": "1426006925121de5fc9a08e8f47194deda0db89ab7caa1568f578559708acf7f",
  "somweb.js": "e4fc2c3565d4dfc66731d498d5203c913d47cf28f5af7b199fc4f43a1af31bd9",
};
const AVISO_DA_COPIA = /^\/\/ Copiado do nos-sonorizar[^\n]*\n/;

/** Desfaz a adaptação: tira a linha de aviso e volta `(x ?? null) === null` a `x == null`. */
function desfazerAdaptacao(texto) {
  return texto
    .replace(AVISO_DA_COPIA, "")
    .replace(/\(([A-Za-z_][\w.]*) \?\? null\) (===|!==) null/g, (_, operando, sinal) => `${operando} ${sinal.slice(0, 2)} null`);
}

describe("cópia do nos-sonorizar", () => {
  it("o manifesto diz de onde veio, em que commit e com que licença", () => {
    expect(manifesto).toMatchObject({
      nome: "nos-sonorizar",
      licenca: "MIT",
      origem: "https://github.com/warbookbr/nos-sonorizar",
      original: ASSINATURA_DO_RUNTIME,
    });
    expect(manifesto.versao).toMatch(/^[0-9a-f]{40}$/);
  });

  it("cada arquivo copiado bate com o sha256 do manifesto", () => {
    for (const [arquivo, hash] of Object.entries(manifesto.arquivos)) {
      expect(sha256(ler(arquivo)), arquivo).toBe(hash);
    }
  });

  it("a pasta tem exatamente os arquivos do manifesto, mais terceiros.json e LICENSE", () => {
    const naPasta = readdirSync(PASTA, { recursive: true, withFileTypes: true })
      .filter((entrada) => entrada.isFile())
      .map((entrada) => join(entrada.parentPath, entrada.name).slice(PASTA.length + 1).replace(/\\/g, "/"))
      .sort();
    const esperados = [...new Set([...Object.keys(manifesto.arquivos), "terceiros.json", "LICENSE"])].sort();
    expect(naPasta).toEqual(esperados);
  });

  it("o runtime, desfeita a adaptação, é o mesmo da assinatura do nos-sonorizar", () => {
    for (const [arquivo, hash] of Object.entries(ASSINATURA_DO_RUNTIME)) {
      expect(sha256(desfazerAdaptacao(ler(arquivo).toString("utf8"))), arquivo).toBe(hash);
    }
  });

  it("a adaptação só troca a comparação com null", () => {
    const adaptado = ler("somnucleo.js").toString("utf8");
    expect(AVISO_DA_COPIA.test(adaptado)).toBe(true);
    expect(adaptado.replace(AVISO_DA_COPIA, "")).not.toMatch(/[^=!]==\s*null|!=\s*null/);
    expect(ler("somweb.js").toString("utf8")).not.toMatch(AVISO_DA_COPIA);
  });

  it("a licença MIT do nos-sonorizar está ao lado do código", () => {
    const licenca = ler("LICENSE").toString("utf8");
    expect(licenca).toContain("MIT License");
    expect(licenca).toContain("Tiago Marconde Chadeck");
  });
});

// Convenção (README do módulo): código de terceiros fica só em pastas com
// terceiros.json. Uma licença de terceiros solta sem manifesto denuncia a cópia
// que o aviso de licenças não veria.
describe("convenção do código de terceiros", () => {
  it("toda pasta do módulo com arquivo de licença tem terceiros.json", () => {
    const semManifesto = readdirSync(MODULO, { recursive: true, withFileTypes: true })
      .filter((entrada) => entrada.isFile() && /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(entrada.name))
      .map((entrada) => entrada.parentPath)
      .filter((pasta) => !existsSync(join(pasta, "terceiros.json")));
    expect(semManifesto).toEqual([]);
  });
});
