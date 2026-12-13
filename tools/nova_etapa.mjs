// Gera um novo plano de etapa já no formato exigido pelo gate `verificar:planos`.
// Uso: node tools/nova_etapa.mjs <pasta-da-frente> <etapa> <slug> [titulo]
// Exemplo: node tools/nova_etapa.mjs src/minijogos/ferias 1 prototipo "Protótipo das férias"
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function montarPlano({ frente, etapa, titulo }) {
  return [
    `# Plano: ${frente}, etapa ${etapa}: ${titulo}`,
    "",
    "**Status:** Em andamento",
    `**Frente:** ${frente} · **Etapa:** ${etapa}`,
    "",
    "## Objetivo",
    "",
    "Descrever o objetivo desta etapa.",
    "",
    "## Critérios de aceite",
    "",
    "1. **Critério inicial.** Dado o estado inicial, quando a ação ocorre, então o resultado esperado é verificado.",
    "",
    "## Como fazer",
    "",
    "- Escrever o teste que falha primeiro.",
    "- Implementar nas pastas corretas (`regras/`, `cena/`, `interface/`).",
    "- Atualizar o `README.md` do módulo e rodar `npm run gates`.",
    "",
    "## Pronto quando",
    "",
    "- [ ] Cada critério de aceite tem teste ou eval.",
    "- [ ] Gates passando.",
    "",
  ].join("\n");
}

export function criarPlanoDeEtapa({ raiz, pastaFrente, etapa, slug, titulo, data }) {
  if (!pastaFrente || !etapa || !slug) {
    throw new Error("Uso: node tools/nova_etapa.mjs <pasta-da-frente> <etapa> <slug> [titulo]");
  }
  const dia = data ?? new Date().toISOString().slice(0, 10);
  const pastaPlanos = join(raiz, pastaFrente, "planos");
  const nomeArquivo = `${dia}_etapa-${etapa}_${slug}.md`;
  const destino = join(pastaPlanos, nomeArquivo);

  if (existsSync(destino)) {
    throw new Error(`Plano já existe: ${destino}`);
  }

  mkdirSync(pastaPlanos, { recursive: true });
  const frente = basename(pastaFrente);
  const conteudo = montarPlano({ frente, etapa, titulo: titulo || slug });
  writeFileSync(destino, conteudo, "utf8");
  return destino;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , pastaFrente, etapa, slug, ...resto] = process.argv;
  try {
    const destino = criarPlanoDeEtapa({
      raiz: process.cwd(),
      pastaFrente,
      etapa,
      slug,
      titulo: resto.join(" "),
    });
    console.log(`Plano criado em: ${destino}`);
  } catch (erro) {
    console.error(erro.message);
    process.exit(1);
  }
}
