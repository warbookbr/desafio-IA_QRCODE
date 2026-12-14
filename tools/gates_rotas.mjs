// Mapa de rotas dos gates roteados (puro, sem git e sem disco).
// Dada a lista de arquivos alterados, diz o que o gate rápido precisa rodar:
// lint nos JS, `vitest related` nos arquivos de código e nos testes que citam
// um arquivo pelo nome, e os verificadores ligados às pastas tocadas. Arquivo de
// configuração, código removido ou arquivo sem rota levam a "tudo"
// (`gates:rapido:tudo`: lint e todos os testes de unidade).
// Plano: docs/frentes/planos/concluidos/2026-12-11_etapa-6_gates-roteados.md

/** Verificadores que o gate rápido pode ligar: nome → comando (argumentos do npm/node). */
export const VERIFICADORES = {
  arquitetura: ["npm", "run", "verificar:arquitetura"],
  indice: ["npm", "run", "verificar:indice"],
  planos: ["npm", "run", "verificar:planos"],
  documentos: ["npm", "run", "verificar:documentos"],
  modelos: ["npm", "run", "verificar:modelos"],
  licencas: ["npm", "run", "verificar:licencas"],
  evals: ["node", "tools/evals.mjs", "--conferir"],
};

/** Os 13 passos do modo completo, na ordem do `npm run gates` antigo. */
export const PASSOS_COMPLETOS = [
  ["lint", ["npm", "run", "lint"]],
  ["teste", ["npm", "run", "teste"]],
  ["verificar:arquitetura", ["npm", "run", "verificar:arquitetura"]],
  ["verificar:indice", ["npm", "run", "verificar:indice"]],
  ["verificar:planos", ["npm", "run", "verificar:planos"]],
  ["verificar:documentos", ["npm", "run", "verificar:documentos"]],
  ["evals --conferir", ["node", "tools/evals.mjs", "--conferir"]],
  ["verificar:licencas", ["npm", "run", "verificar:licencas"]],
  ["verificar:modelos", ["npm", "run", "verificar:modelos"]],
  ["build", ["npm", "run", "build"]],
  ["verificar:peso", ["npm", "run", "verificar:peso"]],
  ["teste:navegador", ["npm", "run", "teste:navegador"]],
  ["inspecionar", ["npm", "run", "inspecionar"]],
];

/** "i/n" → { i, n }, com 1 <= i <= n; lança erro para qualquer outra forma. */
export function lerParte(texto) {
  const m = /^(\d+)\/(\d+)$/.exec(texto ?? "");
  const i = m && Number(m[1]);
  const n = m && Number(m[2]);
  if (!m || i < 1 || n < 1 || i > n) throw new Error(`--parte precisa ser i/n com 1 <= i <= n (recebido: ${texto})`);
  return { i, n };
}

/**
 * Passos do modo completo. Sem opção, os 13; `semNavegador` tira o
 * teste:navegador; `soNavegador` roda só ele, com `parte` ({ i, n }) virando
 * `--shard=i/n` do Vitest. O CI junta as duas metades em jobs paralelos.
 */
export function passosDoCompleto({ semNavegador = false, soNavegador = false, parte = null } = {}) {
  if (semNavegador && soNavegador) throw new Error("--sem-navegador e --so-navegador não andam juntas");
  if (parte && !soNavegador) throw new Error("--parte só vale com --so-navegador");
  if (semNavegador) return PASSOS_COMPLETOS.filter(([nome]) => nome !== "teste:navegador");
  if (soNavegador) {
    const passo = PASSOS_COMPLETOS.find(([nome]) => nome === "teste:navegador");
    if (!parte) return [passo];
    return [[`teste:navegador ${parte.i}/${parte.n}`, [...passo[1], "--", `--shard=${parte.i}/${parte.n}`]]];
  }
  return PASSOS_COMPLETOS;
}

const ehJs = (a) => /\.(m?js)$/.test(a);
const ehCodigo = (a) => ehJs(a) || (a.startsWith("src/") && a.endsWith(".json"));
const nomeBase = (a) => a.split("/").at(-1);

/**
 * Pastas com código ou ativos de terceiros (terceiros.json): o sha256 de cada
 * arquivo está no manifesto, conferido pelo verificar:licencas. Um teste confere
 * que toda pasta com terceiros.json versionado está aqui.
 */
export const PASTAS_COPIADAS = ["public/modelos/", "src/compartilhado/som/nos-sonorizar/", "src/mundo/interface/fontes/nunito/"];
const ehCopiado = (a) => PASTAS_COPIADAS.some((p) => a.startsWith(p)) || /(^|\/)terceiros\.json$/.test(a);

/**
 * Testes de unidade que leem o repositório pelo disco (readFileSync, readdirSync,
 * git, processo filho) ou por import de caminho calculado: o vitest related não
 * os acha pelo grafo de imports. Cada um declara o que lê: le(arquivo, estado).
 * Um teste confere que todo teste de unidade que lê o disco está aqui.
 */
const md = (a) => a.endsWith(".md");
const mudouALista = (estado) => estado !== "alterado";
export const VARREDURAS = {
  "tests/unidade/ambiente_git.test.js": (a, e) => md(a) || mudouALista(e),
  "tests/unidade/arrumacao.test.js": (a) => a.startsWith("docs/") || md(a) || a.startsWith(".claude/") || a === "index.html" || (a.startsWith("src/") && ehJs(a)),
  // Lê os workflows e lista os testes de navegador por parte (vitest list --shard).
  "tests/unidade/ci.test.js": (a, e) => a.startsWith(".github/") || (/(^|\/)navegador\//.test(a) && (mudouALista(e) || a.endsWith(".test.js"))),
  "tests/unidade/estrutura.test.js": (a, e) => a.startsWith("src/") && (mudouALista(e) || md(a)),
  "tests/unidade/evals.test.js": (a) => a.startsWith("evals/") || a === "tools/evals.mjs" || (a.startsWith("src/") && /\/(regras|robos)\//.test(a)),
  "tests/unidade/gates_rotas.test.js": (a, e) => mudouALista(e) || a.startsWith("tests/unidade/") || /\/testes\/[^/]*\.test\.js$/.test(a),
  "tests/unidade/nova_etapa.test.js": (a) => a === "tools/nova_etapa.mjs" || a === "tools/verificar_planos.mjs",
  "tests/unidade/hooks.test.js": (a) => a === "tools/hook_lint.mjs" || a === ".claude/settings.json",
  "tests/unidade/licencas.test.js": (a) => ehCopiado(a) || a === "THIRD-PARTY-NOTICES.md" || a === "LICENSE" || a === "tools/licencas.mjs",
  "tests/unidade/testes_por_modulo.test.js": () => false,
  "tests/unidade/verificar_arquitetura.test.js": (a) => a.startsWith("src/") && (ehJs(a) || a.endsWith(".json")),
  "tests/unidade/verificar_documentos.test.js": (a) => md(a),
  "tests/unidade/verificar_indice.test.js": (a, e) => md(a) || mudouALista(e),
  "tests/unidade/verificar_modelos.test.js": (a) => a.startsWith("public/modelos/") || a.startsWith("src/compartilhado/visual/"),
  "tests/unidade/verificar_modelos_v2.test.js": (a) => a.startsWith("public/modelos/") || a.startsWith("src/compartilhado/visual/"),
  "tests/unidade/verificar_peso.test.js": () => false,
  "tests/unidade/verificar_planos.test.js": (a) => md(a),
  "src/compartilhado/som/testes/copia.test.js": (a) => a.startsWith("src/compartilhado/som/"),
  "src/compartilhado/visual/testes/paleta.test.js": (a) => a.startsWith("src/") || a.startsWith("tools/"),
  "src/conteudo/testes/separacao_gate.test.js": (a) => a.startsWith("src/conteudo/regras/"),
  "src/conteudo/testes/textos.test.js": (a) => a === "src/nucleo/regras/balanco.js",
  "src/mundo/testes/encaixes.test.js": (a) => a.startsWith("public/modelos/"),
  // Lê o código de src/ para conferir que só os testes e o gate importam a cena inteira.
  "src/mundo/testes/terrenos.test.js": (a) => a.startsWith("src/") && ehJs(a),
  // Lê o anexo do roteiro da decisão 004 e confere a cópia enxuta dos preços.
  "src/mundo/testes/roteiro.test.js": (a) => a.startsWith("docs/decisoes/004_anexos/") || a === "src/conteudo/dados/bens.json",
};

/**
 * Configuração: muda como os gates ou os testes rodam, então roda tudo.
 * Cada regra: [nome, teste].
 */
const CONFIGURACAO = [
  ["vite/vitest", (a) => /^(vite|vitest)\.config\.[cm]?[jt]s$/.test(a) || /^vitest\.workspace\./.test(a)],
  ["eslint", (a) => /^eslint\.config\.[cm]?js$/.test(a)],
  ["gates", (a) => /^tools\/gates[^/]*\.mjs$/.test(a)],
  ["hooks do git", (a) => a.startsWith(".githooks/")],
  ["setup dos testes", (a) => a === "tests/unidade/limpar_ambiente_git.js"],
  ["limite de peso", (a) => a === "peso.config.json"],
  ["dependências e scripts", (a) => a === "package.json" || a === "package-lock.json"],
];

/**
 * Arquivos que levam a "tudo" de propósito (não há gate rápido que os confira
 * sem build ou navegador). Contam como rota, para o teste de cobertura.
 */
const PADRAO_TUDO = [
  ["página de entrada", (a) => a === "index.html"],
  ["atributos, ignorados e formatação", (a) => a === ".gitattributes" || a === ".gitignore" || a === ".editorconfig"],
  ["configuração de tipos e mutação", (a) => a === "jsconfig.json" || a === "stryker.config.json"],
  ["configuração do Claude Code", (a) => a === ".claude/settings.json"],
  ["ativos de src/ sem teste de unidade", (a) => a.startsWith("src/") && !ehCodigo(a) && !a.endsWith(".md")],
];

/**
 * Regras de rota: [nome, teste, verificadores ligados]. Um arquivo pode casar
 * com várias; ele tem rota se casar com ao menos uma.
 */
const ROTAS = [
  ["código JS", ehJs, []],
  ["dados JSON de src/", (a) => a.startsWith("src/") && a.endsWith(".json"), []],
  ["código de src/", (a) => a.startsWith("src/") && ehJs(a), ["arquitetura"]],
  ["documentos", (a) => a.startsWith("docs/") || a.endsWith(".md"), ["documentos", "indice", "planos"]],
  ["modelos 3D", (a) => a.startsWith("public/modelos/") || a.startsWith("src/compartilhado/visual/"), ["modelos"]],
  ["ativos e código copiados", ehCopiado, ["licencas"]],
  ["regras e robôs (evals)", (a) => a.startsWith("src/") && /\/(regras|robos)\//.test(a), ["evals"]],
  ["dependências", (a) => a === "package.json" || a === "package-lock.json", ["licencas"]],
  ["licenças", (a) => a === "LICENSE" || a === "THIRD-PARTY-NOTICES.md", ["licencas"]],
  ["evals", (a) => a.startsWith("evals/") || a === "tools/evals.mjs", ["evals"]],
  ["CI", (a) => a.startsWith(".github/"), []],
  ["skills do Claude Code", (a) => a.startsWith(".claude/skills/"), []],
  ["verificador", (a) => /^tools\/verificar_[a-z_]+\.mjs$/.test(a), []],
  ["licenças (ferramenta)", (a) => a === "tools/licencas.mjs", ["licencas"]],
];

/** Verificador ligado a um tools/verificar_<x>.mjs, se existir. */
function verificadorDaFerramenta(arquivo) {
  const m = arquivo.match(/^tools\/verificar_([a-z_]+)\.mjs$/);
  return m && VERIFICADORES[m[1]] ? m[1] : null;
}

/** Testes de unidade que citam o arquivo pelo caminho ou pelo nome. */
function testesQueCitam(arquivo, textosDosTestes) {
  const base = nomeBase(arquivo);
  return Object.keys(textosDosTestes).filter((teste) => {
    const texto = textosDosTestes[teste];
    return teste !== arquivo && (texto.includes(arquivo) || texto.includes(`"${base}"`) || texto.includes(`'${base}'`) || texto.includes(`/${base}"`));
  });
}

/** Nome da regra que dá rota ao arquivo (configuração, padrão ou rota), ou null. */
export function regraDoArquivo(arquivo) {
  for (const [nome, casa] of CONFIGURACAO) if (casa(arquivo)) return `configuração: ${nome}`;
  for (const [nome, casa] of PADRAO_TUDO) if (casa(arquivo)) return `tudo de propósito: ${nome}`;
  const rota = ROTAS.find(([, casa]) => casa(arquivo));
  return rota ? rota[0] : null;
}

/**
 * Roteia os arquivos alterados.
 * @param {{caminho: string, estado: "alterado"|"novo"|"removido"|"desconhecido"}[]} arquivos
 *   "desconhecido" vale para `--arquivos`, quando não dá para saber se é novo.
 * @param {{textosDosTestes?: Record<string, string>}} [opcoes] texto de cada
 *   teste de unidade (caminho → conteúdo), para achar quem cita um arquivo.
 * @returns {{tudo: boolean, motivos: string[], lint: string[], relacionados: string[],
 *   verificadores: {nome: string, motivos: string[]}[]}}
 */
export function rotear(arquivos, { textosDosTestes = {} } = {}) {
  const resultado = { tudo: false, motivos: [], lint: [], relacionados: [], verificadores: [] };
  const verificadores = new Map();
  const ligar = (nome, motivo) => {
    if (!verificadores.has(nome)) verificadores.set(nome, []);
    const lista = verificadores.get(nome);
    if (!lista.includes(motivo)) lista.push(motivo);
  };
  const tudo = (motivo) => {
    resultado.tudo = true;
    resultado.motivos.push(motivo);
  };
  const relacionar = (a) => {
    if (!resultado.relacionados.includes(a)) resultado.relacionados.push(a);
  };

  for (const { caminho: a, estado } of arquivos) {
    const removido = estado === "removido";
    if (estado !== "alterado") ligar("indice", `${a} (${estado})`);
    // Verificadores valem também quando o resultado é "tudo" (que só roda lint e testes).
    const rotas = ROTAS.filter(([, casa]) => casa(a));
    for (const [nome, , ligados] of rotas) for (const v of ligados) ligar(v, `${a} (${nome})`);
    const ferramenta = verificadorDaFerramenta(a);
    if (ferramenta) ligar(ferramenta, `${a} (verificador)`);

    const config = CONFIGURACAO.find(([, casa]) => casa(a));
    if (config) {
      tudo(`${a}: arquivo de configuração (${config[0]})`);
      continue;
    }
    const padrao = PADRAO_TUDO.find(([, casa]) => casa(a));
    if (padrao) {
      tudo(`${a}: sem gate rápido que o confira (${padrao[0]})`);
      continue;
    }
    if (rotas.length === 0) {
      tudo(`${a}: sem rota`);
      continue;
    }
    if (removido && ehCodigo(a)) {
      tudo(`${a}: código removido (o vitest related não acha quem o importava)`);
      continue;
    }
    if (!removido && ehJs(a)) resultado.lint.push(a);
    if (!removido && ehCodigo(a)) relacionar(a);
    for (const teste of testesQueCitam(a, textosDosTestes)) relacionar(teste);
    for (const [teste, le] of Object.entries(VARREDURAS)) if (teste !== a && le(a, estado)) relacionar(teste);
  }

  resultado.verificadores = Object.keys(VERIFICADORES)
    .filter((nome) => verificadores.has(nome))
    .map((nome) => ({ nome, motivos: verificadores.get(nome) }));
  return resultado;
}

/**
 * Lê a saída de `git diff --name-status --no-renames -z` (status e caminho
 * separados por NUL; o caminho vem cru, sem aspas, mesmo com acento ou espaço).
 */
export function lerNameStatus(texto) {
  const estados = { A: "novo", D: "removido" };
  const partes = texto.split("\0");
  const arquivos = [];
  for (let i = 0; i + 1 < partes.length; i += 2) {
    if (!partes[i]) break;
    arquivos.push({ caminho: partes[i + 1].replace(/\\/g, "/"), estado: estados[partes[i][0]] ?? "alterado" });
  }
  return arquivos;
}

/** Tempo em ms → "12,3 s". */
export function formatarTempo(ms) {
  return `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
}

/** Tabela de tempos do modo completo, em texto. */
export function tabelaDeTempos(passos) {
  const largura = Math.max(5, ...passos.map((p) => p.nome.length));
  const linhas = passos.map((p) => `${p.nome.padEnd(largura)}  ${formatarTempo(p.ms).padStart(9)}  ${p.ok ? "ok" : "FALHOU"}`);
  const total = passos.reduce((s, p) => s + p.ms, 0);
  return [`${"Passo".padEnd(largura)}  ${"Tempo".padStart(9)}`, ...linhas, `${"Total".padEnd(largura)}  ${formatarTempo(total).padStart(9)}`].join("\n");
}
