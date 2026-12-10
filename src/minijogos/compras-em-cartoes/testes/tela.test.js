// Etapa 2, critérios 2, 5 e 9: o estado da tela (item atual, foco, escolhas e
// fim) e os textos dos cartões, em funções puras; o DOM só desenha o que elas dão.
import { describe, expect, it } from "vitest";
import { formatarReais } from "../regras/explicacoes.js";
import { avaliarPartida, criarPartida } from "../regras/partida.js";
import { rotuloDasEstrelas, rotulosDoCartao, rotulosDosCriterios } from "../regras/rotulos.js";
import { criarTela, escolherNaTela, estadoDaLista, focarCartao, itemDaTela, moverFoco, painelDaTela } from "../regras/tela.js";
import { jogarComRobo } from "../robos/robos_compras.js";
import { SEMENTES, estadoDeTeste } from "./apoio.js";

const partidaDe = (semente, opcoes) => criarPartida(estadoDeTeste(semente), opcoes).partida;

/** Joga a tela com as escolhas dadas (índice do cartão ou null). */
const jogarTela = (tela, escolhas) => escolhas.reduce((t, escolha) => escolherNaTela(t, escolha), tela);

describe("estado da tela", () => {
  it("começa no primeiro item, foco no primeiro cartão, congelado", () => {
    const partida = partidaDe(3);
    const tela = criarTela(partida);
    expect(tela).toEqual({ partida, itemAtual: 0, foco: 0, fim: false });
    expect(Object.isFrozen(tela)).toBe(true);
    expect(itemDaTela(tela)).toBe(partida.lista.itens[0]);
  });

  it("as setas andam entre os três cartões e dão a volta nas pontas", () => {
    const tela = criarTela(partidaDe(3));
    expect(moverFoco(tela, 1).foco).toBe(1);
    expect(moverFoco(moverFoco(tela, 1), 1).foco).toBe(2);
    expect(moverFoco(moverFoco(moverFoco(tela, 1), 1), 1).foco).toBe(0);
    expect(moverFoco(tela, -1).foco).toBe(2);
    expect(focarCartao(tela, 2).foco).toBe(2);
    expect(() => focarCartao(tela, 3)).toThrow(RangeError);
    expect(tela.foco).toBe(0);
  });

  it("escolher e pular avançam o item, voltam o foco ao primeiro cartão e não mudam a tela recebida", () => {
    const tela = moverFoco(criarTela(partidaDe(5)), 1);
    const depois = escolherNaTela(tela, 1);
    expect(depois).toMatchObject({ itemAtual: 1, foco: 0, fim: false });
    expect(depois.partida.escolhas[0]).toBe(1);
    expect(Object.isFrozen(depois)).toBe(true);
    expect(tela).toMatchObject({ itemAtual: 0, foco: 1 });
    expect(tela.partida.escolhas[0]).toBeNull();
    const pulou = escolherNaTela(depois, null);
    expect(pulou.partida.escolhas[1]).toBeNull();
    expect(pulou.itemAtual).toBe(2);
  });

  it("o último item marca o fim, e depois dele a escolha é recusada", () => {
    const partida = partidaDe(8);
    const fim = jogarTela(criarTela(partida), partida.lista.itens.map(() => 0));
    expect(fim.fim).toBe(true);
    expect(fim.itemAtual).toBe(partida.lista.itens.length);
    expect(itemDaTela(fim)).toBeNull();
    expect(() => escolherNaTela(fim, 0)).toThrow(RangeError);
    expect(() => moverFoco(fim, 1)).toThrow(RangeError);
  });

  it("as escolhas do robô comparador pela tela dão a mesma partida das regras", () => {
    for (const semente of SEMENTES.slice(0, 30)) {
      const robo = jogarComRobo("comparador", estadoDeTeste(semente));
      const tela = jogarTela(criarTela(partidaDe(semente)), robo.partida.escolhas);
      expect(tela.partida).toEqual(robo.partida);
      expect(avaliarPartida(tela.partida).estrelas).toBe(3);
    }
  });
});

describe("painel de gasto e orçamento", () => {
  it("abre com gasto zero, o orçamento e o item 1 de N", () => {
    const partida = partidaDe(2);
    const painel = painelDaTela(criarTela(partida));
    const total = partida.lista.itens.length;
    expect(painel).toMatchObject({ gastoCentavos: 0, orcamentoCentavos: partida.orcamentoCentavos, numeroDoItem: 1, totalDeItens: total });
    expect(painel.textoGasto).toBe(`Gasto ${formatarReais(0)} de ${formatarReais(partida.orcamentoCentavos)}`);
    expect(painel.textoSaldo).toBe(`Sobram ${formatarReais(partida.orcamentoCentavos)}`);
    expect(painel.textoItem).toBe(`Item 1 de ${total}`);
  });

  it("o gasto acompanha a avaliação das regras a cada escolha", () => {
    let tela = criarTela(partidaDe(4));
    for (const escolha of [2, null, 0]) {
      tela = escolherNaTela(tela, escolha);
      const { gastoCentavos } = avaliarPartida(tela.partida);
      const painel = painelDaTela(tela);
      expect(painel.gastoCentavos).toBe(gastoCentavos);
      expect(painel.textoGasto).toContain(formatarReais(gastoCentavos));
    }
    expect(painelDaTela(tela).textoItem).toBe(`Item 4 de ${tela.partida.lista.itens.length}`);
  });

  it("passar do orçamento aparece no saldo, sem bloquear", () => {
    const tela = escolherNaTela(criarTela(partidaDe(4, { orcamentoCentavos: 100 })), 0);
    const painel = painelDaTela(tela);
    expect(painel.estouroCentavos).toBe(painel.gastoCentavos - 100);
    expect(painel.textoSaldo).toBe(`Passou ${formatarReais(painel.estouroCentavos)} do orçamento`);
  });

  it("no fim, o item fica no último", () => {
    const partida = partidaDe(6);
    const fim = jogarTela(criarTela(partida), partida.lista.itens.map(() => null));
    expect(painelDaTela(fim).textoItem).toBe(`Item ${partida.lista.itens.length} de ${partida.lista.itens.length}`);
  });

  it("a lista diz o que foi escolhido, pulado, o atual e o que falta", () => {
    const partida = partidaDe(9);
    const tela = jogarTela(criarTela(partida), [1, null]);
    const lista = estadoDaLista(tela);
    expect(lista).toHaveLength(partida.lista.itens.length);
    expect(lista[0]).toEqual({ nome: partida.lista.itens[0].nome, situacao: "escolhido", escolha: partida.lista.itens[0].cartoes[1].nome });
    expect(lista[1]).toEqual({ nome: partida.lista.itens[1].nome, situacao: "pulado", escolha: null });
    expect(lista[2]).toMatchObject({ situacao: "atual", escolha: null });
    expect(lista.slice(3).every((linha) => linha.situacao === "a fazer")).toBe(true);
  });
});

describe("textos dos cartões e do fim", () => {
  const cartoes = SEMENTES.slice(0, 40).flatMap((semente) => partidaDe(semente).lista.itens.flatMap((item) => item.cartoes));

  it("cada cartão mostra nome, quanto leva, preço no caixa, por unidade e pela lista", () => {
    for (const cartao of cartoes) {
      const rotulos = rotulosDoCartao(cartao);
      expect(rotulos.nome).toBe(cartao.nome);
      expect(rotulos.leva).toBe(`Leva ${cartao.quantidadeLevada} × ${cartao.embalagem}`);
      expect(rotulos.preco).toBe(`Paga ${formatarReais(cartao.custoCentavos)}`);
      expect(rotulos.porUnidade).toBe(`${formatarReais(cartao.precoPorUnidadeLevadaCentavos)} por unidade`);
      expect(rotulos.pelaLista).toBe(`Só a lista (${cartao.quantidade}): ${formatarReais(cartao.custoPelaListaCentavos)}`);
      expect(rotulos.destaque).toBe(cartao.destaque ? "Destaque da loja" : null);
      for (const parte of [rotulos.nome, rotulos.preco, rotulos.porUnidade, rotulos.pelaLista]) expect(rotulos.nomeAcessivel).toContain(parte);
    }
  });

  it("a promoção ganha etiqueta: leve 3 pague 2 ou a porcentagem do desconto", () => {
    const leve3 = cartoes.find((c) => c.promocao?.tipo === "leve3pague2");
    const desconto = cartoes.find((c) => c.promocao?.tipo === "desconto");
    const sem = cartoes.find((c) => !c.promocao);
    expect(rotulosDoCartao(leve3).promocao).toBe("Leve 3 pague 2");
    expect(rotulosDoCartao(desconto).promocao).toBe(`${desconto.promocao.porcentagem}% de desconto`);
    expect(rotulosDoCartao(sem).promocao).toBeNull();
    expect(rotulosDoCartao(leve3).nomeAcessivel).toContain("Leve 3 pague 2");
  });

  it("estrelas e critérios em palavras", () => {
    expect(rotuloDasEstrelas(3)).toBe("3 de 3 estrelas");
    expect(rotuloDasEstrelas(1)).toBe("1 de 3 estrelas");
    expect(rotulosDosCriterios({ listaCompleta: true, dentroDoOrcamento: false, poucoUltraprocessado: true })).toEqual([
      { texto: "Lista completa", ganhou: true },
      { texto: "Dentro do orçamento", ganhou: false },
      { texto: "Pouco ultraprocessado", ganhou: true },
    ]);
  });
});
