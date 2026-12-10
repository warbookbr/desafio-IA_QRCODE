// Lista de compras sorteada com a semente da partida: de 6 a 8 necessidades do
// catálogo, cada uma com três cartões embaralhados (preço e grupo NOVA do
// conteúdo) e um cartão em destaque. Toda lista tem duas promoções-armadilha
// ("leve 3 pague 2" nos dois destaques de comida de maior custo) e uma ou duas
// promoções boas num cartão menos processado (desconto, ou "leve 3 pague 2" no
// que não estraga). Dinheiro em centavos inteiros. JavaScript puro, sem DOM.
import { criarAleatorio } from "../../../compartilhado/regras/aleatorio.js";
import dadosProdutos from "../../../conteudo/dados/produtos.json" with { type: "json" };
import dadosPrecos from "../../../conteudo/dados/precos.json" with { type: "json" };
import { NECESSIDADES, nivelDe } from "./necessidades.js";

export const TAMANHO_DA_LISTA = Object.freeze({ minimo: 6, maximo: 8 });
/** Promoções-armadilha por lista: "leve 3 pague 2" nos destaques de comida de maior custo. */
export const ARMADILHAS_POR_LISTA = 2;
/** Promoções boas por lista, num cartão menos processado de outro item. */
export const PROMOCOES_BOAS_POR_LISTA = Object.freeze({ minimo: 1, maximo: 2 });
export const PORCENTAGENS_DE_DESCONTO = Object.freeze([20, 30]);
/** Folga do orçamento sugerido sobre o custo médio dos cartões menos processados, em %. */
export const FOLGA_DO_ORCAMENTO_PORCENTO = 10;

const produtoPorId = new Map(dadosProdutos.produtos.map((produto) => [produto.id, produto]));
const precoPorId = new Map(dadosPrecos.precos.map((preco) => [preco.id, preco]));

function embaralhar(valores, aleatorio) {
  const copia = [...valores];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = aleatorio.inteiro(0, i);
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

const sortear = (valores, aleatorio) => valores[aleatorio.inteiro(0, valores.length - 1)];

/** Cartão com os dados do conteúdo e o custo, com e sem a promoção. */
function montarCartao({ produto: id, quantidade }, destaque, promocao) {
  const produto = produtoPorId.get(id);
  const preco = precoPorId.get(id);
  if (!produto || !preco) throw new RangeError(`O produto "${id}" do catálogo não está no conteúdo.`);
  const precoUnitarioCentavos = preco.precoCentavos;
  let quantidadeLevada = quantidade;
  let quantidadePaga = quantidade;
  let precoPagoUnitarioCentavos = precoUnitarioCentavos;
  if (promocao?.tipo === "leve3pague2") {
    quantidadeLevada = 3 * quantidade;
    quantidadePaga = 2 * quantidade;
  } else if (promocao?.tipo === "desconto") {
    precoPagoUnitarioCentavos = (precoUnitarioCentavos * (100 - promocao.porcentagem)) / 100;
    if (!Number.isSafeInteger(precoPagoUnitarioCentavos)) {
      throw new RangeError(`O desconto de ${promocao.porcentagem}% em "${id}" não dá centavos inteiros.`);
    }
  }
  const custoCentavos = quantidadePaga * precoPagoUnitarioCentavos;
  return Object.freeze({
    produto: id,
    nome: produto.nome,
    grupoNova: produto.grupoNova,
    embalagem: preco.embalagem,
    quantidade,
    precoUnitarioCentavos,
    custoDaListaCentavos: quantidade * precoUnitarioCentavos,
    destaque,
    promocao: promocao ? Object.freeze({ ...promocao }) : null,
    quantidadeLevada,
    quantidadePaga,
    precoPagoUnitarioCentavos,
    custoCentavos,
    /** Custo dividido pela quantidade levada, arredondado ao centavo: o que a interface compara. */
    precoPorUnidadeLevadaCentavos: Math.round(custoCentavos / quantidadeLevada),
    /** Quanto sai a quantidade da lista com a promoção, arredondado ao centavo. */
    custoPelaListaCentavos: Math.round((custoCentavos * quantidade) / quantidadeLevada),
  });
}

/** Custo do destaque de uma necessidade pela quantidade da lista, a preço cheio. */
function custoDoDestaque(necessidade) {
  const cartao = necessidade.cartoes.find((c) => c.produto === necessidade.destaque);
  return cartao.quantidade * precoPorId.get(cartao.produto).precoCentavos;
}

/** Promoções da lista: Map índice do item → { produto, promocao }. */
function sortearPromocoes(escolhidas, aleatorio) {
  const promocoes = new Map();
  const comida = [...escolhidas.keys()].filter((i) => escolhidas[i].tipo === "comida");
  const armadilhas = comida.sort((a, b) => custoDoDestaque(escolhidas[b]) - custoDoDestaque(escolhidas[a]) || a - b).slice(0, ARMADILHAS_POR_LISTA);
  for (const indice of armadilhas) {
    promocoes.set(indice, { produto: escolhidas[indice].destaque, promocao: { tipo: "leve3pague2" } });
  }
  const quantasBoas = aleatorio.inteiro(PROMOCOES_BOAS_POR_LISTA.minimo, PROMOCOES_BOAS_POR_LISTA.maximo);
  const livres = embaralhar([...escolhidas.keys()].filter((i) => !promocoes.has(i)), aleatorio).slice(0, quantasBoas);
  for (const indice of livres) {
    const necessidade = escolhidas[indice];
    const menosProcessados = necessidade.cartoes.filter((c) => nivelDe(produtoPorId.get(c.produto)) === 0);
    const { produto } = sortear(menosProcessados, aleatorio);
    const leve3 = necessidade.estocavel && aleatorio.inteiro(0, 1) === 0;
    const promocao = leve3 ? { tipo: "leve3pague2" } : { tipo: "desconto", porcentagem: sortear(PORCENTAGENS_DE_DESCONTO, aleatorio) };
    promocoes.set(indice, { produto, promocao });
  }
  return promocoes;
}

/**
 * Monta a lista da partida com a semente. Semente não inteira lança TypeError.
 * `lojaSemPromocao` tira todas as promoções (a mesma lista, para comparar no eval).
 */
export function montarLista(semente, { lojaSemPromocao = false } = {}) {
  const aleatorio = criarAleatorio(semente);
  const tamanho = aleatorio.inteiro(TAMANHO_DA_LISTA.minimo, TAMANHO_DA_LISTA.maximo);
  const escolhidas = embaralhar(NECESSIDADES, aleatorio).slice(0, tamanho);
  const ordemDosCartoes = escolhidas.map((necessidade) => embaralhar(necessidade.cartoes, aleatorio));
  const promocoes = lojaSemPromocao ? new Map() : sortearPromocoes(escolhidas, aleatorio);
  const itens = escolhidas.map((necessidade, indice) =>
    Object.freeze({
      necessidade: necessidade.id,
      nome: necessidade.nome,
      tipo: necessidade.tipo,
      estocavel: necessidade.estocavel,
      textoNatural: necessidade.textoNatural,
      cartoes: Object.freeze(
        ordemDosCartoes[indice].map((cartao) => {
          const promocao = promocoes.get(indice)?.produto === cartao.produto ? promocoes.get(indice).promocao : null;
          return montarCartao(cartao, cartao.produto === necessidade.destaque, promocao);
        }),
      ),
    }),
  );
  return Object.freeze({ semente, itens: Object.freeze(itens) });
}

/**
 * Orçamento sugerido, sem depender de como alguém escolhe: em cada item, a média
 * do custo a preço cheio (quantidade da lista) dos cartões menos processados;
 * somado, com a folga, arredondado para cima ao real. Conta exata: as médias de
 * 1, 2 ou 3 cartões são somadas em sextos.
 */
export function orcamentoSugerido(lista) {
  const emSextos = lista.itens.reduce((total, item) => {
    const menos = item.cartoes.filter((c) => nivelDe(c) === 0);
    return total + (menos.reduce((soma, c) => soma + c.custoDaListaCentavos, 0) * 6) / menos.length;
  }, 0);
  return Math.ceil((emSextos * (100 + FOLGA_DO_ORCAMENTO_PORCENTO)) / (6 * 100 * 100)) * 100;
}
