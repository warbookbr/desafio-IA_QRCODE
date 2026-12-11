// Gate dos documentos:
// 1. todo link relativo de todo .md do repositório (fora de node_modules/)
//    aponta para um arquivo ou uma pasta que existe; endereços com esquema
//    (https:, mailto:) e âncoras na mesma página não são conferidos, e o que
//    está em bloco de código ou entre crases não é link;
// 2. a contagem "X de Y etapas" de cada linha do docs/ROADMAP.md bate com o
//    roadmap micro da frente (o link da última coluna): X é o número de etapas
//    com status "Concluída" (ou "Concluído") e Y o total de etapas da tabela.
// Uso: node tools/verificar_documentos.mjs [raiz]
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { listarArquivosVersionados } from "./verificar_indice.mjs";

const ROADMAP_MACRO = "docs/ROADMAP.md";

/** Linhas do texto sem o que está em bloco de código (a linha fica vazia) e sem trechos entre crases. */
function linhasSemCodigo(texto) {
  let cerca = null;
  return texto
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((linha) => {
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

/** Destinos dos links de uma linha: inline `[x](destino)`, imagem e definição de referência `[x]: destino`. */
function destinos(linha) {
  const achados = [];
  for (const [, dentro] of linha.matchAll(/\]\(\s*(<[^>]*>|[^)\s]+)(?:\s+"[^"]*")?\s*\)/g)) achados.push(dentro);
  const referencia = linha.match(/^\s{0,3}\[[^\]]+\]:\s*(<[^>]*>|\S+)/);
  if (referencia) achados.push(referencia[1]);
  return achados.map((d) => d.replace(/^<|>$/g, ""));
}

function ehExterno(destino) {
  return destino === "" || destino.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(destino) || destino.startsWith("//");
}

/** Problemas de links: { arquivo, linha, mensagem }. */
export function verificarLinks(raiz, arquivos = listarArquivosVersionados(raiz)) {
  const problemas = [];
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
        if (!existsSync(join(raiz, alvo))) {
          problemas.push({ arquivo, linha: i + 1, mensagem: `${arquivo}:${i + 1}: o link "${destino}" aponta para ${alvo}, que não existe.` });
        }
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
  return null;
}

/** Problemas da contagem de etapas do roadmap macro: { arquivo, linha, mensagem }. */
export function verificarRoadmap(raiz) {
  const problemas = [];
  const caminhoMacro = join(raiz, ROADMAP_MACRO);
  if (!existsSync(caminhoMacro)) return problemas;
  const linhas = readFileSync(caminhoMacro, "utf8").replace(/\r\n/g, "\n").split("\n");
  linhas.forEach((linha, i) => {
    if (!linha.trimStart().startsWith("|")) return;
    const contagem = linha.match(/(\d+) de (\d+) etapas?/);
    if (!contagem) return;
    const onde = `${ROADMAP_MACRO}:${i + 1}`;
    const partes = celulas(linha);
    const frente = partes[0];
    const link = partes.at(-1).match(/\]\(([^)#\s]+)/);
    const problema = (mensagem) => problemas.push({ arquivo: ROADMAP_MACRO, linha: i + 1, mensagem: `${onde}: ${frente}: ${mensagem}` });
    if (!link) return problema(`"${contagem[0]}" sem link para o roadmap micro na última coluna.`);
    const micro = posix.join(posix.dirname(ROADMAP_MACRO), link[1]);
    if (!existsSync(join(raiz, micro))) return problema(`o roadmap micro ${micro} não existe.`);
    const etapas = etapasDoMicro(readFileSync(join(raiz, micro), "utf8"));
    if (!etapas) return problema(`${micro} está sem tabela de etapas (colunas "Etapa" e "Status").`);
    const [, feitas, total] = contagem.map(Number);
    if (feitas !== etapas.concluidas) problema(`diz "${contagem[0]}", mas ${micro} tem ${etapas.concluidas} concluída(s).`);
    if (total !== etapas.total) problema(`diz "${contagem[0]}", mas ${micro} tem ${etapas.total} etapas.`);
  });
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
