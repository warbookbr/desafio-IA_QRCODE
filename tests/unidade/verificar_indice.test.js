// Núcleo 1, critério 7 (Índice completo): todo arquivo versionado aparece no
// README.md do seu módulo ou, fora de módulo, no INDEX.md da raiz. Os casos que
// quebram a regra ficam num repositório git temporário, fora deste.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { listarArquivosVersionados, verificarIndice } from "../../tools/verificar_indice.mjs";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(RAIZ_REPO, "tools", "verificar_indice.mjs");

let raiz;

function escrever(caminho, conteudo = "x\n") {
  const completo = join(raiz, caminho);
  mkdirSync(dirname(completo), { recursive: true });
  writeFileSync(completo, conteudo);
}

const tabela = (...linhas) => `| Arquivo | O que é |\n|---|---|\n${linhas.map((l) => `| ${l} | algo |`).join("\n")}\n`;
// Nos READMEs de módulo, só conta a seção "## Arquivos".
const arquivos = (...linhas) => `## Arquivos\n\n${tabela(...linhas)}`;

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), "indice-"));
  execFileSync("git", ["init", "-q"], { cwd: raiz });
  escrever(".gitignore", "ignorado/\n");
  escrever(
    "INDEX.md",
    `# Índice\n\n${tabela("`INDEX.md`", "`.gitignore`", "`src/main.js`", "`src/nucleo/`", "`src/minijogos/memoria/`", "`docs/`")}`,
  );
  escrever("src/main.js");
  escrever("docs/a.md");
  escrever("docs/sub/b.md");
  escrever("src/nucleo/README.md", `# Núcleo\n\n${arquivos("`README.md`", "`regras/mes.js`", "`testes/`")}`);
  escrever("src/nucleo/regras/mes.js");
  escrever("src/nucleo/testes/mes.test.js");
  escrever("src/nucleo/testes/sub/outro.test.js");
  escrever("src/minijogos/memoria/README.md", `# Memória\n\n${arquivos("`README.md`", "`regras/pares.js`")}`);
  escrever("src/minijogos/memoria/regras/pares.js");
  escrever("ignorado/lixo.txt");
});

afterEach(() => rmSync(raiz, { recursive: true, force: true }));

describe("verificarIndice", () => {
  it("aceita o índice completo, com arquivos um a um e pastas inteiras", () => {
    expect(verificarIndice(raiz)).toEqual([]);
  });

  it("aponta o arquivo de módulo que falta no README do módulo", () => {
    escrever("src/nucleo/regras/novo.js");
    const problemas = verificarIndice(raiz);
    expect(problemas).toHaveLength(1);
    expect(problemas[0]).toMatchObject({ arquivo: "src/nucleo/regras/novo.js", indice: "src/nucleo/README.md" });
    expect(problemas[0].mensagem).toContain("src/nucleo/regras/novo.js");
    expect(problemas[0].mensagem).toContain("src/nucleo/README.md");
  });

  it("aponta o arquivo fora de módulo que falta no INDEX.md", () => {
    escrever("tools/novo.mjs");
    const problemas = verificarIndice(raiz);
    expect(problemas).toHaveLength(1);
    expect(problemas[0]).toMatchObject({ arquivo: "tools/novo.mjs", indice: "INDEX.md" });
  });

  it("não aceita arquivo de módulo listado só no INDEX.md", () => {
    escrever("src/minijogos/memoria/cena/cartas.js");
    escrever("INDEX.md", `# Índice\n\n${tabela("`INDEX.md`", "`.gitignore`", "`src/main.js`", "`src/nucleo/`", "`src/minijogos/memoria/`", "`src/minijogos/memoria/cena/cartas.js`", "`docs/`")}`);
    const problemas = verificarIndice(raiz);
    expect(problemas.map((p) => [p.arquivo, p.indice])).toContainEqual([
      "src/minijogos/memoria/cena/cartas.js",
      "src/minijogos/memoria/README.md",
    ]);
  });

  it("aponta o módulo que não tem linha no INDEX.md", () => {
    escrever("src/conteudo/README.md", `# Conteúdo\n\n${arquivos("`README.md`")}`);
    const problemas = verificarIndice(raiz);
    expect(problemas).toHaveLength(1);
    expect(problemas[0]).toMatchObject({ arquivo: "src/conteudo/", indice: "INDEX.md" });
    expect(problemas[0].mensagem).toMatch(/módulo/);
  });

  it("aponta a linha do índice que lista um arquivo que não existe", () => {
    escrever("src/nucleo/README.md", `# Núcleo\n\n${arquivos("`README.md`", "`regras/mes.js`", "`regras/apagado.js`", "`testes/`")}`);
    const problemas = verificarIndice(raiz);
    expect(problemas).toHaveLength(1);
    expect(problemas[0]).toMatchObject({ arquivo: "src/nucleo/regras/apagado.js", indice: "src/nucleo/README.md" });
    expect(problemas[0].mensagem).toMatch(/não existe/);
  });

  it("só conta a primeira coluna das tabelas, não o texto nem a descrição", () => {
    escrever("src/nucleo/regras/citado.js");
    escrever(
      "src/nucleo/README.md",
      `# Núcleo\n\nVer \`regras/citado.js\`.\n\n${arquivos("`README.md`", "`regras/mes.js`", "`testes/`")}| \`x/\` | também \`regras/citado.js\` |\n`,
    );
    escrever("src/nucleo/x/y.js");
    const problemas = verificarIndice(raiz);
    expect(problemas.map((p) => p.arquivo)).toEqual(["src/nucleo/regras/citado.js"]);
  });

  it("no README do módulo, tabelas fora da seção Arquivos não contam nem são conferidas", () => {
    escrever("src/nucleo/regras/fora.js");
    escrever(
      "src/nucleo/README.md",
      `# Núcleo\n\n## Estrutura\n\n${tabela("`regras/`", "`robos/`", "`regras/fora.js`")}\n${arquivos("`README.md`", "`regras/mes.js`", "`testes/`")}\n## Depois\n\n${tabela("`regras/fora.js`")}`,
    );
    const problemas = verificarIndice(raiz);
    expect(problemas.map((p) => p.arquivo)).toEqual(["src/nucleo/regras/fora.js"]);
  });

  it("aceita várias entradas na mesma célula", () => {
    escrever("tools/a.mjs");
    escrever("tools/b.mjs");
    escrever("INDEX.md", `# Índice\n\n${tabela("`INDEX.md`, `.gitignore`", "`src/main.js`", "`src/nucleo/`, `src/minijogos/memoria/`", "`docs/`", "`tools/a.mjs`, `tools/b.mjs`")}`);
    expect(verificarIndice(raiz)).toEqual([]);
  });

  it("ignora o que o .gitignore tira do git", () => {
    escrever("ignorado/outro.txt");
    expect(verificarIndice(raiz)).toEqual([]);
  });

  it("pela linha de comando, falha dizendo o arquivo e o índice", () => {
    escrever("src/nucleo/contrato/novo.js");
    let saida = "";
    let codigo = 0;
    try {
      execFileSync(process.execPath, [SCRIPT, raiz], { encoding: "utf8", stdio: "pipe" });
    } catch (erro) {
      codigo = erro.status;
      saida = erro.stdout + erro.stderr;
    }
    expect(codigo).not.toBe(0);
    expect(saida).toContain("src/nucleo/contrato/novo.js");
    expect(saida).toContain("src/nucleo/README.md");
  });

  // Revisão do PR #4, achado 7: README.md dentro de uma pasta de apoio
  // (planos/, testes/, dados/...) é um documento, não um módulo novo.
  it.each(["src/nucleo/testes/README.md", "src/nucleo/testes/dados/README.md", "src/minijogos/memoria/regras/README.md"])(
    "%s não vira módulo e fica coberto pela linha da pasta",
    (arquivo) => {
      escrever(arquivo, "# Documento\n\nSem seção de arquivos.\n");
      if (arquivo.includes("memoria")) {
        escrever("src/minijogos/memoria/README.md", `# Memória\n\n${arquivos("`README.md`", "`regras/`")}`);
      }
      expect(verificarIndice(raiz)).toEqual([]);
    },
  );

  it("um README.md em planos/ fica coberto pela linha planos/ do módulo", () => {
    escrever("src/nucleo/planos/README.md", "# Planos\n");
    escrever("src/nucleo/planos/2026-12-10_etapa-1_x.md", "# Plano\n");
    escrever("src/nucleo/README.md", `# Núcleo\n\n${arquivos("`README.md`", "`regras/mes.js`", "`testes/`", "`planos/`")}`);
    expect(verificarIndice(raiz)).toEqual([]);
  });

  it("uma subpasta que não é de apoio, com README.md, continua sendo módulo", () => {
    escrever("src/compartilhado/som/README.md", `# Som\n\n${arquivos("`README.md`")}`);
    const problemas = verificarIndice(raiz);
    expect(problemas.map((p) => p.arquivo)).toEqual(["src/compartilhado/som/"]);
  });

  // Revisão do PR #4, achado 6: a frente de sons acrescenta arquivo em
  // src/compartilhado/som/ mexendo só no subíndice dela.
  it("no próprio repositório, um arquivo novo de som tem dono em src/compartilhado/som/README.md", () => {
    const problemas = verificarIndice(RAIZ_REPO, [...listarArquivosVersionados(RAIZ_REPO), "src/compartilhado/som/tocar.js"]);
    expect(problemas.map((p) => [p.arquivo, p.indice])).toEqual([["src/compartilhado/som/tocar.js", "src/compartilhado/som/README.md"]]);
  });

  it("passa no próprio repositório", () => {
    expect(verificarIndice(RAIZ_REPO)).toEqual([]);
  });
});
