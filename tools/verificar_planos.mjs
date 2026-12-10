// Gate dos planos: todo plano ativo tem critérios de aceite "dado, quando, então".
// Plano ativo é todo .md direto numa pasta planos/ (de qualquer módulo ou de
// docs/frentes/), fora de planos/concluidos/ e sem contar um README.md. Ele
// precisa da seção "## Critérios de aceite" com ao menos um item numerado, e
// cada item traz "dado" (ou dada, dados, dadas), "quando" e "então", nessa ordem,
// depois do título em negrito.
// Uso: node tools/verificar_planos.mjs [raiz]
import { readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { listarArquivosVersionados } from "./verificar_indice.mjs";

const FORMATO = '"dado, quando, então"';
// Palavras inteiras: "dados" conta, "dadoso" não; letras acentuadas contam como letra.
const palavra = (raiz) => new RegExp(`(?<!\\p{L})${raiz}(?!\\p{L})`, "iu");
const DADO = palavra("dad[oa]s?");
const QUANDO = palavra("quando");
const ENTAO = palavra("então");

/** Planos ativos entre os arquivos (caminhos com "/"). */
export function ehPlanoAtivo(arquivo) {
  const partes = arquivo.split("/");
  return partes.length >= 2 && partes.at(-2) === "planos" && arquivo.endsWith(".md") && partes.at(-1) !== "README.md";
}

/** Itens numerados da seção de critérios; cada item junta as linhas de continuação. */
function criterios(texto) {
  const linhas = texto.replace(/\r\n/g, "\n").split("\n");
  const inicio = linhas.findIndex((l) => /^##\s+Critérios de aceite\s*$/.test(l));
  if (inicio === -1) return null;
  const itens = [];
  let atual = null; // item que ainda recebe linhas de continuação
  for (const linha of linhas.slice(inicio + 1)) {
    if (/^#{1,2}\s/.test(linha)) break;
    const numerado = linha.match(/^(\d+)\.\s+(.*)$/);
    if (numerado) {
      atual = { numero: Number(numerado[1]), texto: numerado[2] };
      itens.push(atual);
    } else if (linha.trim() === "") {
      atual = null;
    } else if (atual) {
      atual.texto += ` ${linha.trim()}`;
    }
  }
  return itens;
}

/**
 * "dado", "quando" e "então" em ordem: cada palavra é procurada a partir do fim
 * da anterior, começando depois do título em negrito (**Título.**), que pode
 * conter qualquer uma delas.
 */
function temFormato(texto) {
  const titulo = texto.match(/^\s*\*\*.*?\*\*/);
  let posicao = titulo ? titulo[0].length : 0;
  for (const palavraProcurada of [DADO, QUANDO, ENTAO]) {
    const achada = texto.slice(posicao).match(palavraProcurada);
    if (!achada) return false;
    posicao += achada.index + achada[0].length;
  }
  return true;
}

/** Problemas dos planos ativos: { plano, mensagem }. */
export function verificarPlanos(raiz, arquivos = listarArquivosVersionados(raiz)) {
  const problemas = [];
  for (const plano of arquivos.filter(ehPlanoAtivo)) {
    const itens = criterios(readFileSync(join(raiz, plano), "utf8"));
    if (itens === null) {
      problemas.push({ plano, mensagem: `${plano}: falta a seção "## Critérios de aceite", com itens ${FORMATO}.` });
    } else if (itens.length === 0) {
      problemas.push({ plano, mensagem: `${plano}: a seção "## Critérios de aceite" não tem nenhum critério numerado (1., 2., ...).` });
    } else {
      for (const item of itens.filter((i) => !temFormato(i.texto))) {
        problemas.push({ plano, mensagem: `${plano}: o critério ${item.numero} não está no formato ${FORMATO}, nessa ordem.` });
      }
    }
  }
  return problemas;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const raiz = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
  const problemas = verificarPlanos(raiz);
  if (problemas.length > 0) {
    console.error(`Planos: todo plano ativo precisa de critérios de aceite ${FORMATO}.`);
    for (const p of problemas) console.error(`  ${p.mensagem}`);
    process.exit(1);
  }
  console.log(`Planos: todo plano ativo tem critérios de aceite ${FORMATO}.`);
}
