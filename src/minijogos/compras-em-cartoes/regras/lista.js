// Lista de compras sorteada com a semente da partida: de 6 a 8 necessidades do
// catálogo, cada uma com três cartões embaralhados (preço e grupo NOVA do
// conteúdo), um cartão em destaque e de 2 a 4 promoções nos destaques.
// Dinheiro em centavos inteiros. JavaScript puro, sem DOM.
import { criarAleatorio } from "../../../compartilhado/regras/aleatorio.js";
import dadosProdutos from "../../../conteudo/dados/produtos.json" with { type: "json" };
import dadosPrecos from "../../../conteudo/dados/precos.json" with { type: "json" };
import { NECESSIDADES, NIVEL_DE_PROCESSAMENTO } from "./necessidades.js";

export const TAMANHO_DA_LISTA = Object.freeze({ minimo: 6, maximo: 8 });
export const PROMOCOES_POR_LISTA = Object.freeze({ minimo: 2, maximo: 4 });
/** Quantas promoções são sempre "leve 3 pague 2": as dos destaques de maior custo da lista. */
export const LEVE_3_GARANTIDOS = 2;
export const PORCENTAGENS_DE_DESCONTO = Object.freeze([20, 30]);
/** Folga do orçamento sugerido sobre o custo da lista planejada, em %. */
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

function sortearPromocao(ordem, aleatorio) {
  if (ordem < LEVE_3_GARANTIDOS || aleatorio.inteiro(0, 2) < 2) return { tipo: "leve3pague2" };
  const porcentagem = PORCENTAGENS_DE_DESCONTO[aleatorio.inteiro(0, PORCENTAGENS_DE_DESCONTO.length - 1)];
  return { tipo: "desconto", porcentagem };
}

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
  return Object.freeze({
    produto: id,
    nome: produto.nome,
    grupoNova: produto.grupoNova,
    embalagem: preco.embalagem,
    quantidade,
    precoUnitarioCentavos,
    custoDaListaCentavos: quantidade * precoUnitarioCentavos,
    destaque,
    promocao: promocao ? Object.freeze(promocao) : null,
    quantidadeLevada,
    quantidadePaga,
    precoPagoUnitarioCentavos,
    custoCentavos: quantidadePaga * precoPagoUnitarioCentavos,
  });
}

/** Monta a lista da partida com a semente. Semente não inteira lança TypeError. */
export function montarLista(semente) {
  const aleatorio = criarAleatorio(semente);
  const tamanho = aleatorio.inteiro(TAMANHO_DA_LISTA.minimo, TAMANHO_DA_LISTA.maximo);
  const escolhidas = embaralhar(NECESSIDADES, aleatorio).slice(0, tamanho);
  const ordemDosCartoes = escolhidas.map((necessidade) => embaralhar(necessidade.cartoes, aleatorio));
  const quantasPromocoes = aleatorio.inteiro(PROMOCOES_POR_LISTA.minimo, PROMOCOES_POR_LISTA.maximo);
  // Os "leve 3 pague 2" garantidos vão nos destaques de maior custo (a loja empurra
  // o tíquete maior); as outras promoções caem em itens sorteados entre os demais.
  const custoDoDestaque = (indice) => {
    const necessidade = escolhidas[indice];
    const cartao = necessidade.cartoes.find((c) => c.produto === necessidade.destaque);
    return cartao.quantidade * precoPorId.get(cartao.produto).precoCentavos;
  };
  const porCusto = [...escolhidas.keys()].sort((a, b) => custoDoDestaque(b) - custoDoDestaque(a) || a - b);
  const garantidos = porCusto.slice(0, LEVE_3_GARANTIDOS);
  const outros = embaralhar(porCusto.slice(LEVE_3_GARANTIDOS), aleatorio).slice(0, quantasPromocoes - LEVE_3_GARANTIDOS);
  const promocaoPorItem = new Map([...garantidos, ...outros].map((indice, ordem) => [indice, sortearPromocao(ordem, aleatorio)]));
  const itens = escolhidas.map((necessidade, indice) =>
    Object.freeze({
      necessidade: necessidade.id,
      nome: necessidade.nome,
      tipo: necessidade.tipo,
      cartoes: Object.freeze(
        ordemDosCartoes[indice].map((cartao) => {
          const destaque = cartao.produto === necessidade.destaque;
          return montarCartao(cartao, destaque, destaque ? (promocaoPorItem.get(indice) ?? null) : null);
        }),
      ),
    }),
  );
  return Object.freeze({ semente, itens: Object.freeze(itens) });
}

/**
 * Cartão da lista planejada de um item: o menos processado e, entre esses, o de
 * menor custo pela quantidade da lista (sem promoção); empate pelo id do produto.
 */
export function cartaoPlanejado(item) {
  return [...item.cartoes].sort(
    (a, b) =>
      NIVEL_DE_PROCESSAMENTO[a.grupoNova] - NIVEL_DE_PROCESSAMENTO[b.grupoNova] ||
      a.custoDaListaCentavos - b.custoDaListaCentavos ||
      a.produto.localeCompare(b.produto),
  )[0];
}

/** Custo da lista planejada, em centavos. */
export function custoPlanejado(lista) {
  return lista.itens.reduce((total, item) => total + cartaoPlanejado(item).custoDaListaCentavos, 0);
}

/** Orçamento sugerido: custo planejado com a folga, arredondado para cima ao real. */
export function orcamentoSugerido(lista) {
  const comFolga = custoPlanejado(lista) * (100 + FOLGA_DO_ORCAMENTO_PORCENTO);
  return Math.ceil(comFolga / 10000) * 100;
}
