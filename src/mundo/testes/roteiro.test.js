// Roteiro provisório do ano 1 e preços da casa (mundo 2a.1, critério 7).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import catalogo from "../../conteudo/dados/bens.json" with { type: "json" };
import { criarPartida } from "../../nucleo/regras/partida.js";
import { OBJETOS_COM_PRECO, precoDoNivel } from "../regras/precos.js";
import { ROTEIRO_DO_ANO_1 } from "../regras/roteiro.js";

const CSV = readFileSync(new URL("../../../docs/decisoes/004_anexos/roteiro_ano1.csv", import.meta.url), "utf8");

/** Linhas do CSV do anexo (o campo entre aspas pode ter vírgula). */
function linhasDoCsv() {
  const [cabeca, ...linhas] = CSV.trim().split("\n");
  const colunas = cabeca.split(",");
  return linhas.map((linha) => {
    const campos = linha.match(/("([^"]*)"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, ""));
    return Object.fromEntries(colunas.map((c, i) => [c, campos[i] ?? ""]));
  });
}

describe("roteiro provisório do ano 1", () => {
  const linhas = linhasDoCsv();

  it("tem 12 meses de 4 semanas, com a tarefa de cada semana igual ao anexo", () => {
    expect(ROTEIRO_DO_ANO_1.meses).toHaveLength(12);
    for (const linha of linhas) {
      const mes = ROTEIRO_DO_ANO_1.meses[Number(linha.mes) - 1];
      expect(mes.tarefas).toHaveLength(4);
      expect(linha.tarefa.startsWith(mes.tarefas[Number(linha.semana) - 1])).toBe(true);
    }
  });

  it("a oferta de cada mês é a do anexo, no máximo uma por mês", () => {
    for (const linha of linhas.filter((l) => l.semana === "1")) {
      const id = linha.compras_do_mes.match(/(?:boa|ruim): (\w+)/)?.[1] ?? null;
      const oferta = ROTEIRO_DO_ANO_1.meses[Number(linha.mes) - 1].oferta;
      expect(oferta?.id ?? null, `mês ${linha.mes}`).toBe(id);
      if (oferta) expect(oferta.boa, `mês ${linha.mes}`).toBe(/boa:/.test(linha.compras_do_mes));
    }
  });

  it("a meta de cada mês segue o anexo, com nome curto e preço de bens.json quando o bem existe", () => {
    const esperadas = ["temperos", "cortador", "cerca", "mesa", "cofrinho", "colch", "caminho", "tanquinho", "terreno", "terreno", "terreno", "terreno"];
    ROTEIRO_DO_ANO_1.meses.forEach((mes, i) => {
      expect(mes.meta.nome.toLowerCase()).toContain(esperadas[i]);
      expect(mes.meta.nome.length).toBeLessThanOrEqual(22);
      expect(Number.isSafeInteger(mes.meta.precoCentavos) && mes.meta.precoCentavos > 0).toBe(true);
    });
    const bem = (id, nivel) => catalogo.bens.find((b) => b.id === id).niveis[nivel - 1].precoCentavos;
    expect(ROTEIRO_DO_ANO_1.meses[1].meta.precoCentavos).toBe(bem("cortador_de_grama", 1));
    expect(ROTEIRO_DO_ANO_1.meses[3].meta.precoCentavos).toBe(bem("mesa", 2));
    expect(ROTEIRO_DO_ANO_1.meses[5].meta.precoCentavos).toBe(bem("cama", 2));
  });

  it("os três pratos têm os nomes da decisão 004 e a partida aceita o roteiro", () => {
    expect(ROTEIRO_DO_ANO_1.pratos.map((p) => p.nome)).toEqual(["Prato simples", "Prato colorido", "Comida prática"]);
    expect(criarPartida({ semente: 1 }, ROTEIRO_DO_ANO_1).ok).toBe(true);
  });
});

describe("preços da casa", () => {
  it("a cópia enxuta (dados/precos-dos-bens.json) é igual a bens.json", async () => {
    const { default: copia } = await import("../dados/precos-dos-bens.json");
    const doCatalogo = Object.fromEntries(catalogo.bens.map((b) => [b.id, b.niveis.map(({ nivel, nome, precoCentavos }) => ({ nivel, nome, precoCentavos }))]));
    // Para refazer: gere o JSON com { id: [{ nivel, nome, precoCentavos }] } de cada bem de bens.json.
    expect(copia).toEqual(doCatalogo);
  });

  it("vêm de bens.json, em centavos inteiros, para todo objeto com preço", () => {
    for (const id of OBJETOS_COM_PRECO) {
      for (const nivel of [2, 3]) expect(Number.isSafeInteger(precoDoNivel(id, nivel)), `${id} ${nivel}`).toBe(true);
    }
    expect(precoDoNivel("geladeira", 2)).toBe(catalogo.bens.find((b) => b.id === "geladeira").niveis[1].precoCentavos);
    expect(precoDoNivel("grama", 2)).toBeNull();
  });

  it("os pratos têm o que vem no prato e o motivo, e preço em reais inteiros", () => {
    const textos = ROTEIRO_DO_ANO_1.pratos.map((p) => [p.nome, p.conteudo, p.motivo]);
    expect(textos).toEqual([
      ["Prato simples", "Arroz, feijão e ovo.", "Saúde média: falta verdura. Gasta energia para cozinhar."],
      ["Prato colorido", "Arroz, feijão, salada e fruta.", "Mais saúde: tem verdura e fruta. Gasta mais energia: cozinhar e ir à feira."],
      ["Comida prática", "Congelados e lanches.", "Menos saúde: são ultraprocessados. Não gasta energia para cozinhar."],
    ]);
    for (const p of ROTEIRO_DO_ANO_1.pratos) expect(p.precoSemanaCentavos % 100).toBe(0);
  });
});
