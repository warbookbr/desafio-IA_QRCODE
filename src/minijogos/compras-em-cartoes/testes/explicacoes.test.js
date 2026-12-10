import { describe, expect, it } from "vitest";
import { TAMANHO_MAXIMO_EXPLICACAO, formatarReais } from "../regras/explicacoes.js";
import { avaliarPartida, criarPartida, escolher } from "../regras/partida.js";
import { SEMENTES, estadoDeTeste } from "./apoio.js";

const NOME_DO_GRUPO = {
  in_natura: "in natura",
  ingrediente_culinario: "ingrediente culinário",
  processado: "processado",
  ultraprocessado: "ultraprocessado",
  nao_alimento: "limpeza",
};
// Palavras de sermão ou de culpa que as frases não usam.
const SERMAO = /\b(nunca|deveria|deve|errad[oa]|proibid[oa]|vilão|veneno|péssim[oa]|ruim|culpa|cuidado)\b|!/i;

describe("formatar reais", () => {
  it("mostra centavos como reais", () => {
    expect(formatarReais(0)).toBe("R$ 0,00");
    expect(formatarReais(990)).toBe("R$ 9,90");
    expect(formatarReais(123450)).toBe("R$ 1.234,50");
    expect(formatarReais(-1250)).toBe("-R$ 12,50");
  });
});

describe("explicação de cada escolha (critério 8)", () => {
  it("cada item tem uma frase curta, sem sermão, com o grupo NOVA e a conta da promoção", () => {
    let comPromocao = 0;
    let comMaisBarato = 0;
    for (const semente of SEMENTES.slice(0, 80)) {
      for (const indiceCartao of [0, 1, 2, null]) {
        let partida = criarPartida(estadoDeTeste(semente)).partida;
        partida.lista.itens.forEach((_, i) => (partida = escolher(partida, i, indiceCartao)));
        const { explicacoes } = avaliarPartida(partida);
        expect(explicacoes).toHaveLength(partida.lista.itens.length);
        explicacoes.forEach((explicacao, i) => {
          const item = partida.lista.itens[i];
          expect(explicacao.necessidade).toBe(item.necessidade);
          expect(explicacao.texto.length).toBeLessThanOrEqual(TAMANHO_MAXIMO_EXPLICACAO);
          expect(explicacao.texto).not.toMatch(SERMAO);
          if (indiceCartao === null) {
            expect(explicacao.texto).toMatch(/ficou fora/i);
            return;
          }
          const cartao = item.cartoes[indiceCartao];
          expect(explicacao.texto).toContain(NOME_DO_GRUPO[cartao.grupoNova]);
          if (cartao.promocao) {
            comPromocao += 1;
            expect(explicacao.texto).toContain(formatarReais(cartao.custoCentavos));
            expect(explicacao.texto).toContain(formatarReais(cartao.custoDaListaCentavos));
          } else {
            const maisBarato = Math.min(...item.cartoes.map((c) => c.custoCentavos));
            if (maisBarato < cartao.custoCentavos) {
              comMaisBarato += 1;
              expect(explicacao.texto).toContain(formatarReais(maisBarato));
            }
          }
        });
      }
    }
    expect(TAMANHO_MAXIMO_EXPLICACAO).toBe(160);
    expect(comPromocao).toBeGreaterThan(0);
    expect(comMaisBarato).toBeGreaterThan(0);
  });
});
