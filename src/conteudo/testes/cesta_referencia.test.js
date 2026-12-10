// Conteúdo 2, critérios 4 e 6: a cesta de compras equilibrada de referência,
// com os preços desta etapa, fica perto das compras planejadas do núcleo,
// cabe na sobra do mês mesmo com alta de preços e é equilibrada em quantidade
// (frutas e legumes por pessoa, itens, categorias) e em custo (teto de carnes);
// e o custo dela vem mais de preço real que de estimativa. Revisão do PR #10,
// achados 4, 6 e 10.
import { describe, expect, it } from "vitest";
import { COMPRAS_PLANEJADAS_CENTAVOS } from "../../nucleo/regras/valores_do_mes.js";
import { VALORES_DO_MES, totalContasCentavos } from "../../nucleo/regras/valores_do_mes.js";
import dadosDaCesta from "../dados/cesta_referencia.json";
import dadosDosPrecos from "../dados/precos.json";
import dadosDosProdutos from "../dados/produtos.json";
import {
  FRUTAS_E_LEGUMES_GRAMAS_POR_PESSOA_DIA,
  PESSOAS_DA_FAMILIA,
  avaliarCesta,
  quilosDeFrutasELegumes,
  resumoDaCesta,
  validarCesta,
} from "../regras/cesta.js";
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

const DO_NUCLEO = { comprasPlanejadasCentavos: COMPRAS_PLANEJADAS_CENTAVOS, sobraCentavos: SOBRA_DO_MES };
const avaliar = (itens) => avaliarCesta(itens, precos, produtos, DO_NUCLEO);
const comMais = (id, quantidade) =>
  dadosDaCesta.itens.map((item) => (item.id === id ? { ...item, quantidade: item.quantidade + quantidade } : item));

describe("avaliarCesta: equilíbrio em quantidade e custo (critério 6)", () => {
  it("conta os quilos de frutas e legumes sem batata e batata-doce (OMS)", () => {
    const itens = [
      { id: "banana", quantidade: 5 },
      { id: "tomate", quantidade: 2 },
      { id: "batata", quantidade: 10 },
      { id: "batata_doce", quantidade: 3 },
      { id: "arroz_branco", quantidade: 1 },
    ];
    expect(quilosDeFrutasELegumes(itens, produtos)).toBe(7);
  });

  it("o piso de frutas e legumes é 400 g por pessoa por dia para a família do núcleo: 36 kg no mês", () => {
    expect(FRUTAS_E_LEGUMES_GRAMAS_POR_PESSOA_DIA).toBe(400);
    expect(PESSOAS_DA_FAMILIA).toBe(3);
  });

  it("recusa o caso adversário da revisão: 24 kg de patinho, 1 kg de tomate, 1 pacote de arroz e 1 litro de leite", () => {
    const itens = [
      { id: "patinho", quantidade: 24 },
      { id: "tomate", quantidade: 1 },
      { id: "arroz_branco", quantidade: 1 },
      { id: "leite", quantidade: 1 },
    ];
    expect(resumoDaCesta(itens, precos, produtos).totalCentavos).toBeGreaterThanOrEqual(COMPRAS_PLANEJADAS_CENTAVOS * 0.95);
    const problemas = avaliar(itens).join("\n");
    expect(problemas).toContain("frutas e legumes");
    expect(problemas).toContain("carnes e proteínas");
    expect(problemas).toContain("itens distintos");
  });

  it("a sobra decide: uma cesta dentro de 105% das compras planejadas que não aguenta 10% de alta é recusada", () => {
    const itens = comMais("queijo_mucarela", 1);
    const total = resumoDaCesta(itens, precos, produtos).totalCentavos;
    expect(total).toBeLessThanOrEqual(COMPRAS_PLANEJADAS_CENTAVOS * 1.05);
    expect(avaliar(itens)).toEqual([expect.stringContaining("não cabe na sobra do mês com 10% de alta")]);
  });

  it("recusa cesta barata demais, sem alimento ou com não alimento", () => {
    expect(avaliar([{ id: "banana", quantidade: 36 }]).join("\n")).toContain("abaixo de 95% das compras planejadas");
    expect(avaliar([...dadosDaCesta.itens, { id: "detergente", quantidade: 1 }]).join("\n")).toContain("só alimentos");
  });

  it("recusa ultraprocessados demais", () => {
    const itens = [...dadosDaCesta.itens.filter((item) => item.id !== "patinho"), { id: "pizza_congelada", quantidade: 6 }];
    expect(avaliar(itens).join("\n")).toContain("ultraprocessados");
  });
});

describe("cesta de referência (critérios 4 e 6)", () => {
  const validacao = validarCesta(dadosDaCesta, produtos);
  const resumo = resumoDaCesta(dadosDaCesta.itens, precos, produtos);
  const parte = (centavos = 0) => centavos / resumo.totalCentavos;

  it("passa na validação, sem marca nem dado pessoal na descrição", () => {
    expect(validacao.ok, validacao.ok ? "" : validacao.erros.join("\n")).toBe(true);
    expect(procurarMarcas(dadosDaCesta.descricao, { incluirPalavrasComuns: true })).toEqual([]);
    expect(procurarDadosPessoais(dadosDaCesta.descricao)).toEqual([]);
  });

  it("passa em todos os limites de equilíbrio, com as compras planejadas e a sobra do núcleo", () => {
    expect(avaliar(dadosDaCesta.itens)).toEqual([]);
  });

  it("tem pelo menos 36 kg de frutas e legumes no mês e pelo menos 6 kg de feijão", () => {
    expect(quilosDeFrutasELegumes(dadosDaCesta.itens, produtos)).toBeGreaterThanOrEqual(36);
    expect(dadosDaCesta.itens.find((item) => item.id === "feijao")?.quantidade).toBeGreaterThanOrEqual(6);
  });

  it("a maior parte do custo vem de preço de nota real, do DIEESE ou da pesquisa Procon-SP (critério 4)", () => {
    const comFonte = parte(resumo.porOrigem.nota_real) + parte(resumo.porOrigem.dieese) + parte(resumo.porOrigem.pesquisa);
    expect(comFonte).toBeGreaterThan(0.5);
  });
});
