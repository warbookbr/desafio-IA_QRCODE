// Conteúdo 3: textos educativos com fonte. Critérios 1 a 7 do plano da etapa 3
// (planos/2026-12-10_etapa-3_textos.md): fonte completa e oficial, formato,
// cobertura dos assuntos do jogo, tamanho, marca e dado pessoal, tom sem sermão
// e escolha determinística por semente.
import { readFileSync } from "node:fs";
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
import { PADROES_DE_SERMAO, procurarSermao } from "../regras/tom.js";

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
      "https://evil.com/a.gov.br",
      "https://evil.com/gov.br",
      "https://www.gov.br/guia alimentar.pdf",
      "https://gov.br.exemplo.com",
      "https://agov.br/a.pdf",
    ]) {
      recusa(validarTextos(comFonte({ url })), ["textos.fontes.guia_alimentar.url:"]);
    }
    for (const url of ["https://www.bcb.gov.br/a.pdf", "https://normativos.bcb.gov.br/b.pdf", "https://www.planalto.gov.br/c.htm", "https://gov.br/d"]) {
      expect(validarTextos(comFonte({ url })).ok, url).toBe(true);
    }
  });

  it("recusa título, órgão e URL longos demais", () => {
    recusa(validarTextos(comFonte({ titulo: "T".repeat(121) })), ["textos.fontes.guia_alimentar.titulo:", "no máximo 120"]);
    recusa(validarTextos(comFonte({ orgao: "O".repeat(81) })), ["textos.fontes.guia_alimentar.orgao:", "no máximo 80"]);
    recusa(validarTextos(comFonte({ url: `https://www.gov.br/${"a".repeat(290)}` })), ["textos.fontes.guia_alimentar.url:", "no máximo 300"]);
    expect(validarTextos(comFonte({ titulo: "T".repeat(120), orgao: "O".repeat(80) })).ok).toBe(true);
  });

  it("recusa cadastro de fontes vazio e id de fonte fora do formato", () => {
    recusa(validarTextos({ ...completo(), fontes: {} }), ["textos.fontes: precisa ter pelo menos uma fonte"]);
    const comIdRuim = { ...completo(), fontes: { "Guia Alimentar": { ...FONTE } } };
    recusa(validarTextos(comIdRuim), ['textos.fontes (id "Guia Alimentar"):', "minusculas_com_sublinhado"]);
  });

  it("recusa versão diferente de 1", () => {
    recusa(validarTextos({ ...completo(), versao: 2 }), ["textos.versao:"]);
  });

  it("recusa consulta sem mês e ano e ano fora do intervalo", () => {
    recusa(validarTextos(comFonte({ consulta: "2026-00" })), ["textos.fontes.guia_alimentar.consulta:"]);
    recusa(validarTextos(comFonte({ ano: 2027 })), ["textos.fontes.guia_alimentar.ano:"]);
    recusa(validarTextos(comFonte({ ano: 1987 })), ["textos.fontes.guia_alimentar.ano:"]);
    expect(validarTextos(comFonte({ ano: 1988, consulta: "2026-01" })).ok).toBe(true);
    recusa(validarTextos(comFonte({ consulta: "10/12/2026" })), ["textos.fontes.guia_alimentar.consulta:"]);
    recusa(validarTextos(comFonte({ consulta: "2026-13" })), ["textos.fontes.guia_alimentar.consulta:"]);
    recusa(validarTextos(comFonte({ ano: 2030 })), ["textos.fontes.guia_alimentar.ano:"]);
    recusa(validarTextos(comFonte({ ano: "2014" })), ["textos.fontes.guia_alimentar.ano:"]);
  });

  it("recusa local sem página nem artigo", () => {
    for (const local of ["Capítulo 2", "Cap. 2", "Módulo 3, xp. 32", "p. 1".padEnd(61, "a")]) {
      recusa(validarTextos(completo({ fonte: { id: "guia_alimentar", local } })), [`${ONDE}.fonte.local:`]);
    }
    for (const local of ["Capítulo 2, p. 47", "Módulo 3, p. 32-34", "Art. 28, § 1º", "Arts. 1º e 2º", "Art. 2º-C", "Exercícios do módulo 3, p. 84"]) {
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

// Texto de teste com exatamente `tamanho` caracteres, uma frase só.
const comTamanho = (tamanho) => `Comida feita em casa${" e na hora".repeat(20)}`.slice(0, tamanho - 1) + ".";

describe("tamanho e números (critério 4)", () => {
  it(`aceita ${TAMANHO_MAXIMO_TEXTO} caracteres e recusa ${TAMANHO_MAXIMO_TEXTO + 1}`, () => {
    expect(TAMANHO_MAXIMO_TEXTO).toBe(160);
    expect(validarTextos(completo({ texto: comTamanho(160) })).ok).toBe(true);
    recusa(validarTextos(completo({ texto: comTamanho(161) })), [`${ONDE}.texto:`, "no máximo 160"]);
  });

  it("aceita 30 caracteres e recusa 29", () => {
    expect(validarTextos(completo({ texto: comTamanho(30) })).ok).toBe(true);
    recusa(validarTextos(completo({ texto: comTamanho(29) })), [`${ONDE}.texto: precisa ter pelo menos 30 caracteres`]);
  });

  it("recusa texto com mais de duas frases, contando ponto, interrogação, exclamação e reticências", () => {
    recusa(validarTextos(completo({ texto: "Arroz é bom. Feijão também. Os dois juntos melhor ainda." })), [`${ONDE}.texto: pode ter no máximo duas frases`]);
    recusa(validarTextos(completo({ texto: "Arroz é bom? Feijão também? Os dois juntos melhor ainda." })), ["no máximo duas frases"]);
    recusa(validarTextos(completo({ texto: "Arroz é bom… Feijão também… Os dois juntos melhor ainda." })), ["no máximo duas frases"]);
    expect(validarTextos(completo({ texto: "Arroz com feijão é bom? Os dois juntos são a base do prato." })).ok).toBe(true);
  });

  it("recusa texto sem maiúscula no começo, sem ponto no fim, com quebra de linha, espaço nas pontas ou frases coladas", () => {
    for (const texto of [
      "arroz e feijão são a base do prato de todo dia.",
      "Arroz e feijão são a base do prato de todo dia",
      "Arroz e feijão são a base\ndo prato de todo dia.",
      " Arroz e feijão são a base do prato de todo dia.",
      "Arroz e feijão são a base do prato de todo dia. ",
      "Arroz e feijão são a base.Do prato de todo dia.",
    ]) {
      recusa(validarTextos(completo({ texto })), [`${ONDE}.texto:`]);
    }
  });

  it("recusa algarismo no texto: taxas e valores ficam no núcleo", () => {
    recusa(validarTextos(completo({ texto: "O rotativo do cartão cobra cerca de 15% ao mês, segundo o Banco Central." })), [`${ONDE}.texto: não pode ter algarismo`]);
    recusa(validarTextos(completo({ texto: "Guarde R$ 100,00 por mês na reserva de emergência para os imprevistos." })), ["não pode ter algarismo"]);
    recusa(validarTextos(completo({ texto: "Separe uma parte da renda de 12345 reais todo mês para a reserva." })), ["não pode ter algarismo"]);
  });

  it("o único número aceito é o ano da própria fonte, para datar um dado", () => {
    expect(validarTextos(completo({ texto: "Pelas contas do Guia Alimentar de 2014, a comida feita em casa saía mais barata." })).ok).toBe(true);
    recusa(validarTextos(completo({ texto: "Pelas contas do Guia Alimentar de 2015, a comida feita em casa saía mais barata." })), [
      `${ONDE}.texto: o ano 2015 não é o da fonte (2014)`,
    ]);
  });

  it("o arquivo real respeita o tamanho e as duas frases, e só tem algarismo no ano da fonte", () => {
    for (const { id, texto, fonte } of dadosDosTextos.textos) {
      expect(texto.length, id).toBeLessThanOrEqual(160);
      expect(texto.replaceAll(String(dadosDosTextos.fontes[fonte.id].ano), ""), id).not.toMatch(/\d/);
    }
  });
});

describe("cobertura dos assuntos do jogo (critério 3)", () => {
  const textos = dadosDosTextos.textos;

  it("tem de 30 a 60 textos", () => {
    expect(textos.length).toBeGreaterThanOrEqual(30);
    expect(textos.length).toBeLessThanOrEqual(60);
  });

  it("cada assunto tem pelo menos 2 textos", () => {
    expect(MINIMO_POR_ASSUNTO).toBe(2);
    for (const assunto of Object.keys(ASSUNTOS)) {
      expect(textos.filter((t) => t.assunto === assunto).length, assunto).toBeGreaterThanOrEqual(2);
    }
  });

  // Revisão do PR #16, achado 2: o valor de cada entrada dos mapas.
  it("cada grupo NOVA de alimento tem o assunto de mesmo nome", () => {
    const grupos = Object.keys(GRUPOS_NOVA).filter((g) => g !== "nao_alimento");
    expect(ASSUNTO_DO_GRUPO_NOVA).toEqual(Object.fromEntries(grupos.map((g) => [g, g])));
  });

  it("cada taxa das consequências do núcleo tem o seu assunto; uma nova sem assunto derruba o teste", () => {
    const taxas = Object.entries(VALORES_DAS_CONSEQUENCIAS)
      .filter(([, valor]) => Object.hasOwn(valor, "pontosBase"))
      .map(([chave]) => chave);
    expect(Object.keys(ASSUNTO_DA_CONSEQUENCIA).sort()).toEqual(taxas.sort());
    expect(ASSUNTO_DA_CONSEQUENCIA).toEqual({
      jurosCartao: "juros_do_rotativo",
      jurosParcelado: "parcelamento",
      tetoDeEncargos: "teto_dos_juros",
      rendimentoReserva: "poupanca",
    });
  });

  // Revisão do PR #16, achado 3: as situações vêm do núcleo. Enquanto
  // src/nucleo/regras/balanco.js não exporta a lista, ela é lida dos "return"
  // de situacaoDoSaldo: uma situação nova sem assunto derruba o teste.
  it("cada situação do balanço do mês tem o seu assunto", () => {
    const fonte = readFileSync(new URL("../../nucleo/regras/balanco.js", import.meta.url), "utf8");
    const corpo = fonte.match(/function situacaoDoSaldo\([^)]*\) \{([\s\S]*?)\n\}/)[1];
    const situacoes = [...new Set([...corpo.matchAll(/"([a-z_]+)"/g)].map(([, s]) => s))];
    expect(situacoes.length).toBeGreaterThanOrEqual(4);
    expect(Object.keys(ASSUNTO_DA_SITUACAO).sort()).toEqual(situacoes.sort());
    expect(ASSUNTO_DA_SITUACAO).toEqual({
      positivo: "poupanca",
      zerado: "orcamento",
      coberto_pela_reserva: "reserva_de_emergencia",
      negativo: "juros_do_rotativo",
    });
  });

  it("os assuntos de finanças do minijogo de compras", () => {
    expect(ASSUNTOS_DO_MINIJOGO_DE_COMPRAS).toEqual(["promocao", "lista_de_compras", "comparar_preco", "orcamento"]);
  });

  it("os assuntos dos mapas de finanças são do tema finanças", () => {
    for (const assunto of [...Object.values(ASSUNTO_DA_SITUACAO), ...Object.values(ASSUNTO_DA_CONSEQUENCIA), ...ASSUNTOS_DO_MINIJOGO_DE_COMPRAS]) {
      expect(ASSUNTOS[assunto].tema, assunto).toBe("financas");
    }
  });

  // Revisão do PR #16, achado 5: o balanço negativo mostra um texto do
  // rotativo; os três explicam o que ele é, sem cobrança, e falam do rotativo.
  it("os textos do rotativo explicam o rotativo", () => {
    const doRotativo = textos.filter((t) => t.assunto === "juros_do_rotativo");
    expect(doRotativo.length).toBeGreaterThanOrEqual(3);
    for (const { id, texto } of doRotativo) expect(texto, id).toMatch(/rotativo/);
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

  it("no título e no órgão, só a lista geral: palavra comum passa", () => {
    expect(verificarTextos(comFonte({ titulo: "Veja o Guia Alimentar para a População Brasileira" }))).toEqual([]);
  });

  it("barra marca no órgão da fonte", () => {
    expect(verificarTextos(comFonte({ orgao: "Instituto Nestlé" })).join("\n")).toContain('textos.fontes.guia_alimentar.orgao: contém a marca "Nestlé"');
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

// Revisão do PR #16, achado 4: padrões de cobrança e julgamento dirigidos ao
// jogador, não palavras soltas. Cada padrão tem uma frase que só ele barra.
const EXEMPLO_DE_CADA_PADRAO = {
  "você deve": "Você deve guardar parte da renda todo mês.",
  "você precisa": "Você precisa cortar os doces da lista.",
  "você tem que": "Você tem que pagar a fatura inteira.",
  "você não pode": "Você não pode gastar mais do que ganha.",
  "é preciso": "É preciso guardar dinheiro todo mês.",
  devemos: "Devemos comer mais frutas e legumes.",
  "não gaste": "Não gaste com o que não está na lista.",
  fuja: "Fuja do rotativo do cartão.",
  porcaria: "Salgadinhos de pacote são porcarias.",
  vilão: "O açúcar é o grande vilão da saúde.",
  evite: "Evitem o refrigerante no almoço.",
  "não compre": "Nunca compre por impulso no mercado.",
  "não coma": "Não coma doce antes do almoço.",
  "é errado": "Gastar a reserva com bobagem é errado.",
  "culpa sua": "A dívida do cartão é culpa sua.",
  vergonha: "Que vergonha fechar o mês no vermelho.",
  irresponsável: "Usar o cartão assim é irresponsável.",
  "é lixo": "Refrigerante é lixo em garrafa.",
  veneno: "O açúcar branco é um veneno.",
  proibido: "Doce está proibido nesta casa.",
  engorda: "Pão branco engorda demais.",
  "pare de": "Pare de comprar doce toda semana.",
  burrice: "Pagar só o mínimo da fatura é burrice.",
  "!": "Pague a fatura inteira e fique longe dos juros!",
};

// Frases legítimas, muitas do próprio Caderno do Banco Central e da Resolução
// 4.549, que a lista de palavras soltas barrava.
const FRASES_QUE_PASSAM = [
  "Quem deve no rotativo paga juros sobre o saldo.",
  "A parcela deve caber no orçamento do mês.",
  "Consumir não é errado.",
  "Não existe escolha certa ou errada.",
  "Os juros não são nem mocinho nem vilão.",
  "Os juros não são o mocinho nem o vilão.",
  "Dá para aproveitar um doce sem culpa.",
  "Planejar as compras deixa menos comida no lixo.",
  "O parcelamento tem de ser mais vantajoso do que o rotativo.",
  "Nunca é tarde para começar a poupar.",
  "O rótulo é obrigatório nos alimentos embalados.",
  "O saldo devedor da fatura vai para o parcelamento.",
  "Comer com a família deixa a refeição mais gostosa.",
  "Você pode comparar o preço por quilo.",
  "Na vila, a feira abre cedo.",
  "Muita gente não compreende os juros compostos de primeira.",
];

describe("tom sem sermão (critério 6)", () => {
  it("todo padrão tem uma frase de exemplo, e vice-versa", () => {
    expect(PADROES_DE_SERMAO.map(([nome]) => nome).sort()).toEqual(Object.keys(EXEMPLO_DE_CADA_PADRAO).filter((n) => n !== "!").sort());
  });

  it.each(Object.entries(EXEMPLO_DE_CADA_PADRAO))("%s: só ele barra a frase de exemplo", (nome, frase) => {
    expect(procurarSermao(frase)).toEqual([nome]);
    expect(verificarTextos(completo({ texto: frase.length >= 30 ? frase : `${frase} Fim da frase de teste.` })).join("\n")).toContain(
      `${ONDE}.texto: tom de sermão (${JSON.stringify(nome)})`,
    );
  });

  it.each(FRASES_QUE_PASSAM)("deixa passar: %s", (frase) => {
    expect(procurarSermao(frase)).toEqual([]);
  });

  it("procura sem acento, sem diferença de maiúscula e com plural e flexão", () => {
    expect(procurarSermao("VOCÊ DEVERIA guardar mais.")).toEqual(["você deve"]);
    expect(procurarSermao("voce nao deve gastar tanto.")).toEqual(["você deve"]);
    expect(procurarSermao("Os vilões do mercado.")).toEqual(["vilão"]);
    expect(procurarSermao("Não gastem a reserva.")).toEqual(["não gaste"]);
    expect(procurarSermao("Fujam das promoções.")).toEqual(["fuja"]);
    expect(procurarSermao("Isso é uma porcaria.")).toEqual(["porcaria"]);
    expect(procurarSermao("Deveríamos poupar.")).toEqual(["devemos"]);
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

  it("textosDoAssunto com assunto desconhecido lança RangeError; assunto conhecido sem textos também, ao escolher", () => {
    expect(() => textosDoAssunto(dados, "dieta")).toThrow(RangeError);
    const { valor: pequeno } = validarTextos(completo());
    expect(textosDoAssunto(pequeno, "agua")).toEqual([]);
    expect(() => escolherTexto(pequeno, "agua", 1)).toThrow(/não tem textos/);
  });

  it("textosDoAssunto devolve os textos na ordem do arquivo", () => {
    const ids = textosDoAssunto(dados, "orcamento").map((t) => t.id);
    expect(ids).toEqual(dados.textos.filter((t) => t.assunto === "orcamento").map((t) => t.id));
  });
});
