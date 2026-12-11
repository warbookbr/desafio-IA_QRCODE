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

const ehJs = (a) => /\.(m?js)$/.test(a);
const ehCodigo = (a) => ehJs(a) || (a.startsWith("src/") && a.endsWith(".json"));
const nomeBase = (a) => a.split("/").at(-1);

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
];

/**
 * Arquivos que levam a "tudo" de propósito (não há gate rápido que os confira
 * sem build ou navegador). Contam como rota, para o teste de cobertura.
 */
const PADRAO_TUDO = [
  ["página de entrada", (a) => a === "index.html"],
  ["atributos e ignorados do git", (a) => a === ".gitattributes" || a === ".gitignore"],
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
  ["ativos copiados", (a) => a.startsWith("public/modelos/") && /(^|\/)(terceiros\.json|LICENSE)$/.test(a), ["licencas"]],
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
    const rotas = ROTAS.filter(([, casa]) => casa(a));
    if (rotas.length === 0) {
      tudo(`${a}: sem rota`);
      continue;
    }
    if (removido && ehCodigo(a)) {
      tudo(`${a}: código removido (o vitest related não acha quem o importava)`);
      continue;
    }
    for (const [nome, , ligados] of rotas) for (const v of ligados) ligar(v, `${a} (${nome})`);
    const ferramenta = verificadorDaFerramenta(a);
    if (ferramenta) ligar(ferramenta, `${a} (verificador)`);
    if (!removido && ehJs(a)) resultado.lint.push(a);
    if (!removido && ehCodigo(a)) relacionar(a);
    if (!ehCodigo(a)) for (const teste of testesQueCitam(a, textosDosTestes)) relacionar(teste);
  }

  resultado.verificadores = Object.keys(VERIFICADORES)
    .filter((nome) => verificadores.has(nome))
    .map((nome) => ({ nome, motivos: verificadores.get(nome) }));
  return resultado;
}

/** Lê a saída de `git diff --cached --name-status --no-renames`. */
export function lerNameStatus(texto) {
  const estados = { A: "novo", D: "removido" };
  return texto
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [status, ...resto] = l.split("\t");
      return { caminho: resto.join("\t").replace(/\\/g, "/"), estado: estados[status[0]] ?? "alterado" };
    });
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
