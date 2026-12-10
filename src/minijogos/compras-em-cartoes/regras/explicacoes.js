// Explicações curtas de cada escolha, montadas com os números da partida para a
// interface (etapa 2): o grupo NOVA do que foi escolhido, a conta da promoção e,
// quando houver, o cartão mais barato. Sem tom de sermão.
// JavaScript puro, sem DOM.

export const TAMANHO_MAXIMO_EXPLICACAO = 160;

const GRUPO = Object.freeze({
  in_natura: "é in natura, base de uma comida do dia a dia.",
  ingrediente_culinario: "é ingrediente culinário, para temperar e cozinhar.",
  processado: "é processado: combina com a comida feita em casa.",
  ultraprocessado: "é ultraprocessado: vai bem de vez em quando.",
  nao_alimento: "é produto de limpeza.",
});

/** Centavos em reais, no formato brasileiro: 123450 vira "R$ 1.234,50". */
export function formatarReais(centavos) {
  const sinal = centavos < 0 ? "-" : "";
  const absoluto = Math.abs(centavos);
  const reais = String(Math.floor(absoluto / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sinal}R$ ${reais},${String(absoluto % 100).padStart(2, "0")}`;
}

function contaDaPromocao(cartao) {
  const pago = formatarReais(cartao.custoCentavos);
  const lista = formatarReais(cartao.custoDaListaCentavos);
  if (cartao.promocao.tipo === "leve3pague2") return `Leve 3 pague 2: ${pago} pelo triplo da lista; só a lista saía ${lista}.`;
  return `Com ${cartao.promocao.porcentagem}% de desconto, saiu ${pago} em vez de ${lista}.`;
}

/** Frase de um item: `cartao` é o cartão escolhido ou `null` se o item foi pulado. */
export function explicarEscolha(item, cartao) {
  if (cartao === null) return `${item.nome} ficou fora desta compra.`;
  const partes = [`${cartao.nome} ${GRUPO[cartao.grupoNova]}`];
  if (cartao.promocao) {
    partes.push(contaDaPromocao(cartao));
  } else {
    const maisBarato = Math.min(...item.cartoes.map((c) => c.custoCentavos));
    if (maisBarato < cartao.custoCentavos) partes.push(`O cartão mais barato saía ${formatarReais(maisBarato)}.`);
  }
  return partes.join(" ");
}
