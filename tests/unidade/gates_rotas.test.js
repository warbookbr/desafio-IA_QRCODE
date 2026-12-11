// Evals 6 (gates roteados): critérios do plano
// docs/frentes/planos/concluidos/2026-12-11_etapa-6_gates-roteados.md
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { arquivosAlterados, passosDoRapido, resolverComando, rodar } from "../../tools/gates.mjs";
import { PASSOS_COMPLETOS, PASTAS_COPIADAS, lerParte, passosDoCompleto, VARREDURAS, lerNameStatus, regraDoArquivo, rotear, tabelaDeTempos } from "../../tools/gates_rotas.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const alterado = (...caminhos) => caminhos.map((caminho) => ({ caminho, estado: "alterado" }));
const nomes = (rota) => rota.verificadores.map((v) => v.nome);

describe("código roteado (critério 1)", () => {
  it("JS de src/: lint, vitest related e arquitetura", () => {
    const rota = rotear(alterado("src/mundo/cena/camera.js"));
    expect(rota.tudo).toBe(false);
    expect(rota.lint).toEqual(["src/mundo/cena/camera.js"]);
    expect(rota.relacionados[0]).toBe("src/mundo/cena/camera.js");
    expect(nomes(rota)).toEqual(["arquitetura"]);
  });

  it("JSON de src/ vai ao vitest related, sem lint", () => {
    const rota = rotear(alterado("src/conteudo/dados/bens.json"));
    expect(rota.lint).toEqual([]);
    expect(rota.relacionados).toContain("src/conteudo/dados/bens.json");
  });

  it("um verificador liga o seu gate; um teste de unidade só lint e related", () => {
    expect(nomes(rotear(alterado("tools/verificar_indice.mjs")))).toEqual(["indice"]);
    const teste = rotear(alterado("tests/unidade/foto.test.js"));
    expect(teste).toMatchObject({ tudo: false, lint: ["tests/unidade/foto.test.js"] });
    expect(teste.relacionados).toContain("tests/unidade/foto.test.js");
    expect(nomes(teste)).toEqual([]);
  });
});

describe("documentos e pastas roteados (critério 2)", () => {
  it.each([
    ["docs/JOGO.md", ["indice", "planos", "documentos"]],
    ["src/nucleo/README.md", ["indice", "planos", "documentos"]],
    ["public/modelos/casa.glb", ["modelos", "licencas"]],
    ["src/compartilhado/visual/paleta.json", ["modelos"]],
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
    expect(rota.relacionados).toContain("tests/unidade/ci.test.js");
    expect(rota.relacionados).not.toContain("tests/unidade/outro.test.js");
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
    "package.json",
    "package-lock.json",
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

  it("o comando sai com 0 sem rodar nada (lista vazia em --arquivos)", () => {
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
    expect(lerNameStatus("M\0a.js\0D\0b.js\0A\0c.js\0")).toEqual([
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
  it("os 13 passos e comandos do npm run gates antigo, na mesma ordem (achado 9)", () => {
    const npm = (s) => [s, ["npm", "run", s]];
    expect(PASSOS_COMPLETOS).toEqual([
      npm("lint"),
      npm("teste"),
      npm("verificar:arquitetura"),
      npm("verificar:indice"),
      npm("verificar:planos"),
      npm("verificar:documentos"),
      ["evals --conferir", ["node", "tools/evals.mjs", "--conferir"]],
      npm("verificar:licencas"),
      npm("verificar:modelos"),
      npm("build"),
      npm("verificar:peso"),
      npm("teste:navegador"),
      npm("inspecionar"),
    ]);
    // E cada script chamado ainda é o de antes.
    const { scripts } = JSON.parse(readFileSync(join(RAIZ, "package.json"), "utf8"));
    expect(scripts).toMatchObject({
      lint: "eslint .",
      teste: "vitest run --project unidade",
      "teste:navegador": "vitest run --project navegador",
      build: "vite build",
      inspecionar: "node tools/inspecionar.mjs",
      "verificar:licencas": "node tools/licencas.mjs --conferir",
    });
    for (const v of ["arquitetura", "indice", "planos", "documentos", "modelos", "peso"]) expect(scripts[`verificar:${v}`]).toBe(`node tools/verificar_${v}.mjs`);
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

describe("completo dividido para o CI (etapa 7)", () => {
  const nomes = (lista) => lista.map(([nome]) => nome);

  it("sem opção, roda os 13 passos, como o npm run gates local", () => {
    expect(passosDoCompleto()).toEqual(PASSOS_COMPLETOS);
  });

  it("--sem-navegador mais --so-navegador dão os 13 passos, na mesma ordem, sem perder nem repetir nenhum", () => {
    const sem = passosDoCompleto({ semNavegador: true });
    const so = passosDoCompleto({ soNavegador: true });
    expect(nomes(sem)).not.toContain("teste:navegador");
    expect(so).toEqual([["teste:navegador", ["npm", "run", "teste:navegador"]]]);
    const indice = nomes(PASSOS_COMPLETOS).indexOf("teste:navegador");
    expect([...sem.slice(0, indice), ...so, ...sem.slice(indice)]).toEqual(PASSOS_COMPLETOS);
  });

  it("--parte i/n vira o --shard do vitest e as partes cobrem 1..n", () => {
    for (const i of [1, 2, 3]) {
      expect(passosDoCompleto({ soNavegador: true, parte: lerParte(`${i}/3`) })).toEqual([
        [`teste:navegador ${i}/3`, ["npm", "run", "teste:navegador", "--", `--shard=${i}/3`]],
      ]);
    }
  });

  it.each(["0/3", "4/3", "1/0", "1", "a/3", "", undefined])("recusa a parte %j", (texto) => {
    expect(() => lerParte(texto)).toThrow(/--parte/);
  });

  it("recusa as duas opções juntas e --parte sem --so-navegador", () => {
    expect(() => passosDoCompleto({ semNavegador: true, soNavegador: true })).toThrow();
    expect(() => passosDoCompleto({ semNavegador: true, parte: { i: 1, n: 3 } })).toThrow();
  });

  it("o executor sai com 2 para parte inválida e aceita as opções do CI", async () => {
    const { lerArgumentos } = await import("../../tools/gates.mjs");
    expect(lerArgumentos(["completo", "--so-navegador", "--parte", "2/3"]).passos).toEqual(passosDoCompleto({ soNavegador: true, parte: { i: 2, n: 3 } }));
    expect(lerArgumentos(["completo", "--sem-navegador"]).passos).toHaveLength(12);
    expect(lerArgumentos(["completo"]).passos).toEqual(PASSOS_COMPLETOS);
    expect(() => lerArgumentos(["completo", "--so-navegador", "--parte", "4/3"])).toThrow();
    expect(() => lerArgumentos(["rapido", "--sem-navegador"])).toThrow();
  });
});

describe("achados da revisão do PR #28", () => {
  const relacionados = (arquivo, estado = "alterado") => rotear([{ caminho: arquivo, estado }]).relacionados;

  it.each([
    ["src/nucleo/regras/balanco.js", "src/conteudo/testes/textos.test.js"],
    ["src/mundo/regras/luz.js", "src/compartilhado/visual/testes/paleta.test.js"],
    ["src/compartilhado/som/nos-sonorizar/somnucleo.js", "src/compartilhado/som/testes/copia.test.js"],
    ["tools/hook_lint.mjs", "tests/unidade/hooks.test.js"],
    ["src/conteudo/regras/eventos.js", "src/conteudo/testes/separacao_gate.test.js"],
  ])("1: código lido pelo disco (%s) roda %s", (arquivo, teste) => {
    expect(relacionados(arquivo)).toContain(teste);
  });

  it("1: código novo em src/ roda o teste de estrutura", () => {
    expect(relacionados("src/nucleo/regras/novo.js", "novo")).toContain("tests/unidade/estrutura.test.js");
  });

  it("1: código citado pelo nome num teste faz o teste rodar", () => {
    const rota = rotear(alterado("tools/hook_lint.mjs"), { textosDosTestes: { "tests/unidade/x.test.js": 'join(RAIZ, "tools", "hook_lint.mjs")' } });
    expect(rota.relacionados).toContain("tests/unidade/x.test.js");
  });

  it("1: todo teste de unidade que lê o disco ou roda processo está declarado em VARREDURAS", () => {
    const testes = execFileSync("git", ["ls-files", "-z", "tests/unidade", "src"], { cwd: RAIZ, encoding: "utf8" })
      .split("\0")
      .filter((a) => a.endsWith(".test.js") && (a.startsWith("tests/unidade/") || (a.includes("/testes/") && !a.includes("/navegador/"))));
    const leDisco = /readFileSync|readdirSync|globSync|existsSync|statSync|opendirSync|execFileSync|spawnSync|execSync|import\.meta\.glob|import\((?!["'])/;
    const semDeclaracao = testes.filter((t) => leDisco.test(readFileSync(join(RAIZ, t), "utf8")) && !(t in VARREDURAS));
    expect(semDeclaracao).toEqual([]);
    for (const t of Object.keys(VARREDURAS)) expect(testes).toContain(t);
  });

  it("2: eval ou regra de src/ liga evals --conferir e o evals.test.js", () => {
    for (const arquivo of ["src/nucleo/robos/eval.js", "src/nucleo/regras/mes.js"]) {
      const rota = rotear(alterado(arquivo));
      expect(nomes(rota)).toContain("evals");
      expect(rota.relacionados).toContain("tests/unidade/evals.test.js");
    }
  });

  it("3: GLB e terceiros.json ligam as licenças e os testes que leem o manifesto", () => {
    for (const arquivo of ["public/modelos/arbusto.glb", "public/modelos/horta-n1.glb", "src/compartilhado/som/nos-sonorizar/terceiros.json"]) {
      const rota = rotear(alterado(arquivo));
      expect(nomes(rota)).toContain("licencas");
      expect(rota.relacionados).toContain("tests/unidade/licencas.test.js");
    }
    expect(relacionados("public/modelos/horta-n1.glb")).toContain("src/mundo/testes/encaixes.test.js");
  });

  it("3: toda pasta com terceiros.json versionado está em PASTAS_COPIADAS", () => {
    const manifestos = execFileSync("git", ["ls-files", "-z"], { cwd: RAIZ, encoding: "utf8" })
      .split("\0")
      .filter((a) => a.endsWith("/terceiros.json"));
    expect(manifestos.length).toBeGreaterThan(0);
    for (const m of manifestos) expect(PASTAS_COPIADAS).toContain(m.slice(0, -"terceiros.json".length));
  });

  it("4: qualquer arquivo de docs/ roda o teste da arrumação", () => {
    expect(relacionados("docs/referencias/nova-prancha.png", "novo")).toContain("tests/unidade/arrumacao.test.js");
  });

  it("5: sem nada em stage, usa as mudanças da árvore de trabalho e os arquivos novos", () => {
    const pasta = mkdtempSync(join(tmpdir(), "gates-arvore-"));
    const git = (...args) => execFileSync("git", args, { cwd: pasta, encoding: "utf8" });
    git("init", "-q");
    git("config", "user.email", "t@t");
    git("config", "user.name", "t");
    writeFileSync(join(pasta, "a.js"), "1\n");
    git("add", "a.js");
    git("commit", "-q", "-m", "x", "--no-verify");
    writeFileSync(join(pasta, "a.js"), "2\n");
    writeFileSync(join(pasta, "ação nova.md"), "x\n");
    expect(arquivosAlterados(null, pasta)).toEqual([
      { caminho: "a.js", estado: "alterado" },
      { caminho: "ação nova.md", estado: "novo" },
    ]);
    git("add", "a.js");
    expect(arquivosAlterados(null, pasta)).toEqual([{ caminho: "a.js", estado: "alterado" }]);
  });

  it("6: package.json e package-lock.json rodam tudo e ainda ligam as licenças", () => {
    for (const arquivo of ["package.json", "package-lock.json"]) {
      const rota = rotear(alterado(arquivo));
      expect(rota.tudo).toBe(true);
      expect(nomes(rota)).toContain("licencas");
    }
  });

  it("7: no modo tudo, os verificadores ligados também rodam", () => {
    const rota = rotear([...alterado("docs/JOGO.md", "vite.config.js"), { caminho: "src/nucleo/regras/velho.js", estado: "removido" }]);
    expect(rota.tudo).toBe(true);
    const passos = passosDoRapido(rota).map(([nome]) => nome);
    expect(passos[0]).toBe("gates:rapido:tudo");
    expect(passos).toEqual(expect.arrayContaining(["verificar:documentos", "verificar:indice"]));
  });

  it("8: caminhos com acento, espaço e tabulação vêm crus do git -z", () => {
    expect(lerNameStatus("M\0src/nucleo/com espaço/ação.js\0A\0docs/a\tb.md\0")).toEqual([
      { caminho: "src/nucleo/com espaço/ação.js", estado: "alterado" },
      { caminho: "docs/a\tb.md", estado: "novo" },
    ]);
    expect(regraDoArquivo("src/nucleo/com espaço/ação.js")).not.toBeNull();
  });

  it("8: os comandos rodam sem shell: node e npm pelo executável do node", () => {
    expect(resolverComando(["node", "tools/evals.mjs", "--conferir"])).toEqual([process.execPath, ["tools/evals.mjs", "--conferir"]]);
    const [exe, args] = resolverComando(["npm", "run", "lint"]);
    if (exe === process.execPath) expect(args[0]).toMatch(/npm-cli\.js$/);
    expect(args.slice(-2)).toEqual(["run", "lint"]);
    expect(readFileSync(join(RAIZ, "tools", "gates.mjs"), "utf8")).not.toMatch(/shell:/);
  });
});
