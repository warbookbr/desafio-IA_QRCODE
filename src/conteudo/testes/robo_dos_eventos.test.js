// Conteúdo 4, critério 10: o robô dos eventos joga cada opção por 6 meses com
// as regras do núcleo, em cada dificuldade com a intensidade dela, com o evento
// em cada semana dos meses 1 e 3 e com as duas famílias (a que corta a cesta e
// a que não corta), e acusa a opção que vence outra em tudo
// (planos/concluidos/2026-12-11_etapa-4_eventos-e-precos.md).
import { beforeAll, describe, expect, it } from "vitest";
import { COMPRAS_PLANEJADAS_CENTAVOS } from "../../nucleo/regras/valores_do_mes.js";
import dadosDosBens from "../dados/bens.json";
import dadosDosEventos from "../dados/eventos.json";
import { validarBens } from "../regras/bens.js";
import { HORIZONTE_SEMANAS, validarEventos } from "../regras/eventos.js";
import { LIMITE_DE_ENERGIA_DA_SEMANA, dominanciasEntre, opcaoDeIgnorar, parcelasDaOpcao, resumoDaOpcao, separarLicoes } from "../regras/resumo_dos_eventos.js";
import { avaliar } from "../robos/eval.js";
import {
  CESTA_MINIMA_CENTAVOS,
  CONTEXTOS_DO_ROBO,
  DIFICULDADES_DO_ROBO,
  EIXOS_DO_ROBO,
  FAMILIAS_DO_ROBO,
  MESES_DO_EVENTO,
  SEMENTES_COM_RISCO,
  avaliarEmTodosOsContextos,
  avaliarEvento,
  cestaQueCabe,
  jogarOpcao,
  semanaAbsoluta,
  valoresDoMesDoRobo,
} from "../robos/robo_dos_eventos.js";

const BENS = validarBens(dadosDosBens).valor;
const EVENTOS = validarEventos(dadosDosEventos, BENS).valor.eventos;
const evento = (id) => EVENTOS.find((e) => e.id === id);
const nome = (par) => `${par.evento}: ${par.dominante} > ${par.dominada}`;
const ids = (pares) => pares.map((p) => `${p.dominante} > ${p.dominada}`);

/** Troca uma opção do evento e valida de novo (o robô recebe o evento validado). */
function comOpcaoTrocada(id, indice, mudanca, licoes = []) {
  const original = JSON.parse(JSON.stringify(evento(id)));
  original.opcoes[indice] = { ...original.opcoes[indice], ...mudanca(original.opcoes) };
  original.licoes = licoes;
  const validado = validarEventos({ versao: 2, metas: dadosDosEventos.metas, solucoes: dadosDosEventos.solucoes, eventos: [original] }, BENS);
  expect(validado.ok ? [] : validado.erros).toEqual([]);
  return validado.valor.eventos[0];
}

/** Troca a energia da solução do trabalho de "deixar parado" no carro quebrado. */
const paradoComEnergia = (energia) =>
  comOpcaoTrocada("carro_quebrou", 2, ([, , o]) => ({ necessidades: { trabalho: { ...o.necessidades.trabalho, solucao: { ...o.necessidades.trabalho.solucao, energia } } } })).opcoes[2];

describe("robô dos eventos (critério 10)", () => {
  it("joga 6 meses nas três dificuldades, em 16 contextos, e mede contra a mesma família sem o evento", () => {
    expect(DIFICULDADES_DO_ROBO).toEqual(["tranquila", "normal", "apertada"]);
    expect(EIXOS_DO_ROBO.map(([eixo]) => eixo)).toEqual(["dinheiroNaSemana", "patrimonio", "patrimonioSemPiso", "saude", "energia", "bemEstar", "metaAberta"]);
    expect(MESES_DO_EVENTO).toEqual([1, 3]);
    expect(Object.keys(FAMILIAS_DO_ROBO)).toEqual(["que_reage", "que_nao_corta"]);
    expect(CONTEXTOS_DO_ROBO).toHaveLength(16);
    expect(CONTEXTOS_DO_ROBO.map(semanaAbsoluta)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 9, 9, 10, 10, 11, 11, 12, 12]);
    const [mecanico, , parado] = evento("carro_quebrou").opcoes;
    // O dinheiro da semana é o custo cobrado, o mesmo do resumo, em cada dificuldade.
    for (const dificuldade of DIFICULDADES_DO_ROBO) {
      expect([dificuldade, jogarOpcao(mecanico, { semente: 1, dificuldade }).dinheiroNaSemana]).toEqual([dificuldade, -resumoDaOpcao(mecanico, { dificuldade }).imediatoCentavos]);
    }
    // O caso do carro na apertada: R$ 650 com 25% (R$ 812,50) e a semana de ônibus no lugar do combustível (R$ 5 a mais).
    expect(jogarOpcao(mecanico, { semente: 1, dificuldade: "apertada" }).dinheiroNaSemana).toBe(-81750);
    // Com reserva (tranquila), o conserto sai do saldo e da reserva e custa o preço com a intensidade dela.
    expect(jogarOpcao(mecanico, { semente: 1, dificuldade: "tranquila" }).patrimonio).toBe(-49250);
    const deixado = jogarOpcao(parado, { semente: 1, dificuldade: "normal" });
    expect(deixado.energia).toBe(-3 * HORIZONTE_SEMANAS);
    // A coisa quebrada sem conserto tira bem-estar no começo de cada mês (núcleo), e o ônibus cansa.
    expect(deixado.bemEstar).toBeLessThan(0);
    expect(deixado.necessidades).toEqual({ trabalho: -1 });
  });

  it("a família da casa inicial: com carro, combustível e documentos no lugar da passagem; a apertada vai de ônibus", () => {
    const nomes = (d) => valoresDoMesDoRobo(d).contas.map((c) => c.nome);
    for (const d of ["tranquila", "normal"]) expect([d, nomes(d).includes("Transporte"), nomes(d).includes("Combustível do mês")]).toEqual([d, false, true]);
    expect([nomes("apertada").includes("Transporte"), nomes("apertada").includes("Combustível do mês")]).toEqual([true, false]);
  });

  it("a família que reage corta a cesta até a parte mínima; a que não corta compra inteira e leva o resto ao cartão", () => {
    expect(cestaQueCabe(COMPRAS_PLANEJADAS_CENTAVOS + 1)).toBe(COMPRAS_PLANEJADAS_CENTAVOS);
    expect(cestaQueCabe(100000)).toBe(100000);
    expect(cestaQueCabe(0)).toBe(CESTA_MINIMA_CENTAVOS);
    expect(CESTA_MINIMA_CENTAVOS).toBe(Math.floor(COMPRAS_PLANEJADAS_CENTAVOS * 0.7));
    const mecanico = evento("carro_quebrou").opcoes[0];
    const reage = jogarOpcao(mecanico, { semente: 1, dificuldade: "normal" });
    const naoCorta = jogarOpcao(mecanico, { semente: 1, dificuldade: "normal", contexto: { familia: "que_nao_corta" } });
    // Na normal, quem reage corta a cesta: a saúde cai, e o patrimônio do núcleo cai menos que o preço.
    expect(reage.saude).toBeLessThan(0);
    expect(reage.patrimonio).toBeGreaterThan(-65500);
    // O patrimônio sem piso desconta a cesta cortada: não satura no piso e separa os custos.
    expect(reage.patrimonioSemPiso).toBeLessThan(reage.patrimonio);
    expect(naoCorta.saude).toBe(0);
    expect(naoCorta.patrimonioSemPiso).toBe(naoCorta.patrimonio);
    expect(naoCorta.patrimonio).toBeLessThan(-65500);
  });

  it("mede fora da semana 1: o evento no mês 3, depois das compras, cai na semana certa e muda a medida", () => {
    const leve = evento("revisao_atrasada");
    const contexto = { mes: 3, semana: 2 };
    const inicio = semanaAbsoluta(contexto);
    expect(inicio).toBe(10);
    const ignorar = opcaoDeIgnorar(leve, EVENTOS, { dificuldade: "normal", inicio });
    expect(ignorar.depois.naSemana).toBe(inicio + 8);
    expect(parcelasDaOpcao(ignorar, "normal", inicio).parcelas.filter((p) => p.custoCentavos > 0).map((p) => p.semana)).toEqual([18, 18]);
    const noMes3 = jogarOpcao(ignorar, { semente: 1, dificuldade: "normal", contexto });
    const noComeco = jogarOpcao(opcaoDeIgnorar(leve, EVENTOS, { dificuldade: "normal" }), { semente: 1, dificuldade: "normal" });
    expect(noMes3.dinheiroNaSemana).toBe(0);
    expect(noMes3.patrimonio).not.toBe(noComeco.patrimonio);
    // O pneu furado na semana 2 da normal, depois das compras (achado 1 da segunda revisão): sem par dominante.
    const pneu = avaliarEvento(evento("pneu_furado"), EVENTOS, { semente: 1, sementesComRisco: SEMENTES_COM_RISCO, dificuldade: "normal", contexto: { mes: 1, semana: 2 } });
    expect(pneu.dominancias).toEqual([]);
  });

  it("a energia tem custo no robô: o cansaço tira bem-estar, pela mesma função do resumo, estritamente", () => {
    const parado = evento("carro_quebrou").opcoes[2];
    const semCansaco = paradoComEnergia(0);
    const com = jogarOpcao(parado, { semente: 1, dificuldade: "normal" });
    const sem = jogarOpcao(semCansaco, { semente: 1, dificuldade: "normal" });
    expect(com.energia).toBeLessThan(sem.energia);
    expect(com.bemEstar).toBeLessThan(sem.bemEstar);
    // Os 3 de energia por semana custam -1 de bem-estar por semana, pela mesma função do resumo (lá, -24 na janela).
    expect(resumoDaOpcao(parado).bemEstarCentesimos - resumoDaOpcao(semCansaco).bemEstarCentesimos).toBe(-100 * HORIZONTE_SEMANAS);
    // Acima do limite da semana, a energia não sai além do limite, mas o bem-estar continua caindo.
    const cansado = jogarOpcao(paradoComEnergia(-20), { semente: 1, dificuldade: "normal" });
    expect(cansado.energia).toBeGreaterThanOrEqual(-LIMITE_DE_ENERGIA_DA_SEMANA * HORIZONTE_SEMANAS);
    expect(cansado.bemEstar).toBeLessThan(com.bemEstar);
  });

  it("joga a opção de ignorar do leve: espera, piora e depois paga o urgente com a piora", () => {
    const leve = evento("revisao_atrasada");
    const ignorar = opcaoDeIgnorar(leve, EVENTOS, { dificuldade: "normal" });
    const jogo = jogarOpcao(ignorar, { semente: 1, dificuldade: "normal" });
    expect(jogo.dinheiroNaSemana).toBe(0);
    expect(jogo.patrimonio).toBeLessThan(0);
    expect(Object.keys(avaliarEvento(leve, EVENTOS, { semente: 1, sementesComRisco: 4, dificuldade: "normal" }).opcoes)).toEqual(["revisao_completa", "so_o_oleo", "ignorar"]);
    // A mutação que zera a piora barateia o conserto do urgente também no robô.
    const semPiora = { ...ignorar, depois: { ...ignorar.depois, piora: { ...ignorar.depois.piora, pioraPorSemanaPontosBase: 0 } } };
    const naoCorta = { semente: 1, dificuldade: "normal", contexto: { familia: "que_nao_corta" } };
    expect(jogarOpcao(semPiora, naoCorta).patrimonioSemPiso).toBeGreaterThan(jogarOpcao(ignorar, naoCorta).patrimonioSemPiso);
  });

  it("o risco é sorteado pela semente: a mesma semente repete, sementes diferentes variam", () => {
    const barato = evento("carro_quebrou").opcoes[1];
    expect(jogarOpcao(barato, { semente: 3, dificuldade: "normal" })).toEqual(jogarOpcao(barato, { semente: 3, dificuldade: "normal" }));
    const patrimonios = new Set(Array.from({ length: 12 }, (_, i) => jogarOpcao(barato, { semente: i + 1, dificuldade: "normal" }).patrimonioSemPiso));
    expect(patrimonios.size).toBeGreaterThan(1);
  });

  it("acusa a opção mudada para vencer outra em tudo; a lição só a tira da contagem na dificuldade e na família que diz", () => {
    // O mecânico barato sem o risco: mais barato que o mecânico e igual no resto.
    const semRisco = comOpcaoTrocada("carro_quebrou", 1, () => ({ risco: null }));
    expect(ids(avaliarEvento(semRisco, EVENTOS, { semente: 1, sementesComRisco: 8, dificuldade: "normal" }).dominancias)).toContain("mecanico_barato > mecanico");
    const licao = { dominante: "mecanico_barato", dominada: "mecanico", licao: { dificuldades: ["normal"], medidas: ["robo_que_reage"], motivo: "Só para o teste do robô, nesta família." } };
    const marcado = comOpcaoTrocada("carro_quebrou", 1, () => ({ risco: null }), [licao]);
    const avaliado = avaliarEvento(marcado, EVENTOS, { semente: 1, sementesComRisco: 8, dificuldade: "normal" });
    expect(ids(avaliado.dominancias)).not.toContain("mecanico_barato > mecanico");
    expect(ids(avaliado.licoes)).toContain("mecanico_barato > mecanico");
    const outraFamilia = avaliarEvento(marcado, EVENTOS, { semente: 1, sementesComRisco: 8, dificuldade: "normal", contexto: { familia: "que_nao_corta" } });
    expect(ids(outraFamilia.dominancias)).toContain("mecanico_barato > mecanico");
    const outraDificuldade = avaliarEvento(marcado, EVENTOS, { semente: 1, sementesComRisco: 8, dificuldade: "tranquila" });
    expect(ids(outraDificuldade.dominancias)).toContain("mecanico_barato > mecanico");
  });
});

describe("robô dos eventos no catálogo real, em todos os contextos (critérios 7 e 10)", () => {
  // O catálogo inteiro nas três dificuldades e nos 16 contextos, com as sementes do eval: uma vez só.
  const resultados = {};
  beforeAll(() => {
    for (const dificuldade of DIFICULDADES_DO_ROBO) resultados[dificuldade] = avaliarEmTodosOsContextos(EVENTOS, { semente: 1, sementesComRisco: SEMENTES_COM_RISCO, dificuldade });
  }, 120000);

  it("não acusa nenhuma opção dominante em nenhum contexto de nenhuma dificuldade, fora as lições; imprime as lições aplicadas", () => {
    for (const dificuldade of DIFICULDADES_DO_ROBO) {
      const { porContexto, maximo, dominancias, licoes } = resultados[dificuldade];
      expect(porContexto).toHaveLength(CONTEXTOS_DO_ROBO.length);
      expect([dificuldade, maximo, dominancias.map(nome)]).toEqual([dificuldade, 0, []]);
      const aplicadas = [...new Set(licoes.map((p) => `${nome(p)} (${dificuldade}, robo_${p.contexto.familia})`))];
      console.info(`Lições aplicadas pelo robô na ${dificuldade} (${aplicadas.length}):\n${aplicadas.join("\n")}`);
    }
  });

  it("nos urgentes e leves, nenhum par depende só da energia no robô, em nenhum contexto das três dificuldades", () => {
    const semEnergia = EIXOS_DO_ROBO.filter(([eixo]) => eixo !== "energia");
    for (const dificuldade of DIFICULDADES_DO_ROBO) {
      const soEnergia = resultados[dificuldade].porContexto.flatMap(({ contexto, medidas }) =>
        EVENTOS.filter((e) => e.tipo !== "oportunidade").flatMap((e) =>
          separarLicoes(e, dominanciasEntre(medidas[e.id], semEnergia), { dificuldade, medida: `robo_${contexto.familia}` }).contam.map(
            (p) => `${e.id}: ${p.dominante} > ${p.dominada} (mês ${contexto.mes}, semana ${contexto.semana}, ${contexto.familia})`,
          ),
        ),
      );
      expect([dificuldade, soEnergia]).toEqual([dificuldade, []]);
    }
  });

  it("nenhuma lição parada: cada dificuldade e família de cada lição do robô isenta algum par (com ou sem o eixo da energia)", () => {
    const semEnergia = EIXOS_DO_ROBO.filter(([eixo]) => eixo !== "energia");
    const aplicadas = new Set();
    for (const dificuldade of DIFICULDADES_DO_ROBO) {
      for (const { contexto, medidas } of resultados[dificuldade].porContexto) {
        for (const e of EVENTOS) {
          for (const eixos of [EIXOS_DO_ROBO, semEnergia]) {
            for (const p of dominanciasEntre(medidas[e.id], eixos)) aplicadas.add(`${e.id}|${p.dominante}|${p.dominada}|${dificuldade}|robo_${contexto.familia}`);
          }
        }
      }
    }
    const paradas = EVENTOS.flatMap((e) =>
      e.licoes.flatMap((l) =>
        l.licao.dificuldades.flatMap((d) =>
          l.licao.medidas.filter((m) => m !== "resumo" && !aplicadas.has(`${e.id}|${l.dominante}|${l.dominada}|${d}|${m}`)).map((m) => `${e.id}: ${l.dominante} > ${l.dominada} (${d}, ${m})`),
        ),
      ),
    );
    expect(paradas).toEqual([]);
  });

  // O eval joga o catálogo nos 16 contextos das três dificuldades (30 sementes nos eventos com risco): no CI, mais lento.
  it("o eval do módulo devolve o pior contexto de cada dificuldade (máximo 0) e os eventos jogados", { timeout: 120000 }, async () => {
    const { metricas } = await avaliar({ semente: 1 });
    for (const dificuldade of DIFICULDADES_DO_ROBO) {
      expect(metricas[`eventos_opcoes_dominantes_${dificuldade}`]).toMatchObject({ valor: resultados[dificuldade].maximo, maximo: 0, melhor: "menor" });
    }
    expect(metricas.eventos_jogados).toMatchObject({ valor: EVENTOS.length, minimo: 24 });
    const leves = EVENTOS.filter((e) => e.tipo === "leve").length;
    expect(metricas.eventos_opcoes_jogadas.valor).toBe(EVENTOS.reduce((soma, e) => soma + e.opcoes.length, 0) + leves);
    expect(metricas.eventos_pares_da_licao.valor).toBeGreaterThan(0);
  });
});
