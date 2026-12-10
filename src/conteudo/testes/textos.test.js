// Conteúdo 3: textos educativos com fonte. Critérios 1 a 7 do plano da etapa 3
// (planos/2026-12-10_etapa-3_textos.md): fonte completa e oficial, formato,
// cobertura dos assuntos do jogo, tamanho, marca e dado pessoal, tom sem sermão
// e escolha determinística por semente.
import { describe, expect, it } from "vitest";
import { VALORES_DAS_CONSEQUENCIAS } from "../../nucleo/regras/valores_das_consequencias.js";
import dadosDosTextos from "../dados/textos.json";
import { verificarTextos } from "../regras/gate_conteudo.js";
import { GRUPOS_NOVA } from "../regras/produtos.js";
import {
  ASSUNTOS,
  ASSUNTO_DA_CONSEQUENCIA,
  ASSUNTO_DA_SITUACAO,
  ASSUNTO_DO_GRUPO_NOVA,
  ASSUNTOS_DO_MINIJOGO_DE_COMPRAS,
  MINIMO_POR_ASSUNTO,
  TAMANHO_MAXIMO_TEXTO,
  escolherTexto,
  textosDoAssunto,
  validarTextos,
} from "../regras/textos.js";
import { PALAVRAS_DE_SERMAO, procurarSermao } from "../regras/tom.js";

const FONTE = {
  titulo: "Guia Alimentar para a População Brasileira, 2ª edição",
  orgao: "Ministério da Saúde",
  ano: 2014,
  consulta: "2026-12",
  url: "https://www.gov.br/secretariageral/pt-br/consea/acervo/publicacoes/alimentacao-adequada-e-saudavel/guia-alimentar-para-a-populacao-brasileira-2014.pdf",
};

const textoValido = (extra = {}) => ({
  id: "ultraprocessado_regra_de_ouro",
  tema: "alimentacao",
  assunto: "ultraprocessado",
  texto: "A regra de ouro do Guia Alimentar é preferir alimentos in natura e preparações culinárias aos ultraprocessados.",
  fonte: { id: "guia_alimentar", local: "Capítulo 2, p. 47" },
  ...extra,
});
const outroTexto = () =>
  textoValido({
    id: "in_natura_base",
    assunto: "in_natura",
    texto: "Arroz, feijão, legumes, frutas, ovos e leite são a base de uma alimentação equilibrada e saborosa.",
    fonte: { id: "guia_alimentar", local: "Capítulo 2, p. 49" },
  });

const arquivoCom = (...textos) => ({ versao: 1, fontes: { guia_alimentar: { ...FONTE } }, textos });
const completo = (extra = {}) => arquivoCom(textoValido(extra), outroTexto());
const comFonte = (extra) => ({ ...completo(), fontes: { guia_alimentar: { ...FONTE, ...extra } } });

// As mensagens de campo faltando, desconhecido e tipo errado vêm de
// src/nucleo/contrato/validacao.js: aqui só se confere o caminho do campo.
function recusa(validacao, trechos) {
  expect(validacao.ok).toBe(false);
  const texto = validacao.erros.join("\n");
  for (const trecho of trechos) expect(texto).toContain(trecho);
}

const ONDE = 'textos.textos[0] ("ultraprocessado_regra_de_ouro")';

describe("validarTextos: formato (critério 2)", () => {
  it("aceita um arquivo correto e devolve uma cópia congelada", () => {
    const validacao = validarTextos(completo());
    expect(validacao.ok).toBe(true);
    expect(Object.isFrozen(validacao.valor.textos[0].fonte)).toBe(true);
    expect(Object.isFrozen(validacao.valor.fontes.guia_alimentar)).toBe(true);
  });

  it("recusa campo faltando e campo desconhecido dizendo o texto e o campo", () => {
    const { tema: _sem, ...semTema } = textoValido();
    recusa(validarTextos(arquivoCom(semTema, outroTexto())), [`${ONDE}.tema:`]);
    recusa(validarTextos(completo({ fonte: { id: "guia_alimentar" } })), [`${ONDE}.fonte.local:`]);
    recusa(validarTextos(completo({ autor: "X" })), [`${ONDE}.autor:`]);
    recusa(validarTextos({ ...completo(), fonte: "X" }), ["textos.fonte:"]);
  });

  it("recusa tipo errado", () => {
    recusa(validarTextos(completo({ texto: 12 })), [`${ONDE}.texto:`]);
    recusa(validarTextos(completo({ fonte: "Guia Alimentar" })), [`${ONDE}.fonte:`]);
    recusa(validarTextos({ ...completo(), textos: {} }), ["textos.textos:"]);
    recusa(validarTextos({ ...completo(), fontes: [] }), ["textos.fontes:"]);
    recusa(validarTextos(null), ["textos:"]);
  });

  it("recusa id fora do formato e id repetido", () => {
    recusa(validarTextos(completo({ id: "Regra de ouro" })), ["textos.textos[0]", "minusculas_com_sublinhado"]);
    recusa(validarTextos(arquivoCom(textoValido(), textoValido())), ['textos.textos[1] ("ultraprocessado_regra_de_ouro").id: repete']);
  });

  it("recusa tema e assunto fora da lista e assunto de outro tema", () => {
    recusa(validarTextos(completo({ tema: "saude" })), [`${ONDE}.tema:`, "alimentacao, financas"]);
    recusa(validarTextos(completo({ assunto: "dieta" })), [`${ONDE}.assunto:`]);
    recusa(validarTextos(completo({ tema: "financas" })), [`${ONDE}.tema: o assunto "ultraprocessado" é do tema "alimentacao"`]);
  });

  it("todo assunto tem tema e rótulo", () => {
    for (const [id, assunto] of Object.entries(ASSUNTOS)) {
      expect(["alimentacao", "financas"], id).toContain(assunto.tema);
      expect(assunto.rotulo.length, id).toBeGreaterThan(2);
    }
  });
});

describe("fonte de cada texto (critério 1)", () => {
  it("recusa texto com fonte desconhecida", () => {
    recusa(validarTextos(completo({ fonte: { id: "blog", local: "p. 1" } })), [`${ONDE}.fonte.id: precisa ser uma das fontes`]);
  });

  it("recusa fonte sem título, órgão, ano, consulta ou URL", () => {
    for (const campo of ["titulo", "orgao", "ano", "consulta", "url"]) {
      const { [campo]: _sem, ...semCampo } = FONTE;
      recusa(validarTextos({ ...completo(), fontes: { guia_alimentar: semCampo } }), [`textos.fontes.guia_alimentar.${campo}:`]);
    }
  });

  it("recusa URL fora de gov.br ou sem https", () => {
    for (const url of [
      "http://www.gov.br/guia.pdf",
      "https://www.exemplo.com.br/guia.pdf",
      "https://gov.br.exemplo.com/guia.pdf",
      "https://faolex.fao.org/docs/pdf/bra214639.pdf",
      "guia.pdf",
    ]) {
      recusa(validarTextos(comFonte({ url })), ["textos.fontes.guia_alimentar.url:"]);
    }
    for (const url of ["https://www.bcb.gov.br/a.pdf", "https://normativos.bcb.gov.br/b.pdf", "https://www.planalto.gov.br/c.htm", "https://gov.br/d"]) {
      expect(validarTextos(comFonte({ url })).ok, url).toBe(true);
    }
  });

  it("recusa consulta sem mês e ano e ano fora do intervalo", () => {
    recusa(validarTextos(comFonte({ consulta: "10/12/2026" })), ["textos.fontes.guia_alimentar.consulta:"]);
    recusa(validarTextos(comFonte({ consulta: "2026-13" })), ["textos.fontes.guia_alimentar.consulta:"]);
    recusa(validarTextos(comFonte({ ano: 2030 })), ["textos.fontes.guia_alimentar.ano:"]);
    recusa(validarTextos(comFonte({ ano: "2014" })), ["textos.fontes.guia_alimentar.ano:"]);
  });

  it("recusa local sem página nem artigo", () => {
    recusa(validarTextos(completo({ fonte: { id: "guia_alimentar", local: "Capítulo 2" } })), [`${ONDE}.fonte.local:`]);
    for (const local of ["Capítulo 2, p. 47", "Módulo 3, p. 32-34", "Art. 28, § 1º", "Exercícios do módulo 3, p. 84"]) {
      expect(validarTextos(completo({ fonte: { id: "guia_alimentar", local } })).ok, local).toBe(true);
    }
  });

  it("no arquivo real, toda fonte é oficial e completa e é usada por algum texto", () => {
    const validacao = validarTextos(dadosDosTextos);
    expect(validacao.erros).toBeUndefined();
    const usadas = new Set(dadosDosTextos.textos.map((t) => t.fonte.id));
    expect([...usadas].sort()).toEqual(Object.keys(dadosDosTextos.fontes).sort());
    for (const fonte of Object.values(dadosDosTextos.fontes)) {
      expect(new URL(fonte.url).hostname).toMatch(/(^|\.)gov\.br$/);
      expect(fonte.consulta).toBe("2026-12");
    }
  });
});

describe("tamanho e números (critério 4)", () => {
  it(`recusa texto com mais de ${TAMANHO_MAXIMO_TEXTO} caracteres`, () => {
    recusa(validarTextos(completo({ texto: `${"Comida feita em casa, ".repeat(8)}sempre.` })), [`${ONDE}.texto:`, `no máximo ${TAMANHO_MAXIMO_TEXTO}`]);
  });

  it("recusa texto com mais de duas frases", () => {
    recusa(validarTextos(completo({ texto: "Arroz é bom. Feijão também. Os dois juntos melhor ainda." })), [`${ONDE}.texto: pode ter no máximo duas frases`]);
  });

  it("recusa algarismo no texto: taxas e valores ficam no núcleo", () => {
    recusa(validarTextos(completo({ texto: "O rotativo do cartão cobra cerca de 15% ao mês, segundo o Banco Central." })), [`${ONDE}.texto: não pode ter algarismo`]);
    recusa(validarTextos(completo({ texto: "Guarde R$ 100,00 por mês na reserva de emergência para os imprevistos." })), ["não pode ter algarismo"]);
  });

  it("o arquivo real respeita o tamanho, as duas frases e não tem algarismo", () => {
    for (const { id, texto } of dadosDosTextos.textos) {
      expect(texto.length, id).toBeLessThanOrEqual(TAMANHO_MAXIMO_TEXTO);
      expect(texto, id).not.toMatch(/\d/);
    }
  });
});

describe("cobertura dos assuntos do jogo (critério 3)", () => {
  const textos = dadosDosTextos.textos;

  it("tem de 30 a 60 textos", () => {
    expect(textos.length).toBeGreaterThanOrEqual(30);
    expect(textos.length).toBeLessThanOrEqual(60);
  });

  it(`cada assunto tem pelo menos ${MINIMO_POR_ASSUNTO} textos`, () => {
    for (const assunto of Object.keys(ASSUNTOS)) {
      expect(textos.filter((t) => t.assunto === assunto).length, assunto).toBeGreaterThanOrEqual(MINIMO_POR_ASSUNTO);
    }
  });

  it("cada grupo NOVA de alimento tem assunto", () => {
    const grupos = Object.keys(GRUPOS_NOVA).filter((g) => g !== "nao_alimento");
    expect(Object.keys(ASSUNTO_DO_GRUPO_NOVA).sort()).toEqual(grupos.sort());
    for (const assunto of Object.values(ASSUNTO_DO_GRUPO_NOVA)) expect(ASSUNTOS).toHaveProperty(assunto);
  });

  it("cada taxa das consequências do núcleo tem assunto; uma nova sem assunto derruba o teste", () => {
    const taxas = Object.entries(VALORES_DAS_CONSEQUENCIAS)
      .filter(([, valor]) => Object.hasOwn(valor, "pontosBase"))
      .map(([chave]) => chave);
    expect(taxas.sort()).toEqual(Object.keys(ASSUNTO_DA_CONSEQUENCIA).sort());
    for (const assunto of Object.values(ASSUNTO_DA_CONSEQUENCIA)) expect(ASSUNTOS).toHaveProperty(assunto);
  });

  it("cada situação do balanço do mês tem assunto", () => {
    // As situações de src/nucleo/regras/balanco.js (situacaoDoSaldo, não exportada).
    expect(Object.keys(ASSUNTO_DA_SITUACAO).sort()).toEqual(["coberto_pela_reserva", "negativo", "positivo", "zerado"]);
    for (const assunto of Object.values(ASSUNTO_DA_SITUACAO)) expect(ASSUNTOS).toHaveProperty(assunto);
  });

  it("o minijogo de compras tem promoção, lista de compras e comparação de preço", () => {
    expect(ASSUNTOS_DO_MINIJOGO_DE_COMPRAS).toEqual(expect.arrayContaining(["promocao", "lista_de_compras", "comparar_preco"]));
    for (const assunto of ASSUNTOS_DO_MINIJOGO_DE_COMPRAS) expect(ASSUNTOS).toHaveProperty(assunto);
  });

  it("os dois temas têm textos", () => {
    expect(textos.filter((t) => t.tema === "alimentacao").length).toBeGreaterThanOrEqual(15);
    expect(textos.filter((t) => t.tema === "financas").length).toBeGreaterThanOrEqual(15);
  });
});

describe("gate de conteúdo dos textos (critério 5)", () => {
  it("o arquivo real passa sem nenhum problema", () => {
    expect(verificarTextos(dadosDosTextos)).toEqual([]);
  });

  it("devolve os erros de formato", () => {
    expect(verificarTextos(completo({ tema: "saude" })).join("\n")).toContain(`${ONDE}.tema:`);
  });

  it("barra marca no texto, no título e no local", () => {
    expect(verificarTextos(completo({ texto: "Troque o refrigerante Coca-Cola por água, leite ou frutas no dia a dia." })).join("\n")).toContain(
      `${ONDE}.texto: contém a marca "Coca-Cola"`,
    );
    expect(verificarTextos(comFonte({ titulo: "Guia do Zaffari" })).join("\n")).toContain(
      'textos.fontes.guia_alimentar.titulo: contém a marca "Zaffari"',
    );
    expect(verificarTextos(completo({ fonte: { id: "guia_alimentar", local: "Nestlé, p. 3" } })).join("\n")).toContain(
      `${ONDE}.fonte.local: contém a marca "Nestlé"`,
    );
  });

  it("não barra palavra comum que é marca só no nome do produto", () => {
    expect(verificarTextos(completo({ texto: "Veja o preço por quilo antes de escolher entre dois pacotes parecidos." }))).toEqual([]);
  });

  it("barra dado pessoal", () => {
    const problemas = (texto) => verificarTextos(completo({ texto })).join("\n");
    expect(problemas("Mande a lista de compras para maria@exemplo.com antes de sair de casa.")).toContain(`${ONDE}.texto: parece conter e-mail`);
    expect(problemas("Ligue para (51) 3333-4444 e pergunte o preço do quilo do feijão.")).toContain("parece conter telefone");
  });
});

describe("tom sem sermão (critério 6)", () => {
  it.each([
    ["Você deveria comer mais frutas e legumes todos os dias da semana.", "voce deveria"],
    ["O jogador deve guardar parte da renda na reserva de emergência.", "deve"],
    ["Nunca compre ultraprocessados quando for ao mercado com fome.", "nunca"],
    ["Comer biscoito recheado dá culpa e vergonha no fim do mês.", "culpa"],
    ["Refrigerante é proibido em uma alimentação equilibrada e saudável.", "proibido"],
    ["Evite o rotativo do cartão de crédito sempre que puder.", "evite"],
    ["Salgadinho de pacote é lixo e não alimenta ninguém de verdade.", "lixo"],
    ["Pague a fatura inteira e fique longe dos juros do rotativo!", "!"],
  ])("barra %s", (texto, palavra) => {
    expect(procurarSermao(texto)).toContain(palavra);
    expect(verificarTextos(completo({ texto })).join("\n")).toContain(`${ONDE}.texto: tom de sermão (${JSON.stringify(palavra)})`);
  });

  it("procura por palavra inteira, sem acento e sem diferença de maiúscula", () => {
    expect(procurarSermao("O saldo devedor da fatura vai para o parcelamento.")).toEqual([]);
    expect(procurarSermao("Os juros são o custo de antecipar uma compra.")).toEqual([]);
    expect(procurarSermao("VOCÊ DEVERIA guardar mais.")).toContain("voce deveria");
    expect(procurarSermao("Não há culpado aqui.")).toEqual([]);
  });

  it("a lista de palavras está normalizada (sem acento e em minúscula)", () => {
    for (const palavra of PALAVRAS_DE_SERMAO) {
      expect(palavra).toBe(palavra.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase());
    }
  });

  it("o arquivo real não tem sermão", () => {
    for (const { id, texto } of dadosDosTextos.textos) expect(procurarSermao(texto), id).toEqual([]);
  });
});

describe("escolherTexto (critério 7)", () => {
  const { valor: dados } = validarTextos(dadosDosTextos);

  it("a mesma semente dá o mesmo texto", () => {
    for (const assunto of Object.keys(ASSUNTOS)) {
      for (const semente of [1, 2, 42, -7, 2 ** 31]) {
        expect(escolherTexto(dados, assunto, semente)).toEqual(escolherTexto(dados, assunto, semente));
      }
    }
  });

  it("só escolhe textos do assunto, com a fonte completa e congelado", () => {
    for (const assunto of Object.keys(ASSUNTOS)) {
      const escolhido = escolherTexto(dados, assunto, 7);
      expect(escolhido.assunto).toBe(assunto);
      expect(escolhido.tema).toBe(ASSUNTOS[assunto].tema);
      expect(Object.keys(escolhido.fonte).sort()).toEqual(["ano", "consulta", "local", "orgao", "titulo", "url"]);
      expect(escolhido.fonte.local).toBe(dados.textos.find((t) => t.id === escolhido.id).fonte.local);
      expect(Object.isFrozen(escolhido)).toBe(true);
      expect(Object.isFrozen(escolhido.fonte)).toBe(true);
    }
  });

  it("sementes diferentes alcançam todos os textos do assunto", () => {
    for (const assunto of Object.keys(ASSUNTOS)) {
      const vistos = new Set();
      for (let semente = 1; semente <= 200; semente += 1) vistos.add(escolherTexto(dados, assunto, semente).id);
      expect([...vistos].sort(), assunto).toEqual(textosDoAssunto(dados, assunto).map((t) => t.id).sort());
    }
  });

  it("com evitar, escolhe entre os outros; sem sobrar nenhum, volta a todos", () => {
    const ids = textosDoAssunto(dados, "promocao").map((t) => t.id);
    for (let semente = 1; semente <= 50; semente += 1) {
      const evitar = ids.slice(1);
      expect(escolherTexto(dados, "promocao", semente, { evitar }).id).toBe(ids[0]);
      expect(ids).toContain(escolherTexto(dados, "promocao", semente, { evitar: ids }).id);
    }
    expect(escolherTexto(dados, "promocao", 3, { evitar: ids })).toEqual(escolherTexto(dados, "promocao", 3));
  });

  it("assunto desconhecido lança RangeError e semente que não é inteira lança TypeError", () => {
    expect(() => escolherTexto(dados, "dieta", 1)).toThrow(RangeError);
    expect(() => escolherTexto(dados, "promocao", 1.5)).toThrow(TypeError);
    expect(() => escolherTexto(dados, "promocao", "1")).toThrow(TypeError);
  });

  it("textosDoAssunto devolve os textos na ordem do arquivo", () => {
    const ids = textosDoAssunto(dados, "orcamento").map((t) => t.id);
    expect(ids).toEqual(dados.textos.filter((t) => t.assunto === "orcamento").map((t) => t.id));
  });
});
