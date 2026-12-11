// Conteúdo 4: catálogo de eventos, formato e validação. Critérios 4, 6, 7, 8,
// 9 e 13 do plano da etapa 4 (planos/2026-12-11_etapa-4_eventos-e-precos.md):
// os três tipos (urgente, leve e oportunidade), a opção completa (cada
// necessidade com a solução e o custo dela), a escala de cada custo, o leve
// ignorado, as lições marcadas, a meta aberta, a origem do custo e o texto no
// tom do projeto.
import { describe, expect, it } from "vitest";
import dadosDosBens from "../dados/bens.json";
import { validarBens } from "../regras/bens.js";
import { NECESSIDADES, SOLUCOES, TAMANHOS, TEMAS_DOS_EVENTOS, TIPOS_DE_EVENTO, validarEventos } from "../regras/eventos.js";
import { verificarEventos } from "../regras/gate_conteudo.js";
import {
  META,
  arquivoCom,
  comoSempre,
  completo,
  esperar,
  eventoValido,
  ignorado,
  nada,
  oportunidadeValida,
  opcao,
  passar,
  solucao,
  urgenteValido,
} from "./exemplos_de_eventos.js";

const BENS = validarBens(dadosDosBens).valor;
const comOpcao = (extra) => completo({ opcoes: [opcao(extra), esperar()] });

function recusa(validacao, trechos) {
  expect(validacao.ok).toBe(false);
  const texto = validacao.erros.join("\n");
  for (const trecho of trechos) expect(texto).toContain(trecho);
}
const aceita = (validacao) => expect(validacao.ok ? [] : validacao.erros).toEqual([]);

describe("validarEventos: formato (critério 4)", () => {
  it("aceita um arquivo bem formado, com os três tipos, e devolve uma cópia congelada", () => {
    const validacao = validarEventos(arquivoCom(eventoValido(), urgenteValido(), oportunidadeValida()), BENS);
    aceita(validacao);
    expect(Object.isFrozen(validacao.valor.eventos[0].opcoes[0].agora)).toBe(true);
    expect(Object.keys(TIPOS_DE_EVENTO)).toEqual(["urgente", "leve", "oportunidade"]);
  });

  it("recusa campo faltando, campo a mais e versão errada", () => {
    const { pesos: _pesos, ...semPesos } = eventoValido();
    recusa(validarEventos(arquivoCom(semPesos, urgenteValido()), BENS), ['eventos.eventos[0] ("geladeira_barulho").pesos: campo obrigatório faltando.']);
    recusa(validarEventos(completo({ cor: "azul" }), BENS), ['("geladeira_barulho").cor: campo desconhecido.']);
    recusa(validarEventos({ ...completo(), versao: 1 }, BENS), ["eventos.versao:"]);
  });

  it("recusa id repetido e tipo ou tema desconhecido", () => {
    recusa(validarEventos(arquivoCom(eventoValido(), urgenteValido(), eventoValido()), BENS), ['eventos.eventos[2] ("geladeira_barulho").id: repete o id de eventos[0]']);
    recusa(validarEventos(completo({ tipo: "grave" }), BENS), ['("geladeira_barulho").tipo: precisa ser um destes valores: urgente, leve, oportunidade']);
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

  it("exige de 2 a 3 opções com ids diferentes", () => {
    recusa(validarEventos(completo({ opcoes: [opcao()] }), BENS), ['("geladeira_barulho").opcoes: precisa ter de 2 a 3 opções; recebi 1']);
    recusa(validarEventos(completo({ opcoes: [opcao(), esperar(), opcao({ id: "x" }), opcao({ id: "y" })] }), BENS), ["precisa ter de 2 a 3 opções; recebi 4"]);
    recusa(validarEventos(completo({ opcoes: [opcao(), opcao()] }), BENS), ['("geladeira_barulho").opcoes[1] ("consertar").id: repete o id de opcoes[0]']);
  });
});

describe("três tipos de evento (critério 13)", () => {
  it("a oportunidade expira no fim da semana (decisão 003); urgente e leve não expiram", () => {
    recusa(validarEventos(arquivoCom(oportunidadeValida({ expiraEm: null }), urgenteValido()), BENS), ['("xepa").expiraEm:']);
    recusa(validarEventos(arquivoCom(oportunidadeValida({ expiraEm: 2 }), urgenteValido()), BENS), ['("xepa").expiraEm: precisa estar entre 1 e 1']);
    recusa(validarEventos(completo({ expiraEm: 1 }), BENS), ['("geladeira_barulho").expiraEm: só a oportunidade expira; precisa ser null']);
  });

  it("a oportunidade sempre tem a opção de deixar passar, sem custo nem efeito", () => {
    const comEfeito = oportunidadeValida({ opcoes: [opcao({ id: "ir" }), passar({ agora: { ...nada, bemEstar: -1 } })] });
    recusa(validarEventos(arquivoCom(comEfeito, urgenteValido()), BENS), ['("xepa").opcoes: a oportunidade sempre tem a opção de deixar passar']);
    const outraSolucao = passar({ necessidades: { comida: { fica: "igual", texto: "As compras seguem iguais.", solucao: solucao({ id: "feira" }) } } });
    recusa(validarEventos(arquivoCom(oportunidadeValida({ opcoes: [opcao({ id: "ir" }), outraSolucao] }), urgenteValido()), BENS), ["a oportunidade sempre tem a opção de deixar passar"]);
  });

  it("o leve diz o que acontece se for ignorado; os outros, não", () => {
    recusa(validarEventos(completo({ seIgnorado: null }), BENS), ['("geladeira_barulho").seIgnorado: o evento leve precisa dizer o que acontece se for ignorado']);
    recusa(validarEventos(arquivoCom(eventoValido(), urgenteValido({ seIgnorado: ignorado() })), BENS), ['("geladeira_quebrou").seIgnorado: só o evento leve pode ser ignorado']);
  });

  it("ignorar nunca é de graça: tira saúde ou bem-estar a cada período", () => {
    recusa(validarEventos(completo({ seIgnorado: ignorado({ bemEstar: 0, saude: 0 }) }), BENS), ['("geladeira_barulho").seIgnorado: ignorar nunca é de graça']);
    aceita(validarEventos(completo({ seIgnorado: ignorado({ bemEstar: 0, saude: -1 }) }), BENS));
  });

  it("o leve ignorado vira um urgente que existe, fica quebrado ou passa", () => {
    recusa(validarEventos(completo({ seIgnorado: ignorado({ viraEvento: "fogao_explodiu" }) }), BENS), ['("geladeira_barulho").seIgnorado.viraEvento: não há evento com o id "fogao_explodiu"']);
    const outroLeve = eventoValido({ id: "outro_leve", seIgnorado: ignorado({ depois: "passa", viraEvento: null }) });
    recusa(validarEventos(arquivoCom(eventoValido({ seIgnorado: ignorado({ viraEvento: "outro_leve" }) }), outroLeve), BENS), ['"outro_leve" precisa ser um evento urgente']);
    recusa(validarEventos(completo({ seIgnorado: ignorado({ depois: "passa" }) }), BENS), ['("geladeira_barulho").seIgnorado.viraEvento: diz o evento só quando "depois" é "vira_evento"']);
    recusa(validarEventos(completo({ seIgnorado: ignorado({ depois: "some" }) }), BENS), ['("geladeira_barulho").seIgnorado.depois: precisa ser um destes valores: vira_evento, fica_quebrado, passa']);
    recusa(validarEventos(completo({ seIgnorado: ignorado({ por: "mes", vezes: 7 }) }), BENS), ['("geladeira_barulho").seIgnorado.vezes: cabe no máximo 6 vezes em 6 meses']);
    recusa(validarEventos(completo({ seIgnorado: ignorado({ pioraPorSemanaPontosBase: 2001 }) }), BENS), ['("geladeira_barulho").seIgnorado.pioraPorSemanaPontosBase: precisa estar entre 0 e 2000']);
  });

  it("o leve ignorado diz como fica cada necessidade, e a que fica quebrada vale até resolver", () => {
    recusa(validarEventos(completo({ seIgnorado: ignorado({ necessidades: {} }) }), BENS), ['("geladeira_barulho").seIgnorado.necessidades: não diz como fica a necessidade "comida"']);
    const comida = { fica: "pior", texto: "Compra pouco por vez.", solucao: solucao({ id: "caixa_termica", custoCentavos: 4000, semanas: 4 }) };
    const quebrada = ignorado({ depois: "fica_quebrado", viraEvento: null, necessidades: { comida } });
    recusa(validarEventos(completo({ seIgnorado: quebrada }), BENS), ['("geladeira_barulho").seIgnorado.necessidades.comida.solucao.semanas: o que fica quebrado vale até resolver']);
  });

  it('"ignorar" é o id da opção implícita do leve', () => {
    recusa(validarEventos(completo({ opcoes: [opcao({ id: "ignorar" }), esperar()] }), BENS), ['("ignorar").id: "ignorar" é a opção implícita do evento leve']);
  });
});

describe("opção completa (critério 6)", () => {
  it("recusa a opção sem a necessidade que o evento afeta, dizendo evento, opção e necessidade", () => {
    const erros = verificarEventos(completo({ afeta: ["comida", "sono"] }), BENS).join("\n");
    expect(erros).toContain('eventos.eventos[0] ("geladeira_barulho").opcoes[0] ("consertar").necessidades: não diz como fica a necessidade "sono"');
    expect(erros).toContain('("esperar").necessidades: não diz como fica a necessidade "sono"');
  });

  it("recusa necessidade que o evento não afeta e fica desconhecido", () => {
    const igual = { fica: "igual", texto: "Igual a sempre.", solucao: comoSempre };
    recusa(validarEventos(comOpcao({ necessidades: { comida: igual, sono: igual } }), BENS), ['("consertar").necessidades.sono: o evento não afeta "sono"']);
    recusa(validarEventos(comOpcao({ necessidades: { comida: { ...igual, fica: "talvez" } } }), BENS), ['("consertar").necessidades.comida.fica: precisa ser um destes valores: igual, melhor, pior']);
  });

  it("cada necessidade tem a solução concreta; a que fica pior diz o custo dela", () => {
    const com = (fica, extra) => comOpcao({ necessidades: { comida: { fica, texto: "Come diferente esta semana.", solucao: solucao(extra) } } });
    recusa(validarEventos(comOpcao({ necessidades: { comida: { fica: "igual", texto: "Igual a sempre." } } }), BENS), ['("consertar").necessidades.comida.solucao: campo obrigatório faltando']);
    recusa(validarEventos(com("pior", {}), BENS), ['("consertar").necessidades.comida.solucao: a necessidade que fica pior diz a solução concreta e o custo dela']);
    recusa(validarEventos(com("pior", { energia: -5, semanas: 1 }), BENS), ['("consertar").necessidades.comida.solucao: a necessidade que fica pior diz a solução concreta']);
    aceita(validarEventos(com("pior", { id: "comida_mole", energia: -5, semanas: 1 }), BENS));
    recusa(validarEventos(com("pior", { id: "comida_mole", custoCentavos: 1000, semanas: 0 }), BENS), ['("consertar").necessidades.comida.solucao.semanas: a solução que custa algo dura pelo menos uma semana']);
    recusa(validarEventos(com("igual", { id: "geladeira", semanas: 2 }), BENS), ['("consertar").necessidades.comida.solucao.semanas: a solução sem custo não dura; use 0']);
    recusa(validarEventos(com("igual", { id: "teletransporte" }), BENS), ['("consertar").necessidades.comida.solucao.id: precisa ser um destes valores']);
    recusa(validarEventos(com("pior", { id: "comida_mole", custoCentavos: 1050, semanas: 1 }), BENS), ['("consertar").necessidades.comida.solucao.custoCentavos: precisa ser múltiplo de 100']);
    expect(Object.keys(SOLUCOES)).toContain("como_sempre");
  });

  it("cada custo diz a escala: o imprevisto pesa na dificuldade, a tabela não", () => {
    recusa(validarEventos(comOpcao({ agora: { ...nada, custoCentavos: 20000, escala: "grande" } }), BENS), ['("consertar").agora.escala: precisa ser um destes valores: imprevisto, tabela']);
    const { escala: _escala, ...semEscala } = opcao().agora;
    recusa(validarEventos(comOpcao({ agora: semEscala }), BENS), ['("consertar").agora.escala: campo obrigatório faltando']);
    const risco = { chancePontosBase: 3000, emAteSemanas: 12, custoCentavos: 20000, diasDeTrabalho: 0, bemEstar: 0, texto: "Pode quebrar de novo." };
    recusa(validarEventos(comOpcao({ risco }), BENS), ['("consertar").risco.escala: campo obrigatório faltando']);
  });

  it("o dia de trabalho perdido é um número de dias, não um valor fixo", () => {
    aceita(validarEventos(comOpcao({ agora: { ...nada, diasDeTrabalho: 1 } }), BENS));
    recusa(validarEventos(comOpcao({ agora: { ...nada, diasDeTrabalho: 6 } }), BENS), ['("consertar").agora.diasDeTrabalho: precisa estar entre 0 e 5']);
    expect(verificarEventos(comOpcao({ agora: { ...nada, diasDeTrabalho: 1 }, origem: null }), BENS).join("\n")).toContain('("consertar").origem: o custo precisa de origem');
  });

  it("recusa custo fora de reais inteiros e efeito fora dos limites", () => {
    recusa(validarEventos(comOpcao({ agora: { ...nada, custoCentavos: 20050 } }), BENS), ['("consertar").agora.custoCentavos: precisa ser múltiplo de 100']);
    recusa(validarEventos(comOpcao({ agora: { ...nada, custoCentavos: 20000, saude: 11 } }), BENS), ['("consertar").agora.saude: precisa estar entre -10 e 10']);
    recusa(validarEventos(comOpcao({ agora: { ...nada, custoCentavos: 20000, energia: 5 } }), BENS), ['("consertar").agora.energia: precisa estar entre -20 e 0']);
  });

  it("recusa ao longo do tempo sem período, vazio ou além de 6 meses", () => {
    const longo = (extra) => comOpcao({ aoLongoDoTempo: { custoCentavos: 4500, escala: "tabela", saude: 0, energia: 0, bemEstar: 0, por: "semana", vezes: 1, ...extra } });
    aceita(validarEventos(longo({}), BENS));
    recusa(validarEventos(longo({ por: "ano" }), BENS), ['("consertar").aoLongoDoTempo.por: precisa ser um destes valores: semana, mes']);
    recusa(validarEventos(longo({ custoCentavos: 0 }), BENS), ['("consertar").aoLongoDoTempo: não muda nada; use null']);
    recusa(validarEventos(longo({ vezes: 25 }), BENS), ['("consertar").aoLongoDoTempo.vezes: cabe no máximo 24 vezes em 6 meses']);
    recusa(validarEventos(longo({ por: "mes", vezes: 7 }), BENS), ['("consertar").aoLongoDoTempo.vezes: cabe no máximo 6 vezes em 6 meses']);
    recusa(validarEventos(longo({ vezes: "sempre" }), BENS), ['("consertar").aoLongoDoTempo.vezes: precisa ser um inteiro a partir de 1 ou "ate_resolver"']);
  });

  it("deixar quebrado vale até resolver", () => {
    const longo = { custoCentavos: 0, escala: "tabela", saude: 0, energia: 0, bemEstar: -1, por: "mes", vezes: 2 };
    recusa(validarEventos(completo({ opcoes: [opcao(), esperar({ aoLongoDoTempo: longo })] }), BENS), ['("esperar").aoLongoDoTempo.vezes: o que fica quebrado vale até resolver; use "ate_resolver"']);
  });

  it("recusa risco que não custa nada ou com chance fora de 1 a 9999 pontos-base", () => {
    const risco = (extra) =>
      comOpcao({ risco: { chancePontosBase: 3000, emAteSemanas: 12, custoCentavos: 20000, escala: "imprevisto", diasDeTrabalho: 0, bemEstar: 0, texto: "Pode quebrar de novo.", ...extra } });
    aceita(validarEventos(risco({}), BENS));
    aceita(validarEventos(risco({ custoCentavos: 0, diasDeTrabalho: 1 }), BENS));
    recusa(validarEventos(risco({ custoCentavos: 0 }), BENS), ['("consertar").risco: precisa custar dinheiro, dia de trabalho ou bem-estar']);
    recusa(validarEventos(risco({ chancePontosBase: 10000 }), BENS), ['("consertar").risco.chancePontosBase: precisa estar entre 1 e 9999']);
    recusa(validarEventos(risco({ emAteSemanas: 30 }), BENS), ['("consertar").risco.emAteSemanas: precisa estar entre 1 e 24']);
  });

  it("a meta que a opção abre existe no arquivo, com a chance de renda para o núcleo", () => {
    aceita(validarEventos(comOpcao({ abreMeta: "melhora_de_emprego" }), BENS));
    recusa(validarEventos(comOpcao({ abreMeta: "ficar_rico" }), BENS), ['("consertar").abreMeta: precisa ser null ou uma das metas do arquivo (melhora_de_emprego)']);
    recusa(validarEventos({ ...completo(), metas: { melhora_de_emprego: { ...META, chancePontosBase: 0 } } }, BENS), ["eventos.metas.melhora_de_emprego.chancePontosBase: precisa estar entre 1 e 10000"]);
    recusa(validarEventos({ ...completo(), metas: { melhora_de_emprego: { ...META, origem: null } } }, BENS), ["eventos.metas.melhora_de_emprego.origem: a meta precisa de origem"]);
  });
});

describe("lições marcadas (critério 7)", () => {
  const licao = (extra = {}) => ({ dominante: "consertar", dominada: "esperar", licao: true, justificativa: "Sem reserva, o conserto adiado custa mais: é a lição do evento.", ...extra });

  it("aceita o par que é a lição, com a justificativa, também com a opção de ignorar do leve", () => {
    aceita(validarEventos(completo({ licoes: [licao()] }), BENS));
    aceita(validarEventos(completo({ licoes: [licao({ dominante: "ignorar" })] }), BENS));
  });

  it("recusa lição sem justificativa, com opção que não existe, sem licao: true ou de uma opção com ela mesma", () => {
    recusa(validarEventos(completo({ licoes: [licao({ justificativa: "Curta." })] }), BENS), ['("geladeira_barulho").licoes[0].justificativa: precisa ter pelo menos 20 caracteres']);
    recusa(validarEventos(completo({ licoes: [licao({ dominada: "vender" })] }), BENS), ['("geladeira_barulho").licoes[0].dominada: não há opção "vender" no evento']);
    recusa(validarEventos(completo({ licoes: [licao({ licao: false })] }), BENS), ['("geladeira_barulho").licoes[0].licao:']);
    recusa(validarEventos(completo({ licoes: [licao({ dominada: "consertar" })] }), BENS), ['("geladeira_barulho").licoes[0]: a lição compara duas opções diferentes']);
    const urgente = urgenteValido({ licoes: [licao({ dominante: "ignorar" })] });
    recusa(validarEventos(arquivoCom(eventoValido(), urgente), BENS), ['("geladeira_quebrou").licoes[0].dominante: não há opção "ignorar" no evento']);
  });
});

describe("origem do custo (critério 8)", () => {
  it("barra opção com custo e sem origem", () => {
    expect(verificarEventos(comOpcao({ origem: null }), BENS).join("\n")).toContain('("consertar").origem: o custo precisa de origem (fonte ou estimativa marcada)');
  });

  it("barra custo só no tempo, só no risco ou só na solução de uma necessidade sem origem", () => {
    const tempo = esperar({ aoLongoDoTempo: { custoCentavos: 18000, escala: "tabela", saude: 0, energia: 0, bemEstar: 0, por: "mes", vezes: "ate_resolver" } });
    expect(verificarEventos(completo({ opcoes: [opcao(), tempo] }), BENS).join("\n")).toContain('("esperar").origem: o custo precisa de origem');
    const risco = esperar({ risco: { chancePontosBase: 3000, emAteSemanas: 12, custoCentavos: 20000, escala: "imprevisto", diasDeTrabalho: 0, bemEstar: 0, texto: "Pode piorar." } });
    expect(verificarEventos(completo({ opcoes: [opcao(), risco] }), BENS).join("\n")).toContain('("esperar").origem: o custo precisa de origem');
    const comida = { fica: "pior", texto: "Compra pouco por vez.", solucao: solucao({ id: "caixa_termica", custoCentavos: 4000, semanas: "ate_resolver" }) };
    expect(verificarEventos(completo({ opcoes: [opcao(), esperar({ necessidades: { comida } })] }), BENS).join("\n")).toContain('("esperar").origem: o custo precisa de origem');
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

describe("gate: texto (critério 9)", () => {
  it("barra marca, dado pessoal, sermão e algarismo nos textos do evento, também no leve ignorado", () => {
    const erros = (extra) => verificarEventos(completo(extra), BENS).join("\n");
    expect(erros({ texto: "A geladeira Brastemp está fazendo barulho." })).toContain('("geladeira_barulho").texto: contém a marca "Brastemp"');
    expect(erros({ opcoes: [opcao({ texto: "Chamar o Uber" }), esperar()] })).toContain('("consertar").texto: contém a marca "Uber"');
    expect(erros({ texto: "Ligue para 11 98765-4321 e peça um técnico." })).toContain('("geladeira_barulho").texto: parece conter');
    expect(erros({ texto: "Você deve consertar a geladeira hoje mesmo." })).toContain('("geladeira_barulho").texto: tom de sermão ("você deve")');
    expect(erros({ titulo: "Geladeira barulhenta!" })).toContain('("geladeira_barulho").titulo: tom de sermão ("!")');
    expect(erros({ texto: "A geladeira está fazendo barulho há 3 dias." })).toContain('("geladeira_barulho").texto: não pode ter algarismo');
    const necessidade = { comida: { fica: "igual", texto: "Evite abrir a porta toda hora.", solucao: comoSempre } };
    expect(erros({ opcoes: [opcao({ necessidades: necessidade }), esperar()] })).toContain('("consertar").necessidades.comida.texto: tom de sermão ("evite")');
    expect(erros({ seIgnorado: ignorado({ necessidades: necessidade }) })).toContain('("geladeira_barulho").seIgnorado.necessidades.comida.texto: tom de sermão ("evite")');
    const licoes = [{ dominante: "consertar", dominada: "esperar", licao: true, justificativa: "Na loja Casas Bahia sai mais barato, é a lição." }];
    expect(erros({ licoes })).toContain('("geladeira_barulho").licoes[0].justificativa: contém a marca "Casas Bahia"');
  });

  it("cada texto tem o tamanho mínimo e o máximo de TAMANHOS", () => {
    const licao = (justificativa) => [{ dominante: "consertar", dominada: "esperar", licao: true, justificativa }];
    const risco = (texto) => ({ chancePontosBase: 3000, emAteSemanas: 12, custoCentavos: 20000, escala: "imprevisto", diasDeTrabalho: 0, bemEstar: 0, texto });
    const campos = {
      titulo: [(t) => completo({ titulo: t }), '("geladeira_barulho").titulo:'],
      texto: [(t) => completo({ texto: t }), '("geladeira_barulho").texto:'],
      opcao: [(t) => comOpcao({ texto: t }), '("consertar").texto:'],
      necessidade: [(t) => comOpcao({ necessidades: { comida: { fica: "igual", texto: t, solucao: comoSempre } } }), '("consertar").necessidades.comida.texto:'],
      risco: [(t) => comOpcao({ risco: risco(t) }), '("consertar").risco.texto:'],
      justificativa: [(t) => completo({ licoes: licao(t) }), '("geladeira_barulho").licoes[0].justificativa:'],
    };
    expect(Object.keys(campos).sort()).toEqual(Object.keys(TAMANHOS).sort());
    for (const [nome, [montar, caminho]] of Object.entries(campos)) {
      const [minimo, maximo] = TAMANHOS[nome];
      aceita(validarEventos(montar("a".repeat(minimo)), BENS));
      aceita(validarEventos(montar("a".repeat(maximo)), BENS));
      recusa(validarEventos(montar("a".repeat(minimo - 1)), BENS), [caminho]);
      recusa(validarEventos(montar("a".repeat(maximo + 1)), BENS), [caminho]);
    }
  });
});
