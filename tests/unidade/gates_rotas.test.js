// Evals 6 (gates roteados): critérios do plano
// docs/frentes/planos/concluidos/2026-12-11_etapa-6_gates-roteados.md
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { rodar } from "../../tools/gates.mjs";
import { PASSOS_COMPLETOS, lerNameStatus, regraDoArquivo, rotear, tabelaDeTempos } from "../../tools/gates_rotas.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const alterado = (...caminhos) => caminhos.map((caminho) => ({ caminho, estado: "alterado" }));
const nomes = (rota) => rota.verificadores.map((v) => v.nome);

describe("código roteado (critério 1)", () => {
  it("JS de src/: lint, vitest related e arquitetura", () => {
    const rota = rotear(alterado("src/nucleo/regras/mes.js"));
    expect(rota.tudo).toBe(false);
    expect(rota.lint).toEqual(["src/nucleo/regras/mes.js"]);
    expect(rota.relacionados).toEqual(["src/nucleo/regras/mes.js"]);
    expect(nomes(rota)).toEqual(["arquitetura"]);
  });

  it("JSON de src/ vai ao vitest related, sem lint", () => {
    const rota = rotear(alterado("src/conteudo/dados/bens.json"));
    expect(rota.lint).toEqual([]);
    expect(rota.relacionados).toEqual(["src/conteudo/dados/bens.json"]);
  });

  it("um verificador liga o seu gate; um teste de unidade só lint e related", () => {
    expect(nomes(rotear(alterado("tools/verificar_indice.mjs")))).toEqual(["indice"]);
    const teste = rotear(alterado("tests/unidade/foto.test.js"));
    expect(teste).toMatchObject({ tudo: false, lint: ["tests/unidade/foto.test.js"], relacionados: ["tests/unidade/foto.test.js"] });
    expect(nomes(teste)).toEqual([]);
  });
});

describe("documentos e pastas roteados (critério 2)", () => {
  it.each([
    ["docs/JOGO.md", ["indice", "planos", "documentos"]],
    ["src/nucleo/README.md", ["indice", "planos", "documentos"]],
    ["public/modelos/casa.glb", ["modelos"]],
    ["src/compartilhado/visual/paleta.json", ["modelos"]],
    ["package.json", ["licencas"]],
    ["package-lock.json", ["licencas"]],
    ["THIRD-PARTY-NOTICES.md", ["indice", "planos", "documentos", "licencas"]],
    ["evals/historico.jsonl", ["evals"]],
  ])("%s liga %j", (arquivo, esperados) => {
    const rota = rotear(alterado(arquivo));
    expect(rota.tudo).toBe(false);
    expect(nomes(rota).sort()).toEqual([...esperados].sort());
  });

  it("um arquivo citado pelo nome num teste faz o teste rodar", () => {
    const textosDosTestes = { "tests/unidade/ci.test.js": 'ler(".github/workflows/gates.yml")', "tests/unidade/outro.test.js": "nada" };
    const rota = rotear(alterado(".github/workflows/gates.yml"), { textosDosTestes });
    expect(rota.tudo).toBe(false);
    expect(rota.relacionados).toEqual(["tests/unidade/ci.test.js"]);
    expect(rota.lint).toEqual([]);
  });
});

describe("sem rota roda tudo (critério 3)", () => {
  it("um arquivo desconhecido leva a tudo, com o motivo", () => {
    const rota = rotear(alterado("docs/frentes/evals.md", "coisa/nova.xyz"));
    expect(rota.tudo).toBe(true);
    expect(rota.motivos).toEqual(["coisa/nova.xyz: sem rota"]);
    expect(regraDoArquivo("coisa/nova.xyz")).toBeNull();
  });
});

describe("configuração roda tudo (critério 4)", () => {
  it.each([
    "vite.config.js",
    "vitest.config.mjs",
    "eslint.config.js",
    "tools/gates.mjs",
    "tools/gates_rotas.mjs",
    ".githooks/pre-commit",
    "tests/unidade/limpar_ambiente_git.js",
    "peso.config.json",
  ])("%s", (arquivo) => {
    const rota = rotear(alterado(arquivo));
    expect(rota.tudo).toBe(true);
    expect(rota.motivos[0]).toMatch(/arquivo de configuração/);
  });
});

describe("lista vazia (critério 5)", () => {
  it("nada a rodar", () => {
    expect(rotear([])).toEqual({ tudo: false, motivos: [], lint: [], relacionados: [], verificadores: [] });
  });

  it("o comando sai com 0 sem rodar nada", () => {
    const r = spawnSync("node", ["tools/gates.mjs", "rapido", "--arquivos"], { cwd: RAIZ, encoding: "utf8" });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("nada a rodar");
  });
});

describe("arquivo removido (critério 6)", () => {
  it("código removido leva a tudo", () => {
    const rota = rotear([{ caminho: "src/nucleo/regras/velho.js", estado: "removido" }]);
    expect(rota.tudo).toBe(true);
    expect(rota.motivos[0]).toMatch(/código removido/);
  });

  it("documento removido ou novo liga o índice, sem lint", () => {
    const rota = rotear([
      { caminho: "docs/velho.md", estado: "removido" },
      { caminho: "docs/novo.md", estado: "novo" },
    ]);
    expect(rota.tudo).toBe(false);
    expect(rota.verificadores.find((v) => v.nome === "indice").motivos).toEqual(expect.arrayContaining(["docs/velho.md (removido)", "docs/novo.md (novo)"]));
  });

  it("lê o name-status do git, com renomeação vinda como D e A", () => {
    expect(lerNameStatus("M\ta.js\nD\tb.js\nA\tc.js\n")).toEqual([
      { caminho: "a.js", estado: "alterado" },
      { caminho: "b.js", estado: "removido" },
      { caminho: "c.js", estado: "novo" },
    ]);
  });
});

describe("todo arquivo tem rota (critério 7)", () => {
  it("cada arquivo de git ls-files casa com uma regra com nome", () => {
    const arquivos = execFileSync("git", ["ls-files"], { cwd: RAIZ, encoding: "utf8" }).split("\n").filter(Boolean);
    const semRota = arquivos.filter((a) => regraDoArquivo(a) === null);
    expect(semRota).toEqual([]);
  });
});

describe("explicar e falhar (critério 8)", () => {
  it("--explicar diz o que rodaria e por quê, sem rodar", () => {
    const r = spawnSync("node", ["tools/gates.mjs", "rapido", "--explicar", "--arquivos", "docs/JOGO.md", "src/nucleo/regras/mes.js"], { cwd: RAIZ, encoding: "utf8" });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("lint: src/nucleo/regras/mes.js");
    expect(r.stdout).toMatch(/vitest related:.* src\/nucleo\/regras\/mes\.js/);
    expect(r.stdout).toMatch(/documentos: docs\/JOGO\.md \(documentos\)/);
    expect(r.stdout).not.toContain("> gates:");
  });

  it("--explicar com configuração diz que roda tudo e por quê", () => {
    const r = spawnSync("node", ["tools/gates.mjs", "rapido", "--explicar", "--arquivos", "vite.config.js"], { cwd: RAIZ, encoding: "utf8" });
    expect(r.stdout).toContain("gates:rapido:tudo");
    expect(r.stdout).toContain("vite.config.js: arquivo de configuração");
  });

  it("para no primeiro passo que falha", () => {
    const tempos = rodar(
      [
        ["passa", ["node", "-e", "0"]],
        ["falha", ["node", "-e", "process.exit(3)"]],
        ["nunca", ["node", "-e", "0"]],
      ],
      { saida: "ignore" },
    );
    expect(tempos.map((t) => [t.nome, t.ok])).toEqual([
      ["passa", true],
      ["falha", false],
    ]);
  });

  it("argumento inválido sai com 2", () => {
    expect(spawnSync("node", ["tools/gates.mjs", "outro"], { cwd: RAIZ }).status).toBe(2);
  });
});

describe("completo medido (critério 9)", () => {
  it("os 13 passos do npm run gates antigo, na mesma ordem", () => {
    expect(PASSOS_COMPLETOS.map(([nome]) => nome)).toEqual([
      "lint",
      "teste",
      "verificar:arquitetura",
      "verificar:indice",
      "verificar:planos",
      "verificar:documentos",
      "evals --conferir",
      "verificar:licencas",
      "verificar:modelos",
      "build",
      "verificar:peso",
      "teste:navegador",
      "inspecionar",
    ]);
  });

  it("a tabela traz cada passo, o total e a falha", () => {
    const tabela = tabelaDeTempos([
      { nome: "lint", ms: 1500, ok: true },
      { nome: "teste", ms: 12000, ok: false },
    ]);
    expect(tabela).toMatch(/lint\s+1,5 s\s+ok/);
    expect(tabela).toMatch(/teste\s+12,0 s\s+FALHOU/);
    expect(tabela).toMatch(/Total\s+13,5 s/);
  });

  it("os scripts chamam o roteado e guardam o antigo", () => {
    const { scripts } = JSON.parse(readFileSync(join(RAIZ, "package.json"), "utf8"));
    expect(scripts["gates:rapido"]).toBe("node tools/gates.mjs rapido");
    expect(scripts["gates:rapido:tudo"]).toBe("npm run lint && npm run teste");
    expect(scripts.gates).toBe("node tools/gates.mjs completo");
  });
});
