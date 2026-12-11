// Critério 9 (Gate rápido no commit) e critério 10 (Hook do agente).
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PRE_COMMIT = join(RAIZ_REPO, ".githooks", "pre-commit");
const HOOK_LINT = join(RAIZ_REPO, "tools", "hook_lint.mjs");
const posix = process.platform !== "win32";

describe("pre-commit (critério 9)", () => {
  it("o script gates:rapido roda o gate roteado, e gates:rapido:tudo o lint e os testes de unidade", () => {
    const { scripts } = JSON.parse(readFileSync(join(RAIZ_REPO, "package.json"), "utf8"));
    expect(scripts["gates:rapido"]).toBe("node tools/gates.mjs rapido");
    expect(scripts["gates:rapido:tudo"]).toMatch(/npm run lint/);
    expect(scripts["gates:rapido:tudo"]).toMatch(/npm run teste\b/);
  });

  it("sai do git sempre com LF, mesmo com core.autocrlf no Windows", () => {
    // Com CRLF, o sh sai com código 2 mesmo com o gate passando.
    const atributos = execFileSync("git", ["check-attr", "text", "eol", "--", ".githooks/pre-commit", "scripts/x.sh"], {
      cwd: RAIZ_REPO,
      encoding: "utf8",
    });
    expect(atributos).toContain(".githooks/pre-commit: text: set");
    expect(atributos).toContain(".githooks/pre-commit: eol: lf");
    expect(atributos).toContain("scripts/x.sh: eol: lf");
    expect(readFileSync(PRE_COMMIT, "utf8")).not.toContain("\r");
  });

  it.runIf(posix)("é executável", () => {
    expect(statSync(PRE_COMMIT).mode & 0o111).not.toBe(0);
  });

  describe.runIf(posix)("com um npm falso no PATH", () => {
    let pasta;
    beforeAll(() => {
      pasta = mkdtempSync(join(tmpdir(), "pre-commit-"));
    });
    afterAll(() => rmSync(pasta, { recursive: true, force: true }));

    function rodarComNpm(codigoDeSaida) {
      const registro = join(pasta, "chamadas.txt");
      const npm = join(pasta, "npm");
      writeFileSync(npm, `#!/bin/sh\necho "$@" >> "${registro}"\nexit ${codigoDeSaida}\n`);
      chmodSync(npm, 0o755);
      const resultado = spawnSync("sh", [PRE_COMMIT], {
        cwd: RAIZ_REPO,
        env: { ...process.env, PATH: `${pasta}:${process.env.PATH}` },
        encoding: "utf8",
      });
      const chamadas = readFileSync(registro, "utf8");
      rmSync(registro);
      return { codigo: resultado.status, chamadas };
    }

    it("chama npm run gates:rapido e aceita o commit quando passa", () => {
      const { codigo, chamadas } = rodarComNpm(0);
      expect(codigo).toBe(0);
      expect(chamadas.trim()).toBe("run gates:rapido");
    });

    it("barra o commit quando o gate rápido falha", () => {
      expect(rodarComNpm(1).codigo).not.toBe(0);
    });
  });
});

describe("hook PostToolUse do Claude Code (critério 10)", () => {
  const pastaTemporaria = join(RAIZ_REPO, ".tmp", "hook-lint");

  beforeAll(() => mkdirSync(pastaTemporaria, { recursive: true }));
  afterAll(() => rmSync(pastaTemporaria, { recursive: true, force: true }));

  function rodarHook(entrada) {
    const saida = execFileSync(process.execPath, [HOOK_LINT], {
      input: typeof entrada === "string" ? entrada : JSON.stringify(entrada),
      encoding: "utf8",
    });
    return saida.trim() ? JSON.parse(saida) : null;
  }

  const editar = (arquivo) => ({
    hook_event_name: "PostToolUse",
    tool_name: "Edit",
    tool_input: { file_path: arquivo },
    cwd: RAIZ_REPO,
  });

  it("está registrado em .claude/settings.json para Edit e Write", () => {
    const config = JSON.parse(readFileSync(join(RAIZ_REPO, ".claude", "settings.json"), "utf8"));
    const grupos = config.hooks.PostToolUse;
    const grupo = grupos.find((g) => g.hooks.some((h) => h.command.includes("tools/hook_lint.mjs")));
    expect(grupo).toBeDefined();
    expect(grupo.matcher).toMatch(/Edit/);
    expect(grupo.matcher).toMatch(/Write/);
  });

  it("devolve ao agente os problemas do arquivo .js editado", () => {
    const arquivo = join(pastaTemporaria, "ruim.js");
    writeFileSync(arquivo, "const naoUsada = 1;\n");
    const resposta = rodarHook(editar(arquivo));
    expect(resposta.decision).toBe("block");
    expect(resposta.reason).toContain("no-unused-vars");
    expect(resposta.reason).toContain("ruim.js");
  });

  it("confirma ao agente quando o arquivo .mjs está limpo", () => {
    const arquivo = join(pastaTemporaria, "limpo.mjs");
    writeFileSync(arquivo, "export const dobro = (n) => n * 2;\n");
    const resposta = rodarHook({ ...editar(arquivo), tool_name: "Write" });
    expect(resposta.decision).toBeUndefined();
    expect(resposta.hookSpecificOutput.hookEventName).toBe("PostToolUse");
    expect(resposta.hookSpecificOutput.additionalContext).toMatch(/ESLint.*limpo\.mjs/);
  });

  it("ignora arquivos que não são .js nem .mjs", () => {
    expect(rodarHook(editar(join(pastaTemporaria, "texto.md")))).toBeNull();
  });

  it("ignora em silêncio um .js fora do repositório", () => {
    const fora = mkdtempSync(join(tmpdir(), "hook-fora-"));
    const arquivo = join(fora, "solto.js");
    writeFileSync(arquivo, "const naoUsada = 1;\n");
    try {
      expect(rodarHook(editar(arquivo))).toBeNull();
    } finally {
      rmSync(fora, { recursive: true, force: true });
    }
  });

  it("ignora em silêncio um .js que não existe", () => {
    expect(rodarHook(editar(join(pastaTemporaria, "apagado.js")))).toBeNull();
  });

  it("devolve mensagem curta, sem pilha, quando o ESLint falha", () => {
    const pasta = join(pastaTemporaria, "config-quebrada");
    mkdirSync(pasta, { recursive: true });
    writeFileSync(join(pasta, "eslint.config.js"), 'throw new Error("config quebrada de propósito");\n');
    writeFileSync(join(pasta, "arquivo.js"), "export const a = 1;\n");
    const resposta = rodarHook(editar(join(pasta, "arquivo.js")));
    const texto = resposta.hookSpecificOutput.additionalContext;
    expect(texto).toMatch(/^Hook de lint: o ESLint não rodou em .*arquivo\.js/);
    expect(texto).toContain("config quebrada de propósito");
    expect(texto).not.toMatch(/\n\s+at /);
  });

  it("não quebra com entrada inválida", () => {
    expect(rodarHook("isto não é json")).toBeNull();
  });
});
