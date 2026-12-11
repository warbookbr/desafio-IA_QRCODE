// Gates roteados.
//   node tools/gates.mjs rapido [--arquivos a b ...] [--explicar]
//     Olha os arquivos em stage (ou os de --arquivos) e roda só o que eles podem
//     quebrar (mapa em tools/gates_rotas.mjs). Sem rota ou com configuração
//     alterada, roda o gates:rapido:tudo (lint e todos os testes de unidade).
//   node tools/gates.mjs completo [--json caminho] [--explicar]
//     Os 13 passos do npm run gates antigo, na mesma ordem, com a tabela de tempos.
//   node tools/gates.mjs completo --sem-navegador
//     Os mesmos, menos o teste:navegador (job "rapidos" do CI).
//   node tools/gates.mjs completo --so-navegador [--parte i/n]
//     Só o teste:navegador, na parte i de n (vitest --shard; jobs "navegador" do CI).
// Sai com código diferente de zero na primeira falha.
import { spawnSync, execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { VERIFICADORES, formatarTempo, lerNameStatus, lerParte, passosDoCompleto, rotear, tabelaDeTempos } from "./gates_rotas.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const NODE_MODULES = join(RAIZ, "node_modules");
const eslint = (...args) => ["node", join(NODE_MODULES, "eslint", "bin", "eslint.js"), ...args];
const vitest = (...args) => ["node", join(NODE_MODULES, "vitest", "vitest.mjs"), ...args];

/** O npm-cli.js do npm em uso, para chamar o npm pelo node, sem shell (caminhos com espaço no Windows). */
function npmCli() {
  const candidatos = [
    process.env.npm_execpath,
    join(dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js"),
    join(dirname(process.execPath), "..", "lib", "node_modules", "npm", "bin", "npm-cli.js"),
  ];
  return candidatos.find((c) => c && /npm-cli\.js$/.test(c) && existsSync(c)) ?? null;
}

/** Comando → [executável, argumentos], sempre sem shell. */
export function resolverComando([cmd, ...args]) {
  if (cmd === "node") return [process.execPath, args];
  if (cmd === "npm") {
    const cli = npmCli();
    if (cli) return [process.execPath, [cli, ...args]];
  }
  return [cmd, args];
}

export function lerArgumentos(argv) {
  const [modo, ...resto] = argv;
  const opcoes = { modo, explicar: false, arquivos: null, json: null, semNavegador: false, soNavegador: false, parte: null };
  for (let i = 0; i < resto.length; i++) {
    const arg = resto[i];
    if (arg === "--explicar") opcoes.explicar = true;
    else if (arg === "--json") opcoes.json = resto[++i];
    else if (arg === "--sem-navegador") opcoes.semNavegador = true;
    else if (arg === "--so-navegador") opcoes.soNavegador = true;
    else if (arg === "--parte") opcoes.parte = lerParte(resto[++i]);
    else if (arg === "--arquivos") {
      opcoes.arquivos = [];
      while (i + 1 < resto.length && !resto[i + 1].startsWith("--")) opcoes.arquivos.push(resto[++i]);
    } else throw new Error(`argumento desconhecido: ${arg}`);
  }
  if (!["rapido", "completo"].includes(modo)) throw new Error("uso: node tools/gates.mjs rapido|completo [--arquivos a b] [--json caminho] [--sem-navegador | --so-navegador [--parte i/n]] [--explicar]");
  if (opcoes.json === undefined) throw new Error("--json precisa de um caminho");
  if (modo === "rapido" && (opcoes.semNavegador || opcoes.soNavegador || opcoes.parte)) throw new Error("--sem-navegador, --so-navegador e --parte são do modo completo");
  if (modo === "completo") opcoes.passos = passosDoCompleto(opcoes);
  return opcoes;
}

export function arquivosAlterados(lista, raiz = RAIZ) {
  if (lista) {
    return lista.map((a) => ({ caminho: a.replace(/\\/g, "/").replace(/^\.\//, ""), estado: existsSync(join(raiz, a)) ? "desconhecido" : "removido" }));
  }
  const git = (...args) => execFileSync("git", args, { cwd: raiz, encoding: "utf8" });
  const emStage = lerNameStatus(git("diff", "--cached", "--name-status", "--no-renames", "-z"));
  if (emStage.length) return emStage;
  // Nada em stage (gates:rapido rodado à mão): usa as mudanças da árvore de trabalho.
  const daArvore = lerNameStatus(git("diff", "HEAD", "--name-status", "--no-renames", "-z"));
  const novos = git("ls-files", "--others", "--exclude-standard", "-z").split("\0").filter(Boolean);
  const todos = [...daArvore, ...novos.map((caminho) => ({ caminho, estado: "novo" }))];
  if (todos.length) console.log("gates rápido: nada em stage; usando as mudanças da árvore de trabalho (git diff HEAD e arquivos novos)");
  return todos;
}

/** Texto de cada teste de unidade (tests/unidade e src/**\/testes, fora de navegador). */
function textosDosTestes() {
  const textos = {};
  const visitar = (pasta) => {
    for (const item of readdirSync(pasta, { withFileTypes: true })) {
      const caminho = join(pasta, item.name);
      const rel = relative(RAIZ, caminho).replace(/\\/g, "/");
      if (item.isDirectory()) {
        if (item.name !== "node_modules" && item.name !== "navegador") visitar(caminho);
      } else if (rel.endsWith(".test.js") && (rel.startsWith("tests/unidade/") || rel.includes("/testes/"))) {
        textos[rel] = readFileSync(caminho, "utf8");
      }
    }
  };
  visitar(join(RAIZ, "tests", "unidade"));
  visitar(join(RAIZ, "src"));
  return textos;
}

export function passosDoRapido(rota) {
  const passos = [];
  if (rota.tudo) passos.push(["gates:rapido:tudo", ["npm", "run", "gates:rapido:tudo"]]);
  else {
    if (rota.lint.length) passos.push(["lint (alterados)", eslint(...rota.lint)]);
    if (rota.relacionados.length) {
      passos.push(["vitest related", vitest("related", "--run", "--project", "unidade", "--passWithNoTests", ...rota.relacionados)]);
    }
  }
  for (const v of rota.verificadores) passos.push([v.nome === "evals" ? "evals --conferir" : `verificar:${v.nome}`, VERIFICADORES[v.nome]]);
  return passos;
}

function explicarRapido(rota, arquivos) {
  console.log(`gates rápido: ${arquivos.length} arquivo(s)`);
  if (arquivos.length === 0) return console.log("  nada a rodar");
  if (rota.tudo) {
    console.log("  roda gates:rapido:tudo (lint e todos os testes de unidade), porque:");
    for (const m of rota.motivos) console.log(`    - ${m}`);
  } else {
    if (rota.lint.length) console.log(`  lint: ${rota.lint.join(" ")}`);
    if (rota.relacionados.length) console.log(`  vitest related: ${rota.relacionados.join(" ")}`);
  }
  for (const v of rota.verificadores) console.log(`  ${v.nome === "evals" ? "evals --conferir" : `verificar:${v.nome}`}: ${v.motivos.join(", ")}`);
}

export function rodar(passos, { saida = "inherit" } = {}) {
  const tempos = [];
  for (const [nome, comando] of passos) {
    const [cmd, args] = resolverComando(comando);
    console.log(`\n> gates: ${nome}`);
    const inicio = performance.now();
    const r = spawnSync(cmd, args, { cwd: RAIZ, stdio: saida });
    const ok = r.status === 0;
    tempos.push({ nome, ms: Math.round(performance.now() - inicio), ok });
    if (!ok) break;
  }
  return tempos;
}

function principal() {
  let opcoes;
  try {
    opcoes = lerArgumentos(process.argv.slice(2));
  } catch (erro) {
    console.error(`gates: ${erro.message}`);
    return 2;
  }
  let passos;
  if (opcoes.modo === "rapido") {
    const arquivos = arquivosAlterados(opcoes.arquivos);
    const rota = rotear(arquivos, { textosDosTestes: textosDosTestes() });
    if (opcoes.explicar) {
      explicarRapido(rota, arquivos);
      return 0;
    }
    passos = passosDoRapido(rota);
    if (passos.length === 0) {
      console.log("gates rápido: nada a rodar");
      return 0;
    }
  } else {
    passos = opcoes.passos;
    if (opcoes.explicar) {
      console.log(`gates completo: ${passos.length} passo(s), na ordem:`);
      for (const [nome, cmd] of passos) console.log(`  ${nome}: ${cmd.join(" ")}`);
      return 0;
    }
  }
  const tempos = rodar(passos);
  console.log(`\n${tabelaDeTempos(tempos)}`);
  if (opcoes.json) writeFileSync(opcoes.json, `${JSON.stringify({ modo: opcoes.modo, passos: tempos }, null, 2)}\n`);
  const falha = tempos.find((t) => !t.ok);
  if (falha) {
    console.error(`\ngates: falhou em ${falha.nome} (${formatarTempo(falha.ms)})`);
    return 1;
  }
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = principal();
