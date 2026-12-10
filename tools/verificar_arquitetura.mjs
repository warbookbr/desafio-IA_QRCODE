// Verificação de arquitetura por módulo, em todo o src/:
// 1. Pastas puras: todo arquivo dentro de uma pasta regras/ (em qualquer módulo)
//    e o contrato do núcleo (src/nucleo/contrato/) são JavaScript puro. Só
//    importam outra pasta pura, JSON ou um pacote de PACOTES_PERMITIDOS (hoje
//    nenhum; three nunca), não usam document/window/self/globalThis (salvo nome
//    declarado no próprio arquivo) e não fazem import de caminho calculado,
//    import.meta.glob nem new URL(..., import.meta.url). As demais APIs do navegador (localStorage, navigator,
//    AudioContext...) são pegas pelo no-undef do ESLint, que não dá globais de
//    navegador a essas pastas (eslint.config.js).
//    Pastas robos/ (os robôs e o eval de cada módulo, que o executor dos evals
//    roda no Node puro) seguem as mesmas regras e podem importar, além de
//    regras/, do contrato e de JSON, outra pasta robos/. Em pasta pura e em
//    robos/, import de JSON leva with { type: "json" }, que o Node exige.
// 2. Minijogos independentes: um arquivo de src/minijogos/<nome>/ não importa
//    outro minijogo (nem a pasta dele) nem nada do núcleo além de
//    src/nucleo/contrato/, e não usa import.meta.glob nem
//    new URL(..., import.meta.url), cujo destino não dá para conferir.
// 3. Gate de conteúdo só nos testes: src/conteudo/regras/gate_conteudo.js só é
//    importado por arquivos de uma pasta testes/ (os testes de cada módulo) ou
//    de tests/; a lista de marcas (marcas_barradas.js) e a busca de dado pessoal
//    (dados_pessoais.js), também pelo próprio gate. Assim a lista de marcas reais
//    não vai para o jogo publicado (revisão do PR #16, achado 7).
// Uso: node tools/verificar_arquitetura.mjs [raiz]
import { readdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import * as espree from "espree";

// Pastas de tela e som: citadas na mensagem quando uma pasta pura importa delas.
const PASTAS_DE_TELA = new Set(["cena", "interface", "som"]);
// Pacotes do npm que uma pasta pura pode importar. Acrescentar um exige motivo
// (o pacote não pode usar DOM nem APIs do navegador).
const PACOTES_PERMITIDOS = new Set([]);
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

const GATE_DE_CONTEUDO = "src/conteudo/regras/gate_conteudo.js";
// Arquivo que só os testes importam → quem mais pode importá-lo.
const SO_NOS_TESTES = new Map([
  [GATE_DE_CONTEUDO, new Set()],
  ["src/conteudo/regras/marcas_barradas.js", new Set([GATE_DE_CONTEUDO])],
  ["src/conteudo/regras/dados_pessoais.js", new Set([GATE_DE_CONTEUDO])],
]);

/** Arquivo de teste: dentro de uma pasta testes/ de src/ ou em tests/. */
export function ehTeste(caminho) {
  const partes = caminho.split("/");
  return partes[0] === "tests" || (partes[0] === "src" && partes.slice(1, -1).includes("testes"));
}

/** Arquivo de robôs: dentro de uma pasta robos/ de src/ (roda no Node, pelo executor dos evals). */
export function ehRobo(caminho) {
  const partes = caminho.split("/");
  return partes[0] === "src" && partes.slice(1, -1).includes("robos");
}

/** Arquivo que segue as regras de pasta pura: pasta pura ou robos/. */
const segueRegrasPuras = (caminho) => ehPuro(caminho) || ehRobo(caminho);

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

/** Minijogo de um destino de import, que pode ser a própria pasta (src/minijogos/<nome>). */
function minijogoDoDestino(destino) {
  const partes = destino.split("/");
  return partes[0] === "src" && partes[1] === "minijogos" && partes.length >= 3 && partes[2] !== "" ? partes[2] : null;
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
  if (segueRegrasPuras(caminho)) {
    const robo = !ehPuro(caminho);
    if (destino === null) {
      const pacote = origem.startsWith("@") ? origem.split("/").slice(0, 2).join("/") : origem.split("/")[0];
      if (pacote === "three") motivos.push(`importa "${origem}" (Three.js)`);
      else if (!PACOTES_PERMITIDOS.has(pacote)) {
        motivos.push(`importa o pacote "${origem}", fora da lista de pacotes permitidos em regras/, no contrato e em robos/`);
      }
    } else if (!ehPuro(destino) && !destino.endsWith(".json") && !(robo && ehRobo(destino))) {
      const pasta = destino.split("/").slice(0, -1).find((parte) => PASTAS_DE_TELA.has(parte));
      const onde = pasta ? `pasta ${pasta}/` : robo ? "arquivo fora de regras/, do contrato e de robos/" : "arquivo fora de regras/ e do contrato";
      const regra = robo ? "robos/ só importa regras/, o contrato, outra pasta robos/ ou JSON" : "regras e contrato só importam outra pasta regras/, o contrato ou JSON";
      motivos.push(`importa "${origem}" (${onde}; ${regra})`);
    }
  }
  if (destino && SO_NOS_TESTES.has(destino) && !ehTeste(caminho) && !SO_NOS_TESTES.get(destino).has(caminho)) {
    motivos.push(`importa "${origem}" (${destino} só é importado pelos testes, para a lista de marcas não ir para o jogo publicado)`);
  }
  const minijogo = minijogoDe(caminho);
  if (minijogo && destino) {
    const outro = minijogoDoDestino(destino);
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

/** Nomes declarados no arquivo (variáveis, parâmetros, funções, classes, imports). */
function nomesDeclarados(ast) {
  const nomes = new Set();
  const doPadrao = (padrao) => {
    if (!padrao) return;
    if (padrao.type === "Identifier") nomes.add(padrao.name);
    else if (padrao.type === "ObjectPattern") padrao.properties.forEach((p) => doPadrao(p.type === "RestElement" ? p : p.value));
    else if (padrao.type === "ArrayPattern") padrao.elements.forEach(doPadrao);
    else if (padrao.type === "RestElement") doPadrao(padrao.argument);
    else if (padrao.type === "AssignmentPattern") doPadrao(padrao.left);
  };
  percorrer(ast, null, (no) => {
    if (no.type === "VariableDeclarator") doPadrao(no.id);
    else if (/^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(no.type)) {
      doPadrao(no.id);
      no.params.forEach(doPadrao);
    } else if (no.type === "ClassDeclaration" || no.type === "ClassExpression") doPadrao(no.id);
    else if (no.type === "CatchClause") doPadrao(no.param);
    else if (/^Import(Default|Namespace)?Specifier$/.test(no.type)) doPadrao(no.local);
  });
  return nomes;
}

/** O nó de import ou export traz with { type: "json" }? (no import dinâmico, no segundo argumento) */
function temAtributoJson(no) {
  const ehTipoJson = (chave, valor) => (chave?.name ?? chave?.value) === "type" && valor?.type === "Literal" && valor.value === "json";
  if (no.type === "ImportExpression") {
    const com = no.options?.type === "ObjectExpression" ? no.options.properties.find((p) => (p.key?.name ?? p.key?.value) === "with") : null;
    return com?.value?.type === "ObjectExpression" && com.value.properties.some((p) => ehTipoJson(p.key, p.value));
  }
  return (no.attributes ?? []).some((a) => ehTipoJson(a.key, a.value));
}

const ehImportMeta = (no) => no?.type === "MetaProperty" && no.meta.name === "import" && no.property.name === "meta";

/** Motivo de import.meta.glob ou new URL(..., import.meta.url), ou null. */
function motivoDoImportMeta(no) {
  if (no.type === "MemberExpression" && ehImportMeta(no.object) && !no.computed && /^glob/.test(no.property.name)) {
    return "usa import.meta.glob (não dá para conferir o destino; importe cada arquivo pelo caminho)";
  }
  const urlDoModulo = (arg) => arg?.type === "MemberExpression" && ehImportMeta(arg.object) && arg.property.name === "url";
  if (no.type === "NewExpression" && no.callee.type === "Identifier" && no.callee.name === "URL" && urlDoModulo(no.arguments[1])) {
    return "usa new URL(..., import.meta.url) (não dá para conferir o destino; importe o arquivo pelo caminho)";
  }
  return null;
}

function verificarArquivo(arquivo, raiz) {
  const caminho = paraPosix(relative(raiz, arquivo));
  // Robôs seguem as mesmas regras das pastas puras (globais, import.meta, import calculado).
  const puro = segueRegrasPuras(caminho);
  const codigo = readFileSync(arquivo, "utf8");
  const ast = espree.parse(codigo, { ecmaVersion: "latest", sourceType: "module", loc: true });
  const locais = nomesDeclarados(ast);
  const vistas = new Set();
  const violacoes = [];
  const registrar = (no, motivo) => {
    const chave = `${no.loc.start.line} ${motivo}`;
    if (vistas.has(chave)) return;
    vistas.add(chave);
    violacoes.push({ arquivo: caminho, linha: no.loc.start.line, motivo });
  };

  percorrer(ast, null, (no, pai) => {
    const comOrigem = ["ImportDeclaration", "ExportNamedDeclaration", "ExportAllDeclaration", "ImportExpression"];
    if (comOrigem.includes(no.type) && no.source) {
      if (no.source.type === "Literal" && typeof no.source.value === "string") {
        for (const motivo of motivosDoImport(no.source.value, arquivo, caminho, raiz)) registrar(no, motivo);
        if (puro && /\.json$/i.test(no.source.value) && !temAtributoJson(no)) {
          registrar(no, `importa "${no.source.value}" sem with { type: "json" } (o Node exige o atributo; regras/, o contrato e robos/ rodam fora do Vite)`);
        }
      } else if (puro || minijogoDe(caminho)) {
        registrar(no, "usa import dinâmico com caminho calculado (não dá para conferir o destino)");
      }
    } else if (
      puro &&
      no.type === "Identifier" &&
      GLOBAIS_PROIBIDOS.has(no.name) &&
      !locais.has(no.name) &&
      ehUsoDoGlobal(no, pai)
    ) {
      registrar(no, `usa "${no.name}" (objeto global do navegador)`);
    } else if (puro || minijogoDe(caminho)) {
      const motivo = motivoDoImportMeta(no);
      if (motivo) registrar(no, motivo);
    }
  });
  return violacoes;
}

/** Lista as violações de arquitetura em todos os arquivos .js/.mjs de `raiz/src/`. */
export function verificarArquitetura(raiz) {
  return listarArquivos(join(raiz, "src")).flatMap((arquivo) => verificarArquivo(arquivo, raiz));
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const raiz = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
  const violacoes = verificarArquitetura(raiz);
  if (violacoes.length > 0) {
    console.error(
      "Arquitetura: regras/ e o contrato são JavaScript puro (sem three, cena, interface, som ou objetos do navegador); " +
        "um minijogo não importa outro minijogo nem o núcleo fora do contrato; o gate de conteúdo só é importado pelos testes.",
    );
    for (const v of violacoes) console.error(`  ${v.arquivo}:${v.linha} ${v.motivo}`);
    process.exit(1);
  }
  console.log("Arquitetura: regras/, contrato e robos/ puros; minijogos independentes; gate de conteúdo só nos testes.");
}
