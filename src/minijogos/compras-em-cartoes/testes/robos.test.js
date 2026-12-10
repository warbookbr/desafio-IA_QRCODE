import { describe, expect, it } from "vitest";
import { validarResultado } from "../../../nucleo/contrato/index.js";
import { nivelDe } from "../regras/necessidades.js";
import { ROBOS, compararCustoPelaLista, jogarComEstrategia, jogarComRobo } from "../robos/robos_compras.js";
import { SEMENTES_DO_EVAL, avaliar, estadoDoEval, jogarSementes, metricasDosJogos, pegouPromocao } from "../robos/eval.js";

// Limites fixos deste teste (não vêm do eval): 200 sementes, de 1 a 200.
const N = 200;
const media = (valores) => valores.reduce((a, b) => a + b, 0) / valores.length;
const contar = (lista, condicao) => lista.filter(condicao).length;
const cartaoEscolhido = ({ partida }, i) => partida.lista.itens[i].cartoes[partida.escolhas[i]];
const cartoesEscolhidos = (jogo) => jogo.partida.lista.itens.map((_, i) => cartaoEscolhido(jogo, i));

const jogos = jogarSementes(1, N);
const estrelas = (nome) => jogos[nome].map((j) => j.avaliacao.estrelas);
const saude = (nome) => jogos[nome].map((j) => j.avaliacao.variacaoSaude);

/** Robôs só do teste, para separar o efeito da promoção do efeito do processamento. */
const controle = (opcoes = { lojaSemPromocao: true }) =>
  Array.from({ length: N }, (_, i) => jogarComEstrategia((item) => item.cartoes.findIndex((c) => c.destaque), estadoDoEval(i + 1), opcoes));
const porCusto = (filtro, sinal) => (item) =>
  item.cartoes
    .map((cartao, indice) => ({ cartao, indice }))
    .filter(({ cartao }) => filtro(cartao))
    .sort((a, b) => sinal * compararCustoPelaLista(a.cartao, b.cartao))[0].indice;
const jogarTodas = (estrategia) => Array.from({ length: N }, (_, i) => jogarComEstrategia(estrategia, estadoDoEval(i + 1)));

describe("robôs jogadores (critério 10)", () => {
  it("tem os quatro robôs e o eval joga 200 sementes", () => {
    expect(Object.keys(ROBOS).sort()).toEqual(["aleatorio", "comparador", "evitaPromocao", "promocao"]);
    expect(SEMENTES_DO_EVAL).toBe(N);
    for (const nome of Object.keys(ROBOS)) expect(jogos[nome]).toHaveLength(N);
  });

  it("o robô da promoção fica com no máximo uma estrela e passa do orçamento em todas as sementes", () => {
    expect(Math.max(...estrelas("promocao"))).toBeLessThanOrEqual(1);
    expect(contar(jogos.promocao, (j) => j.avaliacao.estouroCentavos > 0)).toBe(N);
  });

  it("o robô da promoção pega toda promoção e, sem promoção, o destaque", () => {
    for (const jogo of jogos.promocao) {
      jogo.partida.lista.itens.forEach((item, i) => {
        const esperado = item.cartoes.some((c) => c.promocao) ? item.cartoes.find((c) => c.promocao) : item.cartoes.find((c) => c.destaque);
        expect(cartaoEscolhido(jogo, i)).toBe(esperado);
      });
    }
  });

  it("o comparador fica com três estrelas em todas as sementes", () => {
    expect(contar(estrelas("comparador"), (e) => e === 3)).toBe(N);
  });

  it("o comparador pega a promoção boa quando ela vence e nunca pega uma armadilha", () => {
    let venceu = 0;
    for (const jogo of jogos.comparador) {
      jogo.partida.lista.itens.forEach((item, i) => {
        const escolhido = cartaoEscolhido(jogo, i);
        expect(nivelDe(escolhido)).toBe(0);
        const menos = item.cartoes.filter((c) => nivelDe(c) === 0);
        for (const outro of menos) expect(compararCustoPelaLista(escolhido, outro)).toBeLessThanOrEqual(0);
        const vencedora = menos.find((c) => c.promocao && menos.every((o) => o === c || compararCustoPelaLista(c, o) < 0));
        if (vencedora) {
          venceu += 1;
          expect(escolhido).toBe(vencedora);
        }
      });
    }
    expect(venceu).toBeGreaterThan(N / 2);
    expect(contar(jogos.comparador, pegouPromocao) / N).toBeGreaterThanOrEqual(0.9);
  });

  it("quem evita toda promoção nunca passa o comparador e fica abaixo dele em estrelas e saúde", () => {
    jogos.evitaPromocao.forEach((jogo, i) => {
      expect(jogo.avaliacao.estrelas).toBeLessThanOrEqual(jogos.comparador[i].avaliacao.estrelas);
      expect(cartoesEscolhidos(jogo).every((c) => c.promocao === null)).toBe(true);
    });
    expect(media(estrelas("evitaPromocao"))).toBeLessThan(media(estrelas("comparador")));
    expect(media(saude("evitaPromocao"))).toBeLessThan(media(saude("comparador")));
  });

  it("o aleatório sorteia os três cartões e fica estritamente no meio, em estrelas e em saúde", () => {
    const posicoes = [0, 0, 0];
    for (const jogo of jogos.aleatorio) for (const e of jogo.partida.escolhas) posicoes[e] += 1;
    const total = posicoes.reduce((a, b) => a + b, 0);
    for (const quantas of posicoes) expect(quantas / total).toBeGreaterThan(0.25);
    expect(media(estrelas("aleatorio"))).toBeGreaterThan(media(estrelas("promocao")));
    expect(media(estrelas("aleatorio"))).toBeLessThan(media(estrelas("comparador")));
    expect(media(saude("aleatorio"))).toBeGreaterThan(media(saude("promocao")));
    expect(media(saude("aleatorio"))).toBeLessThan(media(saude("comparador")));
  });

  it("controle: o destaque numa loja sem promoção perde a estrela dos ultraprocessados, mas a promoção é que estoura o orçamento", () => {
    const semPromocao = controle();
    semPromocao.forEach((jogo, i) => {
      expect(jogo.avaliacao.criterios.poucoUltraprocessado).toBe(false);
      expect(jogos.promocao[i].avaliacao.gastoCentavos).toBeGreaterThan(jogo.avaliacao.gastoCentavos);
      expect(jogos.promocao[i].avaliacao.estrelas).toBeLessThanOrEqual(jogo.avaliacao.estrelas);
    });
    expect(contar(semPromocao, (j) => j.avaliacao.criterios.dentroDoOrcamento)).toBeGreaterThan(0);
  });

  it("as duas comparações importam: só o mais barato perde a saúde; o menos processado mais caro estoura o orçamento", () => {
    const barato = jogarTodas(porCusto(() => true, 1));
    expect(contar(barato, (j) => !j.avaliacao.criterios.poucoUltraprocessado)).toBe(N);
    const caro = jogarTodas(porCusto((c) => nivelDe(c) === 0, -1));
    expect(contar(caro, (j) => j.avaliacao.criterios.poucoUltraprocessado)).toBe(N);
    expect(contar(caro, (j) => !j.avaliacao.criterios.dentroDoOrcamento)).toBeGreaterThan(0);
  });

  it("todos os resultados passam no contrato e a mesma semente dá a mesma partida", () => {
    for (const lista of Object.values(jogos)) for (const j of lista) expect(validarResultado(j.resultado).ok).toBe(true);
    for (const nome of Object.keys(ROBOS)) {
      expect(jogarComRobo(nome, estadoDoEval(17)).resultado).toEqual(jogarComRobo(nome, estadoDoEval(17)).resultado);
    }
  });

  it("recusa robô desconhecido", () => {
    expect(() => jogarComRobo("guloso", estadoDoEval(1))).toThrow(RangeError);
  });
});

describe("eval do minijogo (convenção da frente de Evals)", () => {
  const { metricas } = avaliar({ semente: 1 });

  it("devolve métricas no formato do executor, todas as que têm limite dentro dele", () => {
    const CAMPOS = new Set(["valor", "minimo", "maximo", "melhor", "descricao"]);
    for (const [nome, m] of Object.entries(metricas)) {
      expect(nome).toMatch(/^[a-z][a-z0-9_]*$/);
      for (const campo of Object.keys(m)) expect(CAMPOS.has(campo), `${nome}.${campo}`).toBe(true);
      expect(Number.isFinite(m.valor)).toBe(true);
      expect(m.descricao.trim()).not.toBe("");
      if (m.melhor !== undefined) expect(["maior", "menor"]).toContain(m.melhor);
      if (m.minimo !== undefined) expect(m.valor, nome).toBeGreaterThanOrEqual(m.minimo);
      if (m.maximo !== undefined) expect(m.valor, nome).toBeLessThanOrEqual(m.maximo);
    }
    expect(avaliar({ semente: 1 })).toEqual({ metricas });
  });

  it("os valores batem com os calculados direto das partidas e os limites são os esperados", () => {
    expect(metricas.promocao_ate_1_estrela_fracao).toMatchObject({ valor: contar(estrelas("promocao"), (e) => e <= 1) / N, minimo: 1 });
    expect(metricas.comparador_3_estrelas_fracao).toMatchObject({ valor: contar(estrelas("comparador"), (e) => e === 3) / N, minimo: 1 });
    expect(metricas.comparador_pega_promocao_fracao).toMatchObject({ valor: contar(jogos.comparador, pegouPromocao) / N, minimo: 0.9 });
    expect(metricas.evita_promocao_abaixo_do_comparador).toMatchObject({ valor: 1, minimo: 1 });
    expect(metricas.aleatorio_no_meio).toMatchObject({ valor: 1, minimo: 1 });
    expect(metricas.promocao_acima_do_orcamento_fracao.valor).toBe(1);
    expect(metricas.comparador_estrelas_media.valor).toBe(3);
    expect(metricas.evita_promocao_estrelas_media.valor).toBeCloseTo(media(estrelas("evitaPromocao")), 2);
    expect(metricas.aleatorio_saude_media.valor).toBeCloseTo(media(saude("aleatorio")), 2);
  });

  it("o limite de cada invariante falha quando o robô falha (o eval não é tautológico)", () => {
    // Troca os robôs de lugar: cada métrica com limite precisa sair dele.
    const trocado = (mudancas) => metricasDosJogos({ ...jogos, ...mudancas });
    expect(trocado({ promocao: jogos.comparador }).promocao_ate_1_estrela_fracao.valor).toBe(0);
    expect(trocado({ promocao: jogos.aleatorio }).promocao_ate_1_estrela_fracao.valor).toBeLessThan(1);
    expect(trocado({ comparador: jogos.evitaPromocao }).comparador_3_estrelas_fracao.valor).toBeLessThan(1);
    expect(trocado({ comparador: jogos.evitaPromocao }).comparador_pega_promocao_fracao.valor).toBe(0);
    expect(trocado({ evitaPromocao: jogos.comparador }).evita_promocao_abaixo_do_comparador.valor).toBe(0);
    expect(trocado({ aleatorio: jogos.comparador }).aleatorio_no_meio.valor).toBe(0);
    // Com o orçamento apertado à metade, o comparador perde a estrela do orçamento.
    const apertado = Array.from({ length: 20 }, (_, i) => {
      const folgado = jogarComRobo("comparador", estadoDoEval(i + 1));
      return jogarComRobo("comparador", estadoDoEval(i + 1), { orcamentoCentavos: Math.floor(folgado.avaliacao.orcamentoCentavos / 2) });
    });
    expect(contar(apertado, (j) => j.avaliacao.estrelas === 3)).toBe(0);
  });
});
