// Estado da tela da compra em cartões: o item atual, o cartão com o foco, as
// escolhas (dentro da partida das regras) e o fim. A interface só desenha o que
// estas funções devolvem. Tudo o que sai é congelado. JavaScript puro, sem DOM.
import { formatarReais } from "./explicacoes.js";
import { avaliarPartida, escolher } from "./partida.js";

/** Tela nova: primeiro item, foco no primeiro cartão. */
export function criarTela(partida) {
  return Object.freeze({ partida, itemAtual: 0, foco: 0, fim: false });
}

/** Item que está na tela, ou null depois do fim. */
export function itemDaTela(tela) {
  return tela.fim ? null : tela.partida.lista.itens[tela.itemAtual];
}

function itemOuErro(tela) {
  const item = itemDaTela(tela);
  if (!item) throw new RangeError("A compra já terminou: não há item na tela.");
  return item;
}

/** Anda o foco `passo` cartões (as setas), dando a volta nas pontas. */
export function moverFoco(tela, passo) {
  const total = itemOuErro(tela).cartoes.length;
  return Object.freeze({ ...tela, foco: (((tela.foco + passo) % total) + total) % total });
}

/** Põe o foco no cartão `indice` (Home, End ou o toque). */
export function focarCartao(tela, indice) {
  const item = itemOuErro(tela);
  if (!Number.isSafeInteger(indice) || !item.cartoes[indice]) throw new RangeError(`O item "${item.nome}" não tem o cartão ${indice}.`);
  return Object.freeze({ ...tela, foco: indice });
}

/** Escolhe o cartão `indiceCartao` do item atual (`null` pula) e passa ao próximo; o último marca o fim. */
export function escolherNaTela(tela, indiceCartao) {
  itemOuErro(tela);
  const partida = escolher(tela.partida, tela.itemAtual, indiceCartao);
  const itemAtual = tela.itemAtual + 1;
  return Object.freeze({ partida, itemAtual, foco: 0, fim: itemAtual >= partida.lista.itens.length });
}

/**
 * Volta ao item anterior e desfaz a escolha dele; o foco vai ao cartão que
 * estava escolhido. Também sai do fim. No primeiro item, lança RangeError.
 */
export function voltarNaTela(tela) {
  if (tela.itemAtual === 0) throw new RangeError("Não há item anterior para voltar.");
  const indice = tela.itemAtual - 1;
  const anterior = tela.partida.escolhas[indice];
  return Object.freeze({ partida: escolher(tela.partida, indice, null), itemAtual: indice, foco: anterior ?? 0, fim: false });
}

/** Tempo, depois de desenhar um item, em que o toque e o clique ainda não escolhem. */
export const TRAVA_DO_TOQUE_MS = 300;

/**
 * A entrada escolhe? Tecla segurada (`repeticao`) nunca; clique ou toque
 * (`detalhe` 1 ou mais, o `detail` do evento) só depois de `prontaEm`: a trava
 * já segura o clique duplo, e um segundo clique no mesmo ponto depois dela (que
 * o navegador marca com `detail` 2) vale. A ativação pelo teclado tem `detalhe` 0.
 */
export function entradaAceita({ agora, prontaEm, detalhe = 0, repeticao = false }) {
  if (repeticao) return false;
  return detalhe === 0 || agora >= prontaEm;
}

/** Painel de gasto e orçamento, com os textos que a tela mostra e anuncia. */
export function painelDaTela(tela) {
  const { gastoCentavos, orcamentoCentavos, estouroCentavos } = avaliarPartida(tela.partida);
  const totalDeItens = tela.partida.lista.itens.length;
  const numeroDoItem = Math.min(tela.itemAtual + 1, totalDeItens);
  return Object.freeze({
    gastoCentavos,
    orcamentoCentavos,
    estouroCentavos,
    numeroDoItem,
    totalDeItens,
    textoGasto: `Gasto ${formatarReais(gastoCentavos)} de ${formatarReais(orcamentoCentavos)}`,
    textoSaldo: estouroCentavos > 0 ? `Passou ${formatarReais(estouroCentavos)} do orçamento` : `Sobram ${formatarReais(orcamentoCentavos - gastoCentavos)}`,
    textoItem: `Item ${numeroDoItem} de ${totalDeItens}`,
  });
}

/** Linhas da lista de compras: { nome, situacao (escolhido, pulado, atual, a fazer), escolha }. */
export function estadoDaLista(tela) {
  return Object.freeze(
    tela.partida.lista.itens.map((item, i) => {
      let situacao = "a fazer";
      if (i < tela.itemAtual) situacao = tela.partida.escolhas[i] === null ? "pulado" : "escolhido";
      else if (i === tela.itemAtual) situacao = "atual";
      const escolha = situacao === "escolhido" ? item.cartoes[tela.partida.escolhas[i]].nome : null;
      return Object.freeze({ nome: item.nome, situacao, escolha });
    }),
  );
}
