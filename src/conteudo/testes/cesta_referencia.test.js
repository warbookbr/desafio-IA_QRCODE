// Conteúdo 2, critérios 4 e 6: a cesta de compras equilibrada de referência,
// com os preços desta etapa, fica perto das compras planejadas do núcleo,
// cabe na sobra do mês e é equilibrada; e o custo dela vem mais de preço real
// que de estimativa.
import { describe, expect, it } from "vitest";
import { COMPRAS_PLANEJADAS_CENTAVOS } from "../../nucleo/robos/robos_do_mes.js";
import { VALORES_DO_MES, totalContasCentavos } from "../../nucleo/regras/valores_do_mes.js";
import dadosDaCesta from "../dados/cesta_referencia.json";
import dadosDosPrecos from "../dados/precos.json";
import dadosDosProdutos from "../dados/produtos.json";
import { resumoDaCesta, validarCesta } from "../regras/cesta.js";
import { procurarDadosPessoais } from "../regras/dados_pessoais.js";
import { procurarMarcas } from "../regras/marcas_barradas.js";

const { produtos } = dadosDosProdutos;
const { precos } = dadosDosPrecos;
const SOBRA_DO_MES = VALORES_DO_MES.renda.valorCentavos - totalContasCentavos();

const PRODUTOS = [
  { id: "banana", nome: "Banana", categoria: "hortifruti", grupoNova: "in_natura", unidade: "kg" },
  { id: "refrigerante", nome: "Refrigerante", categoria: "bebidas", grupoNova: "ultraprocessado", unidade: "garrafa" },
];
const PRECOS = [
  { id: "banana", precoCentavos: 520, unidade: "kg", embalagem: "1 kg", origem: { tipo: "estimativa", descricao: "x" } },
  { id: "refrigerante", precoCentavos: 990, unidade: "garrafa", embalagem: "2 litros", origem: { tipo: "nota_real", descricao: "x" } },
];
const cestaCom = (...itens) => ({ versao: 1, descricao: "Teste", itens });

function recusa(validacao, trechos) {
  expect(validacao.ok).toBe(false);
  const texto = validacao.erros.join("\n");
  for (const trecho of trechos) expect(texto).toContain(trecho);
}

describe("validarCesta", () => {
  it("aceita uma cesta correta", () => {
    expect(validarCesta(cestaCom({ id: "banana", quantidade: 6 }), PRODUTOS).ok).toBe(true);
  });

  it("recusa id desconhecido, id repetido e quantidade fora do formato", () => {
    recusa(validarCesta(cestaCom({ id: "uva", quantidade: 1 }), PRODUTOS), ['cesta.itens[0] ("uva").id: não há produto com esse id']);
    recusa(validarCesta(cestaCom({ id: "banana", quantidade: 1 }, { id: "banana", quantidade: 2 }), PRODUTOS), [
      'cesta.itens[1] ("banana").id: repete o id de itens[0]',
    ]);
    for (const quantidade of [0, 1.5, "2"]) {
      recusa(validarCesta(cestaCom({ id: "banana", quantidade }), PRODUTOS), ['("banana").quantidade:']);
    }
    recusa(validarCesta({ ...cestaCom(), loja: "X" }, PRODUTOS), ["cesta.loja:"]);
  });
});

describe("resumoDaCesta", () => {
  it("soma em centavos inteiros por grupo NOVA, categoria e origem", () => {
    const itens = [
      { id: "banana", quantidade: 3 },
      { id: "refrigerante", quantidade: 2 },
    ];
    expect(resumoDaCesta(itens, PRECOS, PRODUTOS)).toEqual({
      totalCentavos: 3540,
      porGrupoNova: { in_natura: 1560, ultraprocessado: 1980 },
      porCategoria: { hortifruti: 1560, bebidas: 1980 },
      porOrigem: { estimativa: 1560, nota_real: 1980 },
    });
  });

  it("lança erro quando falta o preço ou o produto de um item", () => {
    expect(() => resumoDaCesta([{ id: "uva", quantidade: 1 }], PRECOS, PRODUTOS)).toThrow(RangeError);
  });
});

describe("cesta de referência (critérios 4 e 6)", () => {
  const validacao = validarCesta(dadosDaCesta, produtos);
  const resumo = resumoDaCesta(dadosDaCesta.itens, precos, produtos);
  const parte = (centavos = 0) => centavos / resumo.totalCentavos;

  it("passa na validação, sem marca nem dado pessoal na descrição", () => {
    expect(validacao.ok, validacao.ok ? "" : validacao.erros.join("\n")).toBe(true);
    expect(procurarMarcas(dadosDaCesta.descricao)).toEqual([]);
    expect(procurarDadosPessoais(dadosDaCesta.descricao)).toEqual([]);
  });

  it("custa entre 95% e 105% das compras planejadas do núcleo e cabe na sobra do mês", () => {
    expect(COMPRAS_PLANEJADAS_CENTAVOS).toBe(127500);
    expect(resumo.totalCentavos).toBeGreaterThanOrEqual(COMPRAS_PLANEJADAS_CENTAVOS * 0.95);
    expect(resumo.totalCentavos).toBeLessThanOrEqual(COMPRAS_PLANEJADAS_CENTAVOS * 1.05);
    expect(resumo.totalCentavos).toBeLessThanOrEqual(SOBRA_DO_MES);
  });

  it("só tem alimentos e cobre as categorias do prato", () => {
    expect(resumo.porGrupoNova.nao_alimento ?? 0).toBe(0);
    for (const categoria of ["hortifruti", "carnes_proteinas", "alimentacao_basica", "laticinios_padaria"]) {
      expect(resumo.porCategoria[categoria] ?? 0, categoria).toBeGreaterThan(0);
    }
  });

  it("é equilibrada: in natura e ingredientes culinários são 70% ou mais; ultraprocessados, 10% ou menos", () => {
    expect(parte(resumo.porGrupoNova.in_natura) + parte(resumo.porGrupoNova.ingrediente_culinario)).toBeGreaterThanOrEqual(0.7);
    expect(parte(resumo.porGrupoNova.ultraprocessado)).toBeLessThanOrEqual(0.1);
  });

  it("a maior parte do custo vem de preço de nota real ou do DIEESE (critério 4)", () => {
    expect(parte(resumo.porOrigem.nota_real) + parte(resumo.porOrigem.dieese)).toBeGreaterThan(0.5);
  });
});
