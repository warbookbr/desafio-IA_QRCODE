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
  "# Roadmap macro\n\n## Frentes\n\n| Frente | O que entrega | Depende de | Progresso | Roadmap micro |\n|---|---|---|---|---|\n" +
  "| Base | Tudo | — | 1 de 1 etapas | [plano](plans/done/001.md) |\n" +
  `| Teste | Algo | — | ${progresso} | [\`docs/frentes/teste.md\`](frentes/teste.md) |\n`;

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), "documentos-"));
  execFileSync("git", ["init", "-q"], { cwd: raiz });
  escrever("README.md", "# Projeto\n\nVeja [o roteiro](docs/ROADMAP.md#frentes), [a pasta docs](docs/) e [o site](https://exemplo.com.br/x.md).\n");
  escrever("docs/plans/done/001.md", "# Plano\n\n**Status:** Concluído em 2026-12-10\n\n[Voltar](../../ROADMAP.md)\n");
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

  it("ignora notas de rodapé, código por recuo e comentários HTML", () => {
    escrever(
      "docs/rodape.md",
      "# Rodapé\n\nTexto com nota[^1].\n\n    [recuado](nao-existe.md)\n\n<!-- [comentado](sumiu.md)\n[outro](sumiu2.md) -->\n\n[^1]: Fonte: [o roteiro](ROADMAP.md).\n",
    );
    expect(verificarLinks(raiz)).toEqual([]);
  });

  it("o recuo dentro de lista continua sendo texto, e o link é conferido", () => {
    escrever("docs/lista.md", "# Lista\n\n- item\n\n    [continuação](sumiu.md)\n");
    expect(verificarLinks(raiz).map((p) => p.mensagem).join("\n")).toMatch(/lista\.md:5: .*sumiu\.md/);
  });

  it("aceita caminho com parênteses e pega título com aspas simples, entre parênteses e <a href>", () => {
    escrever("docs/foto (1).md", "# Foto\n");
    escrever(
      "docs/titulos.md",
      "[foto](foto (1).md)\n[a](sumiu-a.md 'título')\n[b](sumiu-b.md (título))\n<a href=\"sumiu-c.md\">c</a>\n<a href='foto (1).md'>d</a>\n",
    );
    const mensagens = verificarLinks(raiz).map((p) => p.mensagem);
    expect(mensagens).toHaveLength(3);
    expect(mensagens.join("\n")).toMatch(/titulos\.md:2: .*sumiu-a\.md/);
    expect(mensagens.join("\n")).toMatch(/titulos\.md:3: .*sumiu-b\.md/);
    expect(mensagens.join("\n")).toMatch(/titulos\.md:4: .*sumiu-c\.md/);
  });

  it("acusa o link para arquivo que existe no disco, mas fica fora do git", () => {
    escrever(".gitignore", "local/\n");
    escrever("local/rascunho.md", "# Rascunho\n");
    escrever("docs/aponta.md", "[rascunho](../local/rascunho.md) e [pasta](../local/)\n");
    const mensagens = verificarLinks(raiz).map((p) => p.mensagem);
    expect(mensagens).toHaveLength(2);
    expect(mensagens[0]).toMatch(/fora do git/);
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
    expect(problemas[0].mensagem).toMatch(/docs\/ROADMAP\.md:8: .*Teste.*2 de 3.*1 concluída/);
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

describe("toda frente do roadmap macro diz \"X de Y etapas\"", () => {
  const comProgresso = (progresso) => `${macro("1 de 3 etapas")}| Outra | Algo | — | ${progresso} | [\`teste\`](frentes/teste.md) |\n`;

  it("aceita \"1 de 3 etapas\" e o plano concluído como 1 de 1", () => {
    expect(verificarRoadmap(raiz)).toEqual([]);
  });

  for (const progresso of ["5 de 8", "5/8 etapas", "Em andamento", "Concluída"]) {
    it(`acusa "${progresso}"`, () => {
      escrever("docs/ROADMAP.md", comProgresso(progresso));
      const mensagens = verificarRoadmap(raiz).map((p) => p.mensagem).join("\n");
      expect(mensagens).toMatch(new RegExp(`docs/ROADMAP\\.md:9: Outra: .*"X de Y etapas"`));
    });
  }

  it("acusa o plano que não está concluído", () => {
    escrever("docs/plans/done/001.md", "# Plano\n\n**Status:** Em andamento\n");
    expect(verificarRoadmap(raiz).map((p) => p.mensagem).join("\n")).toMatch(/Base: diz "1 de 1 etapas", mas .*0 concluída/);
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
