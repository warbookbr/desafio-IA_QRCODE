// Conteúdo 4: catálogo de eventos. Critérios 4 a 9 e 11 do plano da etapa 4
// (planos/2026-12-11_etapa-4_eventos-e-precos.md): formato, cobertura, o carro
// quebrado do protótipo, opção completa, dominância, origem do custo, texto no
// tom do projeto e a leitura pura para o núcleo.
import { describe, expect, it } from "vitest";
import { DIFICULDADES } from "../../nucleo/regras/valores_da_dificuldade.js";
import { VALORES_DO_BEM_ESTAR } from "../../nucleo/regras/valores_do_bem_estar.js";
import { URGENTE } from "../../mundo/regras/exemplos.js";
import dadosDosBens from "../dados/bens.json";
import dadosDosEventos from "../dados/eventos.json";
import { servicoDoBem, precoDoNivel, validarBens } from "../regras/bens.js";
import * as catalogo from "../regras/catalogo.js";
import {
  EIXOS_DA_DOMINANCIA,
  HORIZONTE_SEMANAS,
  NECESSIDADES,
  TEMAS_DOS_EVENTOS,
  custoComIntensidade,
  dominancias,
  eventosPossiveis,
  resumoDaOpcao,
  sortearEvento,
  validarEventos,
} from "../regras/eventos.js";
import { verificarEventos } from "../regras/gate_conteudo.js";

const BENS = validarBens(dadosDosBens).valor;
const estimativa = { tipo: "estimativa", descricao: "Estimativa de dezembro de 2026: conserto simples." };
const parado = { custoCentavos: 0, saude: 0, energia: 0, bemEstar: 0 };

const opcao = (extra = {}) => ({
  id: "consertar",
  texto: "Consertar agora",
  agora: { ...parado, custoCentavos: 20000 },
  aoLongoDoTempo: null,
  risco: null,
  deixaQuebrado: false,
  origem: estimativa,
  necessidades: { comida: { fica: "igual", texto: "A comida continua fresca." } },
  ...extra,
});
const esperar = (extra = {}) =>
  opcao({
    id: "esperar",
    texto: "Deixar como está",
    agora: { ...parado },
    aoLongoDoTempo: { ...parado, bemEstar: -1, por: "mes", vezes: "ate_resolver" },
    deixaQuebrado: true,
    origem: null,
    necessidades: { comida: { fica: "pior", texto: "Parte da comida estraga antes da hora." } },
    ...extra,
  });

const eventoValido = (extra = {}) => ({
  id: "geladeira_barulho",
  tipo: "leve",
  tema: "eletrodomesticos",
  titulo: "Geladeira barulhenta",
  texto: "A geladeira está fazendo um barulho novo à noite.",
  gatilho: { bens: [{ bem: "geladeira", nivelMinimo: 1, nivelMaximo: 1 }], mesMinimo: 1 },
  pesos: { tranquila: 2, normal: 3, apertada: 3 },
  afeta: ["comida"],
  piora: { aCadaSemanas: 4, custoPontosBase: 3000, saude: 0, bemEstar: -1, vezes: 2, viraEvento: "geladeira_quebrou" },
  opcoes: [opcao(), esperar()],
  ...extra,
});
const urgenteValido = (extra = {}) =>
  eventoValido({ id: "geladeira_quebrou", tipo: "urgente", titulo: "A geladeira parou", texto: "A geladeira parou de gelar de vez.", piora: null, ...extra });

const arquivoCom = (...eventos) => ({ versao: 1, eventos });
const completo = (extra = {}) => arquivoCom(eventoValido(extra), urgenteValido());
const comOpcao = (extra) => completo({ opcoes: [opcao(extra), esperar()] });

function recusa(validacao, trechos) {
  expect(validacao.ok).toBe(false);
  const texto = validacao.erros.join("\n");
  for (const trecho of trechos) expect(texto).toContain(trecho);
}

describe("validarEventos: formato (critério 4)", () => {
  it("aceita um arquivo bem formado e devolve uma cópia congelada", () => {
    const validacao = validarEventos(completo(), BENS);
    expect(validacao.ok ? [] : validacao.erros).toEqual([]);
    expect(Object.isFrozen(validacao.valor.eventos[0].opcoes[0].agora)).toBe(true);
  });

  it("recusa campo faltando, campo a mais e versão errada", () => {
    const { pesos: _pesos, ...semPesos } = eventoValido();
    recusa(validarEventos(arquivoCom(semPesos, urgenteValido()), BENS), ['eventos.eventos[0] ("geladeira_barulho").pesos: campo obrigatório faltando.']);
    recusa(validarEventos(completo({ cor: "azul" }), BENS), ['("geladeira_barulho").cor: campo desconhecido.']);
    recusa(validarEventos({ ...completo(), versao: 3 }, BENS), ["eventos.versao:"]);
  });

  it("recusa id repetido e tipo ou tema desconhecido", () => {
    recusa(validarEventos(arquivoCom(eventoValido(), urgenteValido(), eventoValido()), BENS), ['eventos.eventos[2] ("geladeira_barulho").id: repete o id de eventos[0]']);
    recusa(validarEventos(completo({ tipo: "grave" }), BENS), ['("geladeira_barulho").tipo: precisa ser um destes valores: leve, urgente']);
    recusa(validarEventos(completo({ tema: "esporte" }), BENS), ['("geladeira_barulho").tema: precisa ser um destes valores']);
    expect(Object.keys(TEMAS_DOS_EVENTOS)).toEqual(["casa", "eletrodomesticos", "carro", "saude", "trabalho", "familia", "promocao", "oportunidade"]);
  });

  it("recusa gatilho com bem fora do catálogo ou nível invertido", () => {
    recusa(validarEventos(completo({ gatilho: { bens: [{ bem: "piscina", nivelMinimo: 1, nivelMaximo: 1 }], mesMinimo: 1 } }), BENS), [
      '("geladeira_barulho").gatilho.bens[0].bem: não há bem com o id "piscina"',
    ]);
    recusa(validarEventos(completo({ gatilho: { bens: [{ bem: "geladeira", nivelMinimo: 2, nivelMaximo: 1 }], mesMinimo: 1 } }), BENS), [
      '("geladeira_barulho").gatilho.bens[0].nivelMaximo: precisa ser no mínimo o nivelMinimo (2)',
    ]);
  });

  it("recusa pesos fora de 0 a 10, dificuldade a mais ou todos zero", () => {
    recusa(validarEventos(completo({ pesos: { tranquila: 11, normal: 3, apertada: 3 } }), BENS), ['("geladeira_barulho").pesos.tranquila: precisa estar entre 0 e 10']);
    recusa(validarEventos(completo({ pesos: { tranquila: 1, normal: 1, apertada: 1, dificil: 1 } }), BENS), ['("geladeira_barulho").pesos.dificil: campo desconhecido.']);
    recusa(validarEventos(completo({ pesos: { tranquila: 0, normal: 0, apertada: 0 } }), BENS), ['("geladeira_barulho").pesos: pelo menos uma dificuldade precisa de peso acima de zero']);
  });

  it("recusa necessidade desconhecida ou repetida em afeta", () => {
    recusa(validarEventos(completo({ afeta: ["lazer"] }), BENS), ['("geladeira_barulho").afeta[0]: precisa ser um destes valores: trabalho, comida, sono, higiene']);
    recusa(validarEventos(completo({ afeta: ["comida", "comida"] }), BENS), ['("geladeira_barulho").afeta[1]: repete a necessidade "comida"']);
    recusa(validarEventos(completo({ afeta: [] }), BENS), ['("geladeira_barulho").afeta: precisa ter pelo menos uma necessidade']);
    expect(Object.keys(NECESSIDADES)).toEqual(["trabalho", "comida", "sono", "higiene"]);
  });

  it("exige piora nos leves, que piore algo, e nula nos urgentes", () => {
    recusa(validarEventos(completo({ piora: null }), BENS), ['("geladeira_barulho").piora: o evento leve precisa dizer quanto piora se esperar']);
    recusa(validarEventos(completo({ piora: { aCadaSemanas: 4, custoPontosBase: 0, saude: 0, bemEstar: 0, vezes: 2, viraEvento: null } }), BENS), [
      '("geladeira_barulho").piora: precisa piorar o custo, a saúde ou o bem-estar',
    ]);
    const urgenteComPiora = urgenteValido({ piora: eventoValido().piora });
    recusa(validarEventos(arquivoCom(eventoValido(), urgenteComPiora), BENS), ['("geladeira_quebrou").piora: o evento urgente não espera; precisa ser null']);
  });

  it("recusa piora que vira um evento que não existe ou não é urgente", () => {
    const piora = (viraEvento) => ({ ...eventoValido().piora, viraEvento });
    recusa(validarEventos(completo({ piora: piora("fogao_explodiu") }), BENS), ['("geladeira_barulho").piora.viraEvento: não há evento com o id "fogao_explodiu"']);
    const outroLeve = eventoValido({ id: "outro_leve", piora: piora(null) });
    recusa(validarEventos(arquivoCom(eventoValido({ piora: piora("outro_leve") }), outroLeve), BENS), ['("geladeira_barulho").piora.viraEvento: "outro_leve" precisa ser um evento urgente']);
  });

  it("exige de 2 a 3 opções com ids diferentes", () => {
    recusa(validarEventos(completo({ opcoes: [opcao()] }), BENS), ['("geladeira_barulho").opcoes: precisa ter de 2 a 3 opções; recebi 1']);
    recusa(validarEventos(completo({ opcoes: [opcao(), esperar(), opcao({ id: "x" }), opcao({ id: "y" })] }), BENS), ["precisa ter de 2 a 3 opções; recebi 4"]);
    recusa(validarEventos(completo({ opcoes: [opcao(), opcao()] }), BENS), ['("geladeira_barulho").opcoes[1] ("consertar").id: repete o id de opcoes[0]']);
  });
});

describe("opção completa (critério 6)", () => {
  it("recusa a opção sem a necessidade que o evento afeta, dizendo evento, opção e necessidade", () => {
    const evento = completo({ afeta: ["comida", "sono"] });
    const erros = verificarEventos(evento, BENS).join("\n");
    expect(erros).toContain('eventos.eventos[0] ("geladeira_barulho").opcoes[0] ("consertar").necessidades: não diz como fica a necessidade "sono"');
    expect(erros).toContain('("esperar").necessidades: não diz como fica a necessidade "sono"');
  });

  it("recusa necessidade que o evento não afeta e fica desconhecido", () => {
    recusa(validarEventos(comOpcao({ necessidades: { comida: { fica: "igual", texto: "Igual." }, sono: { fica: "igual", texto: "Igual." } } }), BENS), [
      '("consertar").necessidades.sono: o evento não afeta "sono"',
    ]);
    recusa(validarEventos(comOpcao({ necessidades: { comida: { fica: "talvez", texto: "Igual." } } }), BENS), ['("consertar").necessidades.comida.fica: precisa ser um destes valores: igual, melhor, pior']);
  });

  it("recusa custo fora de reais inteiros e efeito fora dos limites", () => {
    recusa(validarEventos(comOpcao({ agora: { ...parado, custoCentavos: 20050 } }), BENS), ['("consertar").agora.custoCentavos: precisa ser múltiplo de 100']);
    recusa(validarEventos(comOpcao({ agora: { ...parado, custoCentavos: 20000, saude: 11 } }), BENS), ['("consertar").agora.saude: precisa estar entre -10 e 10']);
    recusa(validarEventos(comOpcao({ agora: { ...parado, custoCentavos: 20000, energia: 5 } }), BENS), ['("consertar").agora.energia: precisa estar entre -20 e 0']);
  });

  it("recusa ao longo do tempo sem período, vazio ou além de 6 meses", () => {
    const longo = (extra) => comOpcao({ aoLongoDoTempo: { ...parado, custoCentavos: 4500, por: "semana", vezes: 1, ...extra } });
    expect(validarEventos(longo({}), BENS).ok).toBe(true);
    recusa(validarEventos(longo({ por: "ano" }), BENS), ['("consertar").aoLongoDoTempo.por: precisa ser um destes valores: semana, mes']);
    recusa(validarEventos(longo({ custoCentavos: 0 }), BENS), ['("consertar").aoLongoDoTempo: não muda nada; use null']);
    recusa(validarEventos(longo({ vezes: 25 }), BENS), ['("consertar").aoLongoDoTempo.vezes: cabe no máximo 24 vezes em 6 meses']);
    recusa(validarEventos(longo({ por: "mes", vezes: 7 }), BENS), ['("consertar").aoLongoDoTempo.vezes: cabe no máximo 6 vezes em 6 meses']);
    recusa(validarEventos(longo({ vezes: "sempre" }), BENS), ['("consertar").aoLongoDoTempo.vezes: precisa ser um inteiro a partir de 1 ou "ate_resolver"']);
  });

  it("deixar quebrado vale até resolver", () => {
    recusa(validarEventos(completo({ opcoes: [opcao(), esperar({ aoLongoDoTempo: { ...parado, bemEstar: -1, por: "mes", vezes: 2 } })] }), BENS), [
      '("esperar").aoLongoDoTempo.vezes: o que fica quebrado vale até resolver; use "ate_resolver"',
    ]);
  });

  it("recusa risco que não custa nada ou com chance fora de 1 a 9999 pontos-base", () => {
    const risco = (extra) => comOpcao({ risco: { chancePontosBase: 3000, emAteSemanas: 12, custoCentavos: 20000, bemEstar: 0, texto: "Pode quebrar de novo.", ...extra } });
    expect(validarEventos(risco({}), BENS).ok).toBe(true);
    recusa(validarEventos(risco({ custoCentavos: 0 }), BENS), ['("consertar").risco: precisa custar dinheiro ou bem-estar']);
    recusa(validarEventos(risco({ chancePontosBase: 10000 }), BENS), ['("consertar").risco.chancePontosBase: precisa estar entre 1 e 9999']);
    recusa(validarEventos(risco({ emAteSemanas: 30 }), BENS), ['("consertar").risco.emAteSemanas: precisa estar entre 1 e 24']);
  });
});

describe("origem do custo (critério 8)", () => {
  it("barra opção com custo e sem origem", () => {
    expect(verificarEventos(comOpcao({ origem: null }), BENS).join("\n")).toContain(
      '("consertar").origem: o custo precisa de origem (fonte ou estimativa marcada)',
    );
  });

  it("barra custo só no tempo ou só no risco sem origem", () => {
    const tempo = esperar({ aoLongoDoTempo: { ...parado, custoCentavos: 18000, por: "mes", vezes: "ate_resolver" } });
    expect(verificarEventos(completo({ opcoes: [opcao(), tempo] }), BENS).join("\n")).toContain('("esperar").origem: o custo precisa de origem');
    const risco = esperar({ risco: { chancePontosBase: 3000, emAteSemanas: 12, custoCentavos: 20000, bemEstar: 0, texto: "Pode piorar." } });
    expect(verificarEventos(completo({ opcoes: [opcao(), risco] }), BENS).join("\n")).toContain('("esperar").origem: o custo precisa de origem');
  });

  it("barra origem de outro tipo ou estimativa sem a marca", () => {
    expect(verificarEventos(comOpcao({ origem: { tipo: "achismo", descricao: "Achei." } }), BENS).join("\n")).toContain('("consertar").origem.tipo:');
    expect(verificarEventos(comOpcao({ origem: { tipo: "estimativa", descricao: "Conserto simples." } }), BENS).join("\n")).toContain(
      '("consertar").origem.descricao: a estimativa começa com "Estimativa"',
    );
  });

  it("opção sem custo pode ter origem nula", () => {
    expect(verificarEventos(completo(), BENS)).toEqual([]);
  });
});

describe("dominância (critério 7)", () => {
  it("resume a opção em 6 meses: semana do evento, total esperado, efeitos e necessidades", () => {
    const carro = opcao({
      agora: { ...parado, custoCentavos: 35000 },
      aoLongoDoTempo: { ...parado, custoCentavos: 4500, por: "semana", vezes: 1 },
      risco: { chancePontosBase: 5000, emAteSemanas: 12, custoCentavos: 69500, bemEstar: -2, texto: "Pode quebrar de novo." },
    });
    expect(resumoDaOpcao(carro)).toEqual({ imediatoCentavos: 39500, totalCentavos: 74250, saude: 0, energia: 0, bemEstar: -1, necessidades: 0 });
    const parar = esperar({ aoLongoDoTempo: { ...parado, custoCentavos: 18000, energia: -10, por: "mes", vezes: "ate_resolver" } });
    expect(resumoDaOpcao(parar)).toEqual({
      imediatoCentavos: 18000,
      totalCentavos: 108000,
      saude: 0,
      energia: -60,
      bemEstar: 5 * VALORES_DO_BEM_ESTAR.quebrado.valor,
      necessidades: -1,
    });
    expect(HORIZONTE_SEMANAS).toBe(24);
    expect(EIXOS_DA_DOMINANCIA.map(([eixo]) => eixo)).toEqual(["imediatoCentavos", "totalCentavos", "saude", "energia", "bemEstar", "necessidades"]);
  });

  it("barra a opção melhor ou igual em tudo e estritamente melhor em um, dizendo as duas", () => {
    const mais = opcao({ id: "mais_caro", texto: "Pagar mais", agora: { ...parado, custoCentavos: 30000 } });
    const evento = completo({ opcoes: [opcao(), mais] });
    expect(dominancias(validarEventos(evento, BENS).valor.eventos[0])).toEqual([{ dominante: "consertar", dominada: "mais_caro", eixos: ["imediatoCentavos", "totalCentavos"] }]);
    expect(verificarEventos(evento, BENS).join("\n")).toContain('("geladeira_barulho").opcoes: a opção "consertar" domina "mais_caro"');
  });

  it("não barra opções iguais nem a troca de dinheiro por efeito", () => {
    expect(dominancias(validarEventos(completo({ opcoes: [opcao(), opcao({ id: "igual" })] }), BENS).valor.eventos[0])).toEqual([]);
    const barata = opcao({ id: "barata", agora: { ...parado, custoCentavos: 10000, bemEstar: -1 } });
    expect(dominancias(validarEventos(completo({ opcoes: [opcao(), barata] }), BENS).valor.eventos[0])).toEqual([]);
  });

  it("conta as necessidades: igual em tudo e pior numa necessidade é dominada", () => {
    const pior = opcao({ id: "pior", necessidades: { comida: { fica: "pior", texto: "Come pior." } } });
    expect(dominancias(validarEventos(completo({ opcoes: [opcao(), pior] }), BENS).valor.eventos[0])).toEqual([{ dominante: "consertar", dominada: "pior", eixos: ["necessidades"] }]);
  });
});

describe("gate: texto (critério 9)", () => {
  it("barra marca, dado pessoal, sermão e algarismo nos textos do evento", () => {
    const erros = (extra) => verificarEventos(completo(extra), BENS).join("\n");
    expect(erros({ texto: "A geladeira Brastemp está fazendo barulho." })).toContain('("geladeira_barulho").texto: contém a marca "Brastemp"');
    expect(erros({ opcoes: [opcao({ texto: "Chamar o Uber" }), esperar()] })).toContain('("consertar").texto: contém a marca "Uber"');
    expect(erros({ texto: "Ligue para 11 98765-4321 e peça um técnico." })).toContain('("geladeira_barulho").texto: parece conter');
    expect(erros({ texto: "Você deve consertar a geladeira hoje mesmo." })).toContain('("geladeira_barulho").texto: tom de sermão ("você deve")');
    expect(erros({ titulo: "Geladeira barulhenta!" })).toContain('("geladeira_barulho").titulo: tom de sermão ("!")');
    expect(erros({ texto: "A geladeira está fazendo barulho há 3 dias." })).toContain('("geladeira_barulho").texto: não pode ter algarismo');
    const necessidade = { comida: { fica: "igual", texto: "Evite abrir a porta toda hora." } };
    expect(erros({ opcoes: [opcao({ necessidades: necessidade }), esperar()] })).toContain('("consertar").necessidades.comida.texto: tom de sermão ("evite")');
  });

  it("recusa título e texto curtos ou longos demais", () => {
    recusa(validarEventos(completo({ titulo: "x".repeat(41) }), BENS), ['("geladeira_barulho").titulo:']);
    recusa(validarEventos(completo({ texto: "x".repeat(161) }), BENS), ['("geladeira_barulho").texto:']);
  });
});

const EVENTOS = validarEventos(dadosDosEventos, BENS);

describe("arquivo real: cobertura (critério 5)", () => {
  const eventos = EVENTOS.valor?.eventos ?? [];

  it("valida e passa no gate", () => {
    expect(EVENTOS.ok ? [] : EVENTOS.erros).toEqual([]);
    expect(verificarEventos(dadosDosEventos, BENS)).toEqual([]);
  });

  it("tem pelo menos 24 eventos, leves e urgentes, em todos os temas", () => {
    expect(eventos.length).toBeGreaterThanOrEqual(24);
    expect(new Set(eventos.map((e) => e.tipo))).toEqual(new Set(["leve", "urgente"]));
    expect(eventos.filter((e) => e.tipo === "leve").length).toBeGreaterThanOrEqual(8);
    expect(eventos.filter((e) => e.tipo === "urgente").length).toBeGreaterThanOrEqual(8);
    expect(new Set(eventos.map((e) => e.tema))).toEqual(new Set(Object.keys(TEMAS_DOS_EVENTOS)));
  });

  it("tem eventos bons: uma opção que dá dinheiro ou bem-estar sem tirar nada além de energia", () => {
    const boa = (o) => {
      const r = resumoDaOpcao(o);
      return (r.totalCentavos < 0 || r.bemEstar > 0) && r.totalCentavos <= 0 && r.saude >= 0 && r.bemEstar >= 0 && r.necessidades >= 0;
    };
    expect(eventos.filter((e) => e.opcoes.some(boa)).length).toBeGreaterThanOrEqual(3);
  });

  it("cada dificuldade tem eventos para sortear e cada necessidade aparece", () => {
    for (const dificuldade of Object.keys(DIFICULDADES)) expect(eventos.filter((e) => e.pesos[dificuldade] > 0).length).toBeGreaterThanOrEqual(20);
    expect(new Set(eventos.flatMap((e) => e.afeta))).toEqual(new Set(Object.keys(NECESSIDADES)));
  });

  it("todo evento urgente tem uma opção que cabe no limite do cartão da apertada com a intensidade dela", () => {
    const { limiteCartaoCentavos, eventos: { intensidadePontosBase } } = DIFICULDADES.apertada;
    for (const evento of eventos.filter((e) => e.tipo === "urgente")) {
      const menor = Math.min(...evento.opcoes.map((o) => custoComIntensidade(resumoDaOpcao(o).imediatoCentavos, intensidadePontosBase)));
      expect([evento.id, menor <= limiteCartaoCentavos]).toEqual([evento.id, true]);
    }
  });

  it("os custos que repetem o catálogo dos bens batem com ele", () => {
    const evento = (id) => eventos.find((e) => e.id === id);
    const agora = (eventoId, opcaoId) => evento(eventoId).opcoes.find((o) => o.id === opcaoId).agora.custoCentavos;
    const servico = (id) => servicoDoBem(BENS, "carro", id).precoCentavos;
    expect(agora("revisao_atrasada", "revisao_completa")).toBe(servico("revisao"));
    expect(agora("pneu_furado", "pneu_novo")).toBe(servico("pneu"));
    expect(agora("freio_chiando", "trocar_pastilhas")).toBe(servico("freio"));
    expect(agora("geladeira_quebrou", "geladeira_nova")).toBe(precoDoNivel(BENS, "geladeira", 2));
    expect(agora("maquina_parou", "consertar")).toBe(servicoDoBem(BENS, "maquina_de_lavar", "conserto").precoCentavos);
  });
});

describe("o carro quebrou do protótipo (critério 5)", () => {
  const carro = EVENTOS.valor?.eventos.find((e) => e.id === "carro_quebrou");

  it("é urgente, depende de ter carro e afeta o trabalho", () => {
    expect(carro).toMatchObject({ tipo: "urgente", tema: "carro", titulo: URGENTE.titulo, texto: URGENTE.texto, afeta: ["trabalho"], piora: null });
    expect(carro.gatilho.bens).toEqual([{ bem: "carro", nivelMinimo: 1, nivelMaximo: 3 }]);
    expect(carro.opcoes.map((o) => o.texto)).toEqual(URGENTE.escolhas.map((e) => e.texto));
  });

  it("tem as três opções do protótipo, com os preços do catálogo dos bens", () => {
    const [mecanico, barato, onibus] = carro.opcoes;
    const servico = (id) => servicoDoBem(BENS, "carro", id).precoCentavos;
    expect(mecanico.agora.custoCentavos).toBe(servico("conserto"));
    expect(mecanico.aoLongoDoTempo).toMatchObject({ custoCentavos: 4500, por: "semana", vezes: 1 });
    expect(barato.agora.custoCentavos).toBe(servico("conserto_barato"));
    expect(barato.aoLongoDoTempo).toMatchObject({ custoCentavos: 4500, por: "semana", vezes: 1 });
    expect(barato.risco).toMatchObject({ custoCentavos: servico("conserto") });
    expect(barato.risco.chancePontosBase).toBeGreaterThan(0);
    expect(onibus.agora.custoCentavos).toBe(0);
    expect(onibus.aoLongoDoTempo).toMatchObject({ custoCentavos: 18000, energia: -10, por: "mes", vezes: "ate_resolver" });
    expect(onibus.deixaQuebrado).toBe(true);
    expect(carro.opcoes.map((o) => resumoDaOpcao(o).imediatoCentavos)).toEqual(URGENTE.escolhas.map((e) => e.custo));
  });

  it("diz como fica o trabalho em cada opção, com o texto do protótipo sem o valor (os números ficam nos campos)", () => {
    const semValor = (texto) => texto.replace(/\s*\(R\$ [\d.,]+\)/, "");
    expect(carro.opcoes.map((o) => o.necessidades.trabalho.texto)).toEqual(URGENTE.escolhas.map((e) => semValor(e.trabalho)));
    expect(carro.opcoes.map((o) => o.necessidades.trabalho.fica)).toEqual(["igual", "igual", "pior"]);
  });
});

describe("leitura para o núcleo (critério 11)", () => {
  it("entrega os catálogos validados e congelados", () => {
    expect(catalogo.CATALOGO_DE_BENS).toEqual(BENS);
    expect(catalogo.CATALOGO_DE_EVENTOS).toEqual(EVENTOS.valor);
    expect(Object.isFrozen(catalogo.CATALOGO_DE_EVENTOS.eventos[0].opcoes[0])).toBe(true);
    for (const nome of ["eventosPossiveis", "sortearEvento", "resumoDaOpcao", "custoComIntensidade", "precoDoNivel", "servicoDoBem", "dominancias"]) {
      expect([nome, typeof catalogo[nome]]).toEqual([nome, "function"]);
    }
  });

  it("eventosPossiveis segue o gatilho, o mês e o peso da dificuldade", () => {
    const eventos = EVENTOS.valor.eventos;
    const semCarro = eventosPossiveis(eventos, { dificuldade: "normal", bens: { geladeira: 1 }, mes: 1 });
    expect(semCarro.some((e) => e.id === "carro_quebrou")).toBe(false);
    const comCarro = eventosPossiveis(eventos, { dificuldade: "normal", bens: { carro: 1, geladeira: 1 }, mes: 1 });
    expect(comCarro.some((e) => e.id === "carro_quebrou")).toBe(true);
    for (const e of comCarro) expect(e.pesos.normal).toBeGreaterThan(0);
    const geladeiraBoa = eventosPossiveis(eventos, { dificuldade: "normal", bens: { geladeira: 2 }, mes: 1 }).map((e) => e.id);
    expect(geladeiraBoa).toContain("geladeira_quebrou");
    expect(geladeiraBoa).not.toContain("geladeira_barulho");
    const unico = eventoValido({ pesos: { tranquila: 0, normal: 1, apertada: 1 }, gatilho: { bens: [], mesMinimo: 3 } });
    expect(eventosPossiveis([unico], { dificuldade: "tranquila", bens: {}, mes: 5 })).toEqual([]);
    expect(eventosPossiveis([unico], { dificuldade: "normal", bens: {}, mes: 2 })).toEqual([]);
    expect(eventosPossiveis([unico], { dificuldade: "normal", bens: {}, mes: 3 })).toEqual([unico]);
    expect(() => eventosPossiveis(eventos, { dificuldade: "dificil", bens: {}, mes: 1 })).toThrow(RangeError);
  });

  it("sortearEvento: a mesma semente dá o mesmo evento, pelo peso, e null sem evento possível", () => {
    const eventos = EVENTOS.valor.eventos;
    const pedido = { dificuldade: "apertada", bens: { carro: 1, geladeira: 1 }, mes: 2 };
    expect(sortearEvento(eventos, { ...pedido, semente: 7 })).toBe(sortearEvento(eventos, { ...pedido, semente: 7 }));
    const sorteados = new Set(Array.from({ length: 300 }, (_, i) => sortearEvento(eventos, { ...pedido, semente: i }).id));
    expect(sorteados.size).toBeGreaterThan(15);
    const leve = eventoValido({ id: "a", pesos: { tranquila: 1, normal: 1, apertada: 1 }, gatilho: { bens: [], mesMinimo: 1 } });
    const pesado = eventoValido({ id: "b", pesos: { tranquila: 9, normal: 9, apertada: 9 }, gatilho: { bens: [], mesMinimo: 1 } });
    const contagem = Array.from({ length: 1000 }, (_, i) => sortearEvento([leve, pesado], { dificuldade: "normal", bens: {}, mes: 1, semente: i }).id).filter((id) => id === "b").length;
    expect(contagem).toBeGreaterThan(820);
    expect(contagem).toBeLessThan(970);
    expect(sortearEvento([], { dificuldade: "normal", bens: {}, mes: 1, semente: 1 })).toBeNull();
    expect(() => sortearEvento(eventos, { ...pedido, semente: 1.5 })).toThrow(TypeError);
  });

  it("custoComIntensidade aplica os pontos-base da dificuldade, para cima ao real, e não mexe em ganho", () => {
    expect(custoComIntensidade(65000, 12500)).toBe(81300);
    expect(custoComIntensidade(65000, 7500)).toBe(48800);
    expect(custoComIntensidade(65000, 10000)).toBe(65000);
    expect(custoComIntensidade(10100, 12500)).toBe(12700);
    expect(custoComIntensidade(-24000, 12500)).toBe(-24000);
    expect(custoComIntensidade(0, 12500)).toBe(0);
  });
});
