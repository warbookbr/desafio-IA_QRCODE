import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { criarPlanoDeEtapa } from "../../tools/nova_etapa.mjs";
import { verificarPlanos } from "../../tools/verificar_planos.mjs";

const temporarias = [];

afterEach(() => {
  while (temporarias.length > 0) {
    rmSync(temporarias.pop(), { recursive: true, force: true });
  }
});

describe("tools/nova_etapa.mjs", () => {
  it("gera um plano que passa no gate verificar:planos", () => {
    const raiz = mkdtempSync(join(tmpdir(), "nova-etapa-"));
    temporarias.push(raiz);
    execFileSync("git", ["init", "-q"], { cwd: raiz });

    const destino = criarPlanoDeEtapa({
      raiz,
      pastaFrente: "src/minijogos/ferias",
      etapa: "1",
      slug: "prototipo",
      titulo: "Protótipo das férias",
      data: "2026-12-13",
    });

    expect(destino).toMatch(/2026-12-13_etapa-1_prototipo\.md$/);
    expect(readFileSync(destino, "utf8")).toContain("# Plano: ferias, etapa 1: Protótipo das férias");
    expect(verificarPlanos(raiz)).toEqual([]);
  });

  it("recusa sobrescrever um plano existente", () => {
    const raiz = mkdtempSync(join(tmpdir(), "nova-etapa-"));
    temporarias.push(raiz);
    execFileSync("git", ["init", "-q"], { cwd: raiz });

    const args = { raiz, pastaFrente: "src/nucleo", etapa: "9", slug: "teste", data: "2026-12-13" };
    criarPlanoDeEtapa(args);
    expect(() => criarPlanoDeEtapa(args)).toThrow(/já existe/i);
  });
});
