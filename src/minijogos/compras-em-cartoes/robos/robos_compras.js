// Robôs jogadores da compra em cartões: estratégias fixas que jogam a mesma
// lista (mesma semente) e mostram, em teste, que o jogo ensina a lição certa:
// pegar toda promoção dá no máximo uma estrela; comparar preço (por unidade,
// com a promoção na conta) e escolher o menos processado dá três e aproveita a
// promoção boa, que quem evita toda promoção perde. Eval em testes/robos.test.js
// e robos/eval.js.
import { criarAleatorio } from "../../../compartilhado/regras/aleatorio.js";
import { nivelDe } from "../regras/necessidades.js";
import { avaliarPartida, criarPartida, escolher, resultadoDaPartida } from "../regras/partida.js";

/**
 * Compara dois cartões pelo custo da quantidade da lista com a promoção
 * (custo × quantidade ÷ quantidade levada), em conta exata: negativo se `a` sai
 * mais barato.
 */
export function compararCustoPelaLista(a, b) {
  return a.custoCentavos * a.quantidade * b.quantidadeLevada - b.custoCentavos * b.quantidade * a.quantidadeLevada;
}

/** Índice do primeiro cartão pela ordem dada (empate pelo id do produto). */
function melhor(item, ordem, filtro = () => true) {
  return item.cartoes
    .map((cartao, indice) => ({ cartao, indice }))
    .filter(({ cartao }) => filtro(cartao))
    .sort((a, b) => ordem(a.cartao, b.cartao) || a.cartao.produto.localeCompare(b.cartao.produto))[0].indice;
}

/** Pega o cartão com promoção; sem promoção, o cartão em destaque. */
function promocao(item) {
  const comPromocao = item.cartoes.findIndex((c) => c.promocao);
  return comPromocao >= 0 ? comPromocao : item.cartoes.findIndex((c) => c.destaque);
}

/** Menos processado e, entre esses, o de menor custo pela quantidade da lista, com a promoção na conta. */
function comparador(item) {
  return melhor(item, (a, b) => nivelDe(a) - nivelDe(b) || compararCustoPelaLista(a, b));
}

/** Como o comparador, mas nunca pega cartão com promoção. */
function evitaPromocao(item) {
  return melhor(item, (a, b) => nivelDe(a) - nivelDe(b) || a.custoCentavos - b.custoCentavos, (c) => !c.promocao);
}

/** Sorteia um dos cartões com o gerador da partida. */
function aleatorio(item, sorteio) {
  return sorteio.inteiro(0, item.cartoes.length - 1);
}

/** Robôs: cada um recebe o item e um gerador próprio e devolve o índice do cartão. */
export const ROBOS = Object.freeze({ promocao, comparador, evitaPromocao, aleatorio });

/** Semente do gerador dos robôs: derivada da semente da partida, para não repetir o sorteio da lista. */
const sementeDoRobo = (semente) => (semente ^ 0x5bd1e995) | 0;

/**
 * Joga uma partida inteira com uma estratégia `(item, sorteio) => índice` e devolve
 * `{ partida, avaliacao, resultado }`. Estado inválido lança RangeError.
 */
export function jogarComEstrategia(estrategia, estadoDoMes, opcoes = {}) {
  const criada = criarPartida(estadoDoMes, opcoes);
  if (!criada.ok) throw new RangeError(criada.erros.join(" "));
  const sorteio = criarAleatorio(sementeDoRobo(criada.partida.estado.semente));
  const partida = criada.partida.lista.itens.reduce((p, item, i) => escolher(p, i, estrategia(item, sorteio)), criada.partida);
  return { partida, avaliacao: avaliarPartida(partida), resultado: resultadoDaPartida(partida) };
}

/** Joga com o robô `nome` de ROBOS. Robô desconhecido lança RangeError. */
export function jogarComRobo(nome, estadoDoMes, opcoes = {}) {
  if (!Object.hasOwn(ROBOS, nome)) throw new RangeError(`Não há robô "${nome}"; os robôs são ${Object.keys(ROBOS).join(", ")}.`);
  return jogarComEstrategia(ROBOS[nome], estadoDoMes, opcoes);
}
