// Arrumação 1, critérios 1 e 3 (Gate de documentos): todo link relativo de
// todo .md do repositório aponta para um arquivo ou pasta que existe, e a
// contagem "X de Y etapas" de cada linha do docs/ROADMAP.md bate com o roadmap
// micro da frente. Os casos quebrados ficam num repositório git temporário.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verificarDocumentos, verificarLinks, verificarRoadmap } from "../../tools/verificar_documentos.mjs";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(RAIZ_REPO, "tools", "verificar_documentos.mjs");

let raiz;

function escrever(caminho, conteudo) {
  const completo = join(raiz, caminho);
  mkdirSync(dirname(completo), { recursive: true });
  writeFileSync(completo, conteudo);
}

const micro = (status) =>
  "# Frente\n\n| Etapa | Entrega | Depende de | Status | Plano |\n|---|---|---|---|---|\n" +
  status.map((s, i) => `| ${i + 1} | Algo | — | ${s} | — |\n`).join("") +
  "\n**Pronta quando:** sempre.\n";

const macro = (progresso) =>
  "# Roadmap macro\n\n| Frente | O que entrega | Depende de | Progresso | Roadmap micro |\n|---|---|---|---|---|\n" +
  "| Base | Tudo | — | Concluída | [plano](plans/done/001.md) |\n" +
  `| Teste | Algo | — | ${progresso} | [\`docs/frentes/teste.md\`](frentes/teste.md) |\n`;

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), "documentos-"));
  execFileSync("git", ["init", "-q"], { cwd: raiz });
  escrever("README.md", "# Projeto\n\nVeja [o roteiro](docs/ROADMAP.md#frentes), [a pasta docs](docs/) e [o site](https://exemplo.com.br/x.md).\n");
  escrever("docs/plans/done/001.md", "# Plano\n\n[Voltar](../../ROADMAP.md)\n");
  escrever("docs/ROADMAP.md", macro("1 de 3 etapas"));
  escrever("docs/frentes/teste.md", micro(["Concluída", "Em andamento", "A fazer"]));
});

afterEach(() => rmSync(raiz, { recursive: true, force: true }));

describe("links relativos", () => {
  it("aceita links para arquivo e pasta que existem, com âncora, e ignora endereços de fora", () => {
    expect(verificarLinks(raiz)).toEqual([]);
  });

  it("acusa o link para um arquivo que não existe, com o arquivo e a linha", () => {
    escrever("docs/frentes/teste.md", `${micro(["Concluída", "A fazer", "A fazer"])}\nVeja o [plano](planos/sumiu.md).\n`);
    const problemas = verificarLinks(raiz);
    expect(problemas).toHaveLength(1);
    expect(problemas[0].mensagem).toMatch(/docs\/frentes\/teste\.md:11: .*planos\/sumiu\.md/);
  });

  it("acusa imagem e link de referência quebrados", () => {
    escrever("docs/referencias/README.md", "# Referências\n\n![tela](tela.png)\n\n[guia]: ../guia.md\n");
    const mensagens = verificarLinks(raiz).map((p) => p.mensagem).join("\n");
    expect(mensagens).toMatch(/README\.md:3: .*tela\.png/);
    expect(mensagens).toMatch(/README\.md:5: .*guia\.md/);
  });

  it("ignora links dentro de bloco de código e de crases", () => {
    escrever("docs/modelo.md", "# Modelo\n\n```markdown\n[plano](nao-existe.md)\n```\n\nUse `[x](tambem-nao.md)` assim.\n");
    expect(verificarLinks(raiz)).toEqual([]);
  });

  it("ignora o que está em node_modules", () => {
    escrever("node_modules/pacote/README.md", "[quebrado](nada.md)\n");
    expect(verificarLinks(raiz)).toEqual([]);
  });

  it("aceita caminho com espaço codificado", () => {
    escrever("docs/com espaco.md", "# Com espaço\n");
    escrever("docs/aponta.md", "[outro](com%20espaco.md)\n");
    expect(verificarLinks(raiz)).toEqual([]);
  });
});

describe("contagem de etapas do roadmap macro", () => {
  it("aceita a contagem que bate com o roadmap micro (Concluída ou Concluído)", () => {
    escrever("docs/frentes/teste.md", micro(["Concluído (PR #1)", "A fazer", "A fazer"]));
    expect(verificarRoadmap(raiz)).toEqual([]);
  });

  it("acusa concluídas a mais ou a menos", () => {
    escrever("docs/ROADMAP.md", macro("2 de 3 etapas"));
    const problemas = verificarRoadmap(raiz);
    expect(problemas).toHaveLength(1);
    expect(problemas[0].mensagem).toMatch(/docs\/ROADMAP\.md:6: .*Teste.*2 de 3.*1 concluída/);
  });

  it("acusa o total de etapas errado", () => {
    escrever("docs/ROADMAP.md", macro("1 de 4 etapas"));
    expect(verificarRoadmap(raiz).map((p) => p.mensagem).join("\n")).toMatch(/Teste.*1 de 4.*3 etapas/);
  });

  it("acusa a linha sem roadmap micro ou com roadmap micro sem tabela de etapas", () => {
    escrever("docs/ROADMAP.md", `${macro("1 de 3 etapas")}| Outra | Algo | — | 0 de 2 etapas | sem link |\n`);
    escrever("docs/frentes/teste.md", "# Sem tabela\n");
    const mensagens = verificarRoadmap(raiz).map((p) => p.mensagem).join("\n");
    expect(mensagens).toMatch(/Outra.*sem link para o roadmap micro/);
    expect(mensagens).toMatch(/Teste.*sem tabela de etapas/);
  });
});

describe("o comando", () => {
  it("sai com 1 e cita os problemas; com tudo certo, sai com 0", () => {
    const certo = spawnSync(process.execPath, [SCRIPT, raiz], { encoding: "utf8" });
    expect(certo.status).toBe(0);
    escrever("docs/ROADMAP.md", `${macro("3 de 3 etapas")}\n[sumido](nada.md)\n`);
    const errado = spawnSync(process.execPath, [SCRIPT, raiz], { encoding: "utf8" });
    expect(errado.status).toBe(1);
    expect(errado.stderr).toMatch(/nada\.md/);
    expect(errado.stderr).toMatch(/3 de 3/);
  });

  it("o repositório real passa no gate", () => {
    expect(verificarDocumentos(RAIZ_REPO)).toEqual([]);
  });
});
