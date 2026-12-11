// Conteúdo 4: resumo de uma opção em 6 meses e dominância. Critérios 7, 10 e
// 14 do plano da etapa 4 (planos/2026-12-11_etapa-4_eventos-e-precos.md): o
// custo cobrado de cada parcela (imprevisto com a intensidade, tabela igual,
// dia de trabalho pela renda), o risco em pontos-base com conta inteira, a
// piora composta do conserto adiado, a energia acima do limite da semana como
// bem-estar, a opção de ignorar o leve, as necessidades uma por uma e as lições.
import { describe, expect, it } from "vitest";
import { DIFICULDADES } from "../../nucleo/regras/valores_da_dificuldade.js";
import { VALORES_DO_BEM_ESTAR } from "../../nucleo/regras/valores_do_bem_estar.js";
import dadosDosBens from "../dados/bens.json";
import { validarBens } from "../regras/bens.js";
import { HORIZONTE_SEMANAS, validarEventos } from "../regras/eventos.js";
import { verificarEventos } from "../regras/gate_conteudo.js";
import {
  EIXOS_DA_DOMINANCIA,
  LIMITE_DE_ENERGIA_DA_SEMANA,
  custoCobrado,
  custoComIntensidade,
  custoComPiora,
  custoDaFalta,
  dominanciasDoEvento,
  opcaoDeIgnorar,
  opcoesDoEvento,
  parcelasDaOpcao,
  resumoDaOpcao,
} from "../regras/resumo_dos_eventos.js";
import { arquivoCom, comoSempre, completo, esperar, eventoValido, ignorado, nada, opcao, solucao, urgenteValido } from "./exemplos_de_eventos.js";

const BENS = validarBens(dadosDosBens).valor;
const validados = (arquivo) => {
  const validacao = validarEventos(arquivo, BENS);
  expect(validacao.ok ? [] : validacao.erros).toEqual([]);
  return validacao.valor.eventos;
};
const uma = (extra) => validados(completo({ opcoes: [opcao(extra), esperar()] }))[0].opcoes[0];

describe("custo cobrado de cada parcela (critério 14)", () => {
  it("o dia de falta tira 1/30 do salário e o descanso semanal remunerado, pela renda da dificuldade", () => {
    expect(custoDaFalta(DIFICULDADES.normal.rendaCentavos)).toBe(20000);
    expect(custoDaFalta(DIFICULDADES.apertada.rendaCentavos)).toBe(17334);
    expect(custoDaFalta(DIFICULDADES.tranquila.rendaCentavos)).toBe(25334);
    expect(custoDaFalta(300000, 2)).toBe(40000);
    expect(custoDaFalta(300000, 0)).toBe(0);
    expect(() => custoDaFalta(300000, -1)).toThrow(RangeError);
    expect(() => custoDaFalta(1.5)).toThrow(RangeError);
  });

  it("custoComIntensidade aplica os pontos-base, para cima ao real, e não mexe em ganho", () => {
    expect(custoComIntensidade(65000, 12500)).toBe(81300);
    expect(custoComIntensidade(65000, 7500)).toBe(48800);
    expect(custoComIntensidade(65000, 10000)).toBe(65000);
    expect(custoComIntensidade(10100, 12500)).toBe(12700);
    expect(custoComIntensidade(-24000, 12500)).toBe(-24000);
    expect(custoComIntensidade(0, 12500)).toBe(0);
  });

  it("o imprevisto pesa com a intensidade da dificuldade; a tabela é igual em todas; os dias saem da renda", () => {
    const imprevisto = { custoCentavos: 65000, escala: "imprevisto", diasDeTrabalho: 0 };
    const tabela = { custoCentavos: 249900, escala: "tabela", diasDeTrabalho: 0 };
    expect(["tranquila", "normal", "apertada"].map((d) => custoCobrado(imprevisto, d))).toEqual([48800, 65000, 81300]);
    expect(["tranquila", "normal", "apertada"].map((d) => custoCobrado(tabela, d))).toEqual([249900, 249900, 249900]);
    expect(["tranquila", "normal", "apertada"].map((d) => custoCobrado({ custoCentavos: 0, escala: "tabela", diasDeTrabalho: 1 }, d))).toEqual([25334, 20000, 17334]);
    expect(() => custoCobrado(tabela, "dificil")).toThrow(RangeError);
  });

  it("custoComPiora encarece por semana, composto, e arredonda para cima ao centavo uma vez", () => {
    expect(custoComPiora(10000, 500, 0)).toBe(10000);
    expect(custoComPiora(10000, 500, 1)).toBe(10500);
    expect(custoComPiora(10000, 500, 2)).toBe(11025);
    expect(custoComPiora(10001, 500, 1)).toBe(10502);
    // 45000 × 1,03^8 = 57004,64...: uma vez para cima, não semana a semana.
    expect(custoComPiora(45000, 300, 8)).toBe(57005);
    expect(custoComPiora(22000, 0, 12)).toBe(22000);
    expect(() => custoComPiora(10000, -1, 1)).toThrow(RangeError);
    expect(() => custoComPiora(10000, 500, 1.5)).toThrow(RangeError);
  });
});

describe("resumo de 6 meses (critério 7)", () => {
  it("resume na dificuldade: semana do evento, total esperado, efeitos, bem-estar em centésimos e cada necessidade", () => {
    const carro = uma({
      agora: { ...nada, custoCentavos: 35000, escala: "imprevisto" },
      risco: { chancePontosBase: 5000, emAteSemanas: 12, custoCentavos: 65000, escala: "imprevisto", diasDeTrabalho: 1, bemEstar: -2, texto: "Pode quebrar de novo." },
      necessidades: { comida: { fica: "igual", texto: "Vai de ônibus esta semana.", solucao: solucao({ id: "onibus", custoCentavos: -500, semanas: 1 }) } },
    });
    expect(resumoDaOpcao(carro, { dificuldade: "normal" })).toEqual({
      imediatoCentavos: 34500,
      totalCentavos: 34500 + (65000 + 20000) / 2,
      saude: 0,
      energia: 0,
      bemEstarCentesimos: -100,
      necessidades: { comida: 0 },
    });
    // Na apertada: R$ 437 (R$ 350 com 25%, para cima ao real) e o ônibus de tabela.
    expect(resumoDaOpcao(carro, { dificuldade: "apertada" }).imediatoCentavos).toBe(43800 - 500);
    expect(HORIZONTE_SEMANAS).toBe(24);
    expect(EIXOS_DA_DOMINANCIA.map(([eixo]) => eixo)).toEqual(["imediatoCentavos", "totalCentavos", "saude", "energia", "bemEstarCentesimos"]);
  });

  it("o risco entra pela chance em pontos-base, com conta inteira e um arredondamento só", () => {
    const risco = (chancePontosBase, custoCentavos, bemEstar) =>
      uma({ agora: { ...nada }, origem: { tipo: "estimativa", descricao: "Estimativa: teste." }, risco: { chancePontosBase, emAteSemanas: 4, custoCentavos, escala: "tabela", diasDeTrabalho: 0, bemEstar, texto: "Pode dar errado." } });
    const resumo = resumoDaOpcao(risco(3333, 100, -1));
    expect(resumo.totalCentavos).toBe(33);
    expect(resumo.bemEstarCentesimos).toBe(-33);
    expect(Number.isInteger(resumoDaOpcao(risco(1, 900, -1)).totalCentavos)).toBe(true);
  });

  it("o que fica quebrado tira bem-estar nos meses seguintes, e a solução da necessidade custa por semana até resolver", () => {
    const parar = validados(completo())[0].opcoes[1];
    expect(resumoDaOpcao(parar)).toMatchObject({
      imediatoCentavos: 0,
      totalCentavos: 0,
      energia: -2 * HORIZONTE_SEMANAS,
      bemEstarCentesimos: 100 * (-6 + 5 * VALORES_DO_BEM_ESTAR.quebrado.valor),
      necessidades: { comida: -1 },
    });
  });

  it("a energia acima do limite da semana vira bem-estar, -1 a cada 10", () => {
    expect(LIMITE_DE_ENERGIA_DA_SEMANA).toBe(20);
    const cansa = (energia, extra) => uma({ agora: { ...nada, custoCentavos: 20000, escala: "imprevisto", energia }, ...extra });
    expect(resumoDaOpcao(cansa(-20))).toMatchObject({ energia: -20, bemEstarCentesimos: 0 });
    const maisUmaSemana = { necessidades: { comida: { fica: "igual", texto: "Cozinha à noite.", solucao: solucao({ id: "comida_mole", energia: -5, semanas: 1 }) } } };
    expect(resumoDaOpcao(cansa(-20, maisUmaSemana))).toMatchObject({ energia: -20, bemEstarCentesimos: -100 });
    const duasSemanas = { necessidades: { comida: { fica: "igual", texto: "Cozinha à noite.", solucao: solucao({ id: "comida_mole", energia: -15, semanas: 2 }) } } };
    expect(resumoDaOpcao(cansa(-20, duasSemanas))).toMatchObject({ energia: -35, bemEstarCentesimos: -200 });
  });

  it("o caso do carro na apertada: o resumo soma as parcelas que o robô cobra, cada uma arredondada uma vez", () => {
    const eventos = validados({ versao: 2, metas: {}, eventos: [] });
    expect(eventos).toEqual([]);
    const conserto = uma({
      agora: { ...nada, custoCentavos: 65000, escala: "imprevisto" },
      aoLongoDoTempo: { custoCentavos: 4500, escala: "tabela", saude: 0, energia: 0, bemEstar: 0, por: "semana", vezes: 1 },
    });
    const { parcelas } = parcelasDaOpcao(conserto, "apertada");
    expect(parcelas.filter((p) => p.semana === 1).map((p) => p.custoCentavos)).toEqual([81300, 4500]);
    expect(resumoDaOpcao(conserto, { dificuldade: "apertada" }).imediatoCentavos).toBe(85800);
    // Antes, a intensidade ia na soma (R$ 869) e no ônibus (R$ 57): R$ 870 cobrados contra R$ 869 mostrados.
    expect(custoComIntensidade(69500, 12500)).toBe(86900);
  });
});

describe("dominância (critério 7)", () => {
  const evento = (opcoes, extra = {}) => validados(completo({ opcoes, ...extra }))[0];
  const eventos = (opcoes, extra) => validados(completo({ opcoes, ...extra }));
  const pares = (opcoes, extra) => {
    const lista = eventos(opcoes, extra);
    return dominanciasDoEvento(lista[0], lista, { dificuldade: "normal" });
  };

  it("barra a opção melhor ou igual em tudo e estritamente melhor em um, dizendo as duas e a dificuldade", () => {
    const mais = opcao({ id: "mais_caro", texto: "Pagar mais", agora: { ...nada, custoCentavos: 30000, escala: "imprevisto" } });
    expect(pares([opcao(), mais]).contam).toEqual([{ dominante: "consertar", dominada: "mais_caro", eixos: ["imediatoCentavos", "totalCentavos"] }]);
    expect(verificarEventos(completo({ opcoes: [opcao(), mais] }), BENS).join("\n")).toContain('("geladeira_barulho").opcoes: a opção "consertar" domina "mais_caro" na dificuldade normal');
  });

  it("não barra opções iguais nem a troca de dinheiro por efeito", () => {
    expect(pares([opcao(), opcao({ id: "igual" })]).contam).toEqual([]);
    const barata = opcao({ id: "barata", agora: { ...nada, custoCentavos: 10000, escala: "imprevisto", bemEstar: -1 } });
    expect(pares([opcao(), barata]).contam).toEqual([]);
  });

  it("compara necessidade por necessidade, sem compensar uma com outra", () => {
    const afeta = ["comida", "sono"];
    const como = (comida, sono) => ({
      comida: { fica: comida, texto: "Come como dá esta semana.", solucao: comida === "pior" ? solucao({ id: "comida_mole", energia: -1, semanas: 1 }) : comoSempre },
      sono: { fica: sono, texto: "Dorme como dá esta semana.", solucao: sono === "pior" ? solucao({ id: "noite_mal_dormida", energia: -1, semanas: 1 }) : comoSempre },
    });
    const base = opcao({ necessidades: como("igual", "igual") });
    const troca = opcao({ id: "troca", necessidades: como("melhor", "pior") });
    const ignorar = ignorado({ necessidades: como("igual", "igual") });
    // Somadas, melhor e pior dariam zero; uma por uma, nenhuma vence.
    expect(pares([base, troca], { afeta, seIgnorado: ignorar }).contam.filter((p) => p.dominante !== "ignorar" && p.dominada !== "ignorar")).toEqual([]);
    const pior = opcao({ id: "pior", necessidades: como("igual", "pior") });
    const contam = pares([base, pior], { afeta, seIgnorado: ignorar }).contam.filter((p) => p.dominada === "pior" && p.dominante === "consertar");
    expect(contam).toEqual([{ dominante: "consertar", dominada: "pior", eixos: ["energia", "necessidades.sono"] }]);
  });

  it("o par marcado como lição sai da contagem e fica nas lições; o não marcado conta", () => {
    const mais = opcao({ id: "mais_caro", texto: "Pagar mais", agora: { ...nada, custoCentavos: 30000, escala: "imprevisto" } });
    const licoes = [{ dominante: "consertar", dominada: "mais_caro", licao: true, justificativa: "Pagar mais pelo mesmo conserto é a lição deste exemplo." }];
    const marcado = pares([opcao(), mais], { licoes });
    expect(marcado.contam).toEqual([]);
    expect(marcado.licoes.map((p) => [p.dominante, p.dominada])).toEqual([["consertar", "mais_caro"]]);
    expect(verificarEventos(completo({ opcoes: [opcao(), mais], licoes }), BENS)).toEqual([]);
    expect(evento([opcao(), mais], { licoes }).licoes[0].licao).toBe(true);
  });
});

describe("a opção de ignorar o leve (critério 10)", () => {
  const lista = (extra) => validados(arquivoCom(eventoValido(extra), urgenteValido()));

  it("é uma opção a mais do leve; o urgente e a oportunidade não têm", () => {
    const [leve, urgente] = lista();
    expect(opcoesDoEvento(leve, [leve, urgente]).map((o) => o.id)).toEqual(["consertar", "esperar", "ignorar"]);
    expect(opcoesDoEvento(urgente, [leve, urgente]).map((o) => o.id)).toEqual(["consertar", "esperar"]);
    expect(opcaoDeIgnorar(urgente, [leve, urgente])).toBeNull();
  });

  it("piora a cada período e vira o urgente, resolvido pela opção mais barata que conserta", () => {
    const [leve, urgente] = lista();
    const ignorar = opcaoDeIgnorar(leve, [leve, urgente], { dificuldade: "apertada" });
    expect(ignorar.depois).toMatchObject({ naSemana: 9, evento: "geladeira_quebrou" });
    expect(ignorar.depois.opcao.id).toBe("consertar");
    const resumo = resumoDaOpcao(ignorar, { dificuldade: "apertada" });
    expect(resumo).toMatchObject({ imediatoCentavos: 0, totalCentavos: custoComIntensidade(20000, 12500), bemEstarCentesimos: -200 });
    const { parcelas } = parcelasDaOpcao(ignorar, "apertada");
    expect(parcelas.filter((p) => p.custoCentavos > 0).map((p) => p.semana)).toEqual([9]);
  });

  it("fica quebrado até o fim da janela, com a solução da necessidade enquanto espera", () => {
    const comida = { fica: "pior", texto: "Compra pouco por vez e gasta gelo.", solucao: solucao({ id: "caixa_termica", custoCentavos: 4000, semanas: "ate_resolver" }) };
    const [leve, urgente] = lista({ seIgnorado: ignorado({ depois: "fica_quebrado", viraEvento: null, vezes: 6, necessidades: { comida } }) });
    const resumo = resumoDaOpcao(opcaoDeIgnorar(leve, [leve, urgente]));
    expect(resumo).toMatchObject({ imediatoCentavos: 4000, totalCentavos: 4000 * 24, necessidades: { comida: -1 } });
    expect(resumo.bemEstarCentesimos).toBe(100 * (-6 + 5 * VALORES_DO_BEM_ESTAR.quebrado.valor));
  });

  it("o gate mede a dominância com a opção de ignorar", () => {
    const passa = ignorado({ depois: "passa", viraEvento: null, por: "semana", vezes: 1, bemEstar: -1 });
    const erros = verificarEventos(arquivoCom(eventoValido({ seIgnorado: passa }), urgenteValido()), BENS).join("\n");
    expect(erros).toContain('a opção "ignorar" domina "esperar" na dificuldade normal');
    expect(verificarEventos(arquivoCom(eventoValido(), urgenteValido()), BENS)).toEqual([]);
  });
});
