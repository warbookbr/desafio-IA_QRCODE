// Evals, etapa 1 (histórico dos evals): executor tools/evals.mjs, histórico em
// evals/historico.jsonl e relatório em evals/RELATORIO.md. Os critérios estão no
// plano docs/frentes/planos/2026-12-10_etapa-1_historico-dos-evals.md.
// Os módulos falsos ficam em raízes temporárias com git próprio.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  compararRodadas,
  descobrirEvals,
  foraDoLimite,
  gerarRelatorio,
  lerHistorico,
  rodarEvals,
  validarRodada,
  validarSaidaDoEval,
} from "../../tools/evals.mjs";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(RAIZ_REPO, "tools", "evals.mjs");
const COMMIT = "a".repeat(40);
const DATA = "2026-12-10T12:00:00.000Z";
const AMBIENTE_GIT = { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };

const pastas = [];
afterEach(() => {
  while (pastas.length > 0) rmSync(pastas.pop(), { recursive: true, force: true });
});

/** Raiz temporária com um eval por módulo: { "alfa": "código do eval.js" }. */
function criarRaiz(modulos, { git = false } = {}) {
  const raiz = mkdtempSync(join(tmpdir(), "evals-"));
  pastas.push(raiz);
  for (const [modulo, codigo] of Object.entries(modulos)) escreverEval(raiz, modulo, codigo);
  if (git) {
    execFileSync("git", ["init", "-q", "-b", "teste"], { cwd: raiz, env: AMBIENTE_GIT });
    commitar(raiz);
  }
  return raiz;
}

function escreverEval(raiz, modulo, codigo) {
  const pasta = join(raiz, "src", ...modulo.split("/"), "robos");
  mkdirSync(pasta, { recursive: true });
  writeFileSync(join(pasta, "eval.js"), codigo);
}

function commitar(raiz) {
  execFileSync("git", ["add", "-A"], { cwd: raiz, env: AMBIENTE_GIT });
  execFileSync("git", ["-c", "commit.gpgsign=false", "commit", "-q", "--allow-empty", "-m", "x"], { cwd: raiz, env: AMBIENTE_GIT });
  return execFileSync("git", ["rev-parse", "HEAD"], { cwd: raiz, encoding: "utf8" }).trim();
}

/** Código de um eval com uma métrica "acertos" de valor fixo e limite mínimo. */
const evalFixo = (valor, minimo = 1, extra = "") => `
export function avaliar({ semente }) {
  return { metricas: {
    acertos: { valor: ${valor}, minimo: ${minimo}, melhor: "maior", descricao: "Acertos do robô." },
    semente_vista: { valor: semente, descricao: "A semente que o executor passou." },${extra}
  } };
}
`;

function rodada(modulos, extra = {}) {
  const base = { versao: 1, data: DATA, commit: COMMIT, alterado: false, semente: 1, ok: true, modulos };
  const r = { ...base, ...extra };
  if (!("ok" in extra)) r.ok = foraDoLimite(r).length === 0;
  return r;
}

const metrica = (valor, campos = {}) => ({ valor, minimo: null, maximo: null, melhor: null, descricao: "Uma métrica.", ...campos });

function rodarCli(args, raiz) {
  const r = spawnSync(process.execPath, [SCRIPT, "--raiz", raiz, ...args], { encoding: "utf8", env: AMBIENTE_GIT });
  return { codigo: r.status, saida: r.stdout + r.stderr };
}

describe("formato do histórico (critério 1)", () => {
  const valida = rodada({ alfa: { metricas: { acertos: metrica(3, { minimo: 1, melhor: "maior" }) } } });

  it("aceita uma rodada completa", () => {
    expect(validarRodada(valida)).toEqual([]);
  });

  it.each([
    ["versao", { versao: 2 }, /versao/],
    ["data", { data: "ontem" }, /data/],
    ["commit", { commit: "abc" }, /commit/],
    ["alterado", { alterado: "não" }, /alterado/],
    ["semente", { semente: 1.5 }, /semente/],
    ["ok incoerente", { ok: false }, /ok/],
    ["campo a mais", { extra: 1 }, /extra/],
    ["sem módulos", { modulos: {} }, /modulos/],
    ["nome de módulo", { modulos: { "Alfa!": { metricas: { a: metrica(1) } } } }, /Alfa!/],
    ["valor não numérico", { modulos: { alfa: { metricas: { a: metrica("1") } } } }, /alfa.*a.*valor/],
    ["valor infinito", { modulos: { alfa: { metricas: { a: metrica(Infinity) } } } }, /valor/],
    ["melhor inválido", { modulos: { alfa: { metricas: { a: metrica(1, { melhor: "alto" }) } } } }, /melhor/],
    ["limite trocado", { modulos: { alfa: { metricas: { a: metrica(1, { minimo: 2, maximo: 0 }) } } } }, /minimo/],
    ["campo de métrica a mais", { modulos: { alfa: { metricas: { a: { ...metrica(1), cor: "azul" } } } } }, /cor/],
  ])("recusa %s", (_nome, mudanca, mensagem) => {
    const erros = validarRodada({ ...valida, ...mudanca });
    expect(erros.length).toBeGreaterThan(0);
    expect(erros.join("\n")).toMatch(mensagem);
  });

  it("recusa campo faltando", () => {
    const { commit: _commit, ...semCommit } = valida;
    expect(validarRodada(semCommit).join("\n")).toMatch(/commit/);
  });

  it("lê uma rodada por linha e aponta a linha que não é JSON ou está fora do formato", () => {
    const texto = `${JSON.stringify(valida)}\n{quebrado\n${JSON.stringify({ ...valida, commit: "x" })}\n`;
    const { rodadas, erros } = lerHistorico(texto);
    expect(rodadas).toHaveLength(1);
    expect(erros.join("\n")).toMatch(/linha 2/);
    expect(erros.join("\n")).toMatch(/linha 3.*commit/);
  });

  it("histórico vazio é válido e linhas em branco são ignoradas", () => {
    expect(lerHistorico("")).toEqual({ rodadas: [], erros: [] });
    expect(lerHistorico(`\n${JSON.stringify(valida)}\n\n`).rodadas).toHaveLength(1);
  });

  it("o histórico guardado no repositório está no formato e o relatório bate com ele", () => {
    const { rodadas, erros } = lerHistorico(readFileSync(join(RAIZ_REPO, "evals", "historico.jsonl"), "utf8"));
    expect(erros).toEqual([]);
    expect(readFileSync(join(RAIZ_REPO, "evals", "RELATORIO.md"), "utf8").replace(/\r\n/g, "\n")).toBe(gerarRelatorio(rodadas));
  });
});

describe("rodada reproduzível (critério 2)", () => {
  // Um robô falso com sorteio pela semente (o eval do núcleo roda uma vez só, no critério 7).
  const evalSorteado = `
let estado = 0;
const proximo = () => (estado = (estado * 1103515245 + 12345) % 2147483648);
export function avaliar({ semente }) {
  estado = semente;
  const lances = Array.from({ length: 20 }, proximo);
  return { metricas: { media: { valor: lances.reduce((a, b) => a + b, 0) / 20, descricao: "Média dos lances." } } };
}
`;

  it("a mesma semente e o mesmo commit dão os mesmos módulos e métricas", async () => {
    const raiz = criarRaiz({ alfa: evalSorteado, beta: evalFixo(3) });
    const a = await rodarEvals({ raiz, semente: 1, commit: COMMIT, alterado: false, data: DATA });
    const b = await rodarEvals({ raiz, semente: 1, commit: COMMIT, alterado: false, data: "2026-12-11T00:00:00.000Z" });
    expect(a.erros).toEqual([]);
    expect(b.rodada.modulos).toEqual(a.rodada.modulos);
    expect(validarRodada(a.rodada)).toEqual([]);
  });

  it("outra semente muda as métricas", async () => {
    const raiz = criarRaiz({ alfa: evalSorteado });
    const a = await rodarEvals({ raiz, semente: 1, commit: COMMIT, alterado: false, data: DATA });
    const b = await rodarEvals({ raiz, semente: 1001, commit: COMMIT, alterado: false, data: DATA });
    expect(b.rodada.semente).toBe(1001);
    expect(b.rodada.modulos.alfa).not.toEqual(a.rodada.modulos.alfa);
  });

  it("o executor passa a semente ao módulo e grava commit e alterado", async () => {
    const raiz = criarRaiz({ alfa: evalFixo(3) });
    const { rodada: r } = await rodarEvals({ raiz, semente: 42, commit: COMMIT, alterado: true, data: DATA });
    expect(r.modulos.alfa.metricas.semente_vista.valor).toBe(42);
    expect(r).toMatchObject({ commit: COMMIT, alterado: true, semente: 42, data: DATA });
  });
});

describe("regressão apontada (critério 3)", () => {
  const anterior = rodada({
    alfa: {
      metricas: {
        acertos: metrica(10, { minimo: 1, melhor: "maior" }),
        erros: metrica(2, { maximo: 5, melhor: "menor" }),
        saldo: metrica(100),
        velha: metrica(1),
      },
    },
  });
  const atual = rodada({
    alfa: {
      metricas: {
        acertos: metrica(8, { minimo: 0, melhor: "maior" }),
        erros: metrica(3, { maximo: 6, melhor: "menor" }),
        saldo: metrica(50),
        nova: metrica(1),
      },
    },
  });

  it("aponta a métrica que piorou pela direção, com o valor anterior e o novo", () => {
    const apontamentos = compararRodadas(anterior, atual);
    expect(apontamentos).toContainEqual(expect.objectContaining({ modulo: "alfa", metrica: "acertos", tipo: "regressao", anterior: 10, atual: 8 }));
    expect(apontamentos).toContainEqual(expect.objectContaining({ modulo: "alfa", metrica: "erros", tipo: "regressao", anterior: 2, atual: 3 }));
  });

  it("métrica sem direção só é acompanhada: mudar não é regressão", () => {
    expect(compararRodadas(anterior, atual).filter((a) => a.metrica === "saldo")).toEqual([]);
  });

  it("aponta métrica nova, métrica que sumiu e limite afrouxado", () => {
    const tipos = compararRodadas(anterior, atual).map((a) => `${a.metrica}:${a.tipo}`);
    expect(tipos).toContain("nova:nova");
    expect(tipos).toContain("velha:removida");
    expect(tipos).toContain("acertos:limite_afrouxado");
    expect(tipos).toContain("erros:limite_afrouxado");
  });

  it("melhorar não é apontado", () => {
    expect(compararRodadas(atual, { ...atual, modulos: { alfa: { metricas: { ...atual.modulos.alfa.metricas, acertos: metrica(9, { minimo: 0, melhor: "maior" }) } } } })).toEqual([]);
  });

  it("o relatório marca a regressão e o afrouxamento na última rodada", () => {
    const relatorio = gerarRelatorio([anterior, { ...atual, commit: "b".repeat(40) }]);
    expect(relatorio).toMatch(/## alfa/);
    expect(relatorio).toMatch(/acertos.*10.*8 \(regressão\)/);
    expect(relatorio).toMatch(/acertos.*de 10 para 8/);
    expect(relatorio).toMatch(/limite afrouxado/);
    expect(relatorio).toMatch(/aaaaaaa/);
    expect(relatorio).toMatch(/bbbbbbb/);
  });

  it("o relatório só depende do histórico", () => {
    expect(gerarRelatorio([anterior, atual])).toBe(gerarRelatorio([anterior, atual]));
  });
});

describe("módulo novo sem mudar o executor (critério 4)", () => {
  it("descobre todo src/**/robos/eval.js e usa o caminho como nome do módulo", () => {
    const raiz = criarRaiz({ alfa: evalFixo(3), "minijogos/beta": evalFixo(5) });
    expect(descobrirEvals(raiz).map((e) => e.modulo)).toEqual(["alfa", "minijogos/beta"]);
  });

  it("no repositório, o núcleo é descoberto", () => {
    expect(descobrirEvals(RAIZ_REPO).map((e) => e.modulo)).toContain("nucleo");
  });

  it("um módulo novo entra na rodada", async () => {
    const raiz = criarRaiz({ alfa: evalFixo(3) });
    escreverEval(raiz, "minijogos/beta", evalFixo(7));
    const { rodada: r, erros } = await rodarEvals({ raiz, semente: 1, commit: COMMIT, alterado: false, data: DATA });
    expect(erros).toEqual([]);
    expect(Object.keys(r.modulos)).toEqual(["alfa", "minijogos/beta"]);
    expect(r.modulos["minijogos/beta"].metricas.acertos).toEqual({ valor: 7, minimo: 1, maximo: null, melhor: "maior", descricao: "Acertos do robô." });
  });

  it.each([
    ["valor que não é número", { metricas: { a: { valor: "1", descricao: "x" } } }, /a.*valor/],
    ["valor NaN", { metricas: { a: { valor: NaN, descricao: "x" } } }, /valor/],
    ["limite trocado", { metricas: { a: { valor: 1, minimo: 3, maximo: 2, descricao: "x" } } }, /minimo/],
    ["nome inválido", { metricas: { "Acertos!": { valor: 1, descricao: "x" } } }, /Acertos!/],
    ["sem descrição", { metricas: { a: { valor: 1 } } }, /descricao/],
    ["sem métricas", { metricas: {} }, /metricas/],
    ["campo a mais", { metricas: { a: { valor: 1, descricao: "x" } }, nota: 1 }, /nota/],
    ["não é objeto", null, /objeto/],
  ])("recusa a saída com %s", (_nome, saida, mensagem) => {
    const erros = validarSaidaDoEval(saida);
    expect(erros.length).toBeGreaterThan(0);
    expect(erros.join("\n")).toMatch(mensagem);
  });

  it("um eval fora do formato ou que lança reprova a rodada citando o módulo", async () => {
    const raiz = criarRaiz({
      alfa: evalFixo(3),
      gama: `export function avaliar() { return { metricas: { a: { valor: "x", descricao: "y" } } }; }`,
      delta: `export function avaliar() { throw new Error("robô quebrou"); }`,
      epsilon: `export const outraCoisa = 1;`,
    });
    const { erros } = await rodarEvals({ raiz, semente: 1, commit: COMMIT, alterado: false, data: DATA });
    const texto = erros.join("\n");
    expect(texto).toMatch(/gama.*valor/);
    expect(texto).toMatch(/delta.*robô quebrou/);
    expect(texto).toMatch(/epsilon.*avaliar/);
    expect(texto).not.toMatch(/alfa/);
  });
});

describe("métrica fora do limite reprova (critério 5)", () => {
  it("lista o módulo, a métrica, o valor e o limite", () => {
    const r = rodada({ alfa: { metricas: { a: metrica(0, { minimo: 1 }), b: metrica(9, { maximo: 5 }), c: metrica(1, { minimo: 1, maximo: 1 }) } } });
    expect(foraDoLimite(r)).toEqual([
      { modulo: "alfa", metrica: "a", valor: 0, minimo: 1, maximo: null },
      { modulo: "alfa", metrica: "b", valor: 9, minimo: null, maximo: 5 },
    ]);
    expect(r.ok).toBe(false);
  });

  it("a conferência sai com 1 e cita módulo, métrica, valor e limite; dentro do limite, com 0", () => {
    const raiz = criarRaiz({ alfa: evalFixo(0, 1) }, { git: true });
    rodarCli(["--relatorio"], raiz);
    const fora = rodarCli(["--conferir"], raiz);
    expect(fora.codigo).toBe(1);
    expect(fora.saida).toMatch(/alfa.*acertos.*0.*mínimo 1/);

    escreverEval(raiz, "alfa", evalFixo(2, 1));
    commitar(raiz);
    const dentro = rodarCli(["--conferir"], raiz);
    expect(dentro.saida).toMatch(/dentro dos limites/);
    expect(dentro.codigo).toBe(0);
  }, 15000);

  it("a conferência dos gates está em npm run gates", () => {
    const { scripts } = JSON.parse(readFileSync(join(RAIZ_REPO, "package.json"), "utf8"));
    // npm run gates chama o modo completo de tools/gates.mjs, que traz a conferência.
    expect(scripts.gates).toBe("node tools/gates.mjs completo");
    expect(readFileSync(join(RAIZ_REPO, "tools", "gates_rotas.mjs"), "utf8")).toMatch(/\["node", "tools\/evals\.mjs", "--conferir"\]/);
    expect(scripts.evals).toBe("node tools/evals.mjs");
    expect(scripts["evals:relatorio"]).toBe("node tools/evals.mjs --relatorio");
  });
});

describe("o CI só confere (critério 6)", () => {
  const ler = (raiz, arquivo) => (existsSync(join(raiz, "evals", arquivo)) ? readFileSync(join(raiz, "evals", arquivo), "utf8") : null);

  it("npm run evals acrescenta uma linha e regenera o relatório; a conferência não grava nada", () => {
    const raiz = criarRaiz({ alfa: evalFixo(3) }, { git: true });
    const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: raiz, encoding: "utf8" }).trim();

    expect(rodarCli(["--fora-da-jogo"], raiz).codigo).toBe(0);
    const primeira = ler(raiz, "historico.jsonl");
    const { rodadas } = lerHistorico(primeira);
    expect(rodadas).toHaveLength(1);
    expect(rodadas[0]).toMatchObject({ commit, alterado: false, semente: 1, ok: true });
    expect(ler(raiz, "RELATORIO.md")).toBe(gerarRelatorio(rodadas));

    // A rodada feita com o histórico ainda sem commit continua "não alterada": evals/ não conta.
    expect(rodarCli(["--fora-da-jogo"], raiz).codigo).toBe(0);
    expect(lerHistorico(ler(raiz, "historico.jsonl")).rodadas.map((r) => r.alterado)).toEqual([false, false]);

    const antes = [ler(raiz, "historico.jsonl"), ler(raiz, "RELATORIO.md")];
    const conferencia = rodarCli(["--conferir"], raiz);
    expect(conferencia.codigo).toBe(0);
    expect([ler(raiz, "historico.jsonl"), ler(raiz, "RELATORIO.md")]).toEqual(antes);
  }, 15000);

  it("marca alterado quando há mudança fora de evals/ sem commit", () => {
    const raiz = criarRaiz({ alfa: evalFixo(3) }, { git: true });
    writeFileSync(join(raiz, "solto.txt"), "x");
    expect(rodarCli(["--fora-da-jogo"], raiz).codigo).toBe(0);
    expect(lerHistorico(ler(raiz, "historico.jsonl")).rodadas[0].alterado).toBe(true);
  });

  it("o relatório e o histórico com CRLF (checkout com core.autocrlf no Windows) passam na conferência", () => {
    const raiz = criarRaiz({ alfa: evalFixo(3) }, { git: true });
    rodarCli(["--fora-da-jogo"], raiz);
    for (const arquivo of ["historico.jsonl", "RELATORIO.md"]) writeFileSync(join(raiz, "evals", arquivo), ler(raiz, arquivo).replace(/\n/g, "\r\n"));
    const r = rodarCli(["--conferir"], raiz);
    expect(r.saida).not.toMatch(/não bate/);
    expect(r.codigo).toBe(0);
  });

  it("o git guarda evals/ sempre com LF", () => {
    const atributos = execFileSync("git", ["check-attr", "eol", "--", "evals/RELATORIO.md", "evals/historico.jsonl"], { cwd: RAIZ_REPO, encoding: "utf8" });
    expect(atributos).toContain("evals/RELATORIO.md: eol: lf");
    expect(atributos).toContain("evals/historico.jsonl: eol: lf");
  });

  it("a conferência recusa histórico fora do formato e relatório que não bate", () => {
    const raiz = criarRaiz({ alfa: evalFixo(3) }, { git: true });
    rodarCli(["--fora-da-jogo"], raiz);

    writeFileSync(join(raiz, "evals", "RELATORIO.md"), "editado à mão\n");
    const relatorio = rodarCli(["--conferir"], raiz);
    expect(relatorio.codigo).toBe(1);
    expect(relatorio.saida).toMatch(/RELATORIO\.md.*npm run evals:relatorio/);

    rodarCli(["--relatorio"], raiz);
    writeFileSync(join(raiz, "evals", "historico.jsonl"), `${ler(raiz, "historico.jsonl")}{quebrado\n`);
    const historico = rodarCli(["--conferir"], raiz);
    expect(historico.codigo).toBe(1);
    expect(historico.saida).toMatch(/historico\.jsonl.*linha 2/);
  });

  it("a conferência mostra o que piorou em relação à última rodada guardada, sem reprovar por isso", () => {
    const raiz = criarRaiz({ alfa: evalFixo(5) }, { git: true });
    rodarCli(["--fora-da-jogo"], raiz);
    escreverEval(raiz, "alfa", evalFixo(4));
    commitar(raiz);
    const r = rodarCli(["--conferir"], raiz);
    expect(r.codigo).toBe(0);
    expect(r.saida).toMatch(/regressão.*alfa.*acertos.*de 5 para 4/);
  });

  it("npm run evals não grava quando um eval está fora do formato", () => {
    const raiz = criarRaiz({ alfa: `export function avaliar() { return { metricas: {} }; }` }, { git: true });
    const r = rodarCli(["--fora-da-jogo"], raiz);
    expect(r.codigo).toBe(1);
    expect(ler(raiz, "historico.jsonl")).toBeNull();
  });
});

describe("eval do núcleo pelos robôs que já existem (critério 7)", () => {
  const codigo = readFileSync(join(RAIZ_REPO, "src", "nucleo", "robos", "eval.js"), "utf8");
  // Os evals do repositório rodam uma vez só, compartilhada entre os testes (achado 11 do PR #12).
  let repo;
  beforeAll(async () => {
    repo = await rodarEvals({ raiz: RAIZ_REPO, semente: 1, commit: COMMIT, alterado: false, data: DATA });
  }, 60000);

  it("a rodada do repositório não tem erro, tem o núcleo e está no formato", () => {
    expect(repo.erros).toEqual([]);
    expect(Object.keys(repo.rodada.modulos)).toContain("nucleo");
    expect(validarRodada(repo.rodada)).toEqual([]);
  });

  it("só importa os robôs do mês, os robôs da casa e, das regras, a semente do mês e o que a sonda do limite usa, sem regra nova", () => {
    const importados = [...codigo.matchAll(/^import (.*) from "(.+)";$/gm)].map((m) => `${m[1]} from ${m[2]}`);
    expect(importados).toEqual([
      "{ ROBOS_DO_MES, jogarMeses, sortearMes, RESERVA_DO_POUPADOR_CENTAVOS, IMPREVISTO_DOS_ROBOS, PARTIDA_DE_RECUPERACAO } from ./robos_do_mes.js",
      "{ ROBOS_DA_CASA } from ./robos_da_casa.js",
      "{ comprarMelhoria, iniciarMes, iniciarPartida, sementeDoMes } from ../regras/mes.js",
    ]);
  });

  it("declara os invariantes do equilíbrio do mês e fica dentro dos limites com a semente padrão", () => {
    const { metricas } = repo.rodada.modulos.nucleo;
    const comLimite = Object.entries(metricas).filter(([, m]) => m.minimo !== null || m.maximo !== null).map(([nome]) => nome);
    expect(comLimite).toEqual(expect.arrayContaining([
      "gastador_negativo_fracao",
      "equilibrado_nao_negativo_fracao",
      "poupador_patrimonio_positivo_fracao",
      "equilibrado_meses_acima_da_sobra",
      "poupador_meses_acima_do_que_sobra_da_reserva",
      "gastador_meses_sem_comprar_tudo",
      "equilibrado_meses_sem_a_cesta_que_cabia",
      "poupador_meses_sem_a_cesta_que_cabia",
      "poupador_reserva_final_media_sobre_renda",
      "gastador_deficit_medio_sobre_renda",
      "poupador_menos_equilibrado_patrimonio_medio_sobre_renda",
      "equilibrado_menos_gastador_patrimonio_medio_sobre_renda",
      "poupador_menos_gastador_saude_media",
      "equilibrado_menos_gastador_saude_media",
      "sementes_com_resultado_distinto_fracao",
      "casa_apressado_juros_sobre_preco_minimo",
      "casa_paciente_sem_cartao_fracao",
      "casa_reserva_do_paciente_cobre_imprevisto_fracao",
      "casa_cesta_paciente_menos_apressado",
      "casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda",
      // Núcleo 5: o equilíbrio da saúde e as dificuldades.
      "casa_paciente_menos_apressado_saude_mes12",
      "casa_paciente_bonus_de_saude_da_casa_24m",
      "casa_apressado_saude_perdida_pela_cesta_24m",
      ...["tranquila", "normal", "apertada"].flatMap((d) => [
        `dificuldade_${d}_poupador_menos_gastador_patrimonio_sobre_renda`,
        `dificuldade_${d}_planejadores_meses_negativos`,
        `dificuldade_${d}_casa_paciente_sem_cartao_fracao`,
        `dificuldade_${d}_casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda`,
        `dificuldade_${d}_casa_patrimonio_com_casa_mes24_com_imprevisto_paciente_menos_apressado_sobre_renda`,
        `dificuldade_${d}_casa_apressado_juros_sobre_preco_minimo`,
        `dificuldade_${d}_planejadores_meses_sem_guardar_10_por_cento_da_renda`,
        `dificuldade_${d}_casa_paciente_bem_estar_mes24_acima_de_60`,
      ]),
      ...["tranquila", "normal"].flatMap((d) => [`dificuldade_${d}_casa_paciente_menos_apressado_bem_estar_mes12`, `dificuldade_${d}_equilibrado_menos_poupador_bem_estar_mes6`]),
      "dificuldade_apertada_gastador_negativo_fracao",
      "dificuldade_apertada_casa_apressado_atras_do_paciente_mes24_fracao",
      "dificuldade_apertada_casa_apressado_casa_toda_no_mes1_fracao",
      "dificuldade_apertada_casa_apressado_cesta_primeiro_ano",
      "dificuldade_apertada_equilibrado_cesta_media",
      "dificuldade_tranquila_gastador_meses_negativos",
      "dificuldade_tranquila_equilibrado_cesta_completa_fracao",
      "dificuldade_tranquila_casa_paciente_primeira_compra_mes_maximo",
      "dificuldade_tranquila_casa_paciente_valor_da_casa_mes1_sobre_renda",
      "dificuldade_tranquila_casa_apressado_limite_que_sobra_mes1_sobre_renda",
      // Revisão do PR #20: as semanas, a energia e a sonda do limite.
      "semanas_meses_sem_chegar_a_semana_4",
      "energia_meses_fora_da_conta",
      "limite_dificuldades_com_parcelado_acima_do_limite",
      "limite_compras_recusadas_na_apertada",
    ]));
    // Na apertada, a saúde e o bem-estar do paciente contra o apressado só são acompanhados (revisão do PR #20, achados 2 e 7).
    expect(metricas.dificuldade_apertada_casa_paciente_menos_apressado_saude_mes12.minimo ?? null).toBeNull();
    expect(metricas.dificuldade_apertada_casa_paciente_menos_apressado_bem_estar_mes12.minimo ?? null).toBeNull();
    expect(metricas.equilibrado_menos_gastador_saude_media.minimo).toBe(15);
    // A saúde de cada robô da casa no mês 12 só é acompanhada; a diferença entre eles tem limite (núcleo 5).
    expect(metricas.casa_paciente_saude_mes12.minimo ?? null).toBeNull();
    expect(metricas.gastador_negativo_fracao.minimo).toBe(1);
    expect(metricas.equilibrado_meses_acima_da_sobra.maximo).toBe(0);
    expect(foraDoLimite(repo.rodada)).toEqual([]);
  });
});

// Achado 5 do PR #12: as mutações nos robôs que testes/robos_do_mes.test.js barra
// também reprovam a conferência. Cada uma roda numa cópia de src/ numa raiz
// temporária, em paralelo; o original (controle) passa.
describe("o eval do núcleo barra robôs quebrados (achado 5 da revisão do PR #12)", () => {
  const MUTACOES = [
    ["gastador sem passeio", "      ...sorteio.tentacoesCentavos.map(lanche),\n      passeio(sorteio.passeioCentavos),\n", "      ...sorteio.tentacoesCentavos.map(lanche),\n"],
    ["gastador com um lanche só", "...sorteio.tentacoesCentavos.map(lanche),", "...sorteio.tentacoesCentavos.slice(0, 1).map(lanche),"],
    ["equilibrado que compra lanche", "const resultados = [cesta(compras, sorteio.precoCestaCentavos)];", "const resultados = [cesta(compras, sorteio.precoCestaCentavos), lanche(sorteio.tentacoesCentavos[0])];"],
    ["poupador com reserva de 1 centavo", "export const reservaDoPoupador = (rendaCentavos) => Math.round(rendaCentavos / 10);", "export const reservaDoPoupador = () => 1;"],
    ["poupador que compra meia cesta", "cesta(Math.min(sorteio.precoCestaCentavos, disponivel), sorteio.precoCestaCentavos)", "cesta(Math.round(Math.min(sorteio.precoCestaCentavos, disponivel) / 2), sorteio.precoCestaCentavos)"],
    ["poupador que não compra nada", "cesta(Math.min(sorteio.precoCestaCentavos, disponivel), sorteio.precoCestaCentavos)", "cesta(0, sorteio.precoCestaCentavos)"],
    ["de 1 a 2 tentações por mês", "const quantidade = aleatorio.inteiro(3, 6);", "const quantidade = aleatorio.inteiro(1, 2);"],
    ["sorteio constante (todas as sementes iguais)", "const aleatorio = criarAleatorio(sementeDoMes);", "const aleatorio = criarAleatorio(1);"],
    // Núcleo 5: os robôs que não jogam a dificuldade pedida (todos jogariam a normal).
    ["robôs que ignoram a dificuldade", "let inicio = iniciarPartida({ semente, dificuldade });", "let inicio = iniciarPartida({ semente });"],
    // Revisão do PR #20, achados 3 e 9: os robôs cegos ao eval.
    ["poupador que guarda 10% da renda da normal em toda dificuldade", "Math.min(reservaDoPoupador(casa.rendaCentavos), Math.max(0, estado.saldoCentavos));\n  const disponivel", "Math.min(RESERVA_DO_POUPADOR_CENTAVOS, Math.max(0, estado.saldoCentavos));\n  const disponivel"],
    ["passeio sem bem-estar", "export const BEM_ESTAR_DO_PASSEIO = 2;", "export const BEM_ESTAR_DO_PASSEIO = 0;"],
    ["passeio que tira bem-estar", "export const BEM_ESTAR_DO_PASSEIO = 2;", "export const BEM_ESTAR_DO_PASSEIO = -2;"],
    ["equilibrado que nunca passeia", "if (sobra - compras >= sorteio.passeioCentavos) resultados.push(passeio(sorteio.passeioCentavos));", ""],
    ["robôs que nunca avançam a semana", "      if (mes.semana === SEMANAS_DO_MES) break;\n      mes = exigir(avancarSemana(mes));", "      break;"],
    ["robôs que não jogam a recuperação", "comRecuperacao ? partidasQueCabem(mes.energia, custoEnergia) : 0", "0"],
    ["recuperação aplicada sem o tipo (vira compra, sem o teto)", 'aplicarResultado(mes, recuperacao(), { custoEnergia, tipo: "recuperacao" })', "aplicarResultado(mes, recuperacao(), { custoEnergia })"],
  ];
  const ROBOS = join("src", "nucleo", "robos", "robos_do_mes.js");
  const original = readFileSync(join(RAIZ_REPO, ROBOS), "utf8");

  function conferirAsync(raiz) {
    return new Promise((resolver) => {
      const filho = spawn(process.execPath, [SCRIPT, "--raiz", raiz, "--conferir"], { env: AMBIENTE_GIT });
      let saida = "";
      filho.stdout.on("data", (d) => (saida += d));
      filho.stderr.on("data", (d) => (saida += d));
      filho.on("close", (codigo) => resolver({ codigo, saida }));
    });
  }

  function copiaComRobos(codigo) {
    const raiz = criarRaiz({});
    cpSync(join(RAIZ_REPO, "src", "nucleo"), join(raiz, "src", "nucleo"), { recursive: true });
    cpSync(join(RAIZ_REPO, "src", "compartilhado", "regras"), join(raiz, "src", "compartilhado", "regras"), { recursive: true });
    writeFileSync(join(raiz, ROBOS), codigo);
    mkdirSync(join(raiz, "evals"));
    writeFileSync(join(raiz, "evals", "RELATORIO.md"), gerarRelatorio([]));
    return raiz;
  }

  it("cada mutação ainda se aplica ao robô de hoje", () => {
    for (const [nome, de] of MUTACOES) expect(original.includes(de), nome).toBe(true);
  });

  it("a cópia sem mutação passa e cada mutação reprova a conferência", async () => {
    const casos = [["original", original], ...MUTACOES.map(([nome, de, para]) => [nome, original.replace(de, para)])];
    const resultados = await Promise.all(casos.map(([, codigo]) => conferirAsync(copiaComRobos(codigo))));
    const resumo = Object.fromEntries(casos.map(([nome], i) => [nome, resultados[i].codigo]));
    expect(resumo).toEqual(Object.fromEntries(casos.map(([nome]) => [nome, nome === "original" ? 0 : 1])));
  }, 60000);
});

// Núcleo 4 (revisão do PR #14, item 10): as mutações nos robôs da casa que
// testes/robos_da_casa.test.js barra também reprovam a conferência do eval.
describe("o eval do núcleo barra robôs da casa quebrados (revisão do PR #14)", () => {
  const MUTACOES = [
    ["paciente que parcela", 'forma: "a_vista" }', 'forma: "parcelado" }'],
    ["paciente sem reserva mínima", ">= RESERVA_MINIMA_CENTAVOS;", ">= 0;"],
    ["paciente que compra meia cesta", "resultados: comida(estado.saldoCentavos - guardarCentavos, sorteio),", "resultados: comida(Math.round((estado.saldoCentavos - guardarCentavos) / 2), sorteio),"],
    ["apressado que compra à vista", 'acoesDaCasa: cabemNoLimite(desejadas(casa.melhorias), casa.limiteDisponivelCentavos).map((id) => ({ comprar: { id, forma: "parcelado" } })),', "acoesDaCasa: [],"],
    // Núcleo 5: o apressado que só parcela a horta (nunca afunda) e o que ignora o limite (a compra é recusada).
    ["apressado que só parcela a horta", "cabemNoLimite(desejadas(casa.melhorias), casa.limiteDisponivelCentavos).map(", 'cabemNoLimite(desejadas(casa.melhorias), casa.limiteDisponivelCentavos).filter((id) => id === "ancora-horta").map('],
    ["apressado que ignora o limite do cartão", "if (preco > disponivel) return false;", ""],
    // Revisão do PR #20, achado 9.
    ["paciente que guarda 10% da renda da normal em toda dificuldade", "Math.min(reservaDoPoupador(casa.rendaCentavos), Math.max(0, estado.saldoCentavos));", "Math.min(30000, Math.max(0, estado.saldoCentavos));"],
  ];
  const ROBOS = join("src", "nucleo", "robos", "robos_da_casa.js");
  const original = readFileSync(join(RAIZ_REPO, ROBOS), "utf8");

  function conferirAsync(raiz) {
    return new Promise((resolver) => {
      const filho = spawn(process.execPath, [SCRIPT, "--raiz", raiz, "--conferir"], { env: AMBIENTE_GIT });
      let saida = "";
      filho.stdout.on("data", (d) => (saida += d));
      filho.stderr.on("data", (d) => (saida += d));
      filho.on("close", (codigo) => resolver({ codigo, saida }));
    });
  }

  function copiaComRobos(codigo) {
    const raiz = criarRaiz({});
    cpSync(join(RAIZ_REPO, "src", "nucleo"), join(raiz, "src", "nucleo"), { recursive: true });
    cpSync(join(RAIZ_REPO, "src", "compartilhado", "regras"), join(raiz, "src", "compartilhado", "regras"), { recursive: true });
    writeFileSync(join(raiz, ROBOS), codigo);
    mkdirSync(join(raiz, "evals"));
    writeFileSync(join(raiz, "evals", "RELATORIO.md"), gerarRelatorio([]));
    return raiz;
  }

  it("cada mutação ainda se aplica ao robô de hoje", () => {
    for (const [nome, de] of MUTACOES) expect(original.includes(de), nome).toBe(true);
  });

  it("a cópia sem mutação passa e cada mutação reprova a conferência", async () => {
    const casos = [["original", original], ...MUTACOES.map(([nome, de, para]) => [nome, original.replace(de, para)])];
    const resultados = await Promise.all(casos.map(([, codigo]) => conferirAsync(copiaComRobos(codigo))));
    const resumo = Object.fromEntries(casos.map(([nome], i) => [nome, resultados[i].codigo]));
    expect(resumo).toEqual(Object.fromEntries(casos.map(([nome]) => [nome, nome === "original" ? 0 : 1])));
  }, 60000);
});

// Revisão do PR #20, achado 9: mutações nas regras e nos valores das
// dificuldades que o eval não via. Cada uma troca um trecho de um arquivo do
// núcleo numa cópia e exige que a conferência reprove.
describe("o eval do núcleo barra regras e dificuldades quebradas (revisão do PR #20)", () => {
  const N = join("src", "nucleo", "regras");
  const VD = join(N, "valores_da_dificuldade.js");
  const MUTACOES = [
    ["tranquila sem saldo nem reserva", VD, "saldoInicialCentavos: 50000,\n    reservaInicialCentavos: 100000,", "saldoInicialCentavos: 0,\n    reservaInicialCentavos: 0,"],
    ["tranquila sem a casa inicial", VD, 'melhoriasIniciais: ["ancora-fogao", "ancora-geladeira"]', "melhoriasIniciais: []"],
    ["tranquila com limite de R$ 3.000,00", VD, "limiteCartaoCentavos: 800000", "limiteCartaoCentavos: 300000"],
    ["apertada com salário de R$ 2.700,00", VD, "rendaCentavos: 260000", "rendaCentavos: 270000"],
    ["apertada com salário de R$ 2.800,00", VD, "rendaCentavos: 260000", "rendaCentavos: 280000"],
    ["apertada com salário de R$ 2.900,00", VD, "rendaCentavos: 260000", "rendaCentavos: 290000"],
    ["apertada com limite de R$ 6.000,00", VD, "limiteCartaoCentavos: 200000", "limiteCartaoCentavos: 600000"],
    ["limite do cartão que não barra nada", join(N, "casa.js"), "if (preco > disponivel) {", "if (false) {"],
    ["mesa sem bem-estar", join(N, "valores_do_bem_estar.js"), '    id: "ancora-mesa",\n    valor: 2,', '    id: "ancora-mesa",\n    valor: 0,'],
    ["energia que não passa de semana", join(N, "mes.js"), "energia: mes.energia + mes.energiaPorSemana[mes.semana] });", "energia: mes.energiaPorSemana[mes.semana] });"],
    ["energia do mês inteira em cada semana", join(N, "mes.js"), "energia: energiaPorSemana[0],", "energia: energiaComCasa,"],
    ["bem-estar sem a volta para 60 (satura)", join(N, "bem_estar.js"), "const tendencia = tendenciaDoBemEstar(bemEstar);", "const tendencia = 0;"],
    ["dívida que não pesa no bem-estar", join(N, "bem_estar.js"), "  if (dividaCartaoCentavos > 0) divida = rotativo.valor;\n  else if (parceladoCentavos > 0 || parcelamentosDaCasa.length > 0) {", "  if (false) divida = rotativo.valor;\n  else if (false) {"],
    ["cesta abaixo de 70% que não tira saúde", join(N, "equilibrio_da_saude.js"), "  const falta = Math.max(0, minima - Math.max(0, compradaCentavos));\n  if (falta === 0) return 0;", "  const falta = Math.max(0, minima - Math.max(0, compradaCentavos));\n  return 0;"],
  ];

  function conferirAsync(raiz) {
    return new Promise((resolver) => {
      const filho = spawn(process.execPath, [SCRIPT, "--raiz", raiz, "--conferir"], { env: AMBIENTE_GIT });
      let saida = "";
      filho.stdout.on("data", (d) => (saida += d));
      filho.stderr.on("data", (d) => (saida += d));
      filho.on("close", (codigo) => resolver({ codigo, saida }));
    });
  }

  function copiaCom(arquivo, de, para) {
    const raiz = criarRaiz({});
    cpSync(join(RAIZ_REPO, "src", "nucleo"), join(raiz, "src", "nucleo"), { recursive: true });
    cpSync(join(RAIZ_REPO, "src", "compartilhado", "regras"), join(raiz, "src", "compartilhado", "regras"), { recursive: true });
    if (arquivo) writeFileSync(join(raiz, arquivo), readFileSync(join(RAIZ_REPO, arquivo), "utf8").replace(de, para));
    mkdirSync(join(raiz, "evals"));
    writeFileSync(join(raiz, "evals", "RELATORIO.md"), gerarRelatorio([]));
    return raiz;
  }

  it("cada mutação ainda se aplica uma vez só ao arquivo de hoje", () => {
    for (const [nome, arquivo, de] of MUTACOES) expect(readFileSync(join(RAIZ_REPO, arquivo), "utf8").split(de).length - 1, nome).toBe(1);
  });

  it("a cópia sem mutação passa e cada mutação reprova a conferência", async () => {
    const casos = [["original", null, "", ""], ...MUTACOES];
    const resultados = await Promise.all(casos.map(([, arquivo, de, para]) => conferirAsync(copiaCom(arquivo, de, para))));
    const resumo = Object.fromEntries(casos.map(([nome], i) => [nome, resultados[i].codigo]));
    expect(resumo).toEqual(Object.fromEntries(casos.map(([nome]) => [nome, nome === "original" ? 0 : 1])));
  }, 60000);
});

describe("robustez do comando (achados 3, 9 e 10 da revisão do PR #12)", () => {
  it("um eval cuja promessa nunca resolve reprova pelo limite de tempo, citando o módulo", () => {
    const raiz = criarRaiz({ alfa: evalFixo(3), beta: `export function avaliar() { return new Promise(() => {}); }` });
    const r = rodarCli(["--conferir", "--tempo-limite-ms", "300"], raiz);
    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(/beta.*não terminou em 300 ms/);
  });

  it("o processo só sai com 0 no fim bem-sucedido: um eval que encerra o processo no meio reprova", () => {
    const raiz = criarRaiz({ alfa: `export function avaliar() { process.exit(); }` });
    expect(rodarCli(["--conferir"], raiz).codigo).toBe(1);
  });

  it("a conferência não precisa de git", () => {
    const raiz = criarRaiz({ alfa: evalFixo(3) });
    expect(rodarCli(["--relatorio"], raiz).codigo).toBe(0);
    const r = rodarCli(["--conferir"], raiz);
    expect(r.saida).toMatch(/dentro dos limites/);
    expect(r.codigo).toBe(0);
  });

  it.runIf(process.platform !== "win32")("chamado por um link simbólico, o comando roda", () => {
    const raiz = criarRaiz({ alfa: evalFixo(0, 1) });
    rodarCli(["--relatorio"], raiz);
    const link = join(raiz, "link");
    symlinkSync(join(RAIZ_REPO, "tools"), link);
    const r = spawnSync(process.execPath, [join(link, "evals.mjs"), "--raiz", raiz, "--conferir"], { encoding: "utf8", env: AMBIENTE_GIT });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/fora do limite/);
  });
});

describe("rodada validada antes de gravar (achado 4 da revisão do PR #12)", () => {
  it("pasta de módulo com nome inválido é recusada antes de gravar, citando a pasta", () => {
    const raiz = criarRaiz({ "minijogos/corrida_do_carrinho": evalFixo(3) }, { git: true });
    const r = rodarCli(["--fora-da-jogo"], raiz);
    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(/src\/minijogos\/corrida_do_carrinho\/robos\/eval\.js.*nome de módulo/);
    expect(existsSync(join(raiz, "evals", "historico.jsonl"))).toBe(false);
  });

  it("a conferência também recusa a pasta com nome inválido", () => {
    const raiz = criarRaiz({ alfa: evalFixo(3), "minijogos/corrida_do_carrinho": evalFixo(3) });
    rodarCli(["--relatorio"], raiz);
    const r = rodarCli(["--conferir"], raiz);
    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(/corrida_do_carrinho/);
  });

  it("rodarEvals devolve erro para a pasta inválida e a rodada montada passa por validarRodada", async () => {
    const raiz = criarRaiz({ alfa: evalFixo(3), Beta: evalFixo(3) });
    const { rodada: r, erros } = await rodarEvals({ raiz, semente: 1, commit: COMMIT, alterado: false, data: DATA });
    expect(erros.join("\n")).toMatch(/src\/Beta\/robos\/eval\.js/);
    expect(Object.keys(r.modulos)).toEqual(["alfa"]);
    expect(validarRodada(r)).toEqual([]);
  });
});

describe("regressão só entre rodadas da mesma semente (achado 7 da revisão do PR #12)", () => {
  const com = (semente, valor) => rodada({ alfa: { metricas: { acertos: metrica(valor, { minimo: 1, melhor: "maior" }) } } }, { semente });

  it("compararRodadas não compara sementes diferentes", () => {
    expect(compararRodadas(com(1, 9), com(5, 5))).toEqual([]);
    expect(compararRodadas(com(1, 9), com(1, 5))).toHaveLength(1);
  });

  it("o relatório compara cada rodada com a anterior da mesma semente", () => {
    const relatorio = gerarRelatorio([com(1, 9), com(5, 5), com(1, 8)]);
    expect(relatorio).not.toMatch(/\b5 \(regressão\)/);
    expect(relatorio).toMatch(/\b8 \(regressão\)/);
    expect(relatorio).toMatch(/de 9 para 8/);
    expect(relatorio).toMatch(/s5/);
  });

  it("o comando compara com a última rodada guardada da mesma semente", () => {
    const raiz = criarRaiz({ alfa: evalFixo("semente === 1 ? 9 : 5") }, { git: true });
    expect(rodarCli(["--fora-da-jogo"], raiz).codigo).toBe(0);
    const outra = rodarCli(["--fora-da-jogo", "--semente", "5"], raiz);
    expect(outra.saida).not.toMatch(/regressão/);
    expect(rodarCli(["--conferir"], raiz).saida).not.toMatch(/regressão/);
  });
});

describe("só a jogo grava rodada (achado 2 da revisão do PR #12)", () => {
  it("fora da branch jogo, npm run evals recusa gravar e não mexe em evals/", () => {
    const raiz = criarRaiz({ alfa: evalFixo(3) }, { git: true });
    const r = rodarCli([], raiz);
    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(/só grava rodada na branch jogo.*"teste"/);
    expect(existsSync(join(raiz, "evals", "historico.jsonl"))).toBe(false);
  });

  it("com HEAD destacado (como no checkout do CI), também recusa", () => {
    const raiz = criarRaiz({ alfa: evalFixo(3) }, { git: true });
    execFileSync("git", ["checkout", "-q", "--detach"], { cwd: raiz });
    expect(rodarCli([], raiz).codigo).toBe(1);
  });

  it("na branch jogo, grava", () => {
    const raiz = criarRaiz({ alfa: evalFixo(3) }, { git: true });
    execFileSync("git", ["checkout", "-q", "-b", "jogo"], { cwd: raiz });
    expect(rodarCli([], raiz).codigo).toBe(0);
    expect(lerHistorico(readFileSync(join(raiz, "evals", "historico.jsonl"), "utf8")).rodadas).toHaveLength(1);
  });

  it("a branch de frente não traz rodada: o histórico do repositório só muda na jogo", () => {
    const ramo = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd: RAIZ_REPO, encoding: "utf8" }).trim();
    if (!ramo.startsWith("frente/")) return;
    // No CI o clone é raso e não tem a origin/jogo: lá não há base para comparar.
    const mergeBase = spawnSync("git", ["merge-base", "HEAD", "origin/jogo"], { cwd: RAIZ_REPO, encoding: "utf8" });
    if (mergeBase.status !== 0) return;
    const base = mergeBase.stdout.trim();
    const naBase = spawnSync("git", ["show", `${base}:evals/historico.jsonl`], { cwd: RAIZ_REPO, encoding: "utf8" });
    const daBase = naBase.status === 0 ? naBase.stdout : "";
    // Durante o merge da jogo na frente (antes do commit do merge), a base ainda
    // é a antiga, e o histórico que veio da jogo é o da própria origin/jogo:
    // igual a ele também vale, porque a frente não acrescentou rodada.
    const naJogo = spawnSync("git", ["show", "origin/jogo:evals/historico.jsonl"], { cwd: RAIZ_REPO, encoding: "utf8" });
    const daJogo = naJogo.status === 0 ? naJogo.stdout.replace(/\r\n/g, "\n") : null;
    const atual = readFileSync(join(RAIZ_REPO, "evals", "historico.jsonl"), "utf8").replace(/\r\n/g, "\n");
    if (atual === daJogo) return;
    expect(atual).toBe(daBase.replace(/\r\n/g, "\n"));
  });
});

describe("mutações que sobreviviam aos testes (achado 8 da revisão do PR #12)", () => {
  const valida = rodada({ alfa: { metricas: { acertos: metrica(3, { minimo: 1, melhor: "maior" }) } } });
  const comMetrica = (m) => ({ ...valida, modulos: { alfa: { metricas: { acertos: m } } } });

  it.each(["valor", "minimo", "maximo", "melhor", "descricao"])("métrica guardada sem o campo %s é recusada", (campo) => {
    const { [campo]: _fora, ...resto } = valida.modulos.alfa.metricas.acertos;
    expect(validarRodada(comMetrica(resto)).join("\n")).toMatch(new RegExp(`acertos\\.${campo}: campo obrigatório faltando`));
  });

  it("data no formato mas impossível é recusada", () => {
    expect(validarRodada({ ...valida, data: "2026-13-45T00:00:00.000Z" }).join("\n")).toMatch(/data/);
  });

  it("ok que não é booleano é recusado", () => {
    expect(validarRodada({ ...valida, ok: "sim" }).join("\n")).toMatch(/ok: precisa ser true ou false/);
  });

  it("campo desconhecido dentro do módulo é recusado", () => {
    expect(validarRodada({ ...valida, modulos: { alfa: { ...valida.modulos.alfa, extra: 1 } } }).join("\n")).toMatch(/modulos\.alfa.*extra/);
  });

  it("limite removido (de número para null) é limite afrouxado", () => {
    const sem = comMetrica(metrica(3, { melhor: "maior" }));
    expect(compararRodadas(valida, sem)).toEqual([expect.objectContaining({ tipo: "limite_afrouxado", anterior: "mínimo 1", atual: "—" })]);
    const comMaximo = comMetrica(metrica(3, { maximo: 5 }));
    expect(compararRodadas(comMaximo, comMetrica(metrica(3)))).toEqual([expect.objectContaining({ tipo: "limite_afrouxado" })]);
  });

  it("o relatório marca e lista a métrica fora do limite", () => {
    const fora = rodada({ alfa: { metricas: { acertos: metrica(0, { minimo: 1, melhor: "maior" }) } } });
    const relatorio = gerarRelatorio([fora]);
    expect(relatorio).toMatch(/\| 0 \(fora do limite\) \|/);
    expect(relatorio).toMatch(/- fora do limite: alfa · acertos = 0 \(limite: mínimo 1\)/);
    expect(relatorio).toMatch(/há métrica fora do limite/);
  });

  it("o relatório mostra só as últimas 10 rodadas de cada módulo", () => {
    const rodadas = Array.from({ length: 12 }, (_, i) => ({ ...valida, commit: String(i).padStart(2, "0").repeat(20) }));
    const relatorio = gerarRelatorio(rodadas);
    expect(relatorio).not.toMatch(/`0000000`/);
    expect(relatorio).not.toMatch(/`0101010`/);
    expect(relatorio).toMatch(/`0202020`/);
    expect(relatorio).toMatch(/`1111111`/);
  });

  it("sem nenhum eval, a rodada reprova", async () => {
    const raiz = criarRaiz({});
    expect((await rodarEvals({ raiz, semente: 1, commit: COMMIT, alterado: false, data: DATA })).erros.join("\n")).toMatch(/nenhum eval encontrado/);
  });

  it("src/robos/eval.js, fora de um módulo, é ignorado", () => {
    const raiz = criarRaiz({ alfa: evalFixo(3) });
    mkdirSync(join(raiz, "src", "robos"));
    writeFileSync(join(raiz, "src", "robos", "eval.js"), evalFixo(3));
    expect(descobrirEvals(raiz).map((e) => e.modulo)).toEqual(["alfa"]);
  });

  it.each([[["--fora-da-jogo"]], [["--relatorio"]]])("%j não grava por cima de um histórico inválido", (args) => {
    const raiz = criarRaiz({ alfa: evalFixo(3) }, { git: true });
    mkdirSync(join(raiz, "evals"));
    writeFileSync(join(raiz, "evals", "historico.jsonl"), "{quebrado\n");
    writeFileSync(join(raiz, "evals", "RELATORIO.md"), "antigo\n");
    const r = rodarCli(args, raiz);
    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(/historico\.jsonl.*linha 1/);
    expect(readFileSync(join(raiz, "evals", "historico.jsonl"), "utf8")).toBe("{quebrado\n");
    expect(readFileSync(join(raiz, "evals", "RELATORIO.md"), "utf8")).toBe("antigo\n");
  });

  it("--semente da linha de comando chega ao módulo", () => {
    const raiz = criarRaiz({ alfa: evalFixo(3) }, { git: true });
    expect(rodarCli(["--fora-da-jogo", "--semente", "77"], raiz).codigo).toBe(0);
    const [r] = lerHistorico(readFileSync(join(raiz, "evals", "historico.jsonl"), "utf8")).rodadas;
    expect(r.semente).toBe(77);
    expect(r.modulos.alfa.metricas.semente_vista.valor).toBe(77);
  });

  it.each([
    [["--desconhecida"], /opção desconhecida "--desconhecida"/],
    [["--semente", "x"], /--semente precisa de um inteiro/],
    [["--tempo-limite-ms", "0"], /--tempo-limite-ms precisa de um inteiro positivo/],
  ])("opção inválida %j reprova", (args, mensagem) => {
    const raiz = criarRaiz({ alfa: evalFixo(3) });
    expect(rodarCli(["--relatorio"], raiz).codigo).toBe(0);
    expect(rodarCli(["--conferir"], raiz).codigo).toBe(0);
    const r = rodarCli(["--conferir", ...args], raiz);
    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(mensagem);
  });
});
