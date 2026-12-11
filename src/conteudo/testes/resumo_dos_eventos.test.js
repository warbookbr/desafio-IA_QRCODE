// Conteúdo 4: resumo de uma opção em 6 meses e dominância. Critérios 7, 10 e
// 14 do plano da etapa 4 (planos/concluidos/2026-12-11_etapa-4_eventos-e-precos.md): o
// custo cobrado de cada parcela numa conta só (imprevisto com a intensidade,
// depois a piora da espera; tabela igual; dia de falta e hora extra pela
// renda), com um arredondamento, no fim, ao centavo e com o meio para longe do
// zero; o risco pela chance; o que se repete a partir do período seguinte; a
// energia acima do limite da semana como bem-estar; a opção de ignorar o leve
// (com a piora e a semana do evento); a dominância só pelos números e as
// lições por dificuldade e medida.
import { describe, expect, it } from "vitest";
import { DIFICULDADES } from "../../nucleo/regras/valores_da_dificuldade.js";
import { VALORES_DO_BEM_ESTAR } from "../../nucleo/regras/valores_do_bem_estar.js";
import dadosDosBens from "../dados/bens.json";
import { validarBens } from "../regras/bens.js";
import { CATALOGO_DE_EVENTOS } from "../regras/catalogo.js";
import { HORIZONTE_SEMANAS, validarEventos } from "../regras/eventos.js";
import { verificarEventos } from "../regras/gate_conteudo.js";
import {
  EIXOS_DA_DOMINANCIA,
  LIMITE_DE_ENERGIA_DA_SEMANA,
  custoCobrado,
  custoComIntensidade,
  custoComPiora,
  custoDaFalta,
  dividirArredondando,
  dominanciasDoEvento,
  energiaDaSemana,
  ganhoDaHoraExtra,
  opcaoDeIgnorar,
  opcoesDoEvento,
  parcelasDaOpcao,
  resumoDaOpcao,
  semanasDePiora,
  semanasDoRepetido,
} from "../regras/resumo_dos_eventos.js";
import { arquivoCom, completo, esperar, eventoValido, ignorado, nada, opcao, solucao, urgenteValido } from "./exemplos_de_eventos.js";

const BENS = validarBens(dadosDosBens).valor;
const EVENTOS = CATALOGO_DE_EVENTOS.eventos;
const doCatalogo = (id) => EVENTOS.find((e) => e.id === id);
const validados = (arquivo) => {
  const validacao = validarEventos(arquivo, BENS);
  expect(validacao.ok ? [] : validacao.erros).toEqual([]);
  return validacao.valor.eventos;
};
const uma = (extra) => validados(completo({ opcoes: [opcao(extra), esperar()] }))[0].opcoes[0];
const URGENTE = { escala: "imprevisto", natureza: "mao_de_obra_urgente" };

describe("arredondamento único (critério 14)", () => {
  it("divide inteiros e arredonda ao mais próximo, com o meio para longe do zero, igual para ganho e custo", () => {
    expect([5n, -5n, 7n, -7n, 1n, -1n].map((n) => dividirArredondando(n, 2n))).toEqual([3n, -3n, 4n, -4n, 1n, -1n]);
    expect([1n, 2n, -2n, 4n].map((n) => dividirArredondando(n, 3n))).toEqual([0n, 1n, -1n, 1n]);
    expect(dividirArredondando(5n, -2n)).toBe(-3n);
  });

  it("tudo fica em centavos inteiros: falta, intensidade, piora e hora extra arredondam uma vez, ao centavo", () => {
    expect(custoDaFalta(DIFICULDADES.normal.rendaCentavos)).toBe(20000);
    expect(custoDaFalta(DIFICULDADES.apertada.rendaCentavos)).toBe(17333);
    expect(custoDaFalta(DIFICULDADES.tranquila.rendaCentavos)).toBe(25333);
    expect(custoDaFalta(300000, 2)).toBe(40000);
    expect(custoDaFalta(300000, 0)).toBe(0);
    expect(() => custoDaFalta(300000, -1)).toThrow(RangeError);
    expect(() => custoDaFalta(1.5)).toThrow(RangeError);
    expect(custoComIntensidade(65000, 12500)).toBe(81250);
    expect(custoComIntensidade(65000, 7500)).toBe(48750);
    expect(custoComIntensidade(10100, 12500)).toBe(12625);
    expect(custoComIntensidade(2, 12500)).toBe(3);
    expect(custoComIntensidade(-24000, 12500)).toBe(-24000);
    expect(custoComIntensidade(0, 12500)).toBe(0);
  });
});

describe("custo cobrado de cada parcela (critério 14)", () => {
  it("o imprevisto pesa com a intensidade da dificuldade; a tabela é igual em todas; os dias saem da renda", () => {
    const imprevisto = { custoCentavos: 65000, ...URGENTE, diasDeTrabalho: 0 };
    const tabela = { custoCentavos: 249900, escala: "tabela", diasDeTrabalho: 0 };
    expect(["tranquila", "normal", "apertada"].map((d) => custoCobrado(imprevisto, d))).toEqual([48750, 65000, 81250]);
    expect(["tranquila", "normal", "apertada"].map((d) => custoCobrado(tabela, d))).toEqual([249900, 249900, 249900]);
    expect(["tranquila", "normal", "apertada"].map((d) => custoCobrado({ custoCentavos: 0, escala: "tabela", diasDeTrabalho: 1 }, d))).toEqual([25333, 20000, 17333]);
    expect(() => custoCobrado(tabela, "dificil")).toThrow(RangeError);
  });

  it("a hora extra paga a renda da dificuldade por 220 horas, com 50% a mais, e entra como ganho", () => {
    expect(ganhoDaHoraExtra(DIFICULDADES.normal.rendaCentavos, 8)).toBe(16364);
    expect(ganhoDaHoraExtra(DIFICULDADES.normal.rendaCentavos, 4)).toBe(8182);
    expect(["tranquila", "normal", "apertada"].map((d) => custoCobrado({ custoCentavos: 0, escala: "tabela", horasExtras: 8 }, d))).toEqual([-20727, -16364, -14182]);
    expect(() => ganhoDaHoraExtra(300000, -1)).toThrow(RangeError);
  });

  it("custoComPiora encarece por semana, composto, e arredonda uma vez ao centavo", () => {
    expect(custoComPiora(10000, 500, 0)).toBe(10000);
    expect(custoComPiora(10000, 500, 2)).toBe(11025);
    expect(custoComPiora(10001, 500, 1)).toBe(10501);
    expect(custoComPiora(1000, 50, 1)).toBe(1005);
    // 45000 × 1,03^8 = 57004,64...: uma vez, no fim, não semana a semana.
    expect(custoComPiora(45000, 300, 8)).toBe(57005);
    expect(custoComPiora(22000, 0, 12)).toBe(22000);
    expect(() => custoComPiora(10000, -1, 1)).toThrow(RangeError);
    expect(() => custoComPiora(10000, 500, 1.5)).toThrow(RangeError);
  });

  it("ordem fixa: a intensidade primeiro, depois a piora, num só arredondamento", () => {
    // R$ 220 a 2% por 3 semanas na apertada: 22000 × 1,25 × 1,02³ = 29183,22.
    // Arredondar a piora antes (23347) daria 29184; arredondar ao real, 29200.
    const conserto = { custoCentavos: 22000, ...URGENTE };
    expect(custoCobrado(conserto, "apertada", { pioraPorSemanaPontosBase: 200, semanas: 3 })).toBe(29183);
    expect(custoCobrado(conserto, "normal", { pioraPorSemanaPontosBase: 200, semanas: 3 })).toBe(custoComPiora(22000, 200, 3));
    expect(custoCobrado({ custoCentavos: 32000, escala: "tabela" }, "apertada", { pioraPorSemanaPontosBase: 300, semanas: 8 })).toBe(custoComPiora(32000, 300, 8));
    // A piora incide só no custo, nunca no dia de trabalho perdido.
    expect(custoCobrado({ custoCentavos: 0, escala: "tabela", diasDeTrabalho: 1 }, "normal", { pioraPorSemanaPontosBase: 2000, semanas: 5 })).toBe(20000);
  });

  it("a piora para depois das vezes do leve ignorado", () => {
    const porMes = { por: "mes", vezes: 2 };
    expect([0, 4, 8, 12, 20].map((espera) => semanasDePiora(porMes, espera))).toEqual([0, 4, 8, 8, 8]);
    expect(semanasDePiora({ por: "semana", vezes: 4 }, 10)).toBe(4);
  });
});

describe("resumo de 6 meses (critério 7)", () => {
  it("resume na dificuldade: semana do evento, total esperado, efeitos e bem-estar em centésimos", () => {
    const carro = uma({
      agora: { ...nada, custoCentavos: 35000, ...URGENTE },
      risco: { chancePontosBase: 5000, emAteSemanas: 12, custoCentavos: 65000, ...URGENTE, diasDeTrabalho: 1, bemEstar: -2, texto: "Pode quebrar de novo." },
      necessidades: { comida: { fica: "igual", texto: "Vai de ônibus esta semana.", solucao: solucao({ id: "onibus", custoCentavos: 500, natureza: "transporte", semanas: 1 }) } },
    });
    expect(resumoDaOpcao(carro, { dificuldade: "normal" })).toEqual({
      imediatoCentavos: 35500,
      totalCentavos: 35500 + (65000 + 20000) / 2,
      repetidoCentavos: 0,
      saude: 0,
      energia: 0,
      bemEstarCentesimos: -100,
      metaAberta: 0,
      necessidades: { comida: 0 },
    });
    // Na apertada: R$ 437,50 (R$ 350 com 25%) e o ônibus de tabela.
    expect(resumoDaOpcao(carro, { dificuldade: "apertada" }).imediatoCentavos).toBe(43750 + 500);
    expect(HORIZONTE_SEMANAS).toBe(24);
  });

  it("a necessidade não é eixo: o rótulo melhor não livra a opção mais cara em tudo", () => {
    expect(EIXOS_DA_DOMINANCIA.map(([eixo]) => eixo)).toEqual(["imediatoCentavos", "totalCentavos", "saude", "energia", "bemEstarCentesimos", "metaAberta"]);
    const melhor = { comida: { fica: "melhor", texto: "Come melhor esta semana.", solucao: solucao({ id: "geladeira" }) } };
    const lista = validados(completo({ opcoes: [opcao(), opcao({ id: "cara", texto: "Pagar mais", agora: { ...nada, custoCentavos: 30000, ...URGENTE }, necessidades: melhor })] }));
    expect(dominanciasDoEvento(lista[0], lista, { dificuldade: "normal" }).contam.map((p) => `${p.dominante} > ${p.dominada}`)).toContain("consertar > cara");
  });

  it("o risco entra pela chance em pontos-base, com conta inteira e o meio para longe do zero", () => {
    const risco = (chancePontosBase, custoCentavos, bemEstar) =>
      uma({
        agora: { ...nada },
        origem: { tipo: "estimativa", descricao: "Estimativa: teste." },
        risco: { chancePontosBase, emAteSemanas: 4, custoCentavos, escala: "tabela", natureza: "peca", diasDeTrabalho: 0, bemEstar, texto: "Pode dar errado." },
      });
    expect(resumoDaOpcao(risco(3333, 100, -1))).toMatchObject({ totalCentavos: 33, bemEstarCentesimos: -33 });
    // Meio centavo e meio centésimo: os dois para longe do zero (antes, o custo subia e o bem-estar negativo também).
    expect(resumoDaOpcao(risco(50, 100, -1))).toMatchObject({ totalCentavos: 1, bemEstarCentesimos: -1 });
  });

  it("o que se repete começa no período seguinte: a semana do evento mostra o preço cheio, e a economia aparece à parte", () => {
    expect(semanasDoRepetido({ por: "semana", vezes: 3 }, 1)).toEqual([2, 3, 4]);
    expect(semanasDoRepetido({ por: "mes", vezes: 2 }, 1)).toEqual([5, 9]);
    expect(semanasDoRepetido({ por: "mes", vezes: "ate_resolver" }, 3)).toEqual([7, 11, 15, 19, 23]);
    expect(semanasDoRepetido({ por: "mes", vezes: 6 }, 1)).toEqual([5, 9, 13, 17, 21]);
    const nova = doCatalogo("geladeira_quebrou").opcoes.find((o) => o.id === "geladeira_nova");
    expect(resumoDaOpcao(nova, { dificuldade: "apertada" })).toMatchObject({ imediatoCentavos: 249900, repetidoCentavos: -3000 * 5, totalCentavos: 249900 - 3000 * 5 });
    const bicicleta = doCatalogo("bicicleta_usada").opcoes.find((o) => o.id === "comprar");
    expect(resumoDaOpcao(bicicleta)).toMatchObject({ imediatoCentavos: 25000, repetidoCentavos: -11000 * 5 });
  });

  it("o que fica quebrado tira bem-estar nos meses seguintes, e a solução da necessidade pesa por semana até resolver", () => {
    const parar = validados(completo())[0].opcoes[1];
    expect(resumoDaOpcao(parar)).toMatchObject({
      imediatoCentavos: 0,
      totalCentavos: 0,
      energia: -2 * HORIZONTE_SEMANAS,
      // A cada mês, -1; a solução, -1 por semana; o cansaço dos 2 de energia por semana, -1 por semana; e a coisa quebrada.
      bemEstarCentesimos: 100 * (-5 - HORIZONTE_SEMANAS - HORIZONTE_SEMANAS + 5 * VALORES_DO_BEM_ESTAR.quebrado.valor),
      necessidades: { comida: -1 },
    });
  });

  it("a energia custa bem-estar (o cansaço, -1 a cada 10 ou fração) e não sai além do limite da semana, pela mesma função do robô", () => {
    expect(LIMITE_DE_ENERGIA_DA_SEMANA).toBe(20);
    expect([0, 1, 10, 11, 20, 21, 30, 31, 45].map((gasta) => energiaDaSemana(gasta))).toEqual([
      { energia: 0, bemEstar: 0 },
      { energia: 1, bemEstar: -1 },
      { energia: 10, bemEstar: -1 },
      { energia: 11, bemEstar: -2 },
      { energia: 20, bemEstar: -2 },
      { energia: 20, bemEstar: -3 },
      { energia: 20, bemEstar: -3 },
      { energia: 20, bemEstar: -4 },
      { energia: 20, bemEstar: -5 },
    ]);
    expect(() => energiaDaSemana(-1)).toThrow(RangeError);
    const cansa = (energia, extra) => uma({ agora: { ...nada, custoCentavos: 20000, ...URGENTE, energia }, ...extra });
    expect(resumoDaOpcao(cansa(-20))).toMatchObject({ energia: -20, bemEstarCentesimos: -200 });
    const naSemana = (energia, semanas) => ({ necessidades: { comida: { fica: "igual", texto: "Cozinha à noite.", solucao: solucao({ id: "comida_mole", energia, semanas }) } } });
    // A energia de cada semana é somada antes do cansaço: 25 na semana do evento dá -3.
    expect(resumoDaOpcao(cansa(-20, naSemana(-5, 1)))).toMatchObject({ energia: -20, bemEstarCentesimos: -300 });
    expect(resumoDaOpcao(cansa(-20, naSemana(-15, 2)))).toMatchObject({ energia: -35, bemEstarCentesimos: -600 });
  });


  it("o carro na apertada: o resumo soma as parcelas que o robô cobra, cada uma arredondada uma vez", () => {
    const mecanico = doCatalogo("carro_quebrou").opcoes.find((o) => o.id === "mecanico");
    const { parcelas } = parcelasDaOpcao(mecanico, "apertada");
    expect(parcelas.filter((p) => p.semana === 1).map((p) => p.custoCentavos)).toEqual([81250, 500]);
    expect(resumoDaOpcao(mecanico, { dificuldade: "apertada" })).toMatchObject({ imediatoCentavos: 81750, totalCentavos: 81750 });
  });
});

describe("dominância (critério 7)", () => {
  const evento = (opcoes, extra = {}) => validados(completo({ opcoes, ...extra }))[0];
  const pares = (opcoes, extra, dificuldade = "normal") => {
    const lista = validados(completo({ opcoes, ...extra }));
    return dominanciasDoEvento(lista[0], lista, { dificuldade });
  };
  const mais = opcao({ id: "mais_caro", texto: "Pagar mais", agora: { ...nada, custoCentavos: 30000, ...URGENTE } });
  const ids = (lista) => lista.map((p) => `${p.dominante} > ${p.dominada}`);

  it("barra a opção melhor ou igual em tudo e estritamente melhor em um, dizendo as duas e a dificuldade, nas três", () => {
    expect(pares([opcao(), mais]).contam).toEqual([{ dominante: "consertar", dominada: "mais_caro", eixos: ["imediatoCentavos", "totalCentavos"] }]);
    const erros = verificarEventos(completo({ opcoes: [opcao(), mais] }), BENS).join("\n");
    for (const dificuldade of ["tranquila", "normal", "apertada"]) expect(erros).toContain(`a opção "consertar" domina "mais_caro" na dificuldade ${dificuldade}`);
  });

  it("não barra opções iguais nem a troca de dinheiro por efeito", () => {
    expect(pares([opcao(), opcao({ id: "igual" })]).contam).toEqual([]);
    const barata = opcao({ id: "barata", agora: { ...nada, custoCentavos: 10000, ...URGENTE, bemEstar: -1 } });
    expect(pares([opcao(), barata]).contam).toEqual([]);
  });

  it("a meta que a opção abre é um eixo: abrir a meta não perde só por custar agora", () => {
    const comMeta = opcao({ id: "curso", texto: "Fazer o curso", agora: { ...nada, custoCentavos: 30000, ...URGENTE }, abreMeta: "melhora_de_emprego" });
    expect(resumoDaOpcao(validados(completo({ opcoes: [opcao(), comMeta] }))[0].opcoes[1])).toMatchObject({ metaAberta: 1 });
    expect(resumoDaOpcao(uma({}))).toMatchObject({ metaAberta: 0 });
    expect(pares([opcao(), comMeta]).contam).toEqual([]);
    expect(ids(pares([opcao(), { ...comMeta, abreMeta: null }]).contam)).toEqual(["consertar > curso"]);
  });

  it("a lição só vale na dificuldade e na medida que ela diz; fora dali, o par conta", () => {
    const licoes = [{ dominante: "consertar", dominada: "mais_caro", licao: { dificuldades: ["apertada"], medidas: ["resumo"], motivo: "Pagar mais pelo mesmo conserto é a lição deste exemplo." } }];
    const naApertada = pares([opcao(), mais], { licoes }, "apertada");
    expect(naApertada.contam).toEqual([]);
    expect(ids(naApertada.licoes)).toEqual(["consertar > mais_caro"]);
    expect(ids(pares([opcao(), mais], { licoes }, "normal").contam)).toEqual(["consertar > mais_caro"]);
    const soNoRobo = [{ ...licoes[0], licao: { ...licoes[0].licao, medidas: ["robo_que_reage"] } }];
    expect(ids(pares([opcao(), mais], { licoes: soNoRobo }, "apertada").contam)).toEqual(["consertar > mais_caro"]);
    const erros = verificarEventos(completo({ opcoes: [opcao(), mais], licoes }), BENS).join("\n");
    expect(erros).toContain("na dificuldade normal");
    expect(erros).not.toContain("na dificuldade apertada");
    expect(evento([opcao(), mais], { licoes }).licoes[0].licao.dificuldades).toEqual(["apertada"]);
  });
});

describe("a opção de ignorar o leve (critério 10)", () => {
  const lista = (extra) => validados(arquivoCom(eventoValido(extra), urgenteValido()));

  it("é uma opção a mais do leve, com o texto do arquivo; o urgente e a oportunidade não têm", () => {
    const [leve, urgente] = lista();
    expect(opcoesDoEvento(leve, [leve, urgente]).map((o) => o.id)).toEqual(["consertar", "esperar", "ignorar"]);
    expect(opcaoDeIgnorar(leve, [leve, urgente]).texto).toBe("Deixar para depois");
    expect(opcoesDoEvento(urgente, [leve, urgente]).map((o) => o.id)).toEqual(["consertar", "esperar"]);
    expect(opcaoDeIgnorar(urgente, [leve, urgente])).toBeNull();
  });

  it("piora a cada período e vira o urgente, resolvido pela opção mais barata que conserta, com a piora da espera", () => {
    const [leve, urgente] = lista();
    const ignorar = opcaoDeIgnorar(leve, [leve, urgente], { dificuldade: "apertada" });
    expect(ignorar.depois).toMatchObject({ naSemana: 9, evento: "geladeira_quebrou", piora: { pioraPorSemanaPontosBase: 300, semanas: 8 } });
    expect(ignorar.depois.opcao.id).toBe("consertar");
    // R$ 200 de mão de obra urgente, com 25% na apertada e 3% por semana por 8 semanas: 31669,25.
    expect(resumoDaOpcao(ignorar, { dificuldade: "apertada" })).toMatchObject({ imediatoCentavos: 0, totalCentavos: 31669, bemEstarCentesimos: -200 });
    const { parcelas } = parcelasDaOpcao(ignorar, "apertada");
    expect(parcelas.filter((p) => p.custoCentavos > 0).map((p) => [p.semana, p.custoCentavos])).toEqual([[9, 31669]]);
  });

  it("sem piora, o urgente sai pelo preço de hoje (a mutação que zera a piora muda o número)", () => {
    const [leve, urgente] = lista({ seIgnorado: ignorado({ pioraPorSemanaPontosBase: 0 }) });
    expect(resumoDaOpcao(opcaoDeIgnorar(leve, [leve, urgente], { dificuldade: "apertada" }), { dificuldade: "apertada" }).totalCentavos).toBe(25000);
  });

  it("começa na semana do evento: o urgente cai as semanas da espera depois de `inicio`", () => {
    const [leve, urgente] = lista();
    const ignorar = opcaoDeIgnorar(leve, [leve, urgente], { dificuldade: "normal", inicio: 6 });
    expect(ignorar.depois.naSemana).toBe(14);
    const { parcelas } = parcelasDaOpcao(ignorar, "normal", 6);
    expect(parcelas.filter((p) => p.custoCentavos > 0).map((p) => p.semana)).toEqual([14]);
    expect(Math.min(...parcelas.map((p) => p.semana))).toBe(6);
  });

  it("a revisão atrasada ignorada vira o carro quebrado com o conserto do mecânico piorado 3% por semana por 8 semanas", () => {
    const revisao = doCatalogo("revisao_atrasada");
    const ignorar = opcaoDeIgnorar(revisao, EVENTOS, { dificuldade: "normal" });
    expect(ignorar.depois).toMatchObject({ naSemana: 9, evento: "carro_quebrou", piora: { pioraPorSemanaPontosBase: 300, semanas: 8 } });
    expect(ignorar.depois.opcao.id).toBe("mecanico");
    const { parcelas } = parcelasDaOpcao(ignorar, "normal");
    expect(parcelas.filter((p) => p.semana === 9 && p.custoCentavos > 0).map((p) => p.custoCentavos)).toEqual([82340, 500]);
    expect(custoComPiora(65000, 300, 8)).toBe(82340);
  });

  it("fica quebrado até o fim da janela, com a solução da necessidade enquanto espera", () => {
    const comida = { fica: "pior", texto: "Compra pouco por vez e gasta gelo.", solucao: solucao({ id: "caixa_termica", custoCentavos: 4000, natureza: "produto", semanas: "ate_resolver" }) };
    const [leve, urgente] = lista({ seIgnorado: ignorado({ depois: "fica_quebrado", viraEvento: null, vezes: 6, necessidades: { comida } }) });
    const resumo = resumoDaOpcao(opcaoDeIgnorar(leve, [leve, urgente]));
    expect(resumo).toMatchObject({ imediatoCentavos: 4000, totalCentavos: 4000 * 24, necessidades: { comida: -1 } });
    expect(resumo.bemEstarCentesimos).toBe(100 * (-5 + 5 * VALORES_DO_BEM_ESTAR.quebrado.valor));
  });

  it("o gate mede a dominância com a opção de ignorar", () => {
    const passa = ignorado({ depois: "passa", viraEvento: null, por: "semana", vezes: 1, bemEstar: -1 });
    const erros = verificarEventos(arquivoCom(eventoValido({ seIgnorado: passa }), urgenteValido()), BENS).join("\n");
    expect(erros).toContain('a opção "ignorar" domina "esperar" na dificuldade normal');
    expect(verificarEventos(arquivoCom(eventoValido(), urgenteValido()), BENS)).toEqual([]);
  });
});
