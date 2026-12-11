// Critério 7 (Licenças de terceiros): THIRD-PARTY-NOTICES.md lista, com a
// licença completa, os pacotes que entraram de fato no bundle (de onde quer que
// venham no package.json); se estiver desatualizado, os gates falham e dizem o
// comando que o regenera. Os projetos de exemplo ficam numa pasta temporária.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

function escrever(caminho, conteudo) {
  mkdirSync(dirname(join(raiz, caminho)), { recursive: true });
  writeFileSync(join(raiz, caminho), conteudo);
}

/** Pacote ESM em `pasta` (relativa à raiz), com código e licença opcionais. */
function pacote(pasta, nome, versao, { licenca = "MIT", textoLicenca, codigo = "export const x = 1;\n" } = {}) {
  escrever(join(pasta, "package.json"), JSON.stringify({ name: nome, version: versao, license: licenca, type: "module", main: "index.js" }));
  escrever(join(pasta, "index.js"), codigo);
  if (textoLicenca) escrever(join(pasta, "LICENSE"), textoLicenca);
}

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), "licencas-"));
  // "motor" está em devDependencies, mas o código importa: vai no bundle.
  escrever("package.json", JSON.stringify({ type: "module", devDependencies: { motor: "^1.0.0", ferramenta: "^1.0.0" } }));
  escrever("index.html", '<!doctype html><script type="module" src="/main.js"></script>\n');
  escrever("main.js", 'import { motor } from "motor";\nconsole.log(motor());\n');
  pacote("node_modules/motor", "motor", "1.2.3", {
    textoLicenca: "Texto completo da licença do motor.\n",
    codigo: 'import { ajuda } from "ajudante";\nexport const motor = () => ajuda() + 1;\n',
  });
  // O motor usa a versão aninhada do ajudante, não a da raiz.
  pacote("node_modules/motor/node_modules/ajudante", "ajudante", "3.0.0", {
    licenca: "ISC",
    textoLicenca: "Licença ISC do ajudante 3.\n",
    codigo: "export const ajuda = () => Math.random();\n",
  });
  pacote("node_modules/ajudante", "ajudante", "2.0.0", { textoLicenca: "Licença do ajudante 2.\n" });
  pacote("node_modules/ferramenta", "ferramenta", "9.9.9", { textoLicenca: "Licença da ferramenta.\n" });
});

afterEach(() => rmSync(raiz, { recursive: true, force: true }));

describe("licencas", () => {
  it("lista os pacotes que entraram no bundle, mesmo de devDependencies e aninhados", async () => {
    const nomes = (await listarDependenciasDoBuild(raiz)).map((d) => `${d.nome}@${d.versao}`);
    expect(nomes).toEqual(["ajudante@3.0.0", "motor@1.2.3"]);
  });

  it("gera o arquivo com nome, versão, licença e texto completo de cada pacote", async () => {
    const texto = await gerarAvisos(raiz);
    expect(texto).toContain("## motor 1.2.3");
    expect(texto).toContain("Licença: ISC");
    expect(texto).toContain("Texto completo da licença do motor.");
    expect(texto).toContain("Licença ISC do ajudante 3.");
    expect(texto).not.toContain("ajudante 2");
    expect(texto).not.toContain("ferramenta");
  });

  it("falha quando o arquivo não existe, dizendo o comando que o regenera", async () => {
    const resultado = await conferirAvisos(raiz);
    expect(resultado.ok).toBe(false);
    expect(resultado.mensagem).toContain("npm run licencas:gerar");
  });

  it("falha quando o código passa a usar um pacote novo", async () => {
    writeFileSync(join(raiz, ARQUIVO_AVISOS), await gerarAvisos(raiz));
    escrever("main.js", 'import { motor } from "motor";\nimport { x } from "ferramenta";\nconsole.log(motor(), x);\n');
    const resultado = await conferirAvisos(raiz);
    expect(resultado.ok).toBe(false);
    expect(resultado.mensagem).toContain("npm run licencas:gerar");
  });

  it("passa quando está atualizado, mesmo com quebras de linha do Windows", async () => {
    writeFileSync(join(raiz, ARQUIVO_AVISOS), (await gerarAvisos(raiz)).replace(/\n/g, "\r\n"));
    expect((await conferirAvisos(raiz)).ok).toBe(true);
  });

  it("falha quando um pacote do bundle não traz o texto da licença", async () => {
    rmSync(join(raiz, "node_modules", "motor", "LICENSE"));
    await expect(gerarAvisos(raiz)).rejects.toThrow(/motor/);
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

  it("inclui código copiado de terceiros (pasta com terceiros.json) que entra no bundle", async () => {
    escrever(
      "copiado/lib/terceiros.json",
      JSON.stringify({ nome: "biblioteca-copiada", versao: "abc123", licenca: "MIT", origem: "https://exemplo.invalid/lib", arquivos: { "util.js": "x" } }),
    );
    escrever("copiado/lib/LICENSE", "Licença da biblioteca copiada.\n");
    escrever("copiado/lib/util.js", "export const util = () => 2;\n");
    escrever("copiado/outra/terceiros.json", JSON.stringify({ nome: "nao-usada", versao: "1", licenca: "MIT", arquivos: {} }));
    escrever("copiado/outra/LICENSE", "Licença de quem não entra.\n");
    escrever("copiado/outra/util.js", "export const outra = 3;\n");
    escrever("main.js", 'import { motor } from "motor";\nimport { util } from "./copiado/lib/util.js";\nconsole.log(motor(), util());\n');

    const nomes = (await listarDependenciasDoBuild(raiz)).map((d) => `${d.nome}@${d.versao}`);
    expect(nomes).toEqual(["ajudante@3.0.0", "biblioteca-copiada@abc123", "motor@1.2.3"]);
    const texto = await gerarAvisos(raiz);
    expect(texto).toContain("## biblioteca-copiada abc123");
    expect(texto).toContain("Copiado de https://exemplo.invalid/lib para `copiado/lib/`: `util.js`.");
    expect(texto).toContain("Licença da biblioteca copiada.");
    expect(texto).not.toContain("nao-usada");
  });

  it("falha quando o código copiado não traz o texto da licença", async () => {
    escrever(
      "copiado/lib/terceiros.json",
      JSON.stringify({ nome: "sem-licenca", versao: "1", licenca: "MIT", origem: "https://exemplo.invalid", arquivos: { "util.js": "x" } }),
    );
    escrever("copiado/lib/util.js", "export const util = 2;\n");
    escrever("main.js", 'import { util } from "./copiado/lib/util.js";\nconsole.log(util);\n');
    await expect(gerarAvisos(raiz)).rejects.toThrow(/sem-licenca/);
  });

  it("falha quando um módulo do bundle numa pasta copiada não está no manifesto", async () => {
    escrever(
      "copiado/lib/terceiros.json",
      JSON.stringify({ nome: "lib", versao: "1", licenca: "MIT", origem: "https://exemplo.invalid", arquivos: { "util.js": "x" } }),
    );
    escrever("copiado/lib/LICENSE", "Licença.\n");
    escrever("copiado/lib/util.js", 'export { extra } from "./sub/extra.js";\n');
    escrever("copiado/lib/sub/extra.js", "export const extra = 4;\n");
    escrever("main.js", 'import { extra } from "./copiado/lib/util.js";\nconsole.log(extra);\n');
    await expect(listarDependenciasDoBuild(raiz)).rejects.toThrow(/sub\/extra\.js.*copiado\/lib\//);
  });

  for (const [caso, manifesto, campo] of [
    ["só com o nome", { nome: "lib" }, "versao"],
    ["vazio", {}, "nome"],
    ["sem origem", { nome: "lib", versao: "1", licenca: "MIT", arquivos: { "util.js": "x" } }, "origem"],
    ["sem arquivos", { nome: "lib", versao: "1", licenca: "MIT", origem: "https://exemplo.invalid" }, "arquivos"],
    ["com nome vazio", { nome: "", versao: "1", licenca: "MIT", origem: "o", arquivos: { "util.js": "x" } }, "nome"],
  ]) {
    it(`falha, citando a pasta, com manifesto ${caso}`, async () => {
      escrever("copiado/lib/terceiros.json", JSON.stringify(manifesto));
      escrever("copiado/lib/LICENSE", "Licença.\n");
      escrever("copiado/lib/util.js", "export const util = 2;\n");
      escrever("main.js", 'import { util } from "./copiado/lib/util.js";\nconsole.log(util);\n');
      const erro = await listarDependenciasDoBuild(raiz).catch((e) => e);
      expect(erro).toBeInstanceOf(Error);
      expect(erro.message).toContain("copiado/lib/terceiros.json");
      expect(erro.message).toContain(`"${campo}"`);
    });
  }

  // Modelos 3D 2, critério 1: ativos copiados fora do bundle (public/modelos/).
  describe("ativos copiados (public/modelos/ com terceiros.json)", () => {
    const sha = (texto) => createHash("sha256").update(texto).digest("hex");
    function ativos(arquivos, extra = {}) {
      for (const [nome, conteudo] of Object.entries(arquivos)) escrever(`public/modelos/${nome}`, conteudo);
      escrever("public/modelos/LICENSE", "MIT License\nCopyright (c) 2026 Dono dos modelos\n");
      const lista = Object.fromEntries(Object.entries(arquivos).map(([nome, conteudo]) => [nome, sha(conteudo)]));
      escrever(
        "public/modelos/terceiros.json",
        JSON.stringify({ nome: "nos-modelar", versao: "46121a4", licenca: "MIT", origem: "https://exemplo.invalid/nos-modelar", arquivos: lista, ...extra }),
      );
    }

    it("entram nos avisos com a origem, a licença e os arquivos, mesmo fora do bundle", async () => {
      ativos({ "casa.glb": "glb da casa", "manifesto.json": "{}" });
      const nomes = (await listarDependenciasDoBuild(raiz)).map((d) => `${d.nome}@${d.versao}`);
      expect(nomes).toContain("nos-modelar@46121a4");
      const texto = await gerarAvisos(raiz);
      expect(texto).toContain("## nos-modelar 46121a4");
      expect(texto).toContain("Copiado de https://exemplo.invalid/nos-modelar para `public/modelos/`: `casa.glb`, `manifesto.json`.");
      expect(texto).toContain("Copyright (c) 2026 Dono dos modelos");
    });

    it("falha quando um arquivo foi trocado (sha256 diferente), dizendo o arquivo", async () => {
      ativos({ "casa.glb": "glb da casa" });
      escrever("public/modelos/casa.glb", "outra casa");
      await expect(listarDependenciasDoBuild(raiz)).rejects.toThrow(/public\/modelos\/casa\.glb.*sha256/);
    });

    it("falha quando a pasta tem arquivo fora do terceiros.json, ou falta um listado", async () => {
      ativos({ "casa.glb": "glb da casa" });
      escrever("public/modelos/intruso.glb", "x");
      await expect(listarDependenciasDoBuild(raiz)).rejects.toThrow(/public\/modelos\/intruso\.glb.*não está em "arquivos"/);
      ativos({ "casa.glb": "glb da casa", "rua.glb": "rua" });
      rmSync(join(raiz, "public/modelos/intruso.glb"));
      rmSync(join(raiz, "public/modelos/rua.glb"));
      await expect(listarDependenciasDoBuild(raiz)).rejects.toThrow(/public\/modelos\/rua\.glb.*não existe/);
    });

    // Revisão do PR #24, achado 6: nada passa sem estar no terceiros.json, nem um .gitkeep.
    it("falha com um .gitkeep na pasta de ativos, que não está no terceiros.json", async () => {
      ativos({ "casa.glb": "glb da casa" });
      escrever("public/modelos/.gitkeep", "x".repeat(1024));
      await expect(listarDependenciasDoBuild(raiz)).rejects.toThrow(/public\/modelos\/\.gitkeep.*não está em "arquivos"/);
    });

    it("o repositório lista o nos-modelar com a licença MIT e cada peça de public/modelos/", async () => {
      const modelar = (await listarDependenciasDoBuild(RAIZ_REPO)).find((d) => d.nome === "nos-modelar");
      expect(modelar).toMatchObject({ licenca: "MIT" });
      expect(modelar.copia.arquivos).toEqual(expect.arrayContaining(["casa-jogador-n1.glb", "manifesto.json"]));
    });
  });

  it("o repositório lista o nos-sonorizar copiado com a licença MIT completa", async () => {
    const nos = (await listarDependenciasDoBuild(RAIZ_REPO)).find((d) => d.nome === "nos-sonorizar");
    expect(nos).toMatchObject({ licenca: "MIT" });
    const texto = await gerarAvisos(RAIZ_REPO);
    expect(texto).toContain("## nos-sonorizar ");
    expect(texto).toContain("Copyright (c) 2026 Tiago Marconde Chadeck");
  });

  it("o repositório lista three com a licença completa, e o arquivo está atualizado", async () => {
    const nomes = (await listarDependenciasDoBuild(RAIZ_REPO)).map((d) => d.nome);
    expect(nomes).toContain("three");
    expect(await conferirAvisos(RAIZ_REPO)).toMatchObject({ ok: true });
  });

  it("mover three para devDependencies não esvazia a lista", async () => {
    const pacoteDoRepo = JSON.parse(readFileSync(join(RAIZ_REPO, "package.json"), "utf8"));
    const { three, ...outras } = pacoteDoRepo.dependencies;
    escrever(
      "package.json",
      JSON.stringify({ ...pacoteDoRepo, dependencies: outras, devDependencies: { ...pacoteDoRepo.devDependencies, three } }),
    );
    escrever("main.js", 'import { REVISION } from "three";\nconsole.log(REVISION);\n');
    pacote("node_modules/three", "three", "0.187.0", {
      textoLicenca: readFileSync(join(RAIZ_REPO, "node_modules", "three", "LICENSE"), "utf8"),
      codigo: 'export const REVISION = "187";\n',
    });
    const nomes = (await listarDependenciasDoBuild(raiz)).map((d) => d.nome);
    expect(nomes).toContain("three");
  });
});
