// Explicações curtas de cada escolha, montadas com os números da partida para a
// interface (etapa 2): o grupo NOVA do que foi escolhido, a conta da promoção e,
// quando houver, um cartão mais barato do mesmo nível de processamento ou menos
// processado. Sem tom de sermão; o nome vem antes de dois-pontos, para a frase
// concordar com qualquer produto ("Ovos de galinha: ...").
// JavaScript puro, sem DOM.
import { nivelDe } from "./necessidades.js";

export const TAMANHO_MAXIMO_EXPLICACAO = 160;

/**
 * Grupo NOVA em palavras. O grupo 1 do conteúdo (`in_natura`) junta, como no Guia
 * Alimentar, o in natura e o minimamente processado (arroz, macarrão, leite).
 */
export const DESCRICAO_DO_GRUPO = Object.freeze({
  in_natura: "in natura ou minimamente processado",
  ingrediente_culinario: "ingrediente culinário, para temperar e cozinhar",
  processado: "processado, combina com a comida feita em casa",
  ultraprocessado: "ultraprocessado, vai bem de vez em quando",
  nao_alimento: "produto de limpeza",
});

/** Centavos em reais, no formato brasileiro: 123450 vira "R$ 1.234,50". */
export function formatarReais(centavos) {
  const sinal = centavos < 0 ? "-" : "";
  const absoluto = Math.abs(centavos);
  const reais = String(Math.floor(absoluto / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sinal}R$ ${reais},${String(absoluto % 100).padStart(2, "0")}`;
}

function contaDaPromocao(item, cartao) {
  const pago = formatarReais(cartao.custoCentavos);
  const lista = formatarReais(cartao.custoDaListaCentavos);
  if (cartao.promocao.tipo === "desconto") {
    const onde = nivelDe(cartao) === 0 && cartao.grupoNova !== "nao_alimento" ? ", no cartão menos processado" : "";
    return `Com ${cartao.promocao.porcentagem}% de desconto, saiu ${pago} em vez de ${lista}${onde}.`;
  }
  if (item.estocavel && nivelDe(cartao) === 0) {
    const porUnidade = formatarReais(cartao.precoPorUnidadeLevadaCentavos);
    return `Leve 3 pague 2: ${pago} pelo triplo da lista, ${porUnidade} cada; não estraga e vira estoque.`;
  }
  return `Leve 3 pague 2: ${pago} pelo triplo da lista; só a lista saía ${lista}.`;
}

/** Cartão mais barato (pela quantidade da lista) entre os do mesmo nível ou menos processados, ou null. */
function maisBaratoNoNivel(item, cartao) {
  const candidatos = item.cartoes.filter((c) => c !== cartao && nivelDe(c) <= nivelDe(cartao) && c.custoPelaListaCentavos < cartao.custoPelaListaCentavos);
  return candidatos.sort((a, b) => a.custoPelaListaCentavos - b.custoPelaListaCentavos)[0] ?? null;
}

/** Frase de um item: `cartao` é o cartão escolhido ou `null` se o item foi pulado. */
export function explicarEscolha(item, cartao) {
  if (cartao === null) return `${item.nome} ficou fora desta compra.`;
  const natural = item.textoNatural && nivelDe(cartao) === 0 ? `${item.textoNatural}, ` : "";
  const partes = [`${cartao.nome}: ${natural}${DESCRICAO_DO_GRUPO[cartao.grupoNova]}.`];
  if (cartao.promocao) {
    partes.push(contaDaPromocao(item, cartao));
  } else {
    const barato = maisBaratoNoNivel(item, cartao);
    if (barato) partes.push(`${barato.nome} saía ${formatarReais(barato.custoPelaListaCentavos)}.`);
  }
  return partes.join(" ");
}
