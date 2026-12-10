// Verificação de arquitetura: src/regras/ é JavaScript puro.
// Não pode importar three, módulos de src/cena/, src/interface/ ou src/som/,
// nem usar document/window. Uso: node tools/verificar_arquitetura.mjs [raiz]
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import * as espree from "espree";

const PASTAS_PROIBIDAS = ["cena", "interface", "som"];
const GLOBAIS_PROIBIDOS = new Set(["document", "window"]);

function listarArquivos(pasta) {
  let entradas;
  try {
    entradas = readdirSync(pasta, { withFileTypes: true });
  } catch {
    return [];
  }
  return entradas.flatMap((entrada) => {
    const caminho = join(pasta, entrada.name);
    if (entrada.isDirectory()) return listarArquivos(caminho);
    return /\.(m?js)$/.test(entrada.name) ? [caminho] : [];
  });
}

function percorrer(no, pai, visitar) {
  if (!no || typeof no.type !== "string") return;
  visitar(no, pai);
  for (const [chave, valor] of Object.entries(no)) {
    if (chave === "parent") continue;
    if (Array.isArray(valor)) valor.forEach((filho) => percorrer(filho, no, visitar));
    else if (valor && typeof valor === "object") percorrer(valor, no, visitar);
  }
}

function motivoDoImport(origem, arquivo, raiz) {
  if (origem === "three" || origem.startsWith("three/")) return `importa "${origem}" (Three.js)`;
  if (!origem.startsWith(".")) return null;
  const destino = resolve(dirname(arquivo), origem);
  for (const pasta of PASTAS_PROIBIDAS) {
    const proibida = join(raiz, "src", pasta);
    if (destino === proibida || destino.startsWith(proibida + sep)) {
      return `importa "${origem}" (módulo de src/${pasta}/)`;
    }
  }
  return null;
}

function ehUsoDoGlobal(no, pai) {
  if (!pai) return true;
  if (pai.type === "MemberExpression" && pai.property === no && !pai.computed) return false;
  if (pai.type === "Property" && pai.key === no && !pai.computed && !pai.shorthand) return false;
  if (pai.type === "MethodDefinition" || pai.type === "PropertyDefinition") return pai.key !== no;
  return true;
}

function verificarArquivo(arquivo, raiz) {
  const codigo = readFileSync(arquivo, "utf8");
  const ast = espree.parse(codigo, { ecmaVersion: "latest", sourceType: "module", loc: true });
  const violacoes = [];
  const registrar = (no, motivo) =>
    violacoes.push({
      arquivo: relative(raiz, arquivo).split(sep).join("/"),
      linha: no.loc.start.line,
      motivo,
    });

  percorrer(ast, null, (no, pai) => {
    const comOrigem = ["ImportDeclaration", "ExportNamedDeclaration", "ExportAllDeclaration", "ImportExpression"];
    if (comOrigem.includes(no.type) && no.source?.type === "Literal" && typeof no.source.value === "string") {
      const motivo = motivoDoImport(no.source.value, arquivo, raiz);
      if (motivo) registrar(no, motivo);
    } else if (no.type === "Identifier" && GLOBAIS_PROIBIDOS.has(no.name) && ehUsoDoGlobal(no, pai)) {
      registrar(no, `usa "${no.name}" (DOM do navegador)`);
    } else if (
      no.type === "MemberExpression" &&
      no.object.type === "Identifier" &&
      no.object.name === "globalThis" &&
      !no.computed &&
      GLOBAIS_PROIBIDOS.has(no.property.name)
    ) {
      registrar(no, `usa "globalThis.${no.property.name}" (DOM do navegador)`);
    }
  });
  return violacoes;
}

/** Lista as violações de arquitetura em `raiz/src/regras/`. */
export function verificarArquitetura(raiz) {
  const pastaRegras = join(raiz, "src", "regras");
  return listarArquivos(pastaRegras).flatMap((arquivo) => verificarArquivo(arquivo, raiz));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
  const violacoes = verificarArquitetura(raiz);
  if (violacoes.length > 0) {
    console.error("Arquitetura: src/regras/ deve ser JavaScript puro (sem three, cena, interface, som ou DOM).");
    for (const v of violacoes) console.error(`  ${v.arquivo}:${v.linha} ${v.motivo}`);
    process.exit(1);
  }
  console.log("Arquitetura: src/regras/ sem dependência de three, cena, interface, som ou DOM.");
}
