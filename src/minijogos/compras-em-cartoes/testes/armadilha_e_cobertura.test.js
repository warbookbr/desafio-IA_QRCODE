// Etapa 2, critérios 18 e 20 (retomada da revisão do PR #15): o preço da
// armadilha é sempre possível de pagar e de detectar no próprio cartão, e o
// resultado já traz a cobertura da cesta (itens comprados / itens da lista),
// pronta para a ligação ao núcleo na etapa 3; pela decisão 003, a compra grande
// custa só dinheiro, sem energia.
import { describe, expect, it } from "vitest";
import { validarResultado } from "../../../nucleo/contrato/index.js";
import { formatarReais } from "../regras/explicacoes.js";
import { coberturaDaCesta, criarPartida, escolher, resultadoDaPartida } from "../regras/partida.js";
import { rotulosDoCartao } from "../regras/rotulos.js";
import { SEMENTES, estadoDeTeste } from "./apoio.js";

const partidaDe = (semente) => criarPartida(estadoDeTeste(semente)).partida;
const jogar = (partida, escolhas) => escolhas.reduce((p, escolha, i) => escolher(p, i, escolha), partida);
const MUITAS_SEMENTES = Array.from({ length: 1500 }, (_, i) => i + 1);

describe("preço da armadilha (critério 18)", () => {
  it("em toda partida, cada armadilha cabe sozinha no orçamento e o cartão mostra o valor do caixa, o quanto leva a mais e o preço por kg ou litro", () => {
    let armadilhas = 0;
    for (const semente of MUITAS_SEMENTES) {
      const partida = partidaDe(semente);
      for (const item of partida.lista.itens) {
        for (const cartao of item.cartoes.filter((c) => c.destaque && c.promocao?.tipo === "leve3pague2")) {
          armadilhas += 1;
          expect(cartao.custoCentavos).toBeLessThanOrEqual(partida.orcamentoCentavos);
          const r = rotulosDoCartao(cartao);
          // O número grande do cartão é o que o caixa cobra; nenhum valor rateado.
          expect(r.pago).toBe(formatarReais(cartao.custoCentavos));
          expect(r.pelaLista).not.toContain(formatarReais(cartao.custoPelaListaCentavos));
          // O que leva a mais fica escrito no cartão, à vista, e não só para o leitor de tela.
          expect(r.aMais).toBe(`e leva ${cartao.quantidadeLevada} (a lista pede ${cartao.quantidade})`);
          expect(r.pelaLista).toBe(`Você paga ${r.pago} ${r.aMais}`);
          expect(r.porMedida).toMatch(/^R\$ [\d.,]+ por (kg|litro)$/);
        }
      }
    }
    expect(armadilhas).toBeGreaterThan(MUITAS_SEMENTES.length);
  });

  it("sem promoção que faz levar mais, o cartão não tem a linha do que leva a mais", () => {
    for (const semente of SEMENTES.slice(0, 40)) {
      for (const item of partidaDe(semente).lista.itens) {
        for (const cartao of item.cartoes.filter((c) => c.quantidadeLevada === c.quantidade)) {
          const r = rotulosDoCartao(cartao);
          expect(r.aMais).toBeNull();
          expect(r.pelaLista).toBe(`Você paga ${r.pago}`);
        }
      }
    }
  });
});

describe("cobertura da cesta (critério 20)", () => {
  it("é itens comprados / itens da lista, de 0 a 1, e vai no resultado válido pelo contrato", () => {
    const partida = partidaDe(7);
    const total = partida.lista.itens.length;
    expect(coberturaDaCesta(partida)).toBe(0);
    expect(resultadoDaPartida(partida).coberturaDaCesta).toBe(0);
    const metade = jogar(partida, partida.lista.itens.map((_, i) => (i % 2 === 0 ? 0 : null)));
    expect(coberturaDaCesta(metade)).toBe(Math.ceil(total / 2) / total);
    const tudo = jogar(partida, partida.lista.itens.map(() => 1));
    expect(coberturaDaCesta(tudo)).toBe(1);
    for (const p of [partida, metade, tudo]) {
      const resultado = resultadoDaPartida(p);
      expect(validarResultado(resultado).ok).toBe(true);
      expect(resultado.coberturaDaCesta).toBeGreaterThanOrEqual(0);
      expect(resultado.coberturaDaCesta).toBeLessThanOrEqual(1);
    }
  });

  it("em várias partidas, a cobertura bate com os itens comprados de cada escolha", () => {
    for (const semente of SEMENTES.slice(0, 50)) {
      const partida = partidaDe(semente);
      const escolhas = partida.lista.itens.map((_, i) => ((i + semente) % 4 === 0 ? null : (i + semente) % 3));
      const comprados = escolhas.filter((e) => e !== null).length;
      expect(resultadoDaPartida(jogar(partida, escolhas)).coberturaDaCesta).toBe(comprados / escolhas.length);
    }
  });
});

describe("a compra grande custa só dinheiro (decisão 003, critério 20)", () => {
  it("o resultado não mexe em energia nem em bem-estar: só o dinheiro gasto, a saúde da comida e a cobertura", () => {
    const CAMPOS = ["minijogo", "variacaoDinheiroCentavos", "variacaoSaude", "itens", "resumo", "coberturaDaCesta"];
    for (const semente of SEMENTES.slice(0, 30)) {
      const partida = partidaDe(semente);
      for (const escolhas of [partida.lista.itens.map(() => null), partida.lista.itens.map((_, i) => i % 3)]) {
        const final = jogar(partida, escolhas);
        const resultado = resultadoDaPartida(final);
        expect(Object.keys(resultado).sort()).toEqual([...CAMPOS].sort());
        const gasto = resultado.itens.reduce((total, linha) => total + linha.quantidade * linha.precoUnitarioCentavos, 0);
        expect(resultado.variacaoDinheiroCentavos).toBe(gasto === 0 ? 0 : -gasto);
      }
    }
  });
});
