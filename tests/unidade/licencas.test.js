// Critério 7 (Licenças de terceiros): THIRD-PARTY-NOTICES.md lista, com a
// licença completa, as dependências que vão no build; se estiver desatualizado,
// os gates falham e dizem o comando que o regenera.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  conferirAvisos,
  gerarAvisos,
  listarDependenciasDoBuild,
  ARQUIVO_AVISOS,
} from "../../tools/licencas.mjs";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(RAIZ_REPO, "tools", "licencas.mjs");

let raiz;

function pacote(nome, versao, { licenca = "MIT", textoLicenca, dependencias = {} } = {}) {
  const pasta = join(raiz, "node_modules", nome);
  mkdirSync(pasta, { recursive: true });
  writeFileSync(
    join(pasta, "package.json"),
    JSON.stringify({ name: nome, version: versao, license: licenca, dependencies: dependencias }),
  );
  if (textoLicenca) writeFileSync(join(pasta, "LICENSE"), textoLicenca);
}

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), "licencas-"));
  writeFileSync(
    join(raiz, "package.json"),
    JSON.stringify({ dependencies: { motor: "^1.0.0" }, devDependencies: { ferramenta: "^1.0.0" } }),
  );
  pacote("motor", "1.2.3", { textoLicenca: "Texto completo da licença do motor.\n", dependencias: { ajudante: "^2.0.0" } });
  pacote("ajudante", "2.0.0", { licenca: "ISC", textoLicenca: "Licença ISC do ajudante.\n" });
  pacote("ferramenta", "9.9.9", { textoLicenca: "Licença da ferramenta de desenvolvimento.\n" });
});

afterEach(() => rmSync(raiz, { recursive: true, force: true }));

describe("licencas", () => {
  it("lista só as dependências de produção, com as transitivas, em ordem", () => {
    const nomes = listarDependenciasDoBuild(raiz).map((d) => `${d.nome}@${d.versao}`);
    expect(nomes).toEqual(["ajudante@2.0.0", "motor@1.2.3"]);
  });

  it("gera o arquivo com nome, versão, licença e texto completo de cada dependência", () => {
    const texto = gerarAvisos(raiz);
    expect(texto).toContain("motor 1.2.3");
    expect(texto).toContain("MIT");
    expect(texto).toContain("Texto completo da licença do motor.");
    expect(texto).toContain("Licença ISC do ajudante.");
    expect(texto).not.toContain("ferramenta");
  });

  it("falha quando o arquivo não existe, dizendo o comando que o regenera", () => {
    const resultado = conferirAvisos(raiz);
    expect(resultado.ok).toBe(false);
    expect(resultado.mensagem).toContain("npm run licencas:gerar");
  });

  it("falha quando o arquivo está desatualizado", () => {
    writeFileSync(join(raiz, ARQUIVO_AVISOS), gerarAvisos(raiz));
    pacote("motor", "1.3.0", { textoLicenca: "Texto completo da licença do motor.\n" });
    const resultado = conferirAvisos(raiz);
    expect(resultado.ok).toBe(false);
    expect(resultado.mensagem).toContain("npm run licencas:gerar");
  });

  it("passa quando está atualizado, mesmo com quebras de linha do Windows", () => {
    writeFileSync(join(raiz, ARQUIVO_AVISOS), gerarAvisos(raiz).replace(/\n/g, "\r\n"));
    expect(conferirAvisos(raiz).ok).toBe(true);
  });

  it("falha quando uma dependência não traz o texto da licença", () => {
    pacote("motor", "1.2.3", { dependencias: {} });
    rmSync(join(raiz, "node_modules", "motor", "LICENSE"), { force: true });
    expect(() => gerarAvisos(raiz)).toThrow(/motor/);
  });

  it("pela linha de comando, --gerar escreve e --conferir passa", () => {
    execFileSync(process.execPath, [SCRIPT, "--gerar", "--raiz", raiz], { stdio: "pipe" });
    execFileSync(process.execPath, [SCRIPT, "--conferir", "--raiz", raiz], { stdio: "pipe" });
  });

  it("pela linha de comando, --conferir sai com erro quando falta o arquivo", () => {
    let codigo = 0;
    let saida = "";
    try {
      execFileSync(process.execPath, [SCRIPT, "--conferir", "--raiz", raiz], { encoding: "utf8", stdio: "pipe" });
    } catch (erro) {
      codigo = erro.status;
      saida = erro.stdout + erro.stderr;
    }
    expect(codigo).not.toBe(0);
    expect(saida).toContain("npm run licencas:gerar");
  });

  it("o repositório lista three com a licença completa", () => {
    const nomes = listarDependenciasDoBuild(RAIZ_REPO).map((d) => d.nome);
    expect(nomes).toContain("three");
    expect(conferirAvisos(RAIZ_REPO)).toMatchObject({ ok: true });
  });
});
