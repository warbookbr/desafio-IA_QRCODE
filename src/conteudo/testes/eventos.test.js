// Conteúdo 4: catálogo de eventos, formato e validação. Critérios 4, 6, 7, 8,
// 9 e 13 do plano da etapa 4 (planos/concluidos/2026-12-11_etapa-4_eventos-e-precos.md):
// os três tipos (urgente, leve e oportunidade), a opção completa (cada
// necessidade com a solução e o custo dela), a escala de cada custo, o leve
// ignorado, as lições marcadas, a meta aberta, a origem do custo e o texto no
// tom do projeto.
import { describe, expect, it } from "vitest";
import dadosDosBens from "../dados/bens.json";
import { validarBens } from "../regras/bens.js";
import {
  LICOES_POR_EVENTO,
  MEDIDAS_DA_DOMINANCIA,
  NATUREZAS_DO_CUSTO,
  NECESSIDADES,
  PESO_MINIMO_DA_PIOR,
  TAMANHOS,
  TEMAS_DOS_EVENTOS,
  TIPOS_DE_EVENTO,
  URGENCIAS,
  pesaOMinimo,
  validarEventos,
} from "../regras/eventos.js";
import { verificarEventos } from "../regras/gate_conteudo.js";
import {
  META,
  SOLUCOES,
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
    const comida = { fica: "pior", texto: "Compra pouco por vez.", solucao: solucao({ id: "caixa_termica", custoCentavos: 4000, natureza: "produto", semanas: 4 }) };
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
    recusa(validarEventos(com("pior", { energia: -5, bemEstar: -2, semanas: 1 }), BENS), ['("consertar").necessidades.comida.solucao: a necessidade que fica pior diz a solução concreta']);
    aceita(validarEventos(com("pior", { id: "caixa_termica", energia: -5, bemEstar: -2, semanas: 1 }), BENS));
    const comCusto = { id: "caixa_termica", custoCentavos: 1000, natureza: "produto", semanas: 1 };
    recusa(validarEventos(com("pior", { ...comCusto, semanas: 0 }), BENS), ['("consertar").necessidades.comida.solucao.semanas: a solução que custa algo dura pelo menos uma semana']);
    recusa(validarEventos(com("igual", { id: "feira", energia: -1, semanas: 0 }), BENS), ['("consertar").necessidades.comida.solucao.semanas: a solução que custa algo dura pelo menos uma semana']);
    recusa(validarEventos(com("igual", { id: "feira", semanas: 2 }), BENS), ['("consertar").necessidades.comida.solucao.semanas: a solução sem custo não dura; use 0']);
    recusa(validarEventos(com("igual", { id: "teletransporte" }), BENS), ['("consertar").necessidades.comida.solucao.id: não há a solução "teletransporte" em "solucoes" no arquivo']);
    recusa(validarEventos(com("pior", { ...comCusto, custoCentavos: 1050 }), BENS), ['("consertar").necessidades.comida.solucao.custoCentavos: precisa ser múltiplo de 100']);
  });

  it("a necessidade pior pesa: R$ 10,00, um dia de trabalho ou 2 de bem-estar na janela, nunca só energia; o rótulo não livra nada", () => {
    expect(PESO_MINIMO_DA_PIOR).toEqual({ custoCentavos: 1000, diasDeTrabalho: 1, bemEstar: -2 });
    const pesa = (extra) => pesaOMinimo({ ...comoSempre, id: "x", ...extra });
    expect(pesa({ custoCentavos: 500, natureza: "produto", semanas: 2 })).toBe(true);
    expect(pesa({ custoCentavos: 900, natureza: "produto", semanas: 1 })).toBe(false);
    expect(pesa({ custoCentavos: 100, natureza: "produto", semanas: "ate_resolver" })).toBe(true);
    expect(pesa({ diasDeTrabalho: 1, semanas: 1 })).toBe(true);
    expect(pesa({ bemEstar: -1, semanas: 2 })).toBe(true);
    expect(pesa({ bemEstar: -1, semanas: 1 })).toBe(false);
    expect(pesa({ energia: -20, semanas: "ate_resolver" })).toBe(false);
  });

  it("cada custo diz a natureza, e a escala vem dela: só a mão de obra urgente é imprevisto", () => {
    const tabela = Object.entries(NATUREZAS_DO_CUSTO).filter(([, n]) => n.escala === "tabela").map(([id]) => id);
    expect(tabela).toEqual(["nenhum", "produto", "peca", "material", "servico_agendado", "transporte", "documentos", "servico_prestado"]);
    expect(Object.keys(NATUREZAS_DO_CUSTO).filter((id) => !tabela.includes(id))).toEqual(["mao_de_obra_urgente"]);
    const agora = (extra) => comOpcao({ agora: { ...nada, custoCentavos: 20000, ...extra } });
    aceita(validarEventos(agora({ escala: "imprevisto", natureza: "mao_de_obra_urgente" }), BENS));
    aceita(validarEventos(agora({ escala: "tabela", natureza: "peca" }), BENS));
    recusa(validarEventos(agora({ escala: "imprevisto", natureza: "peca" }), BENS), ['("consertar").agora.escala: a escala vem da natureza do custo, e "peca" é "tabela"']);
    recusa(validarEventos(agora({ escala: "tabela", natureza: "mao_de_obra_urgente" }), BENS), ['("consertar").agora.escala: a escala vem da natureza do custo, e "mao_de_obra_urgente" é "imprevisto"']);
    recusa(validarEventos(agora({ escala: "tabela", natureza: "nenhum" }), BENS), ['("consertar").agora.natureza: "nenhum" só vale para custo zero']);
    recusa(validarEventos(comOpcao({ agora: { ...nada, natureza: "produto" } }), BENS), ['("consertar").agora.natureza: sem custo, a natureza é "nenhum"']);
    recusa(validarEventos(agora({ escala: "grande", natureza: "peca" }), BENS), ['("consertar").agora.escala: precisa ser um destes valores: imprevisto, tabela']);
    const { natureza: _natureza, ...semNatureza } = opcao().agora;
    recusa(validarEventos(comOpcao({ agora: semNatureza }), BENS), ['("consertar").agora.natureza: campo obrigatório faltando']);
    const risco = { chancePontosBase: 3000, emAteSemanas: 12, custoCentavos: 20000, escala: "tabela", natureza: "mao_de_obra_urgente", diasDeTrabalho: 0, bemEstar: 0, texto: "Pode quebrar de novo." };
    recusa(validarEventos(comOpcao({ risco }), BENS), ['("consertar").risco.escala: a escala vem da natureza do custo']);
    const longo = { custoCentavos: 4500, escala: "imprevisto", natureza: "transporte", saude: 0, energia: 0, bemEstar: 0, por: "semana", vezes: 1 };
    recusa(validarEventos(comOpcao({ aoLongoDoTempo: longo }), BENS), ['("consertar").aoLongoDoTempo.escala: a escala vem da natureza do custo']);
    const comida = { fica: "pior", texto: "Come diferente esta semana.", solucao: solucao({ id: "feira", custoCentavos: 1000, escala: "imprevisto", natureza: "produto", semanas: 1 }) };
    recusa(validarEventos(comOpcao({ necessidades: { comida } }), BENS), ['("consertar").necessidades.comida.solucao.escala: a escala vem da natureza do custo']);
  });

  it("horas extras são horas, de 0 a 16, e contam como custo com origem", () => {
    aceita(validarEventos(comOpcao({ agora: { ...nada, horasExtras: 8 } }), BENS));
    recusa(validarEventos(comOpcao({ agora: { ...nada, horasExtras: 17 } }), BENS), ['("consertar").agora.horasExtras: precisa estar entre 0 e 16']);
    expect(verificarEventos(comOpcao({ agora: { ...nada, horasExtras: 4 }, origem: null }), BENS).join("\n")).toContain('("consertar").origem: o custo precisa de origem');
  });

  it("a solução da necessidade pode tirar bem-estar, de -10 a 0", () => {
    const com = (bemEstar) => comOpcao({ necessidades: { comida: { fica: "pior", texto: "Come diferente esta semana.", solucao: solucao({ id: "feira", bemEstar, semanas: 2 }) } } });
    aceita(validarEventos(com(-1), BENS));
    recusa(validarEventos(com(1), BENS), ['("consertar").necessidades.comida.solucao.bemEstar: precisa estar entre -10 e 0']);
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
    const longo = (extra) => comOpcao({ aoLongoDoTempo: { custoCentavos: 4500, escala: "tabela", natureza: "transporte", saude: 0, energia: 0, bemEstar: 0, por: "semana", vezes: 1, ...extra } });
    aceita(validarEventos(longo({}), BENS));
    recusa(validarEventos(longo({ por: "ano" }), BENS), ['("consertar").aoLongoDoTempo.por: precisa ser um destes valores: semana, mes']);
    recusa(validarEventos(longo({ custoCentavos: 0, natureza: "nenhum" }), BENS), ['("consertar").aoLongoDoTempo: não muda nada; use null']);
    recusa(validarEventos(longo({ vezes: 25 }), BENS), ['("consertar").aoLongoDoTempo.vezes: cabe no máximo 24 vezes em 6 meses']);
    recusa(validarEventos(longo({ por: "mes", vezes: 7 }), BENS), ['("consertar").aoLongoDoTempo.vezes: cabe no máximo 6 vezes em 6 meses']);
    recusa(validarEventos(longo({ vezes: "sempre" }), BENS), ['("consertar").aoLongoDoTempo.vezes: precisa ser um inteiro a partir de 1 ou "ate_resolver"']);
  });

  it("deixar quebrado vale até resolver", () => {
    const longo = { custoCentavos: 0, escala: "tabela", natureza: "nenhum", saude: 0, energia: 0, bemEstar: -1, por: "mes", vezes: 2 };
    recusa(validarEventos(completo({ opcoes: [opcao(), esperar({ aoLongoDoTempo: longo })] }), BENS), ['("esperar").aoLongoDoTempo.vezes: o que fica quebrado vale até resolver; use "ate_resolver"']);
  });

  it("recusa risco que não custa nada ou com chance fora de 1 a 9999 pontos-base", () => {
    const risco = (extra) =>
      comOpcao({
        risco: { chancePontosBase: 3000, emAteSemanas: 12, custoCentavos: 20000, escala: "imprevisto", natureza: "mao_de_obra_urgente", diasDeTrabalho: 0, bemEstar: 0, texto: "Pode quebrar de novo.", ...extra },
      });
    aceita(validarEventos(risco({}), BENS));
    aceita(validarEventos(risco({ custoCentavos: 0, escala: "tabela", natureza: "nenhum", diasDeTrabalho: 1 }), BENS));
    recusa(validarEventos(risco({ custoCentavos: 0, escala: "tabela", natureza: "nenhum" }), BENS), ['("consertar").risco: precisa custar dinheiro, dia de trabalho ou bem-estar']);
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
  const licao = (extra = {}, onde = {}) => ({
    dominante: "consertar",
    dominada: "esperar",
    licao: { dificuldades: ["apertada"], medidas: ["robo_que_reage"], motivo: "Sem reserva, o conserto adiado custa mais: é a lição do evento.", ...onde },
    ...extra,
  });

  it("a lição diz em que dificuldades e em que medidas vale, com o motivo", () => {
    expect(Object.keys(MEDIDAS_DA_DOMINANCIA)).toEqual(["resumo", "robo_que_reage", "robo_que_nao_corta"]);
    aceita(validarEventos(completo({ licoes: [licao()] }), BENS));
    aceita(validarEventos(completo({ licoes: [licao({ dominante: "ignorar" }, { dificuldades: ["tranquila", "normal", "apertada"], medidas: ["resumo"] })] }), BENS));
    recusa(validarEventos(completo({ licoes: [{ ...licao(), licao: true }] }), BENS), ['("geladeira_barulho").licoes[0].licao: precisa ser um objeto']);
    recusa(validarEventos(completo({ licoes: [licao({}, { dificuldades: [] })] }), BENS), ['("geladeira_barulho").licoes[0].licao.dificuldades: precisa ser uma lista com pelo menos um destes valores: tranquila, normal, apertada']);
    recusa(validarEventos(completo({ licoes: [licao({}, { dificuldades: ["dificil"] })] }), BENS), ['("geladeira_barulho").licoes[0].licao.dificuldades[0]: precisa ser um destes valores']);
    recusa(validarEventos(completo({ licoes: [licao({}, { medidas: ["robo"] })] }), BENS), ['("geladeira_barulho").licoes[0].licao.medidas[0]: precisa ser um destes valores: resumo, robo_que_reage, robo_que_nao_corta']);
    recusa(validarEventos(completo({ licoes: [licao({}, { medidas: ["resumo", "resumo"] })] }), BENS), ['("geladeira_barulho").licoes[0].licao.medidas[1]: repete a medida "resumo"']);
    recusa(validarEventos(completo({ licoes: [licao({}, { motivo: "Curta." })] }), BENS), ['("geladeira_barulho").licoes[0].licao.motivo: precisa ter pelo menos 20 caracteres']);
  });

  it("o mesmo par pode voltar com outras dificuldades e medidas, nunca cobrindo a mesma combinação duas vezes", () => {
    const outra = licao({}, { dificuldades: ["normal"], medidas: ["robo_que_reage", "robo_que_nao_corta"] });
    aceita(validarEventos(completo({ licoes: [licao(), outra] }), BENS));
    const cruza = licao({}, { dificuldades: ["normal", "apertada"], medidas: ["robo_que_reage"] });
    recusa(validarEventos(completo({ licoes: [licao(), cruza] }), BENS), ['("geladeira_barulho").licoes[1]: repete o par numa dificuldade e medida que outra lição já cobre']);
    const demais = Array.from({ length: LICOES_POR_EVENTO + 1 }, (_, i) => licao({}, { dificuldades: [["tranquila", "normal", "apertada"][i % 3]], medidas: [["resumo", "robo_que_reage", "robo_que_nao_corta"][Math.floor(i / 3)]] }));
    recusa(validarEventos(completo({ licoes: demais }), BENS), ['("geladeira_barulho").licoes:']);
  });

  it("recusa lição com opção que não existe ou de uma opção com ela mesma", () => {
    recusa(validarEventos(completo({ licoes: [licao({ dominada: "vender" })] }), BENS), ['("geladeira_barulho").licoes[0].dominada: não há opção "vender" no evento']);
    recusa(validarEventos(completo({ licoes: [licao({ dominada: "consertar" })] }), BENS), ['("geladeira_barulho").licoes[0]: a lição compara duas opções diferentes']);
    const urgente = urgenteValido({ licoes: [licao({ dominante: "ignorar" })] });
    recusa(validarEventos(arquivoCom(eventoValido(), urgente), BENS), ['("geladeira_quebrou").licoes[0].dominante: não há opção "ignorar" no evento']);
  });
});

describe("urgência por motivo (critério 13)", () => {
  it("o urgente diz por que pausa: saúde no tema saúde; quebra grave e segurança na casa, nos eletrodomésticos e no carro", () => {
    expect(Object.fromEntries(Object.entries(URGENCIAS).map(([id, u]) => [id, u.temas]))).toEqual({
      saude: ["saude"],
      quebra_grave: ["casa", "eletrodomesticos", "carro"],
      seguranca: ["casa", "eletrodomesticos", "carro"],
    });
    recusa(validarEventos(arquivoCom(eventoValido(), urgenteValido({ urgencia: null })), BENS), ['("geladeira_quebrou").urgencia: o urgente diz por que pausa o jogo']);
    recusa(validarEventos(arquivoCom(eventoValido(), urgenteValido({ urgencia: "saude" })), BENS), ['("geladeira_quebrou").urgencia: "saude" só pausa o jogo nos temas saude']);
    recusa(validarEventos(arquivoCom(eventoValido(), urgenteValido({ tema: "promocao" })), BENS), ['("geladeira_quebrou").urgencia: "quebra_grave" só pausa o jogo nos temas casa, eletrodomesticos, carro']);
    recusa(validarEventos(arquivoCom(eventoValido(), urgenteValido({ urgencia: "tedio" })), BENS), ['("geladeira_quebrou").urgencia: precisa ser um destes valores: saude, quebra_grave, seguranca']);
    recusa(validarEventos(completo({ urgencia: "seguranca" }), BENS), ['("geladeira_barulho").urgencia: só o urgente pausa o jogo; precisa ser null']);
  });
});

describe("rótulos das soluções e texto da opção de ignorar (critério 9)", () => {
  it("as soluções têm rótulo no arquivo, com a de sempre, e cada solução usada existe ali", () => {
    recusa(validarEventos({ ...completo(), solucoes: { feira: "Na feira" } }, BENS), ['eventos.solucoes: precisa ter a solução de sempre, "como_sempre"']);
    recusa(validarEventos({ ...completo(), solucoes: { ...SOLUCOES, feira: "Na" } }, BENS), ["eventos.solucoes.feira: precisa ter pelo menos 3 caracteres"]);
    recusa(validarEventos({ ...completo(), solucoes: { ...SOLUCOES, feira: "Na feira das 6" } }, BENS), ["eventos.solucoes.feira: não pode ter algarismo"]);
    const { caixa_termica: _caixa, ...semCaixa } = SOLUCOES;
    recusa(validarEventos({ ...completo(), solucoes: semCaixa }, BENS), ['("esperar").necessidades.comida.solucao.id: não há a solução "caixa_termica" em "solucoes" no arquivo']);
  });

  it("o leve ignorado tem o texto da opção, que passa pelo tamanho e pelo gate", () => {
    recusa(validarEventos(completo({ seIgnorado: ignorado({ texto: "Ah" }) }), BENS), ['("geladeira_barulho").seIgnorado.texto: precisa ter pelo menos 3 caracteres']);
    const erros = (extra) => verificarEventos(completo(extra), BENS).join("\n");
    expect(erros({ seIgnorado: ignorado({ texto: "Ligar para a Consul depois" }) })).toContain('("geladeira_barulho").seIgnorado.texto: contém a marca "Consul"');
    expect(erros({ seIgnorado: ignorado({ texto: "Evite deixar para depois" }) })).toContain('("geladeira_barulho").seIgnorado.texto: tom de sermão');
    const comMarca = { ...completo(), solucoes: { ...SOLUCOES, feira: "No Mercado Livre" } };
    expect(verificarEventos(comMarca, BENS).join("\n")).toContain('eventos.solucoes.feira: contém a marca');
    const comSermao = { ...completo(), solucoes: { ...SOLUCOES, feira: "Você deve ir à feira" } };
    expect(verificarEventos(comSermao, BENS).join("\n")).toContain('eventos.solucoes.feira: tom de sermão');
  });
});

describe("origem do custo (critério 8)", () => {
  it("barra opção com custo e sem origem", () => {
    expect(verificarEventos(comOpcao({ origem: null }), BENS).join("\n")).toContain('("consertar").origem: o custo precisa de origem (fonte ou estimativa marcada)');
  });

  it("barra custo só no tempo, só no risco ou só na solução de uma necessidade sem origem", () => {
    const tempo = esperar({ aoLongoDoTempo: { custoCentavos: 18000, escala: "tabela", natureza: "produto", saude: 0, energia: 0, bemEstar: 0, por: "mes", vezes: "ate_resolver" } });
    expect(verificarEventos(completo({ opcoes: [opcao(), tempo] }), BENS).join("\n")).toContain('("esperar").origem: o custo precisa de origem');
    const risco = esperar({ risco: { chancePontosBase: 3000, emAteSemanas: 12, custoCentavos: 20000, escala: "imprevisto", natureza: "mao_de_obra_urgente", diasDeTrabalho: 0, bemEstar: 0, texto: "Pode piorar." } });
    expect(verificarEventos(completo({ opcoes: [opcao(), risco] }), BENS).join("\n")).toContain('("esperar").origem: o custo precisa de origem');
    const comida = { fica: "pior", texto: "Compra pouco por vez.", solucao: solucao({ id: "caixa_termica", custoCentavos: 4000, natureza: "produto", semanas: "ate_resolver" }) };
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
    const licoes = [{ dominante: "consertar", dominada: "esperar", licao: { dificuldades: ["apertada"], medidas: ["resumo"], motivo: "Na loja Casas Bahia sai mais barato, é a lição." } }];
    expect(erros({ licoes })).toContain('("geladeira_barulho").licoes[0].licao.motivo: contém a marca "Casas Bahia"');
  });

  it("cada texto tem o tamanho mínimo e o máximo de TAMANHOS", () => {
    const licao = (motivo) => [{ dominante: "consertar", dominada: "esperar", licao: { dificuldades: ["apertada"], medidas: ["resumo"], motivo } }];
    const risco = (texto) => ({ chancePontosBase: 3000, emAteSemanas: 12, custoCentavos: 20000, escala: "imprevisto", natureza: "mao_de_obra_urgente", diasDeTrabalho: 0, bemEstar: 0, texto });
    const campos = {
      titulo: [(t) => completo({ titulo: t }), '("geladeira_barulho").titulo:'],
      texto: [(t) => completo({ texto: t }), '("geladeira_barulho").texto:'],
      opcao: [(t) => comOpcao({ texto: t }), '("consertar").texto:'],
      necessidade: [(t) => comOpcao({ necessidades: { comida: { fica: "igual", texto: t, solucao: comoSempre } } }), '("consertar").necessidades.comida.texto:'],
      risco: [(t) => comOpcao({ risco: risco(t) }), '("consertar").risco.texto:'],
      motivo: [(t) => completo({ licoes: licao(t) }), '("geladeira_barulho").licoes[0].licao.motivo:'],
      solucao: [(t) => ({ ...completo(), solucoes: { ...SOLUCOES, feira: t } }), "eventos.solucoes.feira:"],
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
