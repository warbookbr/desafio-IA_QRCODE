import { describe, expect, it } from "vitest";
import { nivelDe } from "../regras/necessidades.js";
import { DESCRICAO_DO_GRUPO, TAMANHO_MAXIMO_EXPLICACAO, formatarReais } from "../regras/explicacoes.js";
import { avaliarPartida, criarPartida, escolher } from "../regras/partida.js";
import { SEMENTES, estadoDeTeste } from "./apoio.js";

// Palavras de sermão ou de culpa que as frases não usam.
const SERMAO = /\b(nunca|deveria|deve|errad[oa]|proibid[oa]|vilão|veneno|péssim[oa]|ruim|culpa|cuidado)\b|!/i;

/** Todas as frases das sementes, escolhendo sempre o cartão 0, 1, 2 ou pulando. */
function todasAsFrases(sementes) {
  const frases = [];
  for (const semente of sementes) {
    for (const indiceCartao of [0, 1, 2, null]) {
      let partida = criarPartida(estadoDeTeste(semente)).partida;
      partida.lista.itens.forEach((_, i) => (partida = escolher(partida, i, indiceCartao)));
      avaliarPartida(partida).explicacoes.forEach((explicacao, i) => {
        const item = partida.lista.itens[i];
        frases.push({ item, cartao: indiceCartao === null ? null : item.cartoes[indiceCartao], explicacao });
      });
    }
  }
  return frases;
}

const FRASES = todasAsFrases(SEMENTES.slice(0, 80));

describe("formatar reais", () => {
  it("mostra centavos como reais", () => {
    expect(formatarReais(0)).toBe("R$ 0,00");
    expect(formatarReais(990)).toBe("R$ 9,90");
    expect(formatarReais(123450)).toBe("R$ 1.234,50");
    expect(formatarReais(-1250)).toBe("-R$ 12,50");
  });
});

describe("explicação de cada escolha (critério 8)", () => {
  it("cada item tem uma frase curta, sem sermão, que começa pelo nome e diz o grupo NOVA", () => {
    expect(TAMANHO_MAXIMO_EXPLICACAO).toBe(160);
    for (const { item, cartao, explicacao } of FRASES) {
      expect(explicacao.necessidade).toBe(item.necessidade);
      expect(explicacao.texto.length).toBeLessThanOrEqual(TAMANHO_MAXIMO_EXPLICACAO);
      expect(explicacao.texto).not.toMatch(SERMAO);
      if (cartao === null) {
        expect(explicacao.texto).toBe(`${item.nome} ficou fora desta compra.`);
        continue;
      }
      // Nome e dois-pontos: a frase concorda com qualquer produto ("Ovos de galinha: ...").
      expect(explicacao.texto.startsWith(`${cartao.nome}: `)).toBe(true);
      expect(explicacao.texto).not.toMatch(/ é (in natura|ultraprocessado|processado|ingrediente)/);
      expect(explicacao.texto).toContain(DESCRICAO_DO_GRUPO[cartao.grupoNova]);
    }
  });

  it("o grupo 1 aparece como in natura ou minimamente processado, e o alho como tempero natural", () => {
    expect(DESCRICAO_DO_GRUPO.in_natura).toBe("in natura ou minimamente processado");
    const arroz = FRASES.find(({ cartao }) => cartao?.produto === "arroz_branco");
    expect(arroz.explicacao.texto).toMatch(/^Arroz branco: in natura ou minimamente processado\./);
    const alho = FRASES.find(({ cartao }) => cartao?.produto === "alho");
    expect(alho.explicacao.texto).toMatch(/^Alho: tempero natural, in natura ou minimamente processado\./);
    const tempero = FRASES.find(({ cartao }) => cartao?.produto === "tempero_pronto");
    expect(tempero.explicacao.texto).not.toContain("tempero natural");
  });

  it("a conta da promoção vem certa: triplo da lista no leve 3, porcentagem exata no desconto", () => {
    const vistas = { armadilha: 0, estoque: 0, desconto: 0 };
    for (const { item, cartao, explicacao } of FRASES.filter(({ cartao }) => cartao?.promocao)) {
      const texto = explicacao.texto;
      expect(texto).toContain(formatarReais(cartao.custoCentavos));
      if (cartao.promocao.tipo === "desconto") {
        vistas.desconto += 1;
        expect(texto).toContain(`Com ${cartao.promocao.porcentagem}% de desconto, saiu ${formatarReais(cartao.custoCentavos)} em vez de ${formatarReais(cartao.custoDaListaCentavos)}`);
        expect(texto.includes("no cartão menos processado")).toBe(nivelDe(cartao) === 0 && cartao.grupoNova !== "nao_alimento");
      } else if (nivelDe(cartao) === 0 && item.estocavel) {
        vistas.estoque += 1;
        expect(texto).toContain(`Leve 3 pague 2: você pagou ${formatarReais(cartao.custoCentavos)} e levou ${cartao.quantidadeLevada} (a lista pedia ${cartao.quantidade}); não estraga e vira estoque.`);
      } else {
        vistas.armadilha += 1;
        expect(texto).toContain(`Leve 3 pague 2: você pagou ${formatarReais(cartao.custoCentavos)} e levou ${cartao.quantidadeLevada} (a lista pedia ${cartao.quantidade}).`);
        expect(texto).not.toContain("estoque");
      }
    }
    for (const quantas of Object.values(vistas)) expect(quantas).toBeGreaterThan(0);
  });

  it("o cartão mais barato no caixa só aparece se for do mesmo nível ou menos processado, com o nome; na limpeza, não", () => {
    let citados = 0;

    for (const { item, cartao, explicacao } of FRASES.filter(({ cartao }) => cartao && !cartao.promocao)) {
      const candidatos = item.cartoes
        .filter((c) => c !== cartao && nivelDe(c) <= nivelDe(cartao) && c.custoCentavos < cartao.custoCentavos)
        .sort((a, b) => a.custoCentavos - b.custoCentavos);
      if (candidatos.length === 0 || item.tipo === "limpeza") {
        expect(explicacao.texto).not.toMatch(/ saía /);
      } else {
        citados += 1;
        const [barato] = candidatos;
        const leva = barato.quantidadeLevada === barato.quantidade ? "" : `, levando ${barato.quantidadeLevada} (a lista pedia ${barato.quantidade})`;

        expect(explicacao.texto).toContain(`${barato.nome} saía ${formatarReais(barato.custoCentavos)}${leva}.`);
      }
      for (const outro of item.cartoes.filter((c) => nivelDe(c) > nivelDe(cartao))) {
        expect(explicacao.texto).not.toContain(`${outro.nome} saía`);
      }
    }
    expect(citados).toBeGreaterThan(0);
  });

  it("detergente não é comparado com água sanitária (revisão do PR #15)", () => {
    const limpeza = FRASES.filter(({ item, cartao }) => item.tipo === "limpeza" && cartao && !cartao.promocao);
    expect(limpeza.length).toBeGreaterThan(0);
    for (const { explicacao } of limpeza) expect(explicacao.texto).not.toMatch(/ saía /);
    const detergente = limpeza.find(({ cartao }) => cartao.produto === "detergente");
    expect(detergente.explicacao.texto).toBe("Detergente: produto de limpeza.");
  });
});
