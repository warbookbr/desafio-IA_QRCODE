import { describe, it, expect } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

const RAIZ = join(import.meta.dirname, "..", "..");

describe("ambiente do git nos testes", () => {
  it("não herda as variáveis de localização do repositório", () => {
    for (const nome of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR"]) {
      expect(process.env[nome], nome).toBeUndefined();
    }
  });

  it("rodado com GIT_DIR de outro repositório (como no pre-commit de um worktree), não altera esse repositório", () => {
    const pasta = mkdtempSync(join(tmpdir(), "ambiente-git-"));
    try {
      const principal = join(pasta, "principal");
      const env = { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
      execFileSync("git", ["init", "-q", principal], { env });
      execFileSync("git", ["commit", "-q", "--allow-empty", "-m", "x"], { cwd: principal, env });
      execFileSync("git", ["worktree", "add", "-q", join(pasta, "vinculado")], { cwd: principal, env });
      // Num worktree vinculado, o git exporta para o hook o GIT_DIR do worktree.
      const gitDir = join(principal, ".git", "worktrees", "vinculado");
      const resultado = spawnSync(
        process.execPath,
        [join(RAIZ, "node_modules", "vitest", "vitest.mjs"), "run", "--project", "unidade", "tests/unidade/verificar_planos.test.js", "tests/unidade/verificar_indice.test.js"],
        { cwd: RAIZ, encoding: "utf8", env: { ...process.env, GIT_DIR: gitDir, GIT_INDEX_FILE: join(gitDir, "index") } },
      );
      expect(resultado.status, resultado.stdout + resultado.stderr).toBe(0);
      const bare = execFileSync("git", ["config", "--file", join(principal, ".git", "config"), "core.bare"], { encoding: "utf8" }).trim();
      expect(bare).toBe("false");
    } finally {
      rmSync(pasta, { recursive: true, force: true });
    }
  }, 60000);
});
