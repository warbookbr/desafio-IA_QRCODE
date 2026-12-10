// Executor dos evals: roda o eval de cada módulo, guarda uma linha por rodada em
// evals/historico.jsonl e gera evals/RELATORIO.md com a evolução e o que piorou.
// Plano: docs/frentes/planos/2026-12-10_etapa-1_historico-dos-evals.md.
//
// Interface de um módulo (descoberta por convenção, sem mudar este arquivo):
// todo src/**/robos/eval.js exporta `avaliar({ semente })`, que devolve (ou
// promete) `{ metricas }`, um objeto `nome -> { valor, minimo?, maximo?, melhor?,
// descricao }`. Nome em minúsculas com "_"; `valor`, `minimo` e `maximo` são
// números finitos (limites inclusivos, declarados pelo próprio módulo);
// `melhor` ("maior" ou "menor") diz para que lado a métrica melhora e define a
// regressão; sem ele, a métrica só é acompanhada. O nome do módulo é o caminho
// entre src/ e /robos (nucleo, minijogos/corrida-do-carrinho).
//
// Uso (na raiz do repositório):
//   node tools/evals.mjs              roda, grava a rodada no histórico e regenera o relatório (npm run evals);
//                                     só na branch jogo, pelo orquestrador, depois de cada merge
//                                     (--fora-da-jogo libera outra branch, só para testes)
//   node tools/evals.mjs --relatorio  só regenera o relatório a partir do histórico (npm run evals:relatorio)
//   node tools/evals.mjs --conferir   roda e confere, sem gravar nada (dentro de npm run gates)
// Opções: --semente N (padrão 1), --tempo-limite-ms N (padrão 30000 por eval) e --raiz CAMINHO.
// Sai com 1 quando um eval está fora do formato ou lança, quando uma métrica sai
// do limite, quando o histórico está fora do formato ou (na conferência) quando o
// relatório não bate com o histórico. Regressão só é apontada, não reprova.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const VERSAO_HISTORICO = 1;
export const SEMENTE_PADRAO = 1;
/** Tempo máximo de um eval: uma promessa que nunca resolve reprova em vez de passar em silêncio. */
export const TEMPO_LIMITE_MS = 30000;
const RODADAS_NO_RELATORIO = 10;
const PASTA = "evals";
const HISTORICO = "historico.jsonl";
const RELATORIO = "RELATORIO.md";
/** Única branch que grava rodada: as frentes só conferem, para o histórico não conflitar entre elas. */
const BRANCH_QUE_GRAVA = "jogo";

const NOME_METRICA = /^[a-z][a-z0-9_]*$/;
const NOME_MODULO = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$/;
const DATA_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/;
const COMMIT = /^[0-9a-f]{40}$/;
const DIRECOES = new Set(["maior", "menor"]);
const CAMPOS_RODADA = ["versao", "data", "commit", "alterado", "semente", "ok", "modulos"];
const CAMPOS_METRICA = ["valor", "minimo", "maximo", "melhor", "descricao"];

const ehObjeto = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);
const texto = (v) => JSON.stringify(v);

function camposEstranhos(objeto, permitidos, onde) {
  return Object.keys(objeto)
    .filter((chave) => !permitidos.includes(chave))
    .map((chave) => `${onde}: campo desconhecido "${chave}".`);
}

/**
 * Erros de uma métrica. `guardada` = no histórico (todos os campos presentes,
 * limites e direção ausentes como null); senão, como o módulo devolve
 * (campos opcionais podem faltar).
 */
function errosDaMetrica(metrica, onde, { guardada }) {
  if (!ehObjeto(metrica)) return [`${onde}: precisa ser um objeto; recebi ${texto(metrica)}.`];
  const erros = camposEstranhos(metrica, CAMPOS_METRICA, onde);
  const ausente = (campo) => (guardada ? metrica[campo] === null : metrica[campo] === undefined);
  if (guardada) {
    for (const campo of CAMPOS_METRICA.filter((c) => !(c in metrica))) erros.push(`${onde}.${campo}: campo obrigatório faltando.`);
  }
  if (!ehNumero(metrica.valor)) erros.push(`${onde}.valor: precisa ser um número finito; recebi ${texto(metrica.valor)}.`);
  for (const campo of ["minimo", "maximo"]) {
    if (!ausente(campo) && !ehNumero(metrica[campo])) erros.push(`${onde}.${campo}: precisa ser um número finito${guardada ? " ou null" : ""}; recebi ${texto(metrica[campo])}.`);
  }
  if (ehNumero(metrica.minimo) && ehNumero(metrica.maximo) && metrica.minimo > metrica.maximo) {
    erros.push(`${onde}.minimo: ${metrica.minimo} é maior que o maximo ${metrica.maximo}.`);
  }
  if (!ausente("melhor") && !DIRECOES.has(metrica.melhor)) erros.push(`${onde}.melhor: precisa ser "maior" ou "menor"; recebi ${texto(metrica.melhor)}.`);
  if (typeof metrica.descricao !== "string" || metrica.descricao.trim() === "") erros.push(`${onde}.descricao: precisa ser um texto não vazio.`);
  return erros;
}

function errosDasMetricas(metricas, onde, opcoes) {
  if (!ehObjeto(metricas) || Object.keys(metricas).length === 0) return [`${onde}.metricas: precisa ser um objeto com ao menos uma métrica.`];
  return Object.entries(metricas).flatMap(([nome, metrica]) =>
    NOME_METRICA.test(nome) ? errosDaMetrica(metrica, `${onde}.metricas.${nome}`, opcoes) : [`${onde}.metricas: nome de métrica inválido "${nome}" (minúsculas, números e "_").`],
  );
}

/** Erros da saída de `avaliar` de um módulo (lista vazia quando está no formato). */
export function validarSaidaDoEval(saida) {
  if (!ehObjeto(saida)) return [`a saída de avaliar precisa ser um objeto { metricas }; recebi ${texto(saida)}.`];
  return [...camposEstranhos(saida, ["metricas"], "saída"), ...errosDasMetricas(saida.metricas, "saída", { guardada: false })];
}

/** Métricas que saíram do limite: { modulo, metrica, valor, minimo, maximo }. */
export function foraDoLimite(rodada) {
  const fora = [];
  for (const [modulo, { metricas }] of Object.entries(rodada.modulos ?? {})) {
    for (const [nome, m] of Object.entries(metricas ?? {})) {
      const minimo = m.minimo ?? null;
      const maximo = m.maximo ?? null;
      if ((minimo !== null && m.valor < minimo) || (maximo !== null && m.valor > maximo)) fora.push({ modulo, metrica: nome, valor: m.valor, minimo, maximo });
    }
  }
  return fora;
}

/** Erros de uma rodada do histórico (lista vazia quando está no formato). */
export function validarRodada(rodada) {
  if (!ehObjeto(rodada)) return [`a rodada precisa ser um objeto; recebi ${texto(rodada)}.`];
  const erros = camposEstranhos(rodada, CAMPOS_RODADA, "rodada");
  for (const campo of CAMPOS_RODADA.filter((c) => !(c in rodada))) erros.push(`${campo}: campo obrigatório faltando.`);
  if ("versao" in rodada && rodada.versao !== VERSAO_HISTORICO) erros.push(`versao: precisa ser ${VERSAO_HISTORICO}; recebi ${texto(rodada.versao)}.`);
  if ("data" in rodada && !(typeof rodada.data === "string" && DATA_ISO.test(rodada.data) && !Number.isNaN(Date.parse(rodada.data)))) {
    erros.push(`data: precisa ser uma data ISO 8601 em UTC (2026-12-10T12:00:00.000Z); recebi ${texto(rodada.data)}.`);
  }
  if ("commit" in rodada && !(typeof rodada.commit === "string" && COMMIT.test(rodada.commit))) erros.push(`commit: precisa ter 40 caracteres hexadecimais; recebi ${texto(rodada.commit)}.`);
  for (const campo of ["alterado", "ok"]) {
    if (campo in rodada && typeof rodada[campo] !== "boolean") erros.push(`${campo}: precisa ser true ou false; recebi ${texto(rodada[campo])}.`);
  }
  if ("semente" in rodada && !Number.isSafeInteger(rodada.semente)) erros.push(`semente: precisa ser um inteiro; recebi ${texto(rodada.semente)}.`);
  if (!("modulos" in rodada)) return erros;
  if (!ehObjeto(rodada.modulos) || Object.keys(rodada.modulos).length === 0) return [...erros, "modulos: precisa ser um objeto com ao menos um módulo."];
  let modulosOk = true;
  for (const [modulo, dados] of Object.entries(rodada.modulos)) {
    const onde = `modulos.${modulo}`;
    const errosDoModulo = !NOME_MODULO.test(modulo)
      ? [`modulos: nome de módulo inválido "${modulo}" (caminho em minúsculas, como minijogos/corrida-do-carrinho).`]
      : !ehObjeto(dados)
        ? [`${onde}: precisa ser um objeto { metricas }.`]
        : [...camposEstranhos(dados, ["metricas"], onde), ...errosDasMetricas(dados.metricas, onde, { guardada: true })];
    if (errosDoModulo.length > 0) modulosOk = false;
    erros.push(...errosDoModulo);
  }
  if (modulosOk && typeof rodada.ok === "boolean" && rodada.ok !== (foraDoLimite(rodada).length === 0)) {
    erros.push(`ok: ${rodada.ok} não bate com as métricas (ok é true só quando toda métrica está dentro do limite).`);
  }
  return erros;
}

/** Lê o histórico (uma rodada JSON por linha): { rodadas, erros }, com o número da linha em cada erro. */
export function lerHistorico(conteudo) {
  const rodadas = [];
  const erros = [];
  conteudo.replace(/\r\n/g, "\n").split("\n").forEach((linha, i) => {
    if (linha.trim() === "") return;
    let rodada;
    try {
      rodada = JSON.parse(linha);
    } catch (erro) {
      erros.push(`linha ${i + 1}: não é JSON válido (${erro.message}).`);
      return;
    }
    const errosDaLinha = validarRodada(rodada);
    if (errosDaLinha.length === 0) rodadas.push(rodada);
    else erros.push(...errosDaLinha.map((e) => `linha ${i + 1}: ${e}`));
  });
  return { rodadas, erros };
}

/** Evals do repositório: todo src/**\/robos/eval.js, em ordem de módulo. */
export function descobrirEvals(raiz) {
  const encontrados = [];
  const percorrer = (pasta, partes) => {
    let entradas;
    try {
      entradas = readdirSync(pasta, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entrada of entradas) {
      if (!entrada.isDirectory() || entrada.name === "node_modules" || entrada.name.startsWith(".")) continue;
      const caminho = join(pasta, entrada.name);
      if (entrada.name === "robos" && partes.length > 0 && existsSync(join(caminho, "eval.js"))) {
        encontrados.push({ modulo: partes.join("/"), arquivo: join(caminho, "eval.js") });
      }
      percorrer(caminho, [...partes, entrada.name]);
    }
  };
  percorrer(join(raiz, "src"), []);
  return encontrados.sort((a, b) => (a.modulo < b.modulo ? -1 : a.modulo > b.modulo ? 1 : 0));
}

/** A promessa, ou um erro quando ela não termina em `ms` milissegundos. */
async function comTempoLimite(promessa, ms) {
  let relogio;
  const estouro = new Promise((_, rejeitar) => {
    relogio = setTimeout(() => rejeitar(new Error(`não terminou em ${ms} ms (promessa que nunca resolve?)`)), ms);
  });
  try {
    return await Promise.race([promessa, estouro]);
  } finally {
    clearTimeout(relogio);
  }
}

/** Métrica no formato do histórico: todos os campos, null onde o módulo não declarou. */
function normalizar({ valor, minimo, maximo, melhor, descricao }) {
  return { valor, minimo: minimo ?? null, maximo: maximo ?? null, melhor: melhor ?? null, descricao };
}

/**
 * Roda o eval de cada módulo com a semente e monta a rodada.
 * Devolve { rodada, erros }; com erros (eval fora do formato ou que lançou), a
 * rodada não deve ser gravada.
 */
export async function rodarEvals({ raiz, semente = SEMENTE_PADRAO, commit, alterado, data = new Date().toISOString(), tempoLimiteMs = TEMPO_LIMITE_MS }) {
  const modulos = {};
  const erros = [];
  for (const { modulo, arquivo } of descobrirEvals(raiz)) {
    const onde = `src/${modulo}/robos/eval.js`;
    if (!NOME_MODULO.test(modulo)) {
      erros.push(`${onde}: nome de módulo inválido "${modulo}" (pastas em minúsculas, números e hífen, como minijogos/corrida-do-carrinho).`);
      continue;
    }
    try {
      const { avaliar } = await import(pathToFileURL(arquivo).href);
      if (typeof avaliar !== "function") {
        erros.push(`${onde}: precisa exportar a função avaliar({ semente }).`);
        continue;
      }
      const saida = await comTempoLimite(Promise.resolve().then(() => avaliar({ semente })), tempoLimiteMs);
      const errosDaSaida = validarSaidaDoEval(saida);
      if (errosDaSaida.length > 0) {
        erros.push(...errosDaSaida.map((e) => `${onde}: ${e}`));
        continue;
      }
      modulos[modulo] = { metricas: Object.fromEntries(Object.entries(saida.metricas).map(([nome, m]) => [nome, normalizar(m)])) };
    } catch (erro) {
      erros.push(`${onde}: o eval lançou um erro: ${erro?.message ?? erro}`);
    }
  }
  if (Object.keys(modulos).length === 0 && erros.length === 0) erros.push("nenhum eval encontrado em src/**/robos/eval.js.");
  const rodada = { versao: VERSAO_HISTORICO, data, commit, alterado, semente, ok: true, modulos };
  rodada.ok = foraDoLimite(rodada).length === 0;
  return { rodada, erros };
}

/**
 * O que mudou de uma rodada para a seguinte: { modulo, metrica, tipo, anterior, atual },
 * com tipo "regressao" (piorou pela direção), "nova", "removida" ou "limite_afrouxado".
 */
export function compararRodadas(anterior, atual) {
  const apontamentos = [];
  // Sementes diferentes são medidas diferentes: não há o que comparar.
  if (anterior.semente !== atual.semente) return apontamentos;
  const modulos = [...new Set([...Object.keys(anterior.modulos), ...Object.keys(atual.modulos)])].sort();
  for (const modulo of modulos) {
    const antes = anterior.modulos[modulo]?.metricas ?? {};
    const agora = atual.modulos[modulo]?.metricas ?? {};
    for (const [nome, m] of Object.entries(agora)) {
      const a = antes[nome];
      if (!a) {
        apontamentos.push({ modulo, metrica: nome, tipo: "nova", anterior: null, atual: m.valor });
        continue;
      }
      const piorou = (m.melhor === "maior" && m.valor < a.valor) || (m.melhor === "menor" && m.valor > a.valor);
      if (piorou) apontamentos.push({ modulo, metrica: nome, tipo: "regressao", anterior: a.valor, atual: m.valor });
      const afrouxouMinimo = a.minimo !== null && (m.minimo === null || m.minimo < a.minimo);
      const afrouxouMaximo = a.maximo !== null && (m.maximo === null || m.maximo > a.maximo);
      if (afrouxouMinimo || afrouxouMaximo) {
        apontamentos.push({ modulo, metrica: nome, tipo: "limite_afrouxado", anterior: limite(a), atual: limite(m) });
      }
    }
    for (const nome of Object.keys(antes).filter((n) => !(n in agora))) {
      apontamentos.push({ modulo, metrica: nome, tipo: "removida", anterior: antes[nome].valor, atual: null });
    }
  }
  return apontamentos;
}

function limite({ minimo, maximo }) {
  if (minimo !== null && maximo !== null) return minimo === maximo ? `= ${minimo}` : `${minimo} a ${maximo}`;
  if (minimo !== null) return `mínimo ${minimo}`;
  if (maximo !== null) return `máximo ${maximo}`;
  return "—";
}

/** Uma linha de texto por apontamento, para o relatório e a saída do comando. */
export function descreverApontamento({ modulo, metrica, tipo, anterior, atual }) {
  const onde = `${modulo} · ${metrica}`;
  if (tipo === "regressao") return `regressão: ${onde} piorou de ${anterior} para ${atual}`;
  if (tipo === "nova") return `métrica nova: ${onde} (${atual})`;
  if (tipo === "removida") return `métrica removida: ${onde} (era ${anterior})`;
  return `limite afrouxado: ${onde} de "${anterior}" para "${atual}"`;
}

const descreverForaDoLimite = (f) => `fora do limite: ${f.modulo} · ${f.metrica} = ${f.valor} (limite: ${limite(f)})`;
const rotulo = (r) => `\`${r.commit.slice(0, 7)}\`${r.alterado ? "*" : ""} ${r.data.slice(0, 10)} s${r.semente}`;
/** A última rodada antes de `indice` com a mesma semente de rodadas[indice] (e o módulo, se dado), ou null. */
function anteriorDaMesmaSemente(rodadas, indice, modulo = null) {
  for (let i = indice - 1; i >= 0; i -= 1) {
    if (rodadas[i].semente === rodadas[indice].semente && (modulo === null || modulo in rodadas[i].modulos)) return rodadas[i];
  }
  return null;
}
const celula = (s) => String(s).replace(/\|/g, "\\|");

/** Relatório em Markdown; depende só do histórico (sem hora de geração). */
export function gerarRelatorio(rodadas) {
  const linhas = [
    "# Relatório dos evals",
    "",
    "Gerado por `npm run evals` (ou `npm run evals:relatorio`) a partir de `evals/historico.jsonl`; não edite à mão.",
    `Cada coluna é uma rodada (commit, data e semente; \`*\` = rodada com mudanças sem commit), as últimas ${RODADAS_NO_RELATORIO} de cada módulo.`,
    "Marcas: \"(regressão)\" piorou em relação à rodada anterior da mesma semente, pela direção da métrica; \"(fora do limite)\" saiu do limite declarado pelo módulo.",
    "",
  ];
  if (rodadas.length === 0) return [...linhas, "Nenhuma rodada guardada ainda.", ""].join("\n");

  const ultima = rodadas.at(-1);
  linhas.push(`## Última rodada`, "", `${rotulo(ultima)}, semente ${ultima.semente}: ${ultima.ok ? "todas as métricas dentro dos limites" : "há métrica fora do limite"}.`, "");
  const anterior = anteriorDaMesmaSemente(rodadas, rodadas.length - 1);
  const mudancas = [...(anterior ? compararRodadas(anterior, ultima).map(descreverApontamento) : []), ...foraDoLimite(ultima).map(descreverForaDoLimite)];
  const semMudancas = anterior ? "- Nada piorou em relação à rodada anterior da mesma semente." : "- Primeira rodada com esta semente.";
  linhas.push(...(mudancas.length > 0 ? mudancas.map((m) => `- ${m}`) : [semMudancas]), "");

  const modulos = [...new Set(rodadas.flatMap((r) => Object.keys(r.modulos)))].sort();
  for (const modulo of modulos) {
    const comModulo = rodadas.filter((r) => modulo in r.modulos);
    const mostradas = comModulo.slice(-RODADAS_NO_RELATORIO);
    const anteriorA = (i) => anteriorDaMesmaSemente(comModulo, comModulo.length - mostradas.length + i, modulo);
    const recente = mostradas.at(-1).modulos[modulo].metricas;
    const nomes = [...new Set([...Object.keys(recente), ...mostradas.flatMap((r) => Object.keys(r.modulos[modulo].metricas))])];
    linhas.push(`## ${modulo}`, "", `| Métrica | Limite | Melhor | ${mostradas.map(rotulo).join(" | ")} |`, `|---|---|---|${mostradas.map(() => "---|").join("")}`);
    for (const nome of nomes) {
      const referencia = recente[nome] ?? mostradas.findLast((r) => nome in r.modulos[modulo].metricas).modulos[modulo].metricas[nome];
      const valores = mostradas.map((r, i) => {
        const m = r.modulos[modulo].metricas[nome];
        if (!m) return "—";
        const marcas = [];
        const a = anteriorA(i)?.modulos[modulo].metricas[nome];
        if (a && ((m.melhor === "maior" && m.valor < a.valor) || (m.melhor === "menor" && m.valor > a.valor))) marcas.push("(regressão)");
        if (foraDoLimite({ modulos: { [modulo]: { metricas: { [nome]: m } } } }).length > 0) marcas.push("(fora do limite)");
        return [m.valor, ...marcas].join(" ");
      });
      linhas.push(`| \`${nome}\` | ${limite(referencia)} | ${referencia.melhor ?? "—"} | ${valores.map(celula).join(" | ")} |`);
    }
    linhas.push("", ...Object.entries(recente).map(([nome, m]) => `- \`${nome}\`: ${m.descricao}`), "");
  }
  return linhas.join("\n");
}

function git(raiz, args) {
  return execFileSync("git", args, { cwd: raiz, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

/** Commit atual e se há mudança fora de evals/ sem commit. Só a gravação usa. */
function estadoDoGit(raiz) {
  const commit = git(raiz, ["rev-parse", "HEAD"]).trim();
  const alterado = git(raiz, ["status", "--porcelain", "--", ".", `:(exclude)${PASTA}`]).trim() !== "";
  return { commit, alterado };
}

/** Conteúdo do arquivo com as quebras de linha em LF (um checkout com core.autocrlf traz CRLF), ou null. */
function lerArquivo(caminho) {
  return existsSync(caminho) ? readFileSync(caminho, "utf8").replace(/\r\n/g, "\n") : null;
}

function argumentos(argv) {
  const opcoes = { modo: "gravar", foraDaJogo: false, semente: SEMENTE_PADRAO, tempoLimiteMs: TEMPO_LIMITE_MS, raiz: join(dirname(fileURLToPath(import.meta.url)), "..") };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--conferir") opcoes.modo = "conferir";
    else if (arg === "--relatorio") opcoes.modo = "relatorio";
    else if (arg === "--semente") opcoes.semente = Number(argv[++i]);
    else if (arg === "--raiz") opcoes.raiz = resolve(argv[++i]);
    else if (arg === "--fora-da-jogo") opcoes.foraDaJogo = true;
    else if (arg === "--tempo-limite-ms") opcoes.tempoLimiteMs = Number(argv[++i]);
    else throw new Error(`opção desconhecida "${arg}" (use --conferir, --relatorio, --semente N, --tempo-limite-ms N, --fora-da-jogo ou --raiz CAMINHO).`);
  }
  if (!Number.isSafeInteger(opcoes.semente)) throw new Error("--semente precisa de um inteiro.");
  if (!(Number.isSafeInteger(opcoes.tempoLimiteMs) && opcoes.tempoLimiteMs > 0)) throw new Error("--tempo-limite-ms precisa de um inteiro positivo.");
  return opcoes;
}

/** Executa o comando; devolve o código de saída. */
export async function principal(argv, saida = console) {
  const { modo, semente, raiz, tempoLimiteMs, foraDaJogo } = argumentos(argv);
  const pasta = join(raiz, PASTA);
  const caminhoHistorico = join(pasta, HISTORICO);
  const caminhoRelatorio = join(pasta, RELATORIO);
  const problemas = [];

  const { rodadas, erros: errosDoHistorico } = lerHistorico(lerArquivo(caminhoHistorico) ?? "");
  problemas.push(...errosDoHistorico.map((e) => `${PASTA}/${HISTORICO}: ${e}`));

  if (modo === "relatorio") {
    if (problemas.length > 0) return falhar(saida, problemas);
    mkdirSync(pasta, { recursive: true });
    writeFileSync(caminhoRelatorio, gerarRelatorio(rodadas));
    saida.log(`Evals: ${PASTA}/${RELATORIO} regenerado a partir de ${rodadas.length} rodada(s).`);
    return 0;
  }

  if (modo === "conferir" && lerArquivo(caminhoRelatorio) !== gerarRelatorio(rodadas) && errosDoHistorico.length === 0) {
    problemas.push(`${PASTA}/${RELATORIO} não bate com ${PASTA}/${HISTORICO}; rode npm run evals:relatorio.`);
  }

  if (modo === "gravar" && !foraDaJogo) {
    const ramo = git(raiz, ["rev-parse", "--abbrev-ref", "HEAD"]).trim();
    if (ramo !== BRANCH_QUE_GRAVA) {
      return falhar(saida, [
        `npm run evals só grava rodada na branch ${BRANCH_QUE_GRAVA} (o orquestrador roda depois de cada merge); aqui é "${ramo}". Numa branch de frente, use node tools/evals.mjs --conferir.`,
      ]);
    }
  }

  // A conferência não grava commit nenhum: não precisa de git (código em zip, por exemplo).
  const estado = modo === "gravar" ? estadoDoGit(raiz) : { commit: "0".repeat(40), alterado: true };
  const { rodada, erros } = await rodarEvals({ raiz, semente, tempoLimiteMs, ...estado });
  problemas.push(...erros);
  // A rodada passa pela mesma validação da leitura: o que for gravado sempre poderá ser lido.
  const errosDaRodada = erros.length === 0 ? validarRodada(rodada) : [];
  problemas.push(...errosDaRodada.map((e) => `rodada nova: ${e}`));
  const rodadaValida = erros.length === 0 && errosDaRodada.length === 0;
  if (rodadaValida) {
    const anterior = rodadas.findLast((r) => r.semente === semente);
    if (anterior) for (const a of compararRodadas(anterior, rodada)) saida.log(`Evals: ${descreverApontamento(a)} (contra a última rodada guardada com a semente ${semente}).`);
    problemas.push(...foraDoLimite(rodada).map(descreverForaDoLimite));
  }

  if (modo === "gravar" && rodadaValida && errosDoHistorico.length === 0) {
    mkdirSync(pasta, { recursive: true });
    const anterior = lerArquivo(caminhoHistorico) ?? "";
    const base = anterior.trim() === "" ? "" : anterior.replace(/\n*$/, "\n");
    writeFileSync(caminhoHistorico, `${base}${JSON.stringify(rodada)}\n`);
    writeFileSync(caminhoRelatorio, gerarRelatorio([...rodadas, rodada]));
    saida.log(`Evals: rodada gravada em ${PASTA}/${HISTORICO} e ${PASTA}/${RELATORIO} regenerado.`);
  }

  if (problemas.length > 0) return falhar(saida, problemas);
  const total = Object.values(rodada.modulos).reduce((soma, m) => soma + Object.keys(m.metricas).length, 0);
  saida.log(`Evals: ${Object.keys(rodada.modulos).length} módulo(s), ${total} métrica(s), todas dentro dos limites (semente ${semente}).`);
  return 0;
}

function falhar(saida, problemas) {
  saida.error("Evals: reprovado.");
  for (const p of problemas) saida.error(`  ${p}`);
  return 1;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  // Até o fim bem-sucedido o código de saída é 1: se o processo sair no meio
  // (um eval que chama process.exit ou esvazia o laço de eventos), o gate reprova.
  process.exitCode = 1;
  principal(process.argv.slice(2)).then(
    (codigo) => process.exit(codigo),
    (erro) => {
      console.error(`Evals: ${erro.message}`);
      process.exit(1);
    },
  );
}
