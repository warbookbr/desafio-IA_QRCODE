// Conteúdo 4, critério 10: o robô dos eventos joga cada opção por 6 meses com
// as regras do núcleo, em cada dificuldade com a intensidade dela e a família
// que reage, e acusa a opção que vence outra em tudo
// (planos/2026-12-11_etapa-4_eventos-e-precos.md).
import { describe, expect, it } from "vitest";
import { COMPRAS_PLANEJADAS_CENTAVOS } from "../../nucleo/regras/valores_do_mes.js";
import dadosDosBens from "../dados/bens.json";
import dadosDosEventos from "../dados/eventos.json";
import { validarBens } from "../regras/bens.js";
import { validarEventos } from "../regras/eventos.js";
import { LIMITE_DE_ENERGIA_DA_SEMANA, opcaoDeIgnorar, resumoDaOpcao } from "../regras/resumo_dos_eventos.js";
import { avaliar } from "../robos/eval.js";
import {
  CESTA_MINIMA_CENTAVOS,
  DIFICULDADES_DO_ROBO,
  EIXOS_DO_ROBO,
  MESES_DO_ROBO,
  avaliarCatalogo,
  avaliarEvento,
  cestaQueCabe,
  jogarOpcao,
} from "../robos/robo_dos_eventos.js";

const BENS = validarBens(dadosDosBens).valor;
const EVENTOS = validarEventos(dadosDosEventos, BENS).valor.eventos;
const evento = (id) => EVENTOS.find((e) => e.id === id);

/** Troca uma opção do evento e valida de novo (o robô recebe o evento validado). */
function comOpcaoTrocada(id, indice, mudanca) {
  const original = JSON.parse(JSON.stringify(evento(id)));
  original.opcoes[indice] = { ...original.opcoes[indice], ...mudanca(original.opcoes) };
  original.licoes = [];
  const validado = validarEventos({ versao: 2, metas: {}, eventos: [original] }, BENS);
  expect(validado.ok ? [] : validado.erros).toEqual([]);
  return validado.valor.eventos[0];
}

describe("robô dos eventos (critério 10)", () => {
  it("joga 6 meses nas três dificuldades e mede contra a família sem o evento", () => {
    expect(MESES_DO_ROBO).toBe(6);
    expect(DIFICULDADES_DO_ROBO).toEqual(["tranquila", "normal", "apertada"]);
    expect(EIXOS_DO_ROBO.map(([eixo]) => eixo)).toEqual(["dinheiroNaSemana", "patrimonio", "saude", "energia", "bemEstar"]);
    const [mecanico, , parado] = evento("carro_quebrou").opcoes;
    // O dinheiro da semana é o custo cobrado, o mesmo do resumo, em cada dificuldade.
    for (const dificuldade of DIFICULDADES_DO_ROBO) {
      expect([dificuldade, jogarOpcao(mecanico, { semente: 1, dificuldade }).dinheiroNaSemana]).toEqual([dificuldade, -resumoDaOpcao(mecanico, { dificuldade }).imediatoCentavos]);
    }
    // O caso do carro na apertada: R$ 650 com 25% (R$ 813) e a semana de ônibus no lugar do combustível (-R$ 5).
    expect(jogarOpcao(mecanico, { semente: 1, dificuldade: "apertada" }).dinheiroNaSemana).toBe(-80800);
    // Com reserva (tranquila), o conserto sai do saldo e custa o preço com a intensidade dela.
    expect(jogarOpcao(mecanico, { semente: 1, dificuldade: "tranquila" }).patrimonio).toBe(-48300);
    const deixado = jogarOpcao(parado, { semente: 1, dificuldade: "normal" });
    expect(deixado.energia).toBe(-72);
    // A coisa quebrada sem conserto tira bem-estar no começo de cada mês (núcleo).
    expect(deixado.bemEstar).toBeLessThan(0);
    expect(deixado.necessidades).toEqual({ trabalho: -1 });
  });

  it("a família reage: corta a cesta até a parte mínima antes de ir para o cartão", () => {
    expect(cestaQueCabe(COMPRAS_PLANEJADAS_CENTAVOS + 1)).toBe(COMPRAS_PLANEJADAS_CENTAVOS);
    expect(cestaQueCabe(100000)).toBe(100000);
    expect(cestaQueCabe(0)).toBe(CESTA_MINIMA_CENTAVOS);
    expect(CESTA_MINIMA_CENTAVOS).toBe(Math.floor(COMPRAS_PLANEJADAS_CENTAVOS * 0.7));
    // Na normal, o conserto corta a cesta: a saúde cai e o patrimônio cai menos que o preço.
    const mecanico = jogarOpcao(evento("carro_quebrou").opcoes[0], { semente: 1, dificuldade: "normal" });
    expect(mecanico.saude).toBeLessThan(0);
    expect(mecanico.patrimonio).toBeGreaterThan(-64500);
  });

  it("a energia tirada tem efeito: sai das semanas seguintes e nunca melhora a saúde", () => {
    const parado = evento("carro_quebrou").opcoes[2];
    const semCansaco = comOpcaoTrocada("carro_quebrou", 2, ([, , o]) => ({ necessidades: { trabalho: { ...o.necessidades.trabalho, solucao: { ...o.necessidades.trabalho.solucao, energia: -1 } } } }));
    const com = jogarOpcao(parado, { semente: 1, dificuldade: "normal" });
    const sem = jogarOpcao(semCansaco.opcoes[2], { semente: 1, dificuldade: "normal" });
    expect(com.energia).toBeLessThan(sem.energia);
    expect(com.energia).toBeLessThan(-LIMITE_DE_ENERGIA_DA_SEMANA);
    expect(com.saude).toBeLessThanOrEqual(sem.saude);
  });

  it("joga a opção de ignorar do leve: espera, piora e depois paga o urgente", () => {
    const leve = evento("revisao_atrasada");
    const ignorar = opcaoDeIgnorar(leve, EVENTOS, { dificuldade: "normal" });
    const jogo = jogarOpcao(ignorar, { semente: 1, dificuldade: "normal" });
    expect(jogo.dinheiroNaSemana).toBe(0);
    expect(jogo.patrimonio).toBeLessThan(0);
    expect(Object.keys(avaliarEvento(leve, EVENTOS, { semente: 1, sementesComRisco: 4, dificuldade: "normal" }).opcoes)).toEqual(["revisao_completa", "so_o_oleo", "ignorar"]);
  });

  it("o risco é sorteado pela semente: a mesma semente repete, sementes diferentes variam", () => {
    const barato = evento("carro_quebrou").opcoes[1];
    expect(jogarOpcao(barato, { semente: 3, dificuldade: "normal" })).toEqual(jogarOpcao(barato, { semente: 3, dificuldade: "normal" }));
    const patrimonios = new Set(Array.from({ length: 12 }, (_, i) => jogarOpcao(barato, { semente: i + 1, dificuldade: "normal" }).patrimonio));
    expect(patrimonios.size).toBeGreaterThan(1);
  });

  it("com o catálogo real não acusa nenhuma opção dominante em nenhuma dificuldade, fora as lições", () => {
    for (const dificuldade of DIFICULDADES_DO_ROBO) {
      const resultado = avaliarCatalogo(EVENTOS, { semente: 1, sementesComRisco: 12, dificuldade });
      expect(resultado.eventos).toBe(EVENTOS.length);
      expect([dificuldade, resultado.dominancias]).toEqual([dificuldade, []]);
      for (const licao of resultado.licoes) expect(["aniversario_crianca", "visita_da_tia", "promocao_relampago", "greve_de_onibus"]).toContain(licao.evento);
    }
  });

  it("acusa a opção mudada para vencer outra em tudo; o par marcado como lição sai da contagem", () => {
    // O mecânico barato sem o risco: mais barato que o mecânico e igual no resto.
    const semRisco = comOpcaoTrocada("carro_quebrou", 1, () => ({ risco: null }));
    const pares = avaliarEvento(semRisco, EVENTOS, { semente: 1, sementesComRisco: 8, dificuldade: "normal" }).dominancias;
    expect(pares).toEqual([expect.objectContaining({ dominante: "mecanico_barato", dominada: "mecanico" })]);
    const marcado = { ...semRisco, licoes: [{ dominante: "mecanico_barato", dominada: "mecanico", licao: true, justificativa: "Só para o teste do robô." }] };
    const avaliado = avaliarEvento(marcado, EVENTOS, { semente: 1, sementesComRisco: 8, dificuldade: "normal" });
    expect(avaliado.dominancias).toEqual([]);
    expect(avaliado.licoes.map((p) => [p.dominante, p.dominada])).toEqual([["mecanico_barato", "mecanico"]]);
  });

  // O eval joga o catálogo três vezes (30 sementes nos eventos com risco): no CI, mais lento, passa de 5 s.
  it("o eval do módulo devolve as dominantes por dificuldade (máximo 0) e os eventos jogados", { timeout: 30000 }, async () => {
    const { metricas } = await avaliar({ semente: 1 });
    for (const dificuldade of DIFICULDADES_DO_ROBO) {
      expect(metricas[`eventos_opcoes_dominantes_${dificuldade}`]).toMatchObject({ valor: 0, maximo: 0, melhor: "menor" });
    }
    expect(metricas.eventos_jogados).toMatchObject({ valor: EVENTOS.length, minimo: 24 });
    const leves = EVENTOS.filter((e) => e.tipo === "leve").length;
    expect(metricas.eventos_opcoes_jogadas.valor).toBe(EVENTOS.reduce((soma, e) => soma + e.opcoes.length, 0) + leves);
    expect(Number.isInteger(metricas.eventos_pares_da_licao.valor)).toBe(true);
  });
});
