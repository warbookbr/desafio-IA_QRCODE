// Avisos de licença de terceiros: gera e confere THIRD-PARTY-NOTICES.md a partir
// das dependências de produção (as que vão no build) e das suas transitivas.
// Uso: node tools/licencas.mjs --gerar | --conferir [--raiz pasta]
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

export const ARQUIVO_AVISOS = "THIRD-PARTY-NOTICES.md";
const COMANDO_GERAR = "npm run licencas:gerar";

const lerJson = (caminho) => JSON.parse(readFileSync(caminho, "utf8"));
const normalizar = (texto) => texto.replace(/\r\n/g, "\n");

/** Dependências de produção e transitivas, em ordem alfabética. */
export function listarDependenciasDoBuild(raiz) {
  const encontradas = new Map();
  const pendentes = Object.keys(lerJson(join(raiz, "package.json")).dependencies ?? {});
  while (pendentes.length > 0) {
    const nome = pendentes.shift();
    if (encontradas.has(nome)) continue;
    const pasta = join(raiz, "node_modules", nome);
    const pacote = lerJson(join(pasta, "package.json"));
    encontradas.set(nome, { nome, versao: pacote.version, licenca: pacote.license ?? "desconhecida", pasta });
    pendentes.push(...Object.keys(pacote.dependencies ?? {}));
  }
  return [...encontradas.values()].sort((a, b) => a.nome.localeCompare(b.nome));
}

function textoDaLicenca({ nome, pasta }) {
  const arquivo = readdirSync(pasta).find((n) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(n));
  if (!arquivo) throw new Error(`A dependência ${nome} não traz arquivo de licença em ${pasta}.`);
  return normalizar(readFileSync(join(pasta, arquivo), "utf8")).trim();
}

/** Conteúdo completo de THIRD-PARTY-NOTICES.md. */
export function gerarAvisos(raiz) {
  const partes = [
    "# Avisos de licença de terceiros",
    "",
    `Gerado por \`${COMANDO_GERAR}\` a partir das dependências que vão no build. Não edite à mão.`,
    "",
  ];
  for (const dependencia of listarDependenciasDoBuild(raiz)) {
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

export function conferirAvisos(raiz) {
  const caminho = join(raiz, ARQUIVO_AVISOS);
  if (!existsSync(caminho)) {
    return { ok: false, mensagem: `Licenças: ${ARQUIVO_AVISOS} não existe. Gere com \`${COMANDO_GERAR}\`.` };
  }
  if (normalizar(readFileSync(caminho, "utf8")) !== gerarAvisos(raiz)) {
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
    writeFileSync(join(raiz, ARQUIVO_AVISOS), gerarAvisos(raiz));
    console.log(`Licenças: ${ARQUIVO_AVISOS} gerado.`);
  } else if (values.conferir) {
    const resultado = conferirAvisos(raiz);
    (resultado.ok ? console.log : console.error)(resultado.mensagem);
    process.exit(resultado.ok ? 0 : 1);
  } else {
    console.error("Use --gerar ou --conferir.");
    process.exit(2);
  }
}
