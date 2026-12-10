// Avisos de licença de terceiros: gera e confere THIRD-PARTY-NOTICES.md a partir
// dos pacotes de node_modules que entram de fato no bundle. Faz um build do Vite
// em memória (sem escrever em dist/) e lê os módulos de cada chunk.
// Uso: node tools/licencas.mjs --gerar | --conferir [--raiz pasta]
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { build } from "vite";

export const ARQUIVO_AVISOS = "THIRD-PARTY-NOTICES.md";
const COMANDO_GERAR = "npm run licencas:gerar";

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

/** Pacotes de terceiros que entraram no bundle, em ordem alfabética. */
export async function listarDependenciasDoBuild(raiz) {
  const pastas = new Set((await modulosDoBundle(raiz)).map(pastaDoPacote).filter(Boolean));
  return [...pastas]
    .map((pasta) => {
      const pacote = lerJson(join(pasta, "package.json"));
      return { nome: pacote.name, versao: pacote.version, licenca: pacote.license ?? "desconhecida", pasta };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome) || a.versao.localeCompare(b.versao));
}

function textoDaLicenca({ nome, pasta }) {
  const arquivo = readdirSync(pasta).find((n) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(n));
  if (!arquivo) throw new Error(`A dependência ${nome} não traz arquivo de licença em ${pasta}.`);
  return normalizar(readFileSync(join(pasta, arquivo), "utf8")).trim();
}

/** Conteúdo completo de THIRD-PARTY-NOTICES.md. */
export async function gerarAvisos(raiz) {
  const partes = [
    "# Avisos de licença de terceiros",
    "",
    `Gerado por \`${COMANDO_GERAR}\` a partir dos pacotes que entram no bundle. Não edite à mão.`,
    "",
  ];
  for (const dependencia of await listarDependenciasDoBuild(raiz)) {
    partes.push(
      `## ${dependencia.nome} ${dependencia.versao}`,
      "",
      `Licença: ${dependencia.licenca}`,
      "",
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

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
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
