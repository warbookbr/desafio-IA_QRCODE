// Conteúdo 1, critérios 3 e 4: o gate de conteúdo barra marca (da lista do
// módulo) e dado pessoal em qualquer texto, dizendo o produto e o problema.
import { describe, expect, it } from "vitest";
import { procurarDadosPessoais } from "../regras/dados_pessoais.js";
import { MARCAS_BARRADAS, MARCAS_PALAVRA_COMUM, procurarMarcas } from "../regras/marcas_barradas.js";
import { verificarConteudo } from "../regras/gate_conteudo.js";

const arquivoCom = (produto) => ({
  versao: 1,
  fonte: "Teste",
  produtos: [{ id: "item", nome: "Item", categoria: "alimentacao_basica", grupoNova: "in_natura", unidade: "pacote", ...produto }],
});

describe("procurarMarcas (critério 3)", () => {
  it("acha a marca com ou sem acento, em maiúscula ou minúscula", () => {
    expect(procurarMarcas("Biscoito Club Social")).toEqual(["Club Social"]);
    expect(procurarMarcas("EXTRATO DE TOMATE OLE")).toEqual(["Olé"]);
    expect(procurarMarcas("café nescafé")).toEqual(["Nescafé"]);
    expect(procurarMarcas("leite santa   clara", { incluirPalavrasComuns: true })).toEqual(["Santa Clara"]);
    expect(procurarMarcas("Cooperativa Santa Clara")).toEqual(["Cooperativa Santa Clara"]);
    expect(procurarMarcas("refrigerante coca-cola")).toEqual(["Coca-Cola"]);
  });

  it("acha marca com ponto de abreviação, sem confundir com fim de frase", () => {
    expect(procurarMarcas("Fermento Dr. Oetker")).toContain("Oetker");
    expect(procurarMarcas("Água sanitária Q.Boa")).toEqual(["Q.Boa"]);
    expect(procurarMarcas("Shampoo H. Shoulders")).toEqual(["H. Shoulders"]);
    expect(procurarMarcas("Leite S. Clara", { incluirPalavrasComuns: true })).toEqual(["S. Clara"]);
    expect(procurarMarcas("Beba água pedra")).toEqual(["Água Pedra"]);
  });

  it("acha o nome comercial do fermento da fonte, com e sem hífen", () => {
    expect(procurarMarcas("FERMENTO S-INSTANT 125G SECO")).toEqual(["S-Instant"]);
    expect(procurarMarcas("fermento sinstant")).toEqual(["S-Instant"]);
  });

  it("acha marca colada a número", () => {
    expect(procurarMarcas("sabão omo5kg")).toEqual(["Omo"]);
    expect(procurarMarcas("OMO1L")).toEqual(["Omo"]);
    expect(procurarMarcas("Nescau350g")).toEqual(["Nescau"]);
  });

  it.each([
    ["refri cocacola", "Coca-Cola"],
    ["kitkat", "Kit Kat"],
    ["redbull", "Red Bull"],
    ["closeup", "Close-Up"],
    ["oralb", "Oral-B"],
    ["bandaid", "Band-Aid"],
    ["McDonalds", "McDonald's"],
    ["Johnsons", "Johnson's"],
    ["Hersheys", "Hershey's"],
    ["batata Lays", "Lay's"],
    ["Coca Cola Zero", "Coca-Cola"],
    ["Elma-Chips", "Elma Chips"],
  ])("acha a marca escrita junta ou separada: %s", (texto, marca) => {
    expect(procurarMarcas(texto)).toContain(marca);
  });

  it.each(["sabao_omo2", "omo5kg", "nescau2"])("o gate acha marca no id com número: %s", (id) => {
    expect(verificarConteudo(arquivoCom({ id })).join("\n")).toContain("contém a marca");
  });

  it("não barra palavra comum que só contém a marca por dentro", () => {
    for (const texto of ["Óleo de soja", "Sal refinado", "Leite condensado", "Tomate", "Manteiga", "Lentilha", "Chocolate"]) {
      expect(procurarMarcas(texto), texto).toEqual([]);
    }
  });

  it("tem as marcas do conjunto de avaliação e as comuns de mercado", () => {
    for (const marca of ["Gomes da Costa", "Fugini", "Maggi", "Ypê", "Coca-Cola", "Nestlé", "Omo"]) {
      expect(MARCAS_BARRADAS).toContain(marca);
    }
    for (const marca of ["Santa Clara", "Sadia", "Beatriz", "Orquídea"]) expect(MARCAS_PALAVRA_COMUM).toContain(marca);
    expect(MARCAS_BARRADAS.length).toBeGreaterThanOrEqual(150);
  });

  it("marca que é palavra comum só é barrada no nome e no id do produto", () => {
    expect(MARCAS_PALAVRA_COMUM).toContain("Veja");
    expect(procurarMarcas("Veja o preço por quilo")).toEqual([]);
    expect(procurarMarcas("Limpador Veja", { incluirPalavrasComuns: true })).toEqual(["Veja"]);
    expect(verificarConteudo(arquivoCom({ nome: "Limpador Veja" })).join("\n")).toContain('contém a marca "Veja"');
    expect(verificarConteudo(arquivoCom({ id: "sabao_omo" })).join("\n")).toContain('("sabao_omo").id: contém a marca "Omo"');
    expect(verificarConteudo({ ...arquivoCom({}), fonte: "Veja as notas da main" })).toEqual([]);
  });

  it("marca que é palavra comum também é barrada no id", () => {
    expect(verificarConteudo(arquivoCom({ id: "limpador_veja" })).join("\n")).toContain('("limpador_veja").id: contém a marca "Veja"');
    expect(verificarConteudo(arquivoCom({ id: "biscoito_da_bisa" })).join("\n")).toContain('contém a marca "Da Bisa"');
  });

  it("o gate aponta o produto e a marca, em qualquer campo de texto", () => {
    const problemas = verificarConteudo(arquivoCom({ nome: "Sardinha Gomes da Costa" }));
    expect(problemas).toContain('produtos.produtos[0] ("item").nome: contém a marca "Gomes da Costa"; use um nome genérico.');
    const naFonte = verificarConteudo({ ...arquivoCom({}), fonte: "Notas do Supermercado Modelo" });
    expect(naFonte.join("\n")).toContain('produtos.fonte: contém a marca "Supermercado Modelo"');
  });
});

describe("procurarDadosPessoais (critério 4)", () => {
  it.each([
    ["CPF 123.456.789-09", "CPF"],
    ["documento 12345678909", "CPF"],
    ["CNPJ 12.345.678/0001-95", "CNPJ"],
    ["contato fulano@exemplo.com", "e-mail"],
    ["ligue (51) 99876-5432", "telefone"],
    ["código 7891000100103", "número longo"],
    // Revisão do PR #6, achado 4: espaço, ponto ou hífen entre os blocos
    ["CPF 123 456 789 09", "CPF"],
    ["CPF 123.456.789 09", "CPF"],
    ["CPF 123456789-09", "CPF"],
    ["CPF 123.456.789–09", "CPF"],
    ["CNPJ 12 345 678 0001 95", "CNPJ"],
    ["CNPJ 12.345.678/0001 95", "CNPJ"],
    ["CNPJ 12345678/0001-95", "CNPJ"],
    // Revisão do PR #6, achado 8: CNPJ só com dígitos
    ["CNPJ 12345678000195", "CNPJ"],
    ["tel (51) 99876 5432", "telefone"],
    ["tel (51) 998765432", "telefone"],
    ["tel 51 99876 5432", "telefone"],
    ["tel (51) 3333 4444", "telefone"],
    ["tel (51) 3333.4444", "telefone"],
    ["tel (51)3333-4444", "telefone"],
    ["tel 51 9 9876-5432", "telefone"],
    ["tel +55 51 99876-5432", "telefone"],
    ["tel 99876.5432", "telefone"],
    // Revisão do PR #10, achado 7: chave de acesso impressa em grupos de 4 dígitos (fictícia)
    ["chave 4326 1212 3456 7800 0199 6500 1000 0012 3410 0001 2345", "chave de acesso"],
    ["chave 4326 1212 3456 7800", "chave de acesso"],
  ])("acha %s", (texto, tipo) => {
    expect(procurarDadosPessoais(texto)).toContain(tipo);
  });

  it("não acusa texto comum", () => {
    const textos = ["Arroz branco", "Leite integral", "Versão 1 de 2026", "Feijão 1 kg"];
    // Revisão do PR #6, achado 5: intervalo de anos ou de valores não é telefone
    textos.push("POF 2017-2018", "safra 2025-2026", "de 1000-2000 reais", "lido em 2026-12-10", "Guia Alimentar, 2014");
    textos.push("entre 2025 e 2026", "R$ 1 275", "de 2024 2025");
    for (const texto of textos) {
      expect(procurarDadosPessoais(texto), texto).toEqual([]);
    }
  });

  it("o gate aponta o produto e o tipo de dado", () => {
    const problemas = verificarConteudo({ ...arquivoCom({}), fonte: "Nota do consumidor CPF 123.456.789-09" });
    expect(problemas.join("\n")).toContain("produtos.fonte: parece conter CPF; tire o dado pessoal.");
  });

  it("o nome do produto não aceita documento nem código", () => {
    const problemas = verificarConteudo(arquivoCom({ nome: "Arroz 123.456.789-09" }));
    expect(problemas.join("\n")).toContain('produtos[0] ("item").nome');
  });
});
