// Conteúdo 2, critérios 1 a 5: formato dos preços, ligação com os produtos,
// arredondamento e data, origem de cada preço e o gate de conteúdo sobre os
// textos de origem.
import { describe, expect, it } from "vitest";
import dadosDosPrecos from "../dados/precos.json";
import dadosDosProdutos from "../dados/produtos.json";
import { verificarPrecos } from "../regras/gate_conteudo.js";
import { DATA_REFERENCIA, ORIGENS, arredondarPreco, validarPrecos } from "../regras/precos.js";

const PRODUTOS = [
  { id: "banana", nome: "Banana", categoria: "hortifruti", grupoNova: "in_natura", unidade: "kg" },
  { id: "arroz_branco", nome: "Arroz branco", categoria: "alimentacao_basica", grupoNova: "in_natura", unidade: "pacote" },
];

const precoValido = (extra = {}) => ({
  id: "banana",
  precoCentavos: 520,
  unidade: "kg",
  embalagem: "1 kg",
  origem: { tipo: "estimativa", descricao: "Estimativa de teste." },
  ...extra,
});
const precoDoArroz = () =>
  precoValido({ id: "arroz_branco", precoCentavos: 2660, unidade: "pacote", embalagem: "5 kg" });

const arquivoCom = (...precos) => ({ versao: 1, dataReferencia: "2026-12", fonte: "Teste", precos });
const completo = (extra = {}) => arquivoCom(precoValido(extra), precoDoArroz());

// As mensagens de campo faltando, desconhecido e tipo errado vêm de
// src/nucleo/contrato/validacao.js: aqui só se confere o caminho do campo.
function recusa(validacao, trechos) {
  expect(validacao.ok).toBe(false);
  const texto = validacao.erros.join("\n");
  for (const trecho of trechos) expect(texto).toContain(trecho);
}

describe("validarPrecos: formato (critério 1)", () => {
  it("aceita um arquivo correto e devolve uma cópia congelada", () => {
    const validacao = validarPrecos(completo(), PRODUTOS);
    expect(validacao.ok).toBe(true);
    expect(Object.isFrozen(validacao.valor.precos[0].origem)).toBe(true);
  });

  it("recusa campo faltando dizendo o preço e o campo", () => {
    const { embalagem: _sem, ...semEmbalagem } = precoValido();
    recusa(validarPrecos(arquivoCom(semEmbalagem, precoDoArroz()), PRODUTOS), ['precos.precos[0] ("banana").embalagem:']);
    recusa(validarPrecos(completo({ origem: { tipo: "estimativa" } }), PRODUTOS), ['("banana").origem.descricao:']);
  });

  it("recusa campo desconhecido", () => {
    recusa(validarPrecos(completo({ loja: "X" }), PRODUTOS), ['("banana").loja:']);
    recusa(validarPrecos({ ...completo(), marca: "X" }, PRODUTOS), ["precos.marca:"]);
  });

  it("recusa tipo errado e preço em fração", () => {
    recusa(validarPrecos(completo({ precoCentavos: "520" }), PRODUTOS), ['("banana").precoCentavos:']);
    recusa(validarPrecos(completo({ precoCentavos: 5.2 }), PRODUTOS), ['("banana").precoCentavos:']);
    recusa(validarPrecos(completo({ origem: "nota" }), PRODUTOS), ['("banana").origem:']);
    recusa(validarPrecos({ ...completo(), precos: {} }, PRODUTOS), ["precos.precos:"]);
    recusa(validarPrecos(null, PRODUTOS), ["precos:"]);
  });

  it("recusa tipo de origem fora da lista", () => {
    recusa(validarPrecos(completo({ origem: { tipo: "palpite", descricao: "x" } }), PRODUTOS), [
      '("banana").origem.tipo: precisa ser um destes valores: nota_real, dieese, pesquisa, estimativa',
    ]);
    expect(Object.keys(ORIGENS)).toEqual(["nota_real", "dieese", "pesquisa", "estimativa"]);
  });

  it("recusa embalagem longa e descrição de origem longa", () => {
    recusa(validarPrecos(completo({ embalagem: "x".repeat(31) }), PRODUTOS), ['("banana").embalagem:']);
    recusa(validarPrecos(completo({ origem: { tipo: "estimativa", descricao: "x".repeat(301) } }), PRODUTOS), [
      '("banana").origem.descricao:',
    ]);
  });
});

describe("validarPrecos: ligação com os produtos (critério 2)", () => {
  it("recusa produto sem preço", () => {
    recusa(validarPrecos(arquivoCom(precoValido()), PRODUTOS), ['precos.precos: falta o preço do produto "arroz_branco"']);
  });

  it("recusa id repetido", () => {
    recusa(validarPrecos(arquivoCom(precoValido(), precoDoArroz(), precoValido()), PRODUTOS), [
      'precos.precos[2] ("banana").id: repete o id de precos[0]',
    ]);
  });

  it("recusa id que não é de nenhum produto", () => {
    recusa(validarPrecos(arquivoCom(precoValido(), precoDoArroz(), precoValido({ id: "banana_prata" })), PRODUTOS), [
      '("banana_prata").id: não há produto com esse id',
    ]);
  });

  it("recusa unidade diferente da do produto", () => {
    recusa(validarPrecos(completo({ unidade: "duzia" }), PRODUTOS), ['("banana").unidade: precisa ser a do produto, "kg"']);
    recusa(validarPrecos(completo({ unidade: "saco" }), PRODUTOS), ['("banana").unidade: precisa ser um destes valores']);
  });

  it("recusa lista de produtos que não é uma lista", () => {
    recusa(validarPrecos(completo(), null), ["precos: a lista de produtos"]);
  });
});

describe("validarPrecos: arredondado e com data (critério 3)", () => {
  it.each([1129, 0, -10, 5])("recusa o preço %i", (precoCentavos) => {
    recusa(validarPrecos(completo({ precoCentavos }), PRODUTOS), ['("banana").precoCentavos:']);
  });

  it("explica o arredondamento a R$ 0,10", () => {
    recusa(validarPrecos(completo({ precoCentavos: 1129 }), PRODUTOS), ["múltiplo de 10 (arredondado a R$ 0,10)"]);
  });

  it("recusa outra data de referência", () => {
    expect(DATA_REFERENCIA).toBe("2026-12");
    for (const dataReferencia of ["2026-11", "12/2026", 202612]) {
      recusa(validarPrecos({ ...completo(), dataReferencia }, PRODUTOS), ["precos.dataReferencia:"]);
    }
  });

  it("arredonda ao múltiplo de 10 centavos mais próximo, meio para cima", () => {
    expect(arredondarPreco(1129)).toBe(1130);
    expect(arredondarPreco(1124)).toBe(1120);
    expect(arredondarPreco(535)).toBe(540);
    expect(arredondarPreco(2787.5)).toBe(2790);
    expect(arredondarPreco((839 * 1000) / 150)).toBe(5590);
  });
});

// Valor da fonte de cada preço, em centavos, como está escrito na descrição da
// origem, e o fator que leva à unidade de venda (5 para o pacote de 5 kg de
// arroz com o preço do kg; 1000/150 para a peça de 150 g de muçarela levada ao
// kg). O preço do arquivo é valor × fator arredondado, e a descrição traz o
// valor em reais (revisão do PR #10, achado 8). Notas reais: as do RS
// (novembro e dezembro de 2026) e a de Goiás (tests/fixtures/ da branch main).
// DIEESE: preço médio de novembro de 2026, média simples das capitais
// pesquisadas (ver o plano da etapa 2). Entre as estimativas, só a que tem conta.
const FONTE = {
  nota_real: {
    laranja: [514], manga: [823], morango: [1199], ovos: [1129], coxa_de_frango: [1185], erva_mate: [869],
    doce_de_leite: [1380], pao_caseiro_de_milho: [1638], refrigerante: [988], bala_de_goma: [674], mortadela: [710],
    pizza_congelada: [2289], agua_sanitaria: [535],
    pepino: [599], queijo_mucarela: [839, 1000 / 150], mistura_para_bolo: [999], detergente: [279],
    sabao_liquido: [2379], papel_higienico: [1399], papel_aluminio: [589],
  },
  dieese: {
    batata: [764], tomate: [1661], patinho: [5119], arroz_branco: [532, 5], farinha_de_trigo: [459],
    farinha_de_mandioca: [738, 1 / 2], leite: [712], cafe: [5575, 1 / 2], acucar: [364, 2], oleo_de_soja: [850],
    manteiga: [6103, 1 / 5], feijao: [884],
  },
  // Pesquisa Procon-SP/DIEESE da cesta básica paulistana, preço médio de
  // outubro de 2026 (revisão do PR #10, achado 3).
  pesquisa: { cebola: [836], macarrao: [345], biscoito_salgado: [312], amaciante: [874] },
  estimativa: { banana: [937, 1 / 1.8] },
};
const TIPOS_COM_FONTE = new Set(["nota_real", "dieese", "pesquisa"]);

const emReais = (centavos) => `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;

/** Problemas da origem de um preço contra a tabela de fontes do teste. */
function problemasDaOrigem(preco, fontes = FONTE) {
  const fonte = fontes[preco.origem.tipo]?.[preco.id];
  if (!fonte) return TIPOS_COM_FONTE.has(preco.origem.tipo) ? [`${preco.id}: sem valor de fonte no teste`] : [];
  const [valor, fator = 1] = fonte;
  const problemas = [];
  if (preco.precoCentavos !== arredondarPreco(valor * fator)) {
    problemas.push(`${preco.id}: ${preco.precoCentavos} não é ${valor} × ${fator} arredondado`);
  }
  if (!preco.origem.descricao.includes(emReais(valor))) problemas.push(`${preco.id}: a descrição não traz ${emReais(valor)}`);
  return problemas;
}

describe("arquivo de preços: origem de cada preço (critérios 4 e 8 da revisão)", () => {
  const { precos } = dadosDosPrecos;

  it("passa na validação com os produtos reais", () => {
    const validacao = validarPrecos(dadosDosPrecos, dadosDosProdutos.produtos);
    expect(validacao.ok, validacao.ok ? "" : validacao.erros.join("\n")).toBe(true);
  });

  it("todo preço com fonte é o valor da fonte arredondado, e a descrição traz esse valor", () => {
    expect(precos.flatMap((preco) => problemasDaOrigem(preco))).toEqual([]);
  });

  it("pega a descrição que não acompanhou o preço (cenário da revisão)", () => {
    const laranja = precos.find((preco) => preco.id === "laranja");
    const fontes = { ...FONTE, nota_real: { ...FONTE.nota_real, laranja: [600] } };
    expect(problemasDaOrigem({ ...laranja, precoCentavos: 600 }, fontes)).toEqual(["laranja: a descrição não traz R$ 6,00"]);
    expect(problemasDaOrigem({ ...laranja, precoCentavos: 600 })).toEqual(["laranja: 600 não é 514 × 1 arredondado"]);
    const semFonte = { ...laranja, id: "uva" };
    expect(problemasDaOrigem(semFonte)).toEqual(["uva: sem valor de fonte no teste"]);
  });

  it("os valores de fonte do teste batem com o tipo de origem do arquivo", () => {
    const tipoDe = Object.fromEntries(precos.map((preco) => [preco.id, preco.origem.tipo]));
    for (const [tipo, valores] of Object.entries(FONTE)) {
      for (const id of Object.keys(valores)) expect(tipoDe[id], id).toBe(tipo);
    }
  });

  it("a descrição diz de onde veio o número", () => {
    const comeco = {
      nota_real: /^Nota fiscal real d/,
      dieese: /DIEESE\/Conab de novembro de 2026/,
      pesquisa: /^Pesquisa Procon-SP\/DIEESE .* outubro de 2026/,
      estimativa: /^Estimativa/,
    };
    for (const preco of precos) expect(preco.origem.descricao, preco.id).toMatch(comeco[preco.origem.tipo]);
  });
});

describe("gate de conteúdo dos preços (critério 5)", () => {
  const comOrigem = (descricao) => completo({ origem: { tipo: "nota_real", descricao } });

  // Revisão do PR #10, achado 1: loja e CNPJ fictícios (o CNPJ tem dígitos
  // verificadores válidos, mas não é de nenhuma loja das notas de origem).
  it("barra marca, nome de loja e dado pessoal na origem, dizendo o preço e o campo", () => {
    expect(verificarPrecos(comOrigem("Nota fiscal real do Supermercado Modelo."), PRODUTOS).join("\n")).toContain(
      'precos.precos[0] ("banana").origem.descricao: contém a marca "Supermercado Modelo"',
    );
    expect(verificarPrecos(comOrigem("Nota de CNPJ 11.222.333/0001-81."), PRODUTOS).join("\n")).toContain(
      '("banana").origem.descricao: parece conter CNPJ',
    );
    expect(verificarPrecos(comOrigem("Consumidor de CPF 123.456.789-09."), PRODUTOS).join("\n")).toContain("parece conter CPF");
    expect(verificarPrecos(comOrigem("Chave 4326 1212 3456 7800 0199 6500 1000 0012 3410 0001 2345."), PRODUTOS).join("\n")).toContain(
      "parece conter chave de acesso",
    );
  });

  it("barra marca na embalagem e na fonte", () => {
    expect(verificarPrecos(completo({ embalagem: "garrafa Coca-Cola" }), PRODUTOS).join("\n")).toContain(
      '("banana").embalagem: contém a marca "Coca-Cola"',
    );
    expect(verificarPrecos({ ...completo(), fonte: "Notas do Zaffari" }, PRODUTOS).join("\n")).toContain(
      'precos.fonte: contém a marca "Zaffari"',
    );
  });

  // Revisão do PR #10, achado 2: as marcas das três notas de origem, também as
  // que são palavra comum, barradas na origem, na embalagem e na fonte.
  it.each([
    ["Nota fiscal real de Goiás: mistura Fleischmann de 390 g.", "Fleischmann"],
    ["Nota fiscal real de Goiás: lava-roupas Tuff de 3 litros.", "Tuff"],
    ["Nota fiscal real de Goiás: papel-alumínio Wyda.", "Wyda"],
    ["Nota fiscal real de Goiás: papel higiênico Clara.", "Clara"],
    ["Nota fiscal real de Goiás: manteiga Cagel.", "Cagel"],
    ["Nota fiscal real de Goiás: energético Baly.", "Baly"],
    ["Nota fiscal real de Goiás: molho Ajinoshoyu.", "Ajinoshoyu"],
    ["Nota fiscal real de Goiás: pão de queijo da Vovó.", "Da Vovó"],
    ["Nota fiscal real do RS: pizza Sadia de 460 g.", "Sadia"],
    ["Nota fiscal real do RS: bala Dori.", "Dori"],
    ["Nota fiscal real do RS: pão Gula.", "Gula"],
    ["Nota fiscal real do RS: linguiça Werner.", "Werner"],
    ["Nota fiscal real do RS: frango Bom Frango.", "Bom Frango"],
  ])("barra a marca de nota de origem em %s", (descricao, marca) => {
    expect(verificarPrecos(comOrigem(descricao), PRODUTOS).join("\n")).toContain(`contém a marca ${JSON.stringify(marca)}`);
  });

  // Revisão do PR #10, achado 9: a origem diz só mês e ano, para não apontar uma nota.
  it.each(["Nota fiscal real do RS de 15/11/2026.", "Nota fiscal real de 7/10/26.", "Nota fiscal real de 2026-10-15."])(
    "barra data exata na origem: %s",
    (descricao) => {
      expect(verificarPrecos(comOrigem(descricao), PRODUTOS).join("\n")).toContain(
        '("banana").origem.descricao: tem data exata; use só mês e ano',
      );
    },
  );

  it("aceita mês e ano na origem", () => {
    expect(verificarPrecos(comOrigem("Nota fiscal real do RS, novembro de 2026: R$ 5,14 o kg."), PRODUTOS)).toEqual([]);
  });

  it("usa também as palavras comuns na embalagem e na fonte", () => {
    expect(verificarPrecos(completo({ embalagem: "pacote Aurora" }), PRODUTOS).join("\n")).toContain('embalagem: contém a marca "Aurora"');
    expect(verificarPrecos({ ...completo(), fonte: "Notas com Sadia" }, PRODUTOS).join("\n")).toContain('precos.fonte: contém a marca "Sadia"');
  });

  it("junta os problemas de formato", () => {
    expect(verificarPrecos(completo({ precoCentavos: 1129 }), PRODUTOS).join("\n")).toContain("precoCentavos");
  });

  it("o arquivo real passa no gate sem nenhum problema", () => {
    expect(verificarPrecos(dadosDosPrecos, dadosDosProdutos.produtos)).toEqual([]);
  });
});
