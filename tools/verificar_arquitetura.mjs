// Verificação de arquitetura por módulo, em todo o src/:
// 1. Pastas puras: todo arquivo dentro de uma pasta regras/ (em qualquer módulo)
//    e o contrato do núcleo (src/nucleo/contrato/) são JavaScript puro. Não
//    importam three nem pastas cena/, interface/ ou som/, não usam
//    document/window/self/globalThis e não fazem import dinâmico de caminho
//    calculado. As demais APIs do navegador (localStorage, navigator,
//    AudioContext...) são pegas pelo no-undef do ESLint, que não dá globais de
//    navegador a essas pastas (eslint.config.js).
// 2. Minijogos independentes: um arquivo de src/minijogos/<nome>/ não importa
//    outro minijogo nem nada do núcleo além de src/nucleo/contrato/.
// Uso: node tools/verificar_arquitetura.mjs [raiz]
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import * as espree from "espree";

// Pastas de tela e som: nenhuma pasta pura pode importar algo dentro delas.
const PASTAS_DE_TELA = new Set(["cena", "interface", "som"]);
const CONTRATO = "src/nucleo/contrato";
// globalThis e self dão acesso a tudo por propriedade (globalThis["document"]).
const GLOBAIS_PROIBIDOS = new Set(["document", "window", "self", "globalThis"]);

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

const dentroDe = (caminho, pasta) => caminho === pasta || caminho.startsWith(`${pasta}/`);
const paraPosix = (caminho) => caminho.split(sep).join("/");

/** Arquivo de pasta pura: dentro de uma pasta regras/ de src/ ou no contrato do núcleo. */
export function ehPuro(caminho) {
  const partes = caminho.split("/");
  return partes[0] === "src" && (partes.slice(1, -1).includes("regras") || dentroDe(caminho, CONTRATO));
}

/** Nome do minijogo dono do arquivo (src/minijogos/<nome>/...), ou null. */
function minijogoDe(caminho) {
  const partes = caminho.split("/");
  return partes[0] === "src" && partes[1] === "minijogos" && partes.length > 3 ? partes[2] : null;
}

/** Caminho do destino do import, relativo à raiz e com "/", ou null se for um pacote. */
function destinoDoImport(origem, arquivo, raiz) {
  // O Vite resolve "/src/..." a partir da raiz do projeto.
  if (origem.startsWith("/")) return paraPosix(relative(raiz, join(raiz, origem)));
  if (origem.startsWith(".")) return paraPosix(relative(raiz, resolve(dirname(arquivo), origem)));
  return null;
}

function motivosDoImport(origem, arquivo, caminho, raiz) {
  const motivos = [];
  const destino = destinoDoImport(origem, arquivo, raiz);
  if (ehPuro(caminho)) {
    if (origem === "three" || origem.startsWith("three/")) motivos.push(`importa "${origem}" (Three.js)`);
    const pasta = destino?.split("/").slice(0, -1).find((parte) => PASTAS_DE_TELA.has(parte));
    if (pasta) motivos.push(`importa "${origem}" (pasta ${pasta}/; regras e contrato são JavaScript puro)`);
  }
  const minijogo = minijogoDe(caminho);
  if (minijogo && destino) {
    const outro = minijogoDe(destino);
    if (outro && outro !== minijogo) motivos.push(`importa "${origem}" (outro minijogo: ${outro})`);
    if (dentroDe(destino, "src/nucleo") && !dentroDe(destino, CONTRATO)) {
      motivos.push(`importa "${origem}" (do núcleo, o minijogo só usa ${CONTRATO}/)`);
    }
  }
  return motivos;
}

function ehUsoDoGlobal(no, pai) {
  if (!pai) return true;
  if (pai.type === "MemberExpression" && pai.property === no && !pai.computed) return false;
  if (pai.type === "Property" && pai.key === no && !pai.computed && !pai.shorthand) return false;
  if (pai.type === "MethodDefinition" || pai.type === "PropertyDefinition") return pai.key !== no;
  return true;
}

function verificarArquivo(arquivo, raiz) {
  const caminho = paraPosix(relative(raiz, arquivo));
  const puro = ehPuro(caminho);
  const codigo = readFileSync(arquivo, "utf8");
  const ast = espree.parse(codigo, { ecmaVersion: "latest", sourceType: "module", loc: true });
  const violacoes = [];
  const registrar = (no, motivo) =>
    violacoes.push({
      arquivo: caminho,
      linha: no.loc.start.line,
      motivo,
    });

  percorrer(ast, null, (no, pai) => {
    const comOrigem = ["ImportDeclaration", "ExportNamedDeclaration", "ExportAllDeclaration", "ImportExpression"];
    if (comOrigem.includes(no.type) && no.source) {
      if (no.source.type === "Literal" && typeof no.source.value === "string") {
        for (const motivo of motivosDoImport(no.source.value, arquivo, caminho, raiz)) registrar(no, motivo);
      } else if (puro || minijogoDe(caminho)) {
        registrar(no, "usa import dinâmico com caminho calculado (não dá para conferir o destino)");
      }
    } else if (puro && no.type === "Identifier" && GLOBAIS_PROIBIDOS.has(no.name) && ehUsoDoGlobal(no, pai)) {
      registrar(no, `usa "${no.name}" (objeto global do navegador)`);
    }
  });
  return violacoes;
}

/** Lista as violações de arquitetura em todos os arquivos .js/.mjs de `raiz/src/`. */
export function verificarArquitetura(raiz) {
  return listarArquivos(join(raiz, "src")).flatMap((arquivo) => verificarArquivo(arquivo, raiz));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
  const violacoes = verificarArquitetura(raiz);
  if (violacoes.length > 0) {
    console.error(
      "Arquitetura: regras/ e o contrato são JavaScript puro (sem three, cena, interface, som ou objetos do navegador); " +
        "um minijogo não importa outro minijogo nem o núcleo fora do contrato.",
    );
    for (const v of violacoes) console.error(`  ${v.arquivo}:${v.linha} ${v.motivo}`);
    process.exit(1);
  }
  console.log("Arquitetura: regras/ e contrato puros; minijogos independentes.");
}
