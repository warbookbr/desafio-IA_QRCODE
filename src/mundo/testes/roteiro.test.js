// Roteiro provisório do ano 1 e preços da casa (mundo 2a.1, critério 7).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import catalogo from "../../conteudo/dados/bens.json" with { type: "json" };
import { criarPartida } from "../../nucleo/regras/partida.js";
import { MELHORIAS } from "../regras/exemplos.js";
import { OBJETOS_COM_PRECO, nomeDoNivel, precoDoNivel } from "../regras/precos.js";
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

  it("a meta de cada mês segue a coluna meta_da_vez do anexo; o mês 1 segue o texto da decisão (temperos)", () => {
    for (const linha of linhas.filter((l) => l.semana === "1")) {
      const mes = ROTEIRO_DO_ANO_1.meses[Number(linha.mes) - 1];
      expect(mes.meta.nome.length).toBeLessThanOrEqual(22);
      expect(Number.isSafeInteger(mes.meta.precoCentavos) && mes.meta.precoCentavos > 0).toBe(true);
      // Diferença registrada no plano da 2a.1: o anexo põe "Fechar o mês no azul e guardar R$ 100" no mês 1.
      if (linha.mes === "1") expect(mes.meta.nome).toBe("Vasinhos de temperos");
      else expect(mes.meta.nome.split(" ")[0], `mês ${linha.mes}`).toBe(linha.meta_da_vez.split(" ")[0]);
    }
  });

  it("o preço das metas com bem no catálogo é o de bens.json", () => {
    const bem = (id, nivel) => catalogo.bens.find((b) => b.id === id).niveis[nivel - 1].precoCentavos;
    const metas = ROTEIRO_DO_ANO_1.meses.map((m) => m.meta.precoCentavos);
    expect(metas[1]).toBe(bem("cortador_de_grama", 1));
    expect(metas[2]).toBe(8 * bem("cerca", 2));
    expect(metas[3]).toBe(bem("mesa", 2));
    expect(metas[5]).toBe(bem("cama", 2));
    expect(metas[6]).toBe(bem("caminho", 2));
    expect(metas[7]).toBe(bem("maquina_de_lavar", 1));
  });

  it("a tabela de melhorias tem o preço de bens.json por peça, nome com gênero e as janelas só em conjunto", () => {
    const { melhorias } = ROTEIRO_DO_ANO_1;
    for (const id of OBJETOS_COM_PRECO) {
      for (const nivel of [2, 3]) expect(melhorias[id].precos[nivel], `${id} ${nivel}`).toBe(precoDoNivel(id, nivel));
    }
    const bem = (id, nivel) => catalogo.bens.find((b) => b.id === id).niveis[nivel - 1].precoCentavos;
    expect(melhorias.sofa.precos[2]).toBe(bem("sofa", 2));
    // As duas metades de paredes e piso somam o preço inteiro, sem centavo a mais.
    for (const nivel of [2, 3]) expect(melhorias["parede-interna"].precos[nivel] + melhorias.piso.precos[nivel]).toBe(bem("paredes_e_piso", nivel));
    expect(melhorias.sofa.novo).toBe("Sofá novo");
    expect(melhorias.porta.novo).toBe("Porta nova");
    expect(melhorias.janelas.novo).toBe("Janelas novas");
    expect(melhorias.janelas.soConjunto).toBe(true);
    expect(typeof ROTEIRO_DO_ANO_1.versao).toBe("string");
  });

  it("os três pratos têm os nomes da decisão 004 e a partida aceita o roteiro", () => {
    expect(ROTEIRO_DO_ANO_1.pratos.map((p) => p.nome)).toEqual(["Prato simples", "Prato colorido", "Comida prática"]);
    expect(criarPartida({ semente: 1 }, ROTEIRO_DO_ANO_1).ok).toBe(true);
  });
});

describe("preços da casa", () => {
  it("todo objeto melhorável tem preço e nome de cada nível no catálogo; o exemplo guarda só os textos", () => {
    for (const id of Object.keys(MELHORIAS)) {
      for (const n of [2, 3]) expect(precoDoNivel(id, n), `${id} ${n}`).toBeGreaterThan(0);
      for (const n of [1, 2, 3]) expect(nomeDoNivel(id, n), `${id} ${n}`).toBeTruthy();
      expect(Object.keys(MELHORIAS[id])).toEqual(["textos"]);
    }
  });

  it("a cópia enxuta (dados/precos-dos-bens.json) é igual a bens.json", async () => {
    const { default: copia } = await import("../dados/precos-dos-bens.json");
    // Só os bens que o mundo usa (o peso do pacote sem 3D tem limite). Para refazer: gere o JSON com
    // { id: [[nome, precoCentavos], ...] } (nível 1, 2 e 3) de cada um destes bens de bens.json.
    const usados = ["cama", "caminho", "cerca", "cortador_de_grama", "fogao", "geladeira", "janelas", "maquina_de_lavar", "mesa", "micro_ondas", "paredes_e_piso", "portas", "sofa", "temperos_na_janela"];
    const doCatalogo = Object.fromEntries(catalogo.bens.filter((b) => usados.includes(b.id)).map((b) => [b.id, b.niveis.map(({ nome, precoCentavos }) => [nome, precoCentavos])]));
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
    const textos = ROTEIRO_DO_ANO_1.pratos.map((p) => [p.nome, p.conteudo, p.motivoSaude, p.motivoEnergia]);
    expect(textos).toEqual([
      ["Prato simples", "Arroz, feijão e ovo.", "falta verdura", "cozinhar"],
      ["Prato colorido", "Arroz, feijão, salada e fruta.", "tem verdura e fruta", "cozinhar e ir à feira"],
      ["Comida prática", "Congelados e lanches.", "ultraprocessados", "já vem pronta"],
    ]);
    for (const p of ROTEIRO_DO_ANO_1.pratos) expect(p.precoSemanaCentavos % 100).toBe(0);
  });
});
