// Gate dos documentos:
// 1. todo link relativo de todo .md do repositório (fora de node_modules/)
//    aponta para um arquivo versionado (git ls-files, sem os ignorados) ou
//    para uma pasta com arquivo versionado; vale para [x](destino), com título
//    entre aspas duplas, simples ou parênteses, imagem, definição de
//    referência e <a href>; endereços com esquema (https:, mailto:) e âncoras
//    na mesma página não são conferidos; o que está em bloco de código (cerca
//    ou recuo), entre crases ou em comentário HTML não é link, e nota de
//    rodapé ([^1]) não é link;
// 2. toda linha da tabela "## Frentes" do docs/ROADMAP.md diz "X de Y etapas"
//    na coluna Progresso, e a contagem bate com o roadmap micro da frente (o
//    link da última coluna): X é o número de etapas com status "Concluída"
//    (ou "Concluído") e Y o total de etapas da tabela; um plano sem tabela de
//    etapas conta como 1 etapa, concluída se diz "**Status:** Concluído".
// Uso: node tools/verificar_documentos.mjs [raiz]
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { listarArquivosVersionados } from "./verificar_indice.mjs";

const ROADMAP_MACRO = "docs/ROADMAP.md";

const ITEM_DE_LISTA = /^\s{0,3}([-*+]|\d+[.)])\s/;

/** Linhas do texto sem o que está em bloco de código ou comentário HTML (a linha fica vazia) e sem trechos entre crases. */
function linhasSemCodigo(texto) {
  let cerca = null;
  let emLista = false;
  let anteriorVaziaOuCodigo = true;
  const semComentarios = texto.replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, " "));
  return semComentarios
    .split("\n")
    .map((linha) => {
      const vazia = linha.trim() === "";
      if (!cerca && !vazia) {
        const recuo = linha.match(/^( {4,}|\t)/);
        if (recuo && anteriorVaziaOuCodigo && !emLista) return "";
        if (!recuo && !/^\s/.test(linha)) emLista = ITEM_DE_LISTA.test(linha);
        else if (ITEM_DE_LISTA.test(linha)) emLista = true;
      }
      anteriorVaziaOuCodigo = vazia;
      const abre = linha.match(/^\s*(`{3,}|~{3,})/);
      if (cerca) {
        if (abre && abre[1][0] === cerca[0] && abre[1].length >= cerca.length) cerca = null;
        return "";
      }
      if (abre) {
        cerca = abre[1];
        return "";
      }
      return linha.replace(/(`+)[\s\S]*?\1/g, "");
    });
}

const DESTINO = String.raw`(<[^>\n]*>|(?:[^()\s]|\([^()\s]*\))+)`;
const TITULO = String.raw`(?:\s+(?:"[^"]*"|'[^']*'|\([^()]*\)))?`;
const LINK_INLINE = new RegExp(String.raw`\]\(\s*${DESTINO}${TITULO}\s*\)`, "g");

/** Destinos dos links de uma linha: inline `[x](destino)`, imagem, definição de referência `[x]: destino` e `<a href>`. */
function destinos(linha) {
  const achados = [];
  for (const [, dentro] of linha.matchAll(LINK_INLINE)) achados.push(dentro);
  const referencia = linha.match(/^\s{0,3}\[(?!\^)[^\]]+\]:\s*(<[^>]*>|\S+)/);
  if (referencia) achados.push(referencia[1]);
  for (const [, , dentro] of linha.matchAll(/<a\s[^>]*?\bhref\s*=\s*(["'])(.*?)\1/gi)) achados.push(dentro);
  return achados.map((d) => d.replace(/^<|>$/g, ""));
}

function ehExterno(destino) {
  return destino === "" || destino.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(destino) || destino.startsWith("//");
}

/** Problemas de links: { arquivo, linha, mensagem }. */
export function verificarLinks(raiz, arquivos = listarArquivosVersionados(raiz)) {
  const problemas = [];
  const versionados = new Set(arquivos);
  const pastas = new Set(arquivos.flatMap((a) => a.split("/").slice(0, -1).map((_, i, partes) => partes.slice(0, i + 1).join("/"))));
  const documentos = arquivos.filter((a) => a.endsWith(".md") && !a.split("/").includes("node_modules"));
  for (const arquivo of documentos) {
    const linhas = linhasSemCodigo(readFileSync(join(raiz, arquivo), "utf8"));
    linhas.forEach((linha, i) => {
      for (const destino of destinos(linha)) {
        if (ehExterno(destino)) continue;
        let caminho = destino.split("#")[0].split("?")[0];
        try {
          caminho = decodeURIComponent(caminho);
        } catch {
          // Codificação inválida: confere o texto como está.
        }
        const alvo = caminho.startsWith("/") ? posix.normalize(caminho.slice(1)) : posix.join(posix.dirname(arquivo), caminho);
        const limpo = alvo.replace(/\/+$/, "") || ".";
        if (versionados.has(limpo) || pastas.has(limpo) || limpo === ".") continue;
        const motivo = existsSync(join(raiz, alvo)) ? "que está fora do git (ignorado)" : "que não existe";
        problemas.push({ arquivo, linha: i + 1, mensagem: `${arquivo}:${i + 1}: o link "${destino}" aponta para ${alvo}, ${motivo}.` });
      }
    });
  }
  return problemas;
}

/** Células de uma linha de tabela em Markdown. */
const celulas = (linha) => linha.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

/** Etapas de um roadmap micro: a primeira tabela com colunas "Etapa" e "Status". */
function etapasDoMicro(texto) {
  const linhas = texto.replace(/\r\n/g, "\n").split("\n");
  for (let i = 0; i < linhas.length; i++) {
    if (!linhas[i].trimStart().startsWith("|")) continue;
    const cabecalho = celulas(linhas[i]);
    const colunaStatus = cabecalho.indexOf("Status");
    if (cabecalho[0] !== "Etapa" || colunaStatus === -1) continue;
    const etapas = [];
    for (const linha of linhas.slice(i + 2)) {
      if (!linha.trimStart().startsWith("|")) break;
      etapas.push(celulas(linha)[colunaStatus] ?? "");
    }
    return { total: etapas.length, concluidas: etapas.filter((s) => /^Concluíd[ao]\b/u.test(s)).length };
  }
  const status = texto.match(/^\*\*Status:\*\*\s*(.+)$/mu);
  if (status) return { total: 1, concluidas: /^Concluíd[ao]\b/u.test(status[1]) ? 1 : 0 };
  return null;
}

/** Problemas da contagem de etapas do roadmap macro: { arquivo, linha, mensagem }. */
export function verificarRoadmap(raiz) {
  const problemas = [];
  const caminhoMacro = join(raiz, ROADMAP_MACRO);
  if (!existsSync(caminhoMacro)) return problemas;
  const linhas = readFileSync(caminhoMacro, "utf8").replace(/\r\n/g, "\n").split("\n");
  const inicio = linhas.findIndex((l) => /^##\s+Frentes\s*$/.test(l));
  if (inicio === -1) return [{ arquivo: ROADMAP_MACRO, linha: 1, mensagem: `${ROADMAP_MACRO}: falta a seção "## Frentes".` }];
  let colunaProgresso = -1;
  let dentro = false;
  for (let i = inicio + 1; i < linhas.length; i++) {
    const linha = linhas[i];
    if (/^##\s/.test(linha)) break;
    if (!linha.trimStart().startsWith("|")) {
      if (dentro) break;
      continue;
    }
    const partes = celulas(linha);
    if (!dentro) {
      dentro = true;
      colunaProgresso = partes.indexOf("Progresso");
      continue;
    }
    if (partes.every((c) => /^:?-+:?$/.test(c))) continue;
    const onde = `${ROADMAP_MACRO}:${i + 1}`;
    const frente = partes[0];
    const progresso = partes[colunaProgresso] ?? "";
    const contagem = progresso.match(/^(\d+) de (\d+) etapas?$/);
    if (!contagem) {
      problemas.push({ arquivo: ROADMAP_MACRO, linha: i + 1, mensagem: `${onde}: ${frente}: o progresso "${progresso}" não está no formato "X de Y etapas".` });
      continue;
    }
    const link = partes.at(-1).match(/\]\(([^)#\s]+)/);
    const problema = (mensagem) => problemas.push({ arquivo: ROADMAP_MACRO, linha: i + 1, mensagem: `${onde}: ${frente}: ${mensagem}` });
    if (!link) {
      problema(`"${contagem[0]}" sem link para o roadmap micro na última coluna.`);
      continue;
    }
    const micro = posix.join(posix.dirname(ROADMAP_MACRO), link[1]);
    if (!existsSync(join(raiz, micro))) {
      problema(`o roadmap micro ${micro} não existe.`);
      continue;
    }
    const etapas = etapasDoMicro(readFileSync(join(raiz, micro), "utf8"));
    if (!etapas) {
      problema(`${micro} está sem tabela de etapas (colunas "Etapa" e "Status").`);
      continue;
    }
    const [, feitas, total] = contagem.map(Number);
    if (feitas !== etapas.concluidas) problema(`diz "${contagem[0]}", mas ${micro} tem ${etapas.concluidas} concluída(s).`);
    if (total !== etapas.total) problema(`diz "${contagem[0]}", mas ${micro} tem ${etapas.total} etapas.`);
  }
  return problemas;
}

/** Todos os problemas do gate. */
export function verificarDocumentos(raiz, arquivos = listarArquivosVersionados(raiz)) {
  return [...verificarLinks(raiz, arquivos), ...verificarRoadmap(raiz)];
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const raiz = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
  const problemas = verificarDocumentos(raiz);
  if (problemas.length > 0) {
    console.error("Documentos: links relativos e progresso do roadmap macro precisam bater.");
    for (const p of problemas) console.error(`  ${p.mensagem}`);
    process.exit(1);
  }
  console.log("Documentos: todo link relativo existe e o progresso do roadmap macro bate com os roadmaps micro.");
}
