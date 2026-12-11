// Base técnica, critério 4, generalizado pelo Núcleo 1, critérios 2 e 3:
// - toda pasta regras/ dentro de src/ (e o contrato do núcleo) é JavaScript
//   puro: não importa three nem pastas cena/, interface/ ou som/, e não usa
//   document/window;
// - um minijogo não importa outro minijogo nem nada do núcleo além do contrato;
// - o gate de conteúdo (e a lista de marcas) só é importado pelos testes.
// Os exemplos que violam as regras são criados numa pasta temporária, fora do
// repositório.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ehTeste, verificarArquitetura } from "../../tools/verificar_arquitetura.mjs";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(RAIZ_REPO, "tools", "verificar_arquitetura.mjs");

let raiz;

function escrever(caminho, conteudo) {
  const completo = join(raiz, caminho);
  mkdirSync(dirname(completo), { recursive: true });
  writeFileSync(completo, conteudo);
}

/** Caminho relativo de `de` (arquivo) até `para`, no formato de import. */
function relativo(de, para) {
  const caminho = posix.relative(posix.dirname(de), para);
  return caminho.startsWith(".") ? caminho : `./${caminho}`;
}

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), "arquitetura-"));
  escrever("src/compartilhado/regras/limpo.js", "export const dobro = (n) => n * 2;\n");
  escrever("src/compartilhado/cena/cena.js", "export const x = 1;\n");
  escrever("src/nucleo/contrato/index.js", "export const versao = 1;\n");
  escrever("src/nucleo/regras/mes.js", "export const mes = 1;\n");
  escrever("src/minijogos/jogo-da-memoria/regras/pares.js", "export const pares = 1;\n");
});

afterEach(() => rmSync(raiz, { recursive: true, force: true }));

const ARQUIVOS_PUROS = [
  "src/compartilhado/regras/sub/ruim.js",
  "src/nucleo/regras/ruim.js",
  "src/nucleo/contrato/ruim.js",
  "src/minijogos/corrida-do-carrinho/regras/ruim.js",
  "src/conteudo/regras/ruim.js",
];

// Cada caso recebe o arquivo e devolve o código.
const IMPUREZAS = [
  ["import de three", () => 'import { Vector3 } from "three";'],
  ["import de submódulo de three", () => 'import { OrbitControls } from "three/addons/controls/OrbitControls.js";'],
  ["import de uma pasta cena/", (a) => `import { x } from "${relativo(a, "src/compartilhado/cena/cena.js")}";`],
  ["import de uma pasta interface/", (a) => `import "${relativo(a, "src/compartilhado/interface/placar.js")}";`],
  ["import de uma pasta som/", (a) => `export * from "${relativo(a, "src/compartilhado/som/tocar.js")}";`],
  ["import da cena de um minijogo", (a) => `import "${relativo(a, "src/minijogos/x/cena/pista.js")}";`],
  ["import dinâmico da cena", (a) => `export const c = () => import("${relativo(a, "src/compartilhado/cena/cena.js")}");`],
  ["import absoluto do Vite da cena", () => 'import { x } from "/src/compartilhado/cena/cena.js";'],
  ["import absoluto do Vite da interface", () => 'import "/src/nucleo/interface/casa.js";'],
  ["import dinâmico com template", () => 'export const d = () => import(`../../cena/${"cena"}.js`);'],
  ["import dinâmico com variável", () => "export const d = (modulo) => import(modulo);"],
  ["uso de document", () => "export const t = () => document.title;"],
  ["uso de window", () => "export const l = () => window.innerWidth;"],
  ["uso de globalThis.document", () => "export const d = () => globalThis.document;"],
  ["uso de globalThis por propriedade calculada", () => 'export const d = () => globalThis["document"].title;'],
  ["uso de self", () => "export const s = () => self.innerWidth;"],
];

describe("regras puras em qualquer módulo (Núcleo 1, critério 2)", () => {
  it("aceita regras e contrato sem dependência de cena, interface ou navegador", () => {
    expect(verificarArquitetura(raiz)).toEqual([]);
  });

  const casos = ARQUIVOS_PUROS.flatMap((arquivo) => IMPUREZAS.map(([nome, codigo]) => [arquivo, nome, codigo]));
  it.each(casos)("em %s, aponta o arquivo quando há %s", (arquivo, _nome, codigo) => {
    escrever(arquivo, `${codigo(arquivo)}\n`);
    // Num minijogo, importar a cena de outro minijogo quebra as duas regras.
    const violacoes = verificarArquitetura(raiz);
    expect(violacoes.length).toBeGreaterThanOrEqual(1);
    expect(violacoes.map((v) => `${v.arquivo}:${v.linha}`)).toEqual(violacoes.map(() => `${arquivo}:1`));
  });

  it("não confunde propriedade ou chave de objeto com o global", () => {
    escrever(
      "src/nucleo/regras/ok.js",
      "export const f = (o) => o.document + o.window;\nexport const g = { window: 1, document: 2 };\n",
    );
    expect(verificarArquitetura(raiz)).toEqual([]);
  });

  it("aceita import entre regras, do contrato e absoluto do Vite para outras regras", () => {
    escrever("src/nucleo/regras/ok.js", 'import { dobro } from "/src/compartilhado/regras/limpo.js";\nexport const q = dobro;\n');
    escrever("src/minijogos/jogo-da-memoria/regras/ok.js", 'import { versao } from "../../../nucleo/contrato/index.js";\nexport const v = versao;\n');
    expect(verificarArquitetura(raiz)).toEqual([]);
  });

  // Revisão do PR #4, achado 3: pasta pura só importa pacote permitido, outra
  // pasta pura (qualquer regras/ ou o contrato) ou JSON.
  it.each([
    ["arquivo impuro fora de cena/interface/som", "src/minijogos/a/regras/x.js", 'import { t } from "../tela.js";'],
    ["o index.js do próprio minijogo", "src/minijogos/a/regras/x.js", 'import jogo from "../index.js";'],
    ["a lista de minijogos do núcleo", "src/nucleo/regras/x.js", 'import { MINIJOGOS } from "../minijogos.js";'],
    ["a entrada da página", "src/compartilhado/regras/x.js", 'import "/src/main.js";'],
    ["um pacote fora da lista", "src/nucleo/contrato/x.js", 'import { z } from "zod";'],
  ])("em pasta pura, aponta import de %s", (_nome, arquivo, codigo) => {
    escrever("src/minijogos/a/tela.js", 'import * as THREE from "three";\nexport const t = () => document.title + THREE.REVISION;\n');
    escrever(arquivo, `${codigo}\n`);
    const violacoes = verificarArquitetura(raiz);
    expect(violacoes).toHaveLength(1);
    expect(violacoes[0]).toMatchObject({ arquivo, linha: 1 });
    expect(violacoes[0].motivo).toMatch(/regras\/|contrato|JSON|pacote/);
  });

  // Revisão do PR #4, achado 4: regras/ dentro de som/, cena/ ou interface/
  // importa o arquivo ao lado; JSON também é aceito, com o atributo de tipo
  // (revisão do PR #12, achado 6).
  it("aceita regras/ dentro de som/ e de cena/ importando o arquivo ao lado, e JSON", () => {
    escrever("src/compartilhado/som/regras/notas.js", "export const n = 1;\n");
    escrever("src/compartilhado/som/regras/receitas.js", 'import { n } from "./notas.js";\nexport const r = n;\n');
    escrever("src/minijogos/a/cena/regras/vetor.js", "export const n = 1;\n");
    escrever("src/minijogos/a/cena/regras/fisica.js", 'import { n } from "./vetor.js";\nexport const r = n;\n');
    escrever(
      "src/minijogos/a/regras/x.js",
      'import p from "../../../conteudo/dados/produtos.json" with { type: "json" };\nimport q from "/src/conteudo/dados/precos.json" with { type: "json" };\nexport default [p, q];\n',
    );
    expect(verificarArquitetura(raiz)).toEqual([]);
  });

  // Revisão do PR #4, achado 11: nome declarado no arquivo não é o global, e a
  // mesma violação na mesma linha aparece uma vez só.
  it("ignora parâmetro, variável ou função local chamada self, window ou document", () => {
    escrever(
      "src/nucleo/regras/local.js",
      [
        "export function f(self) { return self.a; }",
        "export const g = ({ window }) => window.x;",
        "export function document() { return 1; }",
        "export const h = () => { const [globalThis] = [1]; return globalThis; };",
      ].join("\n"),
    );
    expect(verificarArquitetura(raiz)).toEqual([]);
  });

  it("não repete a mesma violação na mesma linha", () => {
    escrever("src/nucleo/regras/dupla.js", "export const t = () => document.title + document.body;\n");
    expect(verificarArquitetura(raiz)).toHaveLength(1);
  });

  it("deixa cena e interface usarem three e o navegador", () => {
    escrever("src/minijogos/x/cena/pista.js", 'import * as THREE from "three";\nexport const p = () => document.title + THREE.REVISION;\n');
    escrever("src/compartilhado/interface/aviso.js", "export const a = () => window.innerWidth;\n");
    expect(verificarArquitetura(raiz)).toEqual([]);
  });
});

// Revisão do PR #12, achado 6: os robôs rodam no Node puro (tools/evals.mjs),
// então robos/ segue as regras das pastas puras e pode importar regras/, o
// contrato, outra robos/ ou JSON; e JSON em pasta pura ou robos/ leva
// with { type: "json" }, que o Node exige (o Vite aceita sem).
describe("robos/ como pasta pura e JSON com atributo (Evals 1, achado 6 do PR #12)", () => {
  const ROBO = "src/minijogos/corrida-do-carrinho/robos/eval.js";

  it.each([
    ["three", () => 'import * as THREE from "three";\nexport default THREE;'],
    ["a cena do minijogo", () => 'import { p } from "../cena/pista.js";\nexport default p;'],
    ["a interface do núcleo", () => 'import "/src/nucleo/interface/casa.js";'],
    ["o index.js do minijogo", () => 'import jogo from "../index.js";\nexport default jogo;'],
    ["um pacote fora da lista", () => 'import { z } from "zod";\nexport default z;'],
    ["document", () => "export const t = () => document.title;"],
    ["import.meta.glob", () => 'export const t = import.meta.glob("./*.js");'],
    ["import com caminho calculado", () => "export const c = (nome) => import(nome);"],
  ])("aponta robos/ que usa %s", (_nome, codigo) => {
    escrever(ROBO, `${codigo()}\n`);
    const violacoes = verificarArquitetura(raiz);
    expect(violacoes.length).toBeGreaterThanOrEqual(1);
    expect(violacoes.every((v) => v.arquivo === ROBO && v.linha === 1)).toBe(true);
  });

  it("aceita robos/ que importa regras/, o contrato, outra robos/ e JSON com atributo", () => {
    escrever("src/minijogos/corrida-do-carrinho/regras/corrida.js", "export const r = 1;\n");
    escrever("src/minijogos/corrida-do-carrinho/robos/robos.js", 'import { r } from "../regras/corrida.js";\nexport const robo = r;\n');
    escrever(
      ROBO,
      [
        'import { robo } from "./robos.js";',
        'import { r } from "../regras/corrida.js";',
        'import { versao } from "../../../nucleo/contrato/index.js";',
        'import { dobro } from "/src/compartilhado/regras/limpo.js";',
        'import p from "../../../conteudo/dados/produtos.json" with { type: "json" };',
        "export const avaliar = () => [robo, r, versao, dobro, p];",
      ].join("\n"),
    );
    escrever("src/nucleo/robos/eval.js", 'import { mes } from "../regras/mes.js";\nexport const m = mes;\n');
    expect(verificarArquitetura(raiz)).toEqual([]);
  });

  it("regras/ continua sem poder importar robos/", () => {
    escrever("src/nucleo/robos/robos.js", "export const robo = 1;\n");
    escrever("src/nucleo/regras/ruim.js", 'import { robo } from "../robos/robos.js";\nexport default robo;\n');
    expect(verificarArquitetura(raiz)).toEqual([expect.objectContaining({ arquivo: "src/nucleo/regras/ruim.js", linha: 1 })]);
  });

  it.each([
    ["src/nucleo/regras/dados.js", 'import p from "../../conteudo/dados/produtos.json";\nexport default p;'],
    ["src/nucleo/contrato/dados.js", 'export { default } from "../../conteudo/dados/produtos.json";'],
    [ROBO, 'import p from "/src/conteudo/dados/produtos.json";\nexport default p;'],
    [ROBO, 'import p from "../../../conteudo/dados/produtos.json" with { type: "css" };\nexport default p;'],
    [ROBO, 'export const p = () => import("../../../conteudo/dados/produtos.json");'],
  ])("em %s, aponta JSON sem with { type: \"json\" }", (arquivo, codigo) => {
    escrever(arquivo, `${codigo}\n`);
    const violacoes = verificarArquitetura(raiz);
    expect(violacoes).toHaveLength(1);
    expect(violacoes[0]).toMatchObject({ arquivo, linha: 1 });
    expect(violacoes[0].motivo).toMatch(/with \{ type: "json" \}/);
  });

  it("aceita import dinâmico de JSON com o atributo em robos/", () => {
    escrever(ROBO, 'export const p = () => import("../../../conteudo/dados/produtos.json", { with: { type: "json" } });\n');
    expect(verificarArquitetura(raiz)).toEqual([]);
  });

  it("fora de pasta pura e de robos/, JSON sem atributo continua aceito (o Vite resolve)", () => {
    escrever("src/compartilhado/som/receitas.js", 'import bolha from "./bolha.json";\nexport default bolha;\n');
    expect(verificarArquitetura(raiz)).toEqual([]);
  });
});

describe("minijogos independentes (Núcleo 1, critério 3)", () => {
  const PASTA = "src/minijogos/corrida-do-carrinho";

  it.each([
    ["regras/ruim.js", "outro minijogo", (a) => `import { pares } from "${relativo(a, "src/minijogos/jogo-da-memoria/regras/pares.js")}";`],
    ["cena/ruim.js", "outro minijogo, absoluto do Vite", () => 'import "/src/minijogos/jogo-da-memoria/cena/cartas.js";'],
    ["testes/ruim.test.js", "outro minijogo, nos testes", (a) => `import "${relativo(a, "src/minijogos/jogo-da-memoria/index.js")}";`],
    ["interface/ruim.js", "o núcleo fora do contrato", (a) => `import { mes } from "${relativo(a, "src/nucleo/regras/mes.js")}";`],
    ["cena/ruim.js", "o núcleo fora do contrato, dinâmico", () => 'export const c = () => import("/src/nucleo/interface/casa.js");'],
    ["index.js", "o registro do núcleo", (a) => `export * from "${relativo(a, "src/nucleo/minijogos.js")}";`],
    ["cena/ruim.js", "caminho calculado", () => "export const c = (nome) => import(nome);"],
    // Revisão do PR #4, achado 1: import da pasta de outro minijogo (o Vite resolve o index.js).
    ["index.js", "a pasta de outro minijogo", () => 'import x from "../jogo-da-memoria";\nexport default x;'],
    ["index.js", "a pasta de outro minijogo, com barra", () => 'import "../jogo-da-memoria/";'],
    ["cena/ruim.js", "a pasta de outro minijogo, absoluto do Vite", () => 'import "/src/minijogos/jogo-da-memoria";'],
    ["cena/ruim.js", "a pasta do núcleo", () => 'import "../../../nucleo";'],
    // Revisão do PR #4, achado 2: import.meta.glob e new URL(..., import.meta.url).
    ["index.js", "outros minijogos por import.meta.glob", () => 'export const t = import.meta.glob("../*/regras/*.js", { eager: true });'],
    ["cena/ruim.js", "o núcleo por import.meta.glob", () => 'export const n = import.meta.glob("../../../nucleo/regras/*.js");'],
    ["index.js", "por new URL(..., import.meta.url)", () => 'export const u = new URL("../jogo-da-memoria/regras/pares.js", import.meta.url);'],
  ])("aponta %s quando importa %s", (sufixo, _nome, codigo) => {
    const arquivo = `${PASTA}/${sufixo}`;
    escrever(arquivo, `${codigo(arquivo)}\n`);
    const violacoes = verificarArquitetura(raiz);
    expect(violacoes).toHaveLength(1);
    expect(violacoes[0].arquivo).toBe(arquivo);
    expect(violacoes[0].linha).toBe(1);
  });

  it.each([
    ["import.meta.glob", 'export const t = import.meta.glob("./*.js");'],
    ["new URL(..., import.meta.url)", 'export const u = new URL("./x.js", import.meta.url);'],
  ])("em pasta pura, aponta %s", (_nome, codigo) => {
    escrever("src/nucleo/regras/meta.js", `${codigo}\n`);
    const violacoes = verificarArquitetura(raiz);
    expect(violacoes).toHaveLength(1);
    expect(violacoes[0].motivo).toMatch(/import\.meta/);
  });

  it("deixa o minijogo usar import.meta.env (caminho base do Vite)", () => {
    escrever(`${PASTA}/cena/modelo.js`, "export const base = import.meta.env.BASE_URL;\n");
    expect(verificarArquitetura(raiz)).toEqual([]);
  });

  it("aceita o minijogo importando o contrato, as próprias pastas e o compartilhado", () => {
    escrever(
      `${PASTA}/cena/pista.js`,
      [
        'import { versao } from "../../../nucleo/contrato/index.js";',
        'import { dobro } from "/src/compartilhado/regras/limpo.js";',
        'import { x } from "../../../compartilhado/cena/cena.js";',
        'import { r } from "../regras/corrida.js";',
        "export const tudo = [versao, dobro, x, r];",
      ].join("\n"),
    );
    escrever(`${PASTA}/regras/corrida.js`, "export const r = 1;\n");
    expect(verificarArquitetura(raiz)).toEqual([]);
  });

  it("pela linha de comando, falha e mostra o arquivo e o motivo", () => {
    escrever(`${PASTA}/regras/ruim.js`, 'import "/src/minijogos/jogo-da-memoria/regras/pares.js";\n');
    escrever("src/nucleo/regras/ruim.js", 'import * as THREE from "three";\nexport default THREE;\n');
    let saida = "";
    let codigo = 0;
    try {
      execFileSync(process.execPath, [SCRIPT, raiz], { encoding: "utf8", stdio: "pipe" });
    } catch (erro) {
      codigo = erro.status;
      saida = erro.stdout + erro.stderr;
    }
    expect(codigo).not.toBe(0);
    expect(saida).toContain(`${PASTA}/regras/ruim.js:1`);
    expect(saida).toContain("outro minijogo");
    expect(saida).toContain("src/nucleo/regras/ruim.js:1");
    expect(saida).toContain("three");
  });
});

describe("gate de conteúdo só nos testes (Conteúdo 3, achado 7 do PR #16)", () => {
  const GATE = "src/conteudo/regras/gate_conteudo.js";
  const MARCAS = "src/conteudo/regras/marcas_barradas.js";
  const DADOS = "src/conteudo/regras/dados_pessoais.js";

  beforeEach(() => {
    escrever(MARCAS, "export const MARCAS = [];\n");
    escrever(DADOS, "export const procurar = () => [];\n");
    escrever(GATE, `import { MARCAS } from "./marcas_barradas.js";\nimport { procurar } from "./dados_pessoais.js";\nexport const gate = [MARCAS, procurar];\n`);
  });

  it.each([
    ["uma regra de minijogo", "src/minijogos/compras-em-cartoes/regras/lista.js", GATE],
    ["a interface de um minijogo", "src/minijogos/compras-em-cartoes/interface/tela.js", GATE],
    ["outra regra do conteúdo", "src/conteudo/regras/textos.js", GATE],
    ["o núcleo", "src/nucleo/regras/balanco.js", GATE],
    ["a entrada do jogo", "src/main.js", GATE],
    ["uma regra que usa a lista de marcas", "src/conteudo/regras/textos.js", MARCAS],
    ["uma regra que usa a busca de dado pessoal", "src/minijogos/x/regras/y.js", DADOS],
  ])("recusa %s importando o gate ou a lista", (_nome, arquivo, destino) => {
    escrever(arquivo, `import * as gate from "${relativo(arquivo, destino)}";\nexport default gate;\n`);
    const violacoes = verificarArquitetura(raiz);
    expect(violacoes).toHaveLength(1);
    expect(violacoes[0]).toMatchObject({ arquivo, linha: 1 });
    expect(violacoes[0].motivo).toContain("só é importado pelos testes");
  });

  it("recusa também pela raiz do Vite e no export", () => {
    escrever("src/minijogos/x/regras/a.js", `import "/${GATE}";\n`);
    escrever("src/minijogos/x/regras/b.js", `export * from "${relativo("src/minijogos/x/regras/b.js", GATE)}";\n`);
    expect(verificarArquitetura(raiz).map((v) => v.arquivo).sort()).toEqual(["src/minijogos/x/regras/a.js", "src/minijogos/x/regras/b.js"]);
  });

  it("aceita os testes dos módulos e o próprio gate importando a lista", () => {
    for (const arquivo of ["src/conteudo/testes/textos.test.js", "src/minijogos/x/testes/y.test.js", "src/conteudo/testes/sub/apoio.js"]) {
      escrever(arquivo, `import { gate } from "${relativo(arquivo, GATE)}";\nimport { MARCAS } from "${relativo(arquivo, MARCAS)}";\nexport default [gate, MARCAS];\n`);
    }
    expect(verificarArquitetura(raiz)).toEqual([]);
  });

  it("arquivo de teste é o de uma pasta testes/ de src/ ou o de tests/", () => {
    expect(ehTeste("tests/unidade/verificar_arquitetura.test.js")).toBe(true);
    expect(ehTeste("src/conteudo/testes/textos.test.js")).toBe(true);
    expect(ehTeste("src/conteudo/regras/textos.js")).toBe(false);
    expect(ehTeste("tools/testes/x.js")).toBe(false);
  });

  it("um arquivo chamado testes.js não libera", () => {
    escrever("src/conteudo/regras/testes.js", `import { gate } from "./gate_conteudo.js";\nexport default gate;\n`);
    expect(verificarArquitetura(raiz).map((v) => v.arquivo)).toEqual(["src/conteudo/regras/testes.js"]);
  });
});

describe("no próprio repositório", () => {
  it("passa", () => {
    expect(verificarArquitetura(RAIZ_REPO)).toEqual([]);
  });
});

// O ESLint completa a verificação: em regras/ e no contrato não há globais de
// navegador, então o no-undef pega qualquer API do navegador sem lista mantida à mão.
describe("ESLint nas pastas puras", () => {
  const eslint = new ESLint({ cwd: RAIZ_REPO });
  const erros = async (codigo, arquivo) => {
    const [resultado] = await eslint.lintText(codigo, { filePath: join(RAIZ_REPO, arquivo) });
    return resultado.messages.map((m) => m.ruleId);
  };

  const casos = [
    ["localStorage", 'export const a = () => localStorage.getItem("x");'],
    ["navigator", "export const a = () => navigator.userAgent;"],
    ["self", "export const a = () => self.innerWidth;"],
    ["AudioContext", "export const a = () => new AudioContext();"],
    ["requestAnimationFrame", "export const a = (f) => requestAnimationFrame(f);"],
  ];
  const pastas = ["src/compartilhado/regras", "src/nucleo/regras", "src/nucleo/contrato", "src/minijogos/x/regras/sub"];
  it.each(pastas.flatMap((pasta) => casos.map(([nome, codigo]) => [pasta, nome, codigo])))(
    "em %s, acusa %s como global indefinido",
    async (pasta, _nome, codigo) => {
      expect(await erros(`${codigo}\n`, `${pasta}/furo.js`)).toContain("no-undef");
    },
  );

  it("continua aceitando APIs do navegador fora das pastas puras", async () => {
    const codigo = "export const a = () => navigator.userAgent + window.innerWidth;\n";
    expect(await erros(codigo, "src/compartilhado/cena/ok.js")).toEqual([]);
    expect(await erros(codigo, "src/minijogos/x/interface/ok.js")).toEqual([]);
  });
});
