// Etapa 2, critérios 1, 5, 8 e 9 (revisão do PR #15): o que cada cartão mostra
// (o que se paga de fato pela lista, por kg ou litro), o nome acessível curto,
// e o fim com os números de cada estrela. Funções puras e congeladas.
import { describe, expect, it } from "vitest";
import { explicarEscolha, formatarReais } from "../regras/explicacoes.js";
import { medidaDaEmbalagem } from "../regras/medida.js";
import { avaliarPartida, criarPartida, escolher } from "../regras/partida.js";
import { rotulosDoCartao, rotulosDoFim } from "../regras/rotulos.js";
import { SEMENTES, estadoDeTeste } from "./apoio.js";

const partidaDe = (semente, opcoes) => criarPartida(estadoDeTeste(semente), opcoes).partida;
const jogar = (partida, escolhas) => escolhas.reduce((p, escolha, i) => escolher(p, i, escolha), partida);
const pares = SEMENTES.slice(0, 60).flatMap((semente) => partidaDe(semente).lista.itens.flatMap((item) => item.cartoes.map((cartao) => ({ item, cartao }))));

describe("medida da embalagem", () => {
  it("lê gramas, quilos, mililitros e litros; sem medida, null", () => {
    expect(medidaDaEmbalagem("1 kg")).toEqual({ quantidade: 1000, unidade: "kg" });
    expect(medidaDaEmbalagem("5 kg")).toEqual({ quantidade: 5000, unidade: "kg" });
    expect(medidaDaEmbalagem("350 g")).toEqual({ quantidade: 350, unidade: "kg" });
    expect(medidaDaEmbalagem("barra de 90 g")).toEqual({ quantidade: 90, unidade: "kg" });
    expect(medidaDaEmbalagem("1 litro")).toEqual({ quantidade: 1000, unidade: "litro" });
    expect(medidaDaEmbalagem("2 litros")).toEqual({ quantidade: 2000, unidade: "litro" });
    expect(medidaDaEmbalagem("500 ml")).toEqual({ quantidade: 500, unidade: "litro" });
    for (const sem of ["dúzia", "6 tabletes", "bandeja", ""]) expect(medidaDaEmbalagem(sem)).toBeNull();
    expect(Object.isFrozen(medidaDaEmbalagem("1 kg"))).toBe(true);
  });
});

describe("textos do cartão", () => {
  it("o armadilha mostra o que se paga de fato e quanto leva a mais, e o fim diz o mesmo valor", () => {
    const item = partidaDe(4).lista.itens[0];
    const cartao = item.cartoes[2];
    expect(cartao.nome).toBe("Achocolatado em pó");
    const rotulos = rotulosDoCartao(cartao);
    expect(rotulos).toEqual({
      nome: "Achocolatado em pó",
      destaque: "Destaque da loja",
      promocao: "Leve 3 pague 2",
      leva: "Leva 12 × 350 g",
      pago: "R$ 80,00",
      aMais: "e leva 12 (a lista pede 4)",
      pelaLista: "Você paga R$ 80,00 e leva 12 (a lista pede 4)",
      antes: null,
      porMedida: "R$ 19,05 por kg",
      nomeAcessivel: "Achocolatado em pó. Você paga R$ 80,00 e leva 12 (a lista pede 4). Leve 3 pague 2",
      descricao: "Destaque da loja. Leva 12 × 350 g. R$ 19,05 por kg",
    });
    expect(Object.isFrozen(rotulos)).toBe(true);
    expect(explicarEscolha(item, cartao)).toContain("você pagou R$ 80,00 e levou 12 (a lista pedia 4)");
  });

  it("o desconto mostra o preço de antes e o por litro; sem medida na embalagem, não há comparação", () => {
    const leite = partidaDe(2).lista.itens[0].cartoes.find((c) => c.produto === "leite");
    expect(rotulosDoCartao(leite)).toMatchObject({
      promocao: "30% de desconto",
      pelaLista: "Você paga R$ 29,82",
      antes: "Sem desconto, R$ 42,60",
      porMedida: "R$ 4,97 por litro",
      nomeAcessivel: "Leite integral. Você paga R$ 29,82. 30% de desconto",
      descricao: "Leva 6 × 1 litro. Sem desconto, R$ 42,60. R$ 4,97 por litro",
    });
    const ovos = pares.find(({ cartao }) => cartao.produto === "ovos").cartao;
    expect(rotulosDoCartao(ovos).porMedida).toBeNull();
    expect(rotulosDoCartao(ovos).descricao).not.toMatch(/por (kg|litro)/);
  });

  it("em todo cartão, o valor pela lista é o que se paga no caixa e bate com o texto do fim", () => {
    for (const { item, cartao } of pares) {
      const rotulos = rotulosDoCartao(cartao);
      const pago = formatarReais(cartao.custoCentavos);
      expect(rotulos.pelaLista.startsWith(`Você paga ${pago}`)).toBe(true);
      expect(rotulos.pelaLista.includes("e leva")).toBe(cartao.quantidadeLevada !== cartao.quantidade);
      expect(rotulos.nomeAcessivel.startsWith(`${cartao.nome}. ${rotulos.pelaLista}`)).toBe(true);
      expect(rotulos.destaque).toBe(cartao.destaque ? "Destaque da loja" : null);
      // Nenhum valor rateado (impossível de pagar) aparece no cartão.
      if (cartao.quantidadeLevada !== cartao.quantidade) {
        expect(`${rotulos.nomeAcessivel} ${rotulos.descricao}`).not.toContain(formatarReais(cartao.custoPelaListaCentavos));
      }
      if (cartao.promocao) expect(explicarEscolha(item, cartao)).toContain(pago);
      const medida = medidaDaEmbalagem(cartao.embalagem);
      if (medida) {
        const centavos = Math.round((cartao.custoCentavos * 1000) / (cartao.quantidadeLevada * medida.quantidade));
        expect(rotulos.porMedida).toBe(`${formatarReais(centavos)} por ${medida.unidade}`);
      } else {
        expect(rotulos.porMedida).toBeNull();
      }
    }
  });
});

describe("textos do fim", () => {
  it("lista completa dentro do orçamento e com pouco ultraprocessado: os números de cada estrela", () => {
    const partida = partidaDe(4);
    // Comparador da etapa 1 na semente 4 dá 3 estrelas.
    const final = jogar(partida, partida.lista.itens.map((item) => item.cartoes.findIndex((c) => c.grupoNova !== "ultraprocessado" && c.grupoNova !== "processado")));
    const avaliacao = avaliarPartida(final);
    const fim = rotulosDoFim(avaliacao, partida.lista.itens.length);
    expect(fim.estrelas).toBe(`${avaliacao.estrelas} de 3 estrelas`);
    expect(fim.criterios[0]).toEqual({ texto: `Lista completa: os ${partida.lista.itens.length} itens foram comprados.`, ganhou: true });
    expect(fim.criterios[1].texto).toBe(
      avaliacao.criterios.dentroDoOrcamento
        ? `Dentro do orçamento: sobraram ${formatarReais(avaliacao.orcamentoCentavos - avaliacao.gastoCentavos)} de ${formatarReais(avaliacao.orcamentoCentavos)}.`
        : `Dentro do orçamento: passou ${formatarReais(avaliacao.estouroCentavos)} de ${formatarReais(avaliacao.orcamentoCentavos)}.`,
    );
    expect(Object.isFrozen(fim)).toBe(true);
    expect(fim.criterios.every(Object.isFrozen)).toBe(true);
  });

  it("estouro, ultraprocessado acima de 20% e saúde negativa aparecem com os números", () => {
    const partida = partidaDe(7);
    const final = jogar(partida, partida.lista.itens.map((item) => item.cartoes.findIndex((c) => c.destaque)));
    const avaliacao = avaliarPartida(final);
    expect(avaliacao.criterios.dentroDoOrcamento).toBe(false);
    expect(avaliacao.criterios.poucoUltraprocessado).toBe(false);
    const fim = rotulosDoFim(avaliacao, partida.lista.itens.length);
    expect(fim.criterios[1]).toEqual({ texto: `Dentro do orçamento: passou ${formatarReais(avaliacao.estouroCentavos)} de ${formatarReais(avaliacao.orcamentoCentavos)}.`, ganhou: false });
    const porcento = Math.round(avaliacao.parteUltraprocessado * 100);
    expect(fim.criterios[2]).toEqual({
      texto: `Pouco ultraprocessado: ${formatarReais(avaliacao.gastoUltraprocessadoCentavos)} de ${formatarReais(avaliacao.gastoComidaCentavos)} em comida (${porcento}%); a estrela vem com até 20%.`,
      ganhou: false,
    });
    expect(fim.saude).toBe(`Saúde da compra: ${avaliacao.variacaoSaude} (vai de -10 a +10).`);
  });

  it("lista incompleta: diz quantos faltaram e que o orçamento só conta com a lista completa", () => {
    const partida = partidaDe(9);
    const total = partida.lista.itens.length;
    const final = jogar(partida, partida.lista.itens.map((_, i) => (i < 2 ? null : 0)));
    const avaliacao = avaliarPartida(final);
    const fim = rotulosDoFim(avaliacao, total);
    expect(fim.criterios[0]).toEqual({ texto: `Lista completa: ficaram de fora 2 de ${total} itens.`, ganhou: false });
    expect(fim.criterios[1]).toEqual({
      texto: `Dentro do orçamento: sobraram ${formatarReais(avaliacao.orcamentoCentavos - avaliacao.gastoCentavos)}, mas esta estrela vem com a lista completa.`,
      ganhou: false,
    });
  });

  it("tudo pulado: nenhuma comida e saúde em palavras com sinal", () => {
    const partida = partidaDe(9);
    const avaliacao = avaliarPartida(jogar(partida, partida.lista.itens.map(() => null)));
    const fim = rotulosDoFim(avaliacao, partida.lista.itens.length);
    expect(fim.estrelas).toBe("0 de 3 estrelas");
    expect(fim.criterios[2]).toEqual({ texto: "Pouco ultraprocessado: nenhuma comida na compra; esta estrela vem com comida no carrinho.", ganhou: false });
    expect(fim.saude).toBe("Saúde da compra: -10 (vai de -10 a +10).");
    const boa = avaliarPartida(jogar(partida, partida.lista.itens.map((item) => item.cartoes.findIndex((c) => c.grupoNova === "in_natura" || c.grupoNova === "ingrediente_culinario" || c.grupoNova === "nao_alimento"))));
    expect(rotulosDoFim(boa, partida.lista.itens.length).saude).toBe(`Saúde da compra: +${boa.variacaoSaude} (vai de -10 a +10).`);
  });
});
