// Núcleo 1, critério 8 (Plano com critérios): todo plano ativo, em qualquer
// pasta planos/, tem a seção "Critérios de aceite" com itens no formato
// "dado, quando, então". Os planos quebrados ficam num repositório git
// temporário, fora deste.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verificarPlanos } from "../../tools/verificar_planos.mjs";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(RAIZ_REPO, "tools", "verificar_planos.mjs");

let raiz;

function escrever(caminho, conteudo) {
  const completo = join(raiz, caminho);
  mkdirSync(dirname(completo), { recursive: true });
  writeFileSync(completo, conteudo);
}

const plano = (criterios) =>
  `# Plano: Núcleo, etapa 9: teste\n\n**Status:** Em andamento\n\n## Objetivo\n\nAlgo.\n\n${criterios}\n## Como fazer\n\n1. Fazer.\n`;

const BOM =
  "## Critérios de aceite\n\n" +
  "1. **Um.** Dado um estado, quando o núcleo roda, então algo acontece.\n" +
  "2. **Dois.** Dada a mesma semente, quando o sorteio é chamado,\n   então gera os mesmos números.\n\n";

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), "planos-"));
  execFileSync("git", ["init", "-q"], { cwd: raiz });
  escrever("src/nucleo/planos/2026-12-10_etapa-1_bom.md", plano(BOM));
});

afterEach(() => rmSync(raiz, { recursive: true, force: true }));

describe("verificarPlanos", () => {
  it("aceita plano com critérios no formato dado, quando, então (inclusive em mais de uma linha)", () => {
    expect(verificarPlanos(raiz)).toEqual([]);
  });

  it.each([
    ["sem a seção de critérios", plano(""), /falta a seção "## Critérios de aceite"/],
    ["com a seção vazia", plano("## Critérios de aceite\n\nA definir.\n\n"), /nenhum critério numerado/],
    [
      "com critério sem o então",
      plano("## Critérios de aceite\n\n1. **Um.** Dado x, quando y, então z.\n2. **Dois.** Dado x, quando y, acontece z.\n\n"),
      /critério 2.*dado, quando, então/,
    ],
    [
      "com critério fora de ordem",
      plano("## Critérios de aceite\n\n1. **Um.** Quando y, dado x, então z.\n\n"),
      /critério 1.*dado, quando, então/,
    ],
    [
      "com critério que só cita as palavras dentro de outras",
      plano("## Critérios de aceite\n\n1. Os dados aparecem quandoquer e entãozinho.\n\n"),
      /critério 1/,
    ],
  ])("aponta o plano %s", (_nome, conteudo, mensagem) => {
    escrever("src/minijogos/x/planos/2026-12-11_etapa-1_ruim.md", conteudo);
    const problemas = verificarPlanos(raiz);
    expect(problemas).toHaveLength(1);
    expect(problemas[0].plano).toBe("src/minijogos/x/planos/2026-12-11_etapa-1_ruim.md");
    expect(problemas[0].mensagem).toMatch(mensagem);
  });

  it("confere também os planos das frentes em docs/frentes/planos/", () => {
    escrever("docs/frentes/planos/2026-12-12_etapa-1_sons.md", plano(""));
    expect(verificarPlanos(raiz).map((p) => p.plano)).toEqual(["docs/frentes/planos/2026-12-12_etapa-1_sons.md"]);
  });

  it("não confere os planos concluídos nem o README de uma pasta de planos", () => {
    escrever("src/nucleo/planos/concluidos/2026-01-01_etapa-0_velho.md", plano(""));
    escrever("src/nucleo/planos/README.md", "# Planos\n");
    expect(verificarPlanos(raiz)).toEqual([]);
  });

  it("pela linha de comando, falha apontando o plano", () => {
    escrever("src/conteudo/planos/2026-12-11_etapa-1_ruim.md", plano(""));
    let saida = "";
    let codigo = 0;
    try {
      execFileSync(process.execPath, [SCRIPT, raiz], { encoding: "utf8", stdio: "pipe" });
    } catch (erro) {
      codigo = erro.status;
      saida = erro.stdout + erro.stderr;
    }
    expect(codigo).not.toBe(0);
    expect(saida).toContain("src/conteudo/planos/2026-12-11_etapa-1_ruim.md");
  });

  it("passa no próprio repositório", () => {
    expect(verificarPlanos(RAIZ_REPO)).toEqual([]);
  });
});
