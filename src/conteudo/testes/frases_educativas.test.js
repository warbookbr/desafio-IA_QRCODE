// Revisão do PR #6, achado 1: frases que os textos educativos e os imprevistos
// vão usar (palavras comuns, nomes de personagem, lugares) passam no gate geral
// de marcas. Marca que é palavra comum só é barrada no id e no nome do produto.
import { describe, expect, it } from "vitest";
import { procurarDadosPessoais } from "../regras/dados_pessoais.js";
import { procurarMarcas } from "../regras/marcas_barradas.js";
import { FRASES_EDUCATIVAS } from "./frases_educativas.js";

describe("frases educativas no gate geral de marcas", () => {
  it.each(FRASES_EDUCATIVAS)("%s", (frase) => {
    expect(procurarMarcas(frase)).toEqual([]);
  });
});

describe("frases educativas na busca de dado pessoal", () => {
  it.each(FRASES_EDUCATIVAS)("%s", (frase) => {
    expect(procurarDadosPessoais(frase)).toEqual([]);
  });
});
