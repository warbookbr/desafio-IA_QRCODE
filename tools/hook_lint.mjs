// Hook PostToolUse do Claude Code: depois de cada Edit/Write, roda o ESLint só
// no arquivo .js/.mjs editado e devolve o resultado ao agente.
// Lê do stdin o JSON que o Claude Code manda (tool_input.file_path).
import { existsSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");

async function lerEntrada() {
  let texto = "";
  for await (const pedaco of process.stdin) texto += pedaco;
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

function responder(objeto) {
  process.stdout.write(`${JSON.stringify(objeto)}\n`);
}

function dentroDoRepositorio(nome) {
  return nome !== "" && !nome.startsWith("..") && !isAbsolute(nome);
}

async function lintar(arquivo, nome) {
  const eslint = new ESLint({ cwd: RAIZ });
  if (await eslint.isPathIgnored(arquivo)) return;
  const resultados = await eslint.lintFiles([arquivo]);
  const problemas = resultados.reduce((total, r) => total + r.errorCount + r.warningCount, 0);
  if (problemas > 0) {
    const relatorio = await (await eslint.loadFormatter("stylish")).format(resultados);
    responder({
      decision: "block",
      reason: `ESLint encontrou ${problemas} problema(s) em ${nome}. Corrija:\n${relatorio}`,
    });
  } else {
    responder({
      hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: `ESLint: ${nome} sem problemas.` },
    });
  }
}

const entrada = await lerEntrada();
const caminho = entrada?.tool_input?.file_path;
if (typeof caminho === "string" && /\.m?js$/.test(caminho)) {
  const arquivo = resolve(entrada.cwd ?? RAIZ, caminho);
  const nome = relative(RAIZ, arquivo);
  // Fora do repositório (ou em outra unidade no Windows) ou apagado: nada a fazer.
  if (dentroDoRepositorio(nome) && existsSync(arquivo) && statSync(arquivo).isFile()) {
    try {
      await lintar(arquivo, nome);
    } catch (erro) {
      // Mensagem curta, sem pilha: o agente não deve tratar isso como erro da edição.
      const motivo = String(erro?.message ?? erro).split("\n")[0];
      responder({
        hookSpecificOutput: {
          hookEventName: "PostToolUse",
          additionalContext: `Hook de lint: o ESLint não rodou em ${nome} (${motivo}).`,
        },
      });
    }
  }
}
