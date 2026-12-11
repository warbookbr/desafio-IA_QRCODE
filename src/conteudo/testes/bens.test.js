// Conteúdo 4: preços dos bens novos. Critérios 1 a 3 e parte do 9 do plano da
// etapa 4 (planos/2026-12-11_etapa-4_eventos-e-precos.md): formato, preço em
// centavos com origem, cobertura dos bens pedidos, coerência com a renda das
// dificuldades e o gate dos bens (marca e dado pessoal).
import { describe, expect, it } from "vitest";
import { DIFICULDADES } from "../../nucleo/regras/valores_da_dificuldade.js";
import { CATALOGO_DA_CASA } from "../../nucleo/regras/valores_da_casa.js";
import { VALORES_DO_MES } from "../../nucleo/regras/valores_do_mes.js";
import { ALVOS_DE_MATERIAL } from "../../mundo/regras/objetos.js";
import { ENCAIXES } from "../../mundo/regras/encaixes.js";
import dadosDosBens from "../dados/bens.json";
import {
  AQUISICOES,
  GRUPOS_DOS_BENS,
  GRUPOS_TROCADOS_INTEIROS,
  ENCAIXES_DOS_BENS,
  ENCAIXES_DO_MUNDO,
  PRECO_POR,
  SEM_MODELO,
  bemPeloId,
  encaixesDoBem,
  precoDoNivel,
  servicoDoBem,
  validarBens,
} from "../regras/bens.js";
import { verificarBens } from "../regras/gate_conteudo.js";

const estimativa = (descricao = "Estimativa de dezembro de 2026: modelo de entrada.") => ({ tipo: "estimativa", descricao });

const nivel = (numero, extra = {}) => ({
  nivel: numero,
  nome: `Nível ${["um", "dois", "três"][numero - 1]}`,
  aquisicao: "compra",
  precoCentavos: numero * 10000,
  requer: [],
  origem: estimativa(),
  ...extra,
});

const bemValido = (extra = {}) => ({
  id: "sofa",
  nome: "Sofá",
  grupo: "movel",
  precoPor: "conjunto",
  niveis: [nivel(1), nivel(2), nivel(3)],
  servicos: [],
  ...extra,
});

const terreno = () =>
  bemValido({
    id: "terreno",
    nome: "Terreno",
    grupo: "obra",
    niveis: [nivel(1, { aquisicao: "inicial", precoCentavos: 0, origem: null }), nivel(2, { precoCentavos: 1800000 }), nivel(3, { precoCentavos: 2500000, requer: [{ bem: "terreno", nivel: 2 }] })],
  });

const arquivoCom = (...bens) => ({ versao: 1, dataReferencia: "2026-12", bens });
const comNivel = (numero, extra) => {
  const niveis = [nivel(1), nivel(2), nivel(3)];
  niveis[numero - 1] = nivel(numero, extra);
  return arquivoCom(bemValido({ niveis }), terreno());
};

function recusa(validacao, trechos) {
  expect(validacao.ok).toBe(false);
  const texto = validacao.erros.join("\n");
  for (const trecho of trechos) expect(texto).toContain(trecho);
}

describe("validarBens: formato (critério 1)", () => {
  it("aceita um arquivo bem formado e devolve uma cópia congelada", () => {
    const validacao = validarBens(arquivoCom(bemValido(), terreno()));
    expect(validacao.ok).toBe(true);
    expect(Object.isFrozen(validacao.valor.bens[0].niveis[1])).toBe(true);
  });

  it("recusa campo faltando, campo a mais e versão errada", () => {
    const { servicos: _servicos, ...semServicos } = bemValido();
    recusa(validarBens(arquivoCom(semServicos)), ['bens.bens[0] ("sofa").servicos: campo obrigatório faltando.']);
    recusa(validarBens(arquivoCom(bemValido({ cor: "azul" }))), ['("sofa").cor: campo desconhecido.']);
    recusa(validarBens({ ...arquivoCom(bemValido()), versao: 2 }), ["bens.versao:"]);
    recusa(validarBens({ ...arquivoCom(bemValido()), dataReferencia: "2026-11" }), ["bens.dataReferencia:"]);
  });

  it("recusa id fora do formato ou repetido", () => {
    recusa(validarBens(arquivoCom(bemValido({ id: "Sofá" }))), ['.id: precisa ter o formato minusculas_com_sublinhado']);
    recusa(validarBens(arquivoCom(bemValido(), bemValido())), ['bens.bens[1] ("sofa").id: repete o id de bens[0]']);
  });

  it("recusa grupo, unidade e aquisição desconhecidos", () => {
    recusa(validarBens(arquivoCom(bemValido({ grupo: "luxo" }))), ['("sofa").grupo: precisa ser um destes valores']);
    recusa(validarBens(arquivoCom(bemValido({ precoPor: "kg" }))), ['("sofa").precoPor: precisa ser um destes valores']);
    recusa(validarBens(comNivel(2, { aquisicao: "presente" })), ['("sofa").niveis[1].aquisicao: precisa ser um destes valores']);
    expect(Object.keys(GRUPOS_DOS_BENS)).toEqual(["veiculo", "equipamento", "eletrodomestico", "movel", "comodo", "patio", "obra"]);
    expect(Object.keys(PRECO_POR)).toEqual(["conjunto", "unidade", "metro"]);
    expect(Object.keys(AQUISICOES)).toEqual(["inicial", "compra", "automatico"]);
  });

  it("exige exatamente três níveis, numerados 1, 2 e 3", () => {
    recusa(validarBens(arquivoCom(bemValido({ niveis: [nivel(1), nivel(2)] }))), ['("sofa").niveis: precisa ter exatamente 3 níveis']);
    recusa(validarBens(arquivoCom(bemValido({ niveis: [nivel(1), nivel(3), nivel(2)] }))), ['("sofa").niveis[1].nivel: precisa ser 2']);
  });

  it("recusa requisito de bem ou nível que não existe", () => {
    recusa(validarBens(comNivel(2, { requer: [{ bem: "piscina", nivel: 1 }] })), ['("sofa").niveis[1].requer[0].bem: não há bem com o id "piscina"']);
    recusa(validarBens(comNivel(2, { requer: [{ bem: "terreno", nivel: 4 }] })), ['("sofa").niveis[1].requer[0].nivel: precisa estar entre 1 e 3']);
  });

  it("recusa inicial ou automático com preço e compra sem preço", () => {
    recusa(validarBens(comNivel(1, { aquisicao: "inicial" })), ['("sofa").niveis[0].precoCentavos: o nível inicial não tem preço']);
    recusa(validarBens(comNivel(2, { aquisicao: "automatico" })), ['("sofa").niveis[1].precoCentavos: o nível automático não tem preço']);
    recusa(validarBens(comNivel(2, { precoCentavos: 0, origem: null })), ['("sofa").niveis[1].precoCentavos: o nível comprado precisa de preço']);
  });

  it("recusa serviço mal formado", () => {
    const servico = { id: "conserto", nome: "Conserto", precoCentavos: 22000, por: "vez", origem: estimativa() };
    expect(validarBens(arquivoCom(bemValido({ servicos: [servico] }))).ok).toBe(true);
    recusa(validarBens(arquivoCom(bemValido({ servicos: [{ ...servico, por: "ano" }] }))), ['("sofa").servicos[0].por: precisa ser um destes valores: vez, mes']);
    recusa(validarBens(arquivoCom(bemValido({ servicos: [servico, servico] }))), ['("sofa").servicos[1].id: repete o id de servicos[0]']);
    recusa(validarBens(arquivoCom(bemValido({ servicos: [{ ...servico, precoCentavos: 0 }] }))), ['("sofa").servicos[0].precoCentavos:']);
  });
});

describe("preço e origem (critério 2)", () => {
  it.each([12345, 10000.5, -100])("recusa o preço %s", (precoCentavos) => {
    recusa(validarBens(comNivel(2, { precoCentavos })), ['("sofa").niveis[1].precoCentavos:']);
  });

  it("explica o múltiplo de R$ 1,00", () => {
    recusa(validarBens(comNivel(2, { precoCentavos: 12345 })), ["múltiplo de 100 (um valor em reais inteiros)"]);
  });

  it("recusa preço sem origem, de outro tipo ou estimativa sem a marca", () => {
    recusa(validarBens(comNivel(2, { origem: null })), ['("sofa").niveis[1].origem: o preço precisa de origem (fonte ou estimativa marcada)']);
    recusa(validarBens(comNivel(2, { origem: { tipo: "palpite", descricao: "Achei." } })), ['("sofa").niveis[1].origem.tipo: precisa ser um destes valores: fonte, estimativa']);
    recusa(validarBens(comNivel(2, { origem: { tipo: "estimativa", descricao: "Modelo de entrada." } })), ['("sofa").niveis[1].origem.descricao: a estimativa começa com "Estimativa"']);
    recusa(validarBens(comNivel(2, { origem: { tipo: "fonte", descricao: "Pesquisa de preços na internet." } })), ['("sofa").niveis[1].origem.descricao: a fonte diz o ano']);
    expect(validarBens(comNivel(2, { origem: { tipo: "fonte", descricao: "Pesquisa oficial de preços, novembro de 2026." } })).ok).toBe(true);
  });
});

const BENS = validarBens(dadosDosBens);
const RENDA = Object.fromEntries(Object.entries(DIFICULDADES).map(([id, d]) => [id, d.rendaCentavos]));

describe("arquivo real: cobertura (critério 3)", () => {
  it("valida e tem os 24 bens da etapa", () => {
    expect(BENS.ok ? [] : BENS.erros).toEqual([]);
    expect(BENS.valor.bens.map((b) => b.id).sort()).toEqual(
      [
        "carro", "cortador_de_grama", "maquina_de_lavar", "terreno", "garagem", "arvore", "horta", "ala_quarto_e_sala",
        "banheiro", "cozinha", "tv", "sofa", "geladeira", "fogao", "cama", "mesa", "janelas", "portas", "cerca",
        "portao", "portao_do_carro", "caminho", "paredes_e_piso", "casa",
      ].sort(),
    );
  });

  it("o carro tem os serviços dos eventos", () => {
    const carro = bemPeloId(BENS.valor, "carro");
    expect(carro.servicos.map((s) => s.id)).toEqual(["revisao", "conserto", "conserto_barato", "pneu", "freio", "combustivel", "seguro_e_documentos"]);
    expect(servicoDoBem(BENS.valor, "carro", "combustivel").por).toBe("mes");
    expect(servicoDoBem(BENS.valor, "carro", "seguro_e_documentos").por).toBe("mes");
    expect(servicoDoBem(BENS.valor, "carro", "conserto").precoCentavos).toBe(65000);
    expect(servicoDoBem(BENS.valor, "carro", "conserto_barato").precoCentavos).toBe(35000);
    expect(servicoDoBem(BENS.valor, "carro", "revisao").precoCentavos).toBe(32000);
  });

  it("segue o terreno do docs/JOGO.md: garagem e ala no 2, horta no 3, árvore automática", () => {
    const requisito = (id, numero) => bemPeloId(BENS.valor, id).niveis[numero - 1].requer;
    expect(requisito("garagem", 1)).toEqual([{ bem: "terreno", nivel: 2 }]);
    expect(requisito("ala_quarto_e_sala", 1)).toEqual([{ bem: "terreno", nivel: 2 }]);
    expect(requisito("horta", 1)).toEqual([{ bem: "terreno", nivel: 3 }]);
    expect(requisito("terreno", 3)).toEqual([{ bem: "terreno", nivel: 2 }]);
    const arvore = bemPeloId(BENS.valor, "arvore").niveis;
    expect(arvore.map((n) => n.aquisicao)).toEqual(["automatico", "automatico", "compra"]);
    expect(arvore[0].requer).toEqual([{ bem: "terreno", nivel: 2 }]);
    expect(arvore[1].requer).toEqual([{ bem: "terreno", nivel: 3 }]);
    expect(bemPeloId(BENS.valor, "terreno").niveis.map((n) => n.aquisicao)).toEqual(["inicial", "compra", "compra"]);
  });

  it("a horta do quintal pede o terreno 3, com o nível 2 de 5 × 3,5 m e tela de sombreamento (decisão 003)", () => {
    const horta = bemPeloId(BENS.valor, "horta");
    expect(horta.niveis[0].requer).toEqual([{ bem: "terreno", nivel: 3 }]);
    expect(horta.niveis[1].nome).toBe("Horta com tela de sombreamento (5 × 3,5 m)");
  });

  it("a TV nível 1 é comprada: a apertada começa sem TV (decisão 003)", () => {
    expect(bemPeloId(BENS.valor, "tv").niveis[0]).toMatchObject({ aquisicao: "compra" });
  });

  it('"libera" quer dizer "pode comprar": o que pede o terreno é comprado, menos a árvore, que chega sozinha', () => {
    const pedemTerreno = BENS.valor.bens.flatMap((b) => b.niveis.filter((n) => n.requer.some((r) => r.bem === "terreno")).map((n) => [b.id, n.nivel, n.aquisicao]));
    expect(pedemTerreno).toEqual([
      ["terreno", 3, "compra"],
      ["garagem", 1, "compra"],
      ["arvore", 1, "automatico"],
      ["arvore", 2, "automatico"],
      ["horta", 1, "compra"],
      ["ala_quarto_e_sala", 1, "compra"],
    ]);
  });

  it("o carro de quem tem carro: combustível no lugar da conta de transporte e o seguro, que continua com o carro parado", () => {
    const combustivel = servicoDoBem(BENS.valor, "carro", "combustivel");
    expect(combustivel.precoCentavos).toBe(24000);
    expect(VALORES_DO_MES.contas.find((c) => c.nome === "Transporte").valorCentavos).toBe(44 * 500);
    expect(combustivel.origem.descricao).toContain("44 passagens de R$ 5,00");
  });

  it("janelas, portas e cerca têm preço por unidade ou por metro", () => {
    expect(["janelas", "portas", "cerca"].map((id) => bemPeloId(BENS.valor, id).precoPor)).toEqual(["unidade", "unidade", "metro"]);
  });

  it("precoDoNivel e servicoDoBem leem o catálogo e recusam o que não existe", () => {
    expect(precoDoNivel(BENS.valor, "geladeira", 2)).toBe(249900);
    expect(() => precoDoNivel(BENS.valor, "piscina", 2)).toThrow(RangeError);
    expect(() => precoDoNivel(BENS.valor, "geladeira", 4)).toThrow(RangeError);
    expect(() => servicoDoBem(BENS.valor, "carro", "pintura")).toThrow(RangeError);
  });
});

describe("coerência com a renda (critério 3)", () => {
  const bens = BENS.valor.bens;
  const comprados = bens.flatMap((b) => b.niveis.filter((n) => n.aquisicao === "compra").map((n) => ({ bem: b, nivel: n })));

  it("as rendas das dificuldades são as do núcleo", () => {
    expect(RENDA).toEqual({ tranquila: 380000, normal: 300000, apertada: 260000 });
  });

  it("nos bens trocados inteiros, o nível 1 < 2 < 3, o 2 cabe numa renda da apertada e o 3 em duas da normal", () => {
    const trocados = bens.filter((b) => GRUPOS_TROCADOS_INTEIROS.includes(b.grupo));
    expect(trocados.length).toBe(8);
    for (const bem of trocados) {
      const [um, dois, tres] = bem.niveis.map((n) => n.precoCentavos);
      expect({ bem: bem.id, crescente: um < dois && dois < tres }).toEqual({ bem: bem.id, crescente: true });
      expect({ bem: bem.id, dois: dois <= RENDA.apertada, tres: tres <= 2 * RENDA.normal }).toEqual({ bem: bem.id, dois: true, tres: true });
    }
  });

  it("nenhum degrau de obra passa de 12 rendas da normal e nenhum nível passa de 24", () => {
    for (const { bem, nivel: n } of comprados) {
      expect({ bem: bem.id, nivel: n.nivel, ate24: n.precoCentavos <= 24 * RENDA.normal }).toEqual({ bem: bem.id, nivel: n.nivel, ate24: true });
      if (bem.grupo !== "veiculo") expect({ bem: bem.id, nivel: n.nivel, ate12: n.precoCentavos <= 12 * RENDA.normal }).toEqual({ bem: bem.id, nivel: n.nivel, ate12: true });
    }
  });

  it("o custo do carro por mês (combustível, seguro e documentos) fica em até 20% da renda da apertada", () => {
    const porMes = ["combustivel", "seguro_e_documentos"].reduce((soma, id) => soma + servicoDoBem(BENS.valor, "carro", id).precoCentavos, 0);
    expect(porMes).toBeLessThanOrEqual(RENDA.apertada / 5);
  });

  it("o nível 2 da geladeira, do fogão, da mesa e da cama é o preço do catálogo da casa do núcleo", () => {
    const doNucleo = Object.fromEntries(CATALOGO_DA_CASA.map((m) => [m.id.replace("ancora-", ""), m.precoCentavos]));
    for (const id of ["geladeira", "fogao", "mesa", "cama"]) expect([id, precoDoNivel(BENS.valor, id, 2)]).toEqual([id, doNucleo[id]]);
  });

  it("todo preço comprado tem origem marcada", () => {
    for (const { bem, nivel: n } of comprados) expect([bem.id, n.nivel, n.origem?.tipo]).toEqual([bem.id, n.nivel, "estimativa"]);
  });
});

describe("encaixes do mundo (critério 12)", () => {
  it("todo bem do arquivo tem encaixe ou está marcado sem modelo, e o mapa não tem bem a mais", () => {
    expect(Object.keys(ENCAIXES_DOS_BENS).sort()).toEqual(BENS.valor.bens.map((b) => b.id).sort());
    for (const [id, encaixes] of Object.entries(ENCAIXES_DOS_BENS)) {
      const ok = encaixes === SEM_MODELO || (encaixes.length > 0 && encaixes.every((e) => ENCAIXES_DO_MUNDO.includes(e)));
      expect([id, ok]).toEqual([id, true]);
    }
    expect(Object.entries(ENCAIXES_DOS_BENS).filter(([, e]) => e === SEM_MODELO).map(([id]) => id)).toEqual(["cortador_de_grama", "maquina_de_lavar", "terreno"]);
  });

  it("cada encaixe do mundo é de um bem só e o rodapé faz parte das paredes e piso", () => {
    const usados = Object.values(ENCAIXES_DOS_BENS).flatMap((e) => (e === SEM_MODELO ? [] : e));
    expect([...usados].sort()).toEqual([...ENCAIXES_DO_MUNDO].sort());
    expect(encaixesDoBem("paredes_e_piso")).toEqual(["parede-interna", "piso", "rodape"]);
    expect(encaixesDoBem("portao_do_carro")).toEqual(["portao-carro"]);
    expect(encaixesDoBem("terreno")).toEqual([]);
    expect(() => encaixesDoBem("piscina")).toThrow(RangeError);
  });

  it("os encaixes que já têm peça na cena existem no mundo com o mesmo nome", () => {
    const existe = (nome) => ENCAIXES.some((e) => e.id === nome || e.id.startsWith(`${nome}-`)) || ALVOS_DE_MATERIAL.includes(nome);
    const semPeca = ENCAIXES_DO_MUNDO.filter((nome) => !existe(nome));
    expect(semPeca).toEqual(["tv", "cozinha", "banheiro", "garagem", "arvore", "horta", "ala"]);
  });
});

describe("gate dos bens (critério 9)", () => {
  it("o arquivo real passa, sem marca nem julgamento nas origens", () => {
    expect(verificarBens(dadosDosBens)).toEqual([]);
    const texto = JSON.stringify(dadosDosBens).toLowerCase();
    expect(texto).not.toContain("sombrite");
    expect(texto).not.toContain("chique");
    expect(verificarBens(arquivoCom(bemValido({ nome: "Horta com Sombrite" }), terreno())).join("\n")).toContain('contém a marca "Sombrite"');
  });

  it("barra marca no nome (também as de palavra comum), na origem e dado pessoal", () => {
    const comMarca = arquivoCom(bemValido({ nome: "Geladeira Brastemp" }), terreno());
    expect(verificarBens(comMarca).join("\n")).toContain('bens.bens[0] ("sofa").nome: contém a marca "Brastemp"');
    const comum = arquivoCom(bemValido({ niveis: [nivel(1, { nome: "Carro Gol" }), nivel(2), nivel(3)] }), terreno());
    expect(verificarBens(comum).join("\n")).toContain('("sofa").niveis[0].nome: contém a marca "Gol"');
    const naOrigem = comNivel(2, { origem: estimativa("Estimativa: anúncio da loja Casas Bahia de 2026.") });
    expect(verificarBens(naOrigem).join("\n")).toContain('("sofa").niveis[1].origem.descricao: contém a marca "Casas Bahia"');
    const pessoal = comNivel(2, { origem: estimativa("Estimativa: orçamento de fulano@exemplo.com.") });
    expect(verificarBens(pessoal).join("\n")).toContain('("sofa").niveis[1].origem.descricao: parece conter');
  });
});
