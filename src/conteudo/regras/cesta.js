// Cesta de compras de referência: lista de produtos e quantidades (na unidade
// de venda de cada um) e o resumo do custo dela com os preços de referência.
// Soma em centavos inteiros: os preços já vêm arredondados.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { criarValidacao, igual, inteiro, objeto, texto } from "../../nucleo/contrato/validacao.js";
import { caminhoDoProduto } from "./produtos.js";

export const VERSAO_CESTA = 1;

const validarCamposDoItem = objeto({ id: texto({ maximo: 40 }), quantidade: inteiro({ minimo: 1, maximo: 100 }) });

function itensDaCesta(produtos) {
  const ids = new Set(produtos.map((produto) => produto.id));
  return (valor, caminho) => {
    if (!Array.isArray(valor)) return [`${caminho}: precisa ser uma lista; recebi ${valor === null ? "null" : "um objeto"}.`];
    const erros = [];
    const vistos = new Map();
    valor.forEach((item, indice) => {
      const onde = caminhoDoProduto(caminho, indice, item);
      const doItem = validarCamposDoItem(item, onde);
      erros.push(...doItem);
      if (doItem.length > 0) return;
      if (vistos.has(item.id)) erros.push(`${onde}.id: repete o id de itens[${vistos.get(item.id)}].`);
      else vistos.set(item.id, indice);
      if (!ids.has(item.id)) erros.push(`${onde}.id: não há produto com esse id.`);
    });
    return erros;
  };
}

/**
 * Valida uma cesta (`dados/cesta_referencia.json`) contra a lista de produtos.
 * Devolve `{ ok: true, valor }`, com uma cópia congelada, ou `{ ok: false, erros }`.
 */
export function validarCesta(dados, produtos) {
  if (!Array.isArray(produtos)) return { ok: false, erros: ["cesta: a lista de produtos precisa ser uma lista."] };
  return criarValidacao(
    "cesta",
    objeto({ versao: igual(VERSAO_CESTA), descricao: texto({ maximo: 300 }), itens: itensDaCesta(produtos) }),
  )(dados);
}

function somar(totais, chave, valor) {
  totais[chave] = (totais[chave] ?? 0) + valor;
}

/**
 * Custo de uma lista de itens `{ id, quantidade }` com os preços de referência,
 * em centavos: o total e a divisão por grupo NOVA, por categoria e por origem
 * do preço. Lança `RangeError` se faltar o preço ou o produto de um item.
 */
export function resumoDaCesta(itens, precos, produtos) {
  const precoPorId = new Map(precos.map((preco) => [preco.id, preco]));
  const produtoPorId = new Map(produtos.map((produto) => [produto.id, produto]));
  const resumo = { totalCentavos: 0, porGrupoNova: {}, porCategoria: {}, porOrigem: {} };
  for (const { id, quantidade } of itens) {
    const preco = precoPorId.get(id);
    const produto = produtoPorId.get(id);
    if (!preco || !produto) throw new RangeError(`Sem preço ou sem produto para o item ${JSON.stringify(id)}.`);
    const valor = preco.precoCentavos * quantidade;
    resumo.totalCentavos += valor;
    somar(resumo.porGrupoNova, produto.grupoNova, valor);
    somar(resumo.porCategoria, produto.categoria, valor);
    somar(resumo.porOrigem, preco.origem.tipo, valor);
  }
  for (const divisao of [resumo.porGrupoNova, resumo.porCategoria, resumo.porOrigem]) Object.freeze(divisao);
  return Object.freeze(resumo);
}
