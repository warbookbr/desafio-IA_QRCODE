// Avisos de licença de terceiros: gera e confere THIRD-PARTY-NOTICES.md a partir
// dos pacotes de node_modules que entram de fato no bundle e do código de
// terceiros copiado para o repositório (pasta com terceiros.json e LICENSE, por
// exemplo o runtime do nos-sonorizar). Faz um build do Vite em memória (sem
// escrever em dist/) e lê os módulos de cada chunk. Os ativos copiados que não
// passam pelo bundle (os GLB de public/modelos/, do nos-modelar) entram pela
// lista PASTAS_DE_ATIVOS: a pasta tem exatamente os arquivos do terceiros.json
// (com o sha256 de cada um), mais ele e o LICENSE.
// Uso: node tools/licencas.mjs --gerar | --conferir [--raiz pasta]
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync, realpathSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { build } from "vite";

export const ARQUIVO_AVISOS = "THIRD-PARTY-NOTICES.md";
// Manifesto de código copiado: { nome, versao, licenca, origem, arquivos: { nome: sha256 } }.
export const MANIFESTO_COPIADO = "terceiros.json";
const COMANDO_GERAR = "npm run licencas:gerar";
// Pastas de ativos copiados que não passam pelo bundle (relativas à raiz).
export const PASTAS_DE_ATIVOS = ["public/modelos"];
// Na pasta de ativos, só o que está no terceiros.json, mais ele e o LICENSE (nem .gitkeep).
const FORA_DA_LISTA = new Set([MANIFESTO_COPIADO, "LICENSE"]);

const lerJson = (caminho) => JSON.parse(readFileSync(caminho, "utf8"));
const normalizar = (texto) => texto.replace(/\r\n/g, "\n");

/**
 * Módulos que o build carrega (ids absolutos), num build do Vite em memória.
 * Um plugin registra cada módulo transformado, então entra também o pacote que
 * virou constante embutida ou foi podado: na dúvida, o aviso sobra em vez de faltar.
 */
async function modulosDoBundle(raiz) {
  const configuracao = join(raiz, "vite.config.js");
  const ids = new Set();
  await build({
    root: raiz,
    configFile: existsSync(configuracao) ? configuracao : false,
    logLevel: "silent",
    build: { write: false },
    plugins: [
      {
        name: "registrar-modulos-do-build",
        transform(_codigo, id) {
          ids.add(id);
          return null;
        },
      },
    ],
  });
  return [...ids];
}

/** Pasta do pacote que contém o módulo: o último node_modules/<nome> do caminho. */
function pastaDoPacote(id) {
  const caminho = id.replace(/^\0/, "").split("?")[0].replace(/\\/g, "/");
  const marca = "/node_modules/";
  const inicio = caminho.lastIndexOf(marca);
  if (inicio === -1) return null;
  const partes = caminho.slice(inicio + marca.length).split("/");
  const tamanho = partes[0].startsWith("@") ? 2 : 1;
  return caminho.slice(0, inicio + marca.length) + partes.slice(0, tamanho).join("/");
}

/**
 * Pasta de código copiado que contém o módulo: a mais próxima, subindo até a
 * raiz, que tem terceiros.json. Módulos de node_modules ficam de fora.
 */
function pastaCopiada(id, raiz, cache) {
  const caminho = id.replace(/^\0/, "").split("?")[0];
  if (caminho.replace(/\\/g, "/").includes("/node_modules/") || !existsSync(caminho)) return null;
  const pastas = [];
  let pasta = dirname(caminho);
  let achada = null;
  while (relative(raiz, pasta) !== "" && !relative(raiz, pasta).startsWith("..")) {
    if (cache.has(pasta)) {
      achada = cache.get(pasta);
      break;
    }
    pastas.push(pasta);
    if (existsSync(join(pasta, MANIFESTO_COPIADO))) {
      achada = pasta;
      break;
    }
    pasta = dirname(pasta);
  }
  for (const vista of pastas) cache.set(vista, achada);
  return achada;
}

const CAMPOS_DO_MANIFESTO = ["nome", "versao", "licenca", "origem"];

/** Lê e confere o terceiros.json de uma pasta copiada; o erro cita a pasta e o campo. */
function lerManifesto(pasta, destino) {
  const onde = `${destino}${MANIFESTO_COPIADO}`;
  let manifesto;
  try {
    manifesto = lerJson(join(pasta, MANIFESTO_COPIADO));
  } catch (erro) {
    throw new Error(`Licenças: ${onde} não é um JSON válido (${erro.message}).`, { cause: erro });
  }
  if (manifesto === null || typeof manifesto !== "object" || Array.isArray(manifesto)) {
    throw new Error(`Licenças: ${onde} precisa ser um objeto.`);
  }
  for (const campo of CAMPOS_DO_MANIFESTO) {
    if (typeof manifesto[campo] !== "string" || manifesto[campo].trim() === "") {
      throw new Error(`Licenças: ${onde} precisa do campo "${campo}" (texto não vazio).`);
    }
  }
  const { arquivos } = manifesto;
  if (arquivos === null || typeof arquivos !== "object" || Array.isArray(arquivos) || Object.keys(arquivos).length === 0) {
    throw new Error(`Licenças: ${onde} precisa do campo "arquivos" (objeto com cada arquivo copiado e o seu sha256).`);
  }
  return manifesto;
}

/** Arquivos de uma pasta, em qualquer nível, relativos a ela e com "/". */
function listarPasta(pasta, prefixo = "") {
  return readdirSync(join(pasta, prefixo), { withFileTypes: true }).flatMap((entrada) => {
    const caminho = prefixo ? `${prefixo}/${entrada.name}` : entrada.name;
    return entrada.isDirectory() ? listarPasta(pasta, caminho) : [caminho];
  });
}

/** Ativos copiados de PASTAS_DE_ATIVOS que têm terceiros.json, conferidos arquivo por arquivo. */
function ativosCopiados(raiz) {
  return PASTAS_DE_ATIVOS.map((relativa) => join(raiz, relativa))
    .filter((pasta) => existsSync(join(pasta, MANIFESTO_COPIADO)))
    .map((pasta) => {
      const destino = `${relative(raiz, pasta).replace(/\\/g, "/")}/`;
      const manifesto = lerManifesto(pasta, destino);
      const presentes = listarPasta(pasta).filter((nome) => !FORA_DA_LISTA.has(nome.split("/").at(-1)));
      for (const nome of presentes) {
        if (!Object.hasOwn(manifesto.arquivos, nome)) {
          throw new Error(`Licenças: ${destino}${nome} está na pasta de ativos copiados, mas não está em "arquivos" de ${destino}${MANIFESTO_COPIADO}.`);
        }
        const sha = createHash("sha256").update(readFileSync(join(pasta, nome))).digest("hex");
        if (sha !== manifesto.arquivos[nome]) {
          throw new Error(`Licenças: ${destino}${nome} não bate com o sha256 de ${destino}${MANIFESTO_COPIADO} (arquivo trocado sem atualizar a origem).`);
        }
      }
      for (const nome of Object.keys(manifesto.arquivos)) {
        if (!presentes.includes(nome)) throw new Error(`Licenças: ${destino}${nome} está em ${destino}${MANIFESTO_COPIADO}, mas não existe na pasta.`);
      }
      return {
        nome: manifesto.nome,
        versao: manifesto.versao,
        licenca: manifesto.licenca,
        pasta,
        copia: { origem: manifesto.origem, destino, arquivos: Object.keys(manifesto.arquivos) },
      };
    });
}

/** Pacotes e código copiado de terceiros que entraram no bundle, e os ativos copiados, em ordem alfabética. */
export async function listarDependenciasDoBuild(raiz) {
  const ids = await modulosDoBundle(raiz);
  const pastas = new Set(ids.map(pastaDoPacote).filter(Boolean));
  const pacotes = [...pastas].map((pasta) => {
    const pacote = lerJson(join(pasta, "package.json"));
    return { nome: pacote.name, versao: pacote.version, licenca: pacote.license ?? "desconhecida", pasta };
  });
  const cache = new Map();
  const modulosPorPasta = new Map();
  for (const id of ids) {
    const pasta = pastaCopiada(id, raiz, cache);
    if (!pasta) continue;
    if (!modulosPorPasta.has(pasta)) modulosPorPasta.set(pasta, []);
    modulosPorPasta.get(pasta).push(id.replace(/^\0/, "").split("?")[0]);
  }
  const copiados = [...modulosPorPasta].map(([pasta, modulos]) => {
    const destino = `${relative(raiz, pasta).replace(/\\/g, "/")}/`;
    const manifesto = lerManifesto(pasta, destino);
    for (const modulo of modulos) {
      const nome = relative(pasta, modulo).replace(/\\/g, "/");
      if (!Object.hasOwn(manifesto.arquivos, nome)) {
        throw new Error(
          `Licenças: ${nome} entra no bundle pela pasta copiada ${destino}, mas não está em "arquivos" de ${destino}${MANIFESTO_COPIADO}.`,
        );
      }
    }
    return {
      nome: manifesto.nome,
      versao: manifesto.versao,
      licenca: manifesto.licenca,
      pasta,
      copia: { origem: manifesto.origem, destino, arquivos: Object.keys(manifesto.arquivos) },
    };
  });
  return [...pacotes, ...copiados, ...ativosCopiados(raiz)].sort((a, b) => a.nome.localeCompare(b.nome) || a.versao.localeCompare(b.versao));
}

function textoDaLicenca({ nome, pasta }) {
  const arquivo = readdirSync(pasta).find((n) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(n));
  if (!arquivo) throw new Error(`A dependência ${nome} não traz arquivo de licença em ${pasta}.`);
  return normalizar(readFileSync(join(pasta, arquivo), "utf8")).trim();
}

function textoDaCopia({ origem, destino, arquivos }) {
  const lista = arquivos.map((arquivo) => `\`${arquivo}\``).join(", ");
  return `Copiado de ${origem} para \`${destino}\`: ${lista}.`;
}

/** Conteúdo completo de THIRD-PARTY-NOTICES.md. */
export async function gerarAvisos(raiz) {
  const partes = [
    "# Avisos de licença de terceiros",
    "",
    `Gerado por \`${COMANDO_GERAR}\` a partir dos pacotes e do código copiado que entram no bundle. Não edite à mão.`,
    "",
  ];
  for (const dependencia of await listarDependenciasDoBuild(raiz)) {
    partes.push(
      `## ${dependencia.nome} ${dependencia.versao}`,
      "",
      `Licença: ${dependencia.licenca}`,
      "",
      ...(dependencia.copia ? [textoDaCopia(dependencia.copia), ""] : []),
      "```text",
      textoDaLicenca(dependencia),
      "```",
      "",
    );
  }
  return partes.join("\n");
}

export async function conferirAvisos(raiz) {
  const caminho = join(raiz, ARQUIVO_AVISOS);
  if (!existsSync(caminho)) {
    return { ok: false, mensagem: `Licenças: ${ARQUIVO_AVISOS} não existe. Gere com \`${COMANDO_GERAR}\`.` };
  }
  if (normalizar(readFileSync(caminho, "utf8")) !== (await gerarAvisos(raiz))) {
    return {
      ok: false,
      mensagem: `Licenças: ${ARQUIVO_AVISOS} está desatualizado em relação às dependências. Regenere com \`${COMANDO_GERAR}\`.`,
    };
  }
  return { ok: true, mensagem: `Licenças: ${ARQUIVO_AVISOS} atualizado.` };
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const { values } = parseArgs({
    options: { gerar: { type: "boolean" }, conferir: { type: "boolean" }, raiz: { type: "string" } },
  });
  const raiz = resolve(values.raiz ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
  if (values.gerar) {
    writeFileSync(join(raiz, ARQUIVO_AVISOS), await gerarAvisos(raiz));
    console.log(`Licenças: ${ARQUIVO_AVISOS} gerado.`);
  } else if (values.conferir) {
    const resultado = await conferirAvisos(raiz);
    (resultado.ok ? console.log : console.error)(resultado.mensagem);
    process.exit(resultado.ok ? 0 : 1);
  } else {
    console.error("Use --gerar ou --conferir.");
    process.exit(2);
  }
}
