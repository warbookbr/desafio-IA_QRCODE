// Revisão do PR #6, achado 6: a lista de marcas reais fica só no gate, que é
// importado só pelos testes; o formato e a validação dos produtos, dos preços,
// da cesta e dos textos educativos (com o tom), que os minijogos vão importar
// (e o build publica), não a carregam.
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const PASTA_REGRAS = resolve(dirname(fileURLToPath(import.meta.url)), "../regras");
const ARQUIVOS_DO_GATE = new Set(["marcas_barradas.js", "gate_conteudo.js", "dados_pessoais.js"]);

/** Arquivos de regras/ alcançados a partir de `arquivo`, seguindo os imports relativos. */
function alcancados(arquivo, vistos = new Set()) {
  if (vistos.has(arquivo)) return vistos;
  vistos.add(arquivo);
  const texto = readFileSync(join(PASTA_REGRAS, arquivo), "utf8");
  for (const [, caminho] of texto.matchAll(/(?:import|export)[^"']*?from\s*["']\.\/([^"']+)["']/g)) {
    alcancados(caminho, vistos);
  }
  return vistos;
}

describe("separação do gate", () => {
  it.each(["produtos.js", "normalizar.js", "precos.js", "cesta.js", "textos.js", "tom.js", "bens.js", "eventos.js", "resumo_dos_eventos.js", "catalogo.js"])("%s não importa a lista de marcas nem o gate", (arquivo) => {
    const importados = [...alcancados(arquivo)].filter((nome) => ARQUIVOS_DO_GATE.has(nome));
    expect(importados).toEqual([]);
  });

  it("o gate fica em regras/gate_conteudo.js e usa a lista de marcas", () => {
    expect(alcancados("gate_conteudo.js").has("marcas_barradas.js")).toBe(true);
  });
});
