// Conteúdo 1, critérios 1, 2, 5, 6 e 7: formato dos produtos, id estável e
// único, coerência entre categoria e grupo NOVA, cobertura para os minijogos e
// o arquivo real passando no gate de conteúdo.
import { describe, expect, it } from "vitest";
import dados from "../dados/produtos.json";
import { verificarConteudo } from "../regras/gate_conteudo.js";
import { CATEGORIAS, GRUPOS_NOVA, UNIDADES, validarProdutos } from "../regras/produtos.js";

const produtoValido = (extra = {}) => ({
  id: "banana",
  nome: "Banana",
  categoria: "hortifruti",
  grupoNova: "in_natura",
  unidade: "kg",
  ...extra,
});

const arquivoCom = (...produtos) => ({ versao: 1, fonte: "Teste", produtos });

// As mensagens de campo faltando, campo desconhecido, tipo errado e formato vêm
// de src/nucleo/contrato/validacao.js: aqui só se confere o caminho do campo,
// para uma troca de redação no núcleo não derrubar o gate do conteúdo.
function recusa(validacao, trechos) {
  expect(validacao.ok).toBe(false);
  const texto = validacao.erros.join("\n");
  for (const trecho of trechos) expect(texto).toContain(trecho);
}

// Ids gravados: mudar ou apagar um id quebra quem se refere a ele.
const IDS_DA_VERSAO_1 = [
  "banana", "laranja", "manga", "maca", "morango", "batata", "batata_doce", "beterraba", "cebola",
  "cenoura", "tomate", "repolho", "abobora", "pepino", "alho", "ovos", "peito_de_frango", "coxa_de_frango",
  "carne_moida", "patinho", "costela_suina", "figado_de_frango", "arroz_branco", "lentilha", "farinha_de_trigo",
  "farinha_de_mandioca", "macarrao", "leite", "agua_mineral", "agua_de_coco", "cafe",
  "erva_mate", "cha_de_camomila", "acucar", "sal", "oleo_de_soja", "azeite", "vinagre", "manteiga",
  "fermento_biologico", "extrato_de_tomate", "milho_em_conserva", "pepino_em_conserva", "azeitona", "sardinha",
  "queijo_mucarela", "doce_de_leite", "castanha_de_caju", "pao_caseiro_de_milho", "refrigerante",
  "refresco_em_po", "achocolatado", "biscoito_recheado", "biscoito_salgado", "salgadinho", "bala_de_goma",
  "chocolate", "macarrao_instantaneo", "caldo_em_tablete", "tempero_pronto", "maionese", "ketchup", "margarina",
  "salsicha", "mortadela", "nuggets", "pizza_congelada", "iogurte", "mistura_para_bolo", "agua_sanitaria",
  "detergente", "sabao_liquido", "amaciante", "sabonete", "creme_dental", "papel_higienico", "esponja",
  "saco_para_congelar", "papel_aluminio",
  // Fora do conjunto de avaliação, na etapa 2 (revisão do PR #10, achado 5)
  "feijao",
];

describe("validarProdutos: formato (critério 1)", () => {
  it("aceita um arquivo correto e devolve uma cópia congelada", () => {
    const validacao = validarProdutos(arquivoCom(produtoValido()));
    expect(validacao.ok).toBe(true);
    expect(Object.isFrozen(validacao.valor.produtos[0])).toBe(true);
  });

  it("recusa campo faltando dizendo o produto e o campo", () => {
    const { unidade: _semUnidade, ...semUnidade } = produtoValido();
    recusa(validarProdutos(arquivoCom(semUnidade)), ['produtos[0] ("banana").unidade:']);
  });

  it("recusa campo desconhecido", () => {
    recusa(validarProdutos(arquivoCom(produtoValido({ marca: "X" }))), ['produtos[0] ("banana").marca:']);
  });

  it("recusa tipo errado", () => {
    recusa(validarProdutos(arquivoCom(produtoValido({ nome: 12 }))), ['("banana").nome:']);
    recusa(validarProdutos({ versao: "1", fonte: "Teste", produtos: [] }), ["produtos.versao"]);
    recusa(validarProdutos({ versao: 1, fonte: "Teste", produtos: {} }), ["produtos.produtos: precisa ser uma lista"]);
    recusa(validarProdutos(null), ["produtos:"]);
  });

  it.each([
    ["categoria", "padaria"],
    ["grupoNova", "natural"],
    ["unidade", "saco"],
  ])("recusa %s fora da lista", (campo, valor) => {
    recusa(validarProdutos(arquivoCom(produtoValido({ [campo]: valor }))), [
      `("banana").${campo}: precisa ser um destes valores`,
      `recebi o texto "${valor}"`,
    ]);
  });

  it("recusa nome com número, sinal ou tamanho de embalagem", () => {
    for (const nome of ["Arroz 5 kg", "Leite (integral)", "Biscoito 7891000", "A"]) {
      recusa(validarProdutos(arquivoCom(produtoValido({ nome }))), ['("banana").nome']);
    }
  });

  it("aceita nome de até 40 caracteres e recusa o de 41", () => {
    const quarenta = "Abcdefghij".repeat(4);
    expect(validarProdutos(arquivoCom(produtoValido({ nome: quarenta }))).ok).toBe(true);
    recusa(validarProdutos(arquivoCom(produtoValido({ nome: `${quarenta}k` }))), ['("banana").nome:']);
  });

  it("aceita nome com acento, espaço e hífen", () => {
    expect(validarProdutos(arquivoCom(produtoValido({ nome: "Batata-doce é ótima" }))).ok).toBe(true);
  });

  it("tem os rótulos das listas", () => {
    expect(CATEGORIAS.hortifruti).toBe("Hortifruti");
    expect(GRUPOS_NOVA.ultraprocessado).toBe("Alimento ultraprocessado");
    expect(UNIDADES.duzia).toBe("dúzia");
  });
});

describe("validarProdutos: id estável e único (critério 2)", () => {
  it("recusa id fora do formato", () => {
    for (const id of ["Banana", "batata-doce", "_banana", "banana__x", "pão"]) {
      recusa(validarProdutos(arquivoCom(produtoValido({ id }))), [`(${JSON.stringify(id)}).id:`, "minusculas_com_sublinhado"]);
    }
  });

  it("recusa id repetido", () => {
    recusa(validarProdutos(arquivoCom(produtoValido(), produtoValido({ nome: "Banana prata" }))), [
      'produtos[1] ("banana").id: repete o id de produtos[0]',
    ]);
  });

  it("recusa nome repetido, sem diferença de maiúscula ou acento", () => {
    recusa(validarProdutos(arquivoCom(produtoValido({ nome: "Maçã" }), produtoValido({ id: "maca", nome: "MACA" }))), [
      'produtos[1] ("maca").nome: repete o nome de produtos[0]',
    ]);
  });

  it("mantém os ids da primeira versão", () => {
    const ids = dados.produtos.map((produto) => produto.id);
    for (const id of IDS_DA_VERSAO_1) expect(ids, `o id "${id}" sumiu`).toContain(id);
  });
});

describe("validarProdutos: coerência da categoria (critério 5)", () => {
  it("recusa não alimento numa categoria de alimento", () => {
    recusa(validarProdutos(arquivoCom(produtoValido({ grupoNova: "nao_alimento" }))), [
      '("banana").grupoNova: "nao_alimento" só vale para limpeza_higiene ou utilidades_outros',
    ]);
  });

  it("recusa alimento em limpeza ou utilidades", () => {
    recusa(validarProdutos(arquivoCom(produtoValido({ categoria: "limpeza_higiene" }))), [
      '("banana").grupoNova: limpeza_higiene só aceita "nao_alimento"',
    ]);
  });
});

describe("arquivo de produtos", () => {
  it("cobre os grupos NOVA e as categorias dos minijogos (critério 6)", () => {
    const { produtos } = dados;
    expect(produtos.length).toBeGreaterThanOrEqual(40);
    expect(produtos.length).toBeLessThanOrEqual(80);
    const porGrupo = (grupo) => produtos.filter((produto) => produto.grupoNova === grupo).length;
    expect(porGrupo("in_natura")).toBeGreaterThanOrEqual(15);
    expect(porGrupo("ingrediente_culinario")).toBeGreaterThanOrEqual(5);
    expect(porGrupo("processado")).toBeGreaterThanOrEqual(5);
    expect(porGrupo("ultraprocessado")).toBeGreaterThanOrEqual(15);
    const categorias = new Set(produtos.map((produto) => produto.categoria));
    for (const categoria of Object.keys(CATEGORIAS).filter((c) => c !== "limpeza_higiene" && c !== "utilidades_outros")) {
      expect(categorias, `falta a categoria ${categoria}`).toContain(categoria);
    }
    expect(produtos.filter((produto) => produto.categoria === "limpeza_higiene").length).toBeGreaterThanOrEqual(5);
  });

  it("usa a unidade da embalagem de origem (revisão do PR #6, achado 10)", () => {
    const unidade = (id) => dados.produtos.find((produto) => produto.id === id)?.unidade;
    expect(unidade("extrato_de_tomate")).toBe("pote");
    expect(unidade("maionese")).toBe("pote");
    expect(unidade("manteiga")).toBe("pote");
    expect(unidade("ketchup")).toBe("garrafa");
  });

  it("passa no gate de conteúdo: formato, marca e dado pessoal (critério 7)", () => {
    expect(verificarConteudo(dados)).toEqual([]);
  });
});
