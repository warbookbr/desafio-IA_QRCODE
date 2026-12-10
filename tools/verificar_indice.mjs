// Gate do índice: todo arquivo versionado tem dono num índice.
//
// Regras (documentadas no INDEX.md, seção "Como o índice funciona"):
// 1. Arquivos conferidos: os do git (`git ls-files`) mais os novos ainda não
//    adicionados que o .gitignore não tira.
// 2. Módulo é toda pasta dentro de src/ que tem README.md e não está dentro de
//    uma pasta de apoio (PASTAS_DE_APOIO: planos/, testes/, dados/...); lá, o
//    README.md é só um documento. O dono de um arquivo é o README.md do módulo
//    mais fundo que o contém; fora de módulo, o INDEX.md.
// 3. Um arquivo está listado quando a primeira coluna de uma tabela do índice
//    dono traz, entre crases, o caminho dele ou de uma pasta que o contém
//    (terminada em "/"). No README do módulo, o caminho é relativo à pasta do
//    módulo e só contam as tabelas da seção "## Arquivos"; no INDEX.md, contam
//    todas as tabelas e o caminho parte da raiz.
// 4. Todo módulo tem uma linha no INDEX.md (a pasta, terminada em "/").
// 5. Toda entrada da primeira coluna aponta para algo que existe.
// Uso: node tools/verificar_indice.mjs [raiz]
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const INDICE_RAIZ = "INDEX.md";
// Pastas de apoio de um módulo: um README.md dentro delas não cria módulo novo.
export const PASTAS_DE_APOIO = new Set([
  "planos",
  "concluidos",
  "testes",
  "dados",
  "robos",
  "regras",
  "cena",
  "interface",
  "contrato",
]);

/** Pasta (terminada em "/") do módulo cujo README.md é `arquivo`, ou null. */
function moduloDoReadme(arquivo) {
  const partes = arquivo.split("/");
  if (partes[0] !== "src" || partes.at(-1) !== "README.md" || partes.length < 3) return null;
  if (partes.slice(1, -1).some((parte) => PASTAS_DE_APOIO.has(parte))) return null;
  return `${partes.slice(0, -1).join("/")}/`;
}

/** Arquivos versionados e novos (não ignorados), com "/" e relativos à raiz. */
export function listarArquivosVersionados(raiz) {
  const saida = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], {
    cwd: raiz,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const arquivos = saida.split("\0").filter((arquivo) => arquivo !== "" && existsSync(join(raiz, arquivo)));
  return [...new Set(arquivos)].sort();
}

/** Entradas (trechos entre crases) da primeira coluna das tabelas do texto. */
function entradasDasTabelas(texto, { soSecaoArquivos }) {
  const entradas = [];
  let dentro = !soSecaoArquivos;
  for (const linha of texto.replace(/\r\n/g, "\n").split("\n")) {
    if (soSecaoArquivos && /^##\s/.test(linha)) dentro = /^##\s+Arquivos\s*$/.test(linha);
    if (!dentro || !linha.trimStart().startsWith("|")) continue;
    const primeira = linha.trim().slice(1).split("|")[0];
    for (const [, entrada] of primeira.matchAll(/`([^`]+)`/g)) entradas.push(entrada.trim());
  }
  return entradas;
}

function cobre(entrada, arquivo) {
  return entrada.endsWith("/") ? arquivo.startsWith(entrada) : arquivo === entrada;
}

/**
 * Lista os problemas do índice: { arquivo, indice, mensagem }.
 * `arquivos` (opcional) substitui a lista do git.
 */
export function verificarIndice(raiz, arquivos = listarArquivosVersionados(raiz)) {
  const problemas = [];
  const modulos = arquivos.map(moduloDoReadme).filter(Boolean);

  const indices = [{ caminho: INDICE_RAIZ, base: "", soSecaoArquivos: false }].concat(
    modulos.map((modulo) => ({ caminho: `${modulo}README.md`, base: modulo, soSecaoArquivos: true })),
  );
  const entradas = new Map();
  for (const indice of indices) {
    const completo = join(raiz, indice.caminho);
    const texto = existsSync(completo) ? readFileSync(completo, "utf8") : "";
    if (!existsSync(completo)) {
      problemas.push({ arquivo: indice.caminho, indice: indice.caminho, mensagem: `${indice.caminho} não existe.` });
    }
    const lista = entradasDasTabelas(texto, indice).map((entrada) => indice.base + entrada);
    entradas.set(indice.caminho, lista);
    for (const entrada of lista) {
      if (!arquivos.some((arquivo) => cobre(entrada, arquivo))) {
        problemas.push({
          arquivo: entrada,
          indice: indice.caminho,
          mensagem: `${indice.caminho} lista ${entrada}, que não existe. Corrija ou apague a linha.`,
        });
      }
    }
  }

  const donoDe = (arquivo) => {
    const modulo = modulos.filter((m) => arquivo.startsWith(m)).sort((a, b) => b.length - a.length)[0];
    return modulo ? `${modulo}README.md` : INDICE_RAIZ;
  };

  for (const arquivo of arquivos) {
    const dono = donoDe(arquivo);
    if (!entradas.get(dono).some((entrada) => cobre(entrada, arquivo))) {
      const onde = dono === INDICE_RAIZ ? "no INDEX.md da raiz" : `no subíndice do módulo, ${dono} (seção "## Arquivos")`;
      problemas.push({
        arquivo,
        indice: dono,
        mensagem: `${arquivo} não aparece em nenhum índice: acrescente uma linha ${onde}.`,
      });
    }
  }

  for (const modulo of modulos) {
    if (!entradas.get(INDICE_RAIZ).includes(modulo)) {
      problemas.push({
        arquivo: modulo,
        indice: INDICE_RAIZ,
        mensagem: `o módulo ${modulo} não tem linha no INDEX.md: acrescente \`${modulo}\` na tabela de módulos.`,
      });
    }
  }
  return problemas;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const raiz = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
  const problemas = verificarIndice(raiz);
  if (problemas.length > 0) {
    console.error("Índice: todo arquivo versionado precisa aparecer no README.md do seu módulo ou no INDEX.md.");
    for (const p of problemas) console.error(`  ${p.mensagem}`);
    process.exit(1);
  }
  console.log("Índice: todo arquivo versionado está no README.md do seu módulo ou no INDEX.md.");
}
