// Conteúdo 4, critério 10: o robô dos eventos joga cada opção por 6 meses com
// as regras do núcleo e acusa a opção que vence outra em tudo
// (planos/2026-12-11_etapa-4_eventos-e-precos.md).
import { describe, expect, it } from "vitest";
import dadosDosBens from "../dados/bens.json";
import dadosDosEventos from "../dados/eventos.json";
import { validarBens } from "../regras/bens.js";
import { validarEventos } from "../regras/eventos.js";
import { avaliar } from "../robos/eval.js";
import { DIFICULDADE_DO_ROBO, EIXOS_DO_ROBO, MESES_DO_ROBO, avaliarCatalogo, avaliarEvento, jogarOpcao } from "../robos/robo_dos_eventos.js";

const BENS = validarBens(dadosDosBens).valor;
const EVENTOS = validarEventos(dadosDosEventos, BENS).valor.eventos;
const evento = (id) => EVENTOS.find((e) => e.id === id);

/** Troca uma opção do evento e valida de novo (o robô recebe o evento validado). */
function comOpcaoTrocada(id, indice, mudanca) {
  const original = JSON.parse(JSON.stringify(evento(id)));
  original.opcoes[indice] = { ...original.opcoes[indice], ...mudanca(original.opcoes) };
  const validado = validarEventos({ versao: 1, eventos: [original] }, BENS);
  expect(validado.ok ? [] : validado.erros).toEqual([]);
  return validado.valor.eventos[0];
}

describe("robô dos eventos (critério 10)", () => {
  it("joga 6 meses e mede contra a família sem o evento", () => {
    expect(MESES_DO_ROBO).toBe(6);
    expect(DIFICULDADE_DO_ROBO).toBe("tranquila");
    expect(EIXOS_DO_ROBO.map(([eixo]) => eixo)).toEqual(["dinheiroNaSemana", "patrimonio", "saude", "energia", "bemEstar", "necessidades"]);
    const [mecanico, , onibus] = evento("carro_quebrou").opcoes;
    const pago = jogarOpcao(mecanico, { semente: 1 });
    expect(pago.dinheiroNaSemana).toBe(-69500);
    // Com reserva, o conserto sai do saldo e custa o preço.
    expect(pago.patrimonio).toBe(-69500);
    expect(pago.energia).toBe(0);
    // Sem reserva (normal), vai para o cartão: o patrimônio cai mais que o preço.
    expect(jogarOpcao(mecanico, { semente: 1, dificuldade: "normal" }).patrimonio).toBeLessThan(-69500 - 10000);
    const parado = jogarOpcao(onibus, { semente: 1 });
    expect(parado.dinheiroNaSemana).toBe(-18000);
    expect(parado.patrimonio).toBe(-108000);
    expect(parado.energia).toBe(-60);
    // A coisa quebrada sem conserto tira bem-estar no começo de cada mês (núcleo).
    expect(parado.bemEstar).toBeLessThan(0);
    expect(parado.necessidades).toBe(-1);
  });

  it("o risco é sorteado pela semente: a mesma semente repete, sementes diferentes variam", () => {
    const barato = evento("carro_quebrou").opcoes[1];
    expect(jogarOpcao(barato, { semente: 3 })).toEqual(jogarOpcao(barato, { semente: 3 }));
    const patrimonios = new Set(Array.from({ length: 12 }, (_, i) => jogarOpcao(barato, { semente: i + 1 }).patrimonio));
    expect(patrimonios.size).toBeGreaterThan(1);
  });

  it("com o catálogo real não acusa nenhuma opção dominante", () => {
    const resultado = avaliarCatalogo(EVENTOS, { semente: 1, sementesComRisco: 12 });
    expect(resultado.eventos).toBe(EVENTOS.length);
    expect(resultado.dominancias).toEqual([]);
  });

  it("acusa a opção mudada para vencer outra em tudo", () => {
    // O mecânico barato sem o risco: mais barato que o mecânico e igual no resto.
    const semRisco = comOpcaoTrocada("carro_quebrou", 1, () => ({ risco: null }));
    expect(avaliarEvento(semRisco, { semente: 1, sementesComRisco: 8 }).dominancias).toEqual([
      expect.objectContaining({ dominante: "mecanico_barato", dominada: "mecanico" }),
    ]);
    // Deixar parado sem tirar energia nem bem-estar e sem ficar pior no trabalho.
    const deGraca = comOpcaoTrocada("carro_quebrou", 2, ([, , onibus]) => ({
      aoLongoDoTempo: null,
      agora: { custoCentavos: 0, saude: 0, energia: 0, bemEstar: 0 },
      deixaQuebrado: false,
      origem: null,
      necessidades: { trabalho: { ...onibus.necessidades.trabalho, fica: "igual" } },
    }));
    const dominadas = avaliarEvento(deGraca, { semente: 1, sementesComRisco: 8 }).dominancias.map((d) => [d.dominante, d.dominada]);
    expect(dominadas).toEqual([
      ["deixar_parado", "mecanico"],
      ["deixar_parado", "mecanico_barato"],
    ]);
  });

  // O eval joga o catálogo três vezes (30 sementes nos eventos com risco): no CI, mais lento, passa de 5 s.
  it("o eval do módulo devolve as dominantes (máximo 0) e os eventos jogados", { timeout: 30000 }, async () => {
    const { metricas } = await avaliar({ semente: 1 });
    expect(metricas.eventos_opcoes_dominantes).toMatchObject({ valor: 0, maximo: 0, melhor: "menor" });
    expect(metricas.eventos_jogados).toMatchObject({ valor: EVENTOS.length, minimo: 24 });
    expect(metricas.eventos_opcoes_jogadas.valor).toBe(EVENTOS.reduce((soma, e) => soma + e.opcoes.length, 0));
    for (const nome of ["eventos_opcoes_dominantes_normal", "eventos_opcoes_dominantes_apertada"]) {
      expect(metricas[nome].minimo ?? metricas[nome].maximo ?? metricas[nome].melhor).toBeUndefined();
      expect(Number.isInteger(metricas[nome].valor)).toBe(true);
    }
  });
});
