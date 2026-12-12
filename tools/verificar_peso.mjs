// Limite de peso do código: soma o tamanho dos arquivos de dist/, menos a pasta
// modelos/ do topo (os GLB, que têm orçamento próprio em verificar:modelos e são
// baixados aos poucos), e falha se passar do limite de peso.config.json.
// Uso: node tools/verificar_peso.mjs [--pasta dist] [--limite bytes]
import { readFileSync, readdirSync, statSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Total em bytes de todos os arquivos da pasta, inclusive subpastas. */
export function medirPasta(pasta) {
  return readdirSync(pasta, { withFileTypes: true }).reduce((total, entrada) => {
    const caminho = join(pasta, entrada.name);
    return total + (entrada.isDirectory() ? medirPasta(caminho) : statSync(caminho).size);
  }, 0);
}

// Pasta do topo de dist/ que não conta: os modelos 3D (public/modelos/).
const FORA_DO_CODIGO = "modelos";

/** Total do código: a pasta sem a subpasta modelos/ do topo. */
function medirCodigo(pasta) {
  return readdirSync(pasta, { withFileTypes: true }).reduce((total, entrada) => {
    if (entrada.isDirectory() && entrada.name === FORA_DO_CODIGO) return total;
    const caminho = join(pasta, entrada.name);
    return total + (entrada.isDirectory() ? medirPasta(caminho) : statSync(caminho).size);
  }, 0);
}

const emKb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

export function verificarPeso(pasta, limiteBytes) {
  if (!Number.isInteger(limiteBytes) || limiteBytes <= 0) {
    return {
      ok: false,
      mensagem: `Peso: o limite precisa ser um inteiro positivo de bytes; recebi ${String(limiteBytes)}. Veja limiteBytes em peso.config.json.`,
    };
  }
  let total;
  try {
    total = medirCodigo(pasta);
  } catch {
    return { ok: false, mensagem: `Peso: a pasta ${pasta} não existe. Rode \`npm run build\` antes.` };
  }
  const resumo = `código (sem modelos/) ${total} bytes (${emKb(total)}); limite ${limiteBytes} bytes (${emKb(limiteBytes)})`;
  if (total > limiteBytes) {
    return { ok: false, total, mensagem: `Peso: o build passou do limite: ${resumo}. Veja peso.config.json.` };
  }
  return { ok: true, total, mensagem: `Peso: ${resumo}.` };
}

/**
 * O arquivo principal do pacote (assets/index-*.js, o que abre antes do 3D)
 * contra o limite próprio dele (limitePrincipalBytes em peso.config.json).
 */
export function verificarPrincipal(pasta, limiteBytes) {
  let arquivos;
  try {
    arquivos = readdirSync(join(pasta, "assets")).filter((nome) => /^index-.*\.js$/.test(nome));
  } catch {
    arquivos = [];
  }
  if (arquivos.length === 0) return { ok: false, mensagem: `Peso: não achei o arquivo principal (assets/index-*.js) em ${pasta}. Rode \`npm run build\` antes.` };
  const total = arquivos.reduce((soma, nome) => soma + statSync(join(pasta, "assets", nome)).size, 0);
  const resumo = `pacote principal sem 3D (${arquivos.join(", ")}) ${total} bytes (${emKb(total)}); limite ${limiteBytes} bytes (${emKb(limiteBytes)})`;
  if (total > limiteBytes) return { ok: false, total, mensagem: `Peso: ${resumo}. Veja limitePrincipalBytes em peso.config.json.` };
  return { ok: true, total, mensagem: `Peso: ${resumo}.` };
}

export function lerLimiteDoPrincipal() {
  return JSON.parse(readFileSync(join(RAIZ, "peso.config.json"), "utf8")).limitePrincipalBytes;
}

export function lerLimite() {
  return JSON.parse(readFileSync(join(RAIZ, "peso.config.json"), "utf8")).limiteBytes;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const { values } = parseArgs({ options: { pasta: { type: "string" }, limite: { type: "string" } } });
  const pasta = resolve(values.pasta ?? join(RAIZ, "dist"));
  const limite = values.limite ? Number(values.limite) : lerLimite();
  const resultados = [verificarPeso(pasta, limite), verificarPrincipal(pasta, lerLimiteDoPrincipal())];
  for (const r of resultados) (r.ok ? console.log : console.error)(r.mensagem);
  process.exit(resultados.every((r) => r.ok) ? 0 : 1);
}
