// Robôs jogadores da compra em cartões: estratégias fixas que jogam a mesma
// lista (mesma semente) e mostram, em teste, que o jogo ensina a lição certa:
// pegar toda promoção dá no máximo uma estrela; comparar preço e escolher o
// menos processado dá três. Eval em testes/robos.test.js e robos/eval.js.
import { criarAleatorio } from "../../../compartilhado/regras/aleatorio.js";
import { NIVEL_DE_PROCESSAMENTO } from "../regras/necessidades.js";
import { avaliarPartida, criarPartida, escolher, resultadoDaPartida } from "../regras/partida.js";

/** Pega o cartão com promoção; sem promoção, o cartão em destaque. */
function promocao(item) {
  const comPromocao = item.cartoes.findIndex((c) => c.promocao);
  return comPromocao >= 0 ? comPromocao : item.cartoes.findIndex((c) => c.destaque);
}

/**
 * Pega o cartão menos processado e, entre esses, o de menor custo (o custo já
 * traz a promoção: ela só ganha se baixar a conta); empate pelo id do produto.
 */
function comparador(item) {
  const ordem = item.cartoes
    .map((cartao, indice) => ({ cartao, indice }))
    .sort(
      (a, b) =>
        NIVEL_DE_PROCESSAMENTO[a.cartao.grupoNova] - NIVEL_DE_PROCESSAMENTO[b.cartao.grupoNova] ||
        a.cartao.custoCentavos - b.cartao.custoCentavos ||
        a.cartao.produto.localeCompare(b.cartao.produto),
    );
  return ordem[0].indice;
}

/** Sorteia um dos cartões com o gerador da partida. */
function aleatorio(item, sorteio) {
  return sorteio.inteiro(0, item.cartoes.length - 1);
}

/** Robôs: cada um recebe o item e um gerador próprio e devolve o índice do cartão. */
export const ROBOS = Object.freeze({ promocao, comparador, aleatorio });

/** Semente do gerador dos robôs: derivada da semente da partida, para não repetir o sorteio da lista. */
const sementeDoRobo = (semente) => (semente ^ 0x5bd1e995) | 0;

/**
 * Joga uma partida inteira com o robô `nome` e devolve `{ partida, avaliacao, resultado }`.
 * Robô desconhecido ou estado inválido lançam RangeError.
 */
export function jogarComRobo(nome, estadoDoMes, opcoes = {}) {
  const robo = Object.hasOwn(ROBOS, nome) ? ROBOS[nome] : null;
  if (!robo) throw new RangeError(`Não há robô "${nome}"; os robôs são ${Object.keys(ROBOS).join(", ")}.`);
  const criada = criarPartida(estadoDoMes, opcoes);
  if (!criada.ok) throw new RangeError(criada.erros.join(" "));
  const sorteio = criarAleatorio(sementeDoRobo(criada.partida.estado.semente));
  const partida = criada.partida.lista.itens.reduce((p, item, i) => escolher(p, i, robo(item, sorteio)), criada.partida);
  return { partida, avaliacao: avaliarPartida(partida), resultado: resultadoDaPartida(partida) };
}
